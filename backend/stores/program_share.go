package stores

import (
	"database/sql"
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/Cawlumm/lyftr-backend/models"
)

// MaxPendingShares caps the routines one friend can leave waiting for another.
const MaxPendingShares = 20

var (
	ErrShareNotFound = errors.New("shared program not found")
	ErrShareLimit    = errors.New("too many shared programs waiting")
)

// sharedPayload is a routine as it was when it was sent, so a later edit or delete on the sender's side
// neither leaks nor breaks it. It holds the plan only: no notes, and no weights, which are the sender's.
type sharedPayload struct {
	Name string      `json:"name"`
	Days []sharedDay `json:"days"`
}

type sharedDay struct {
	Name      string           `json:"name"`
	IsRestDay bool             `json:"is_rest_day"`
	Exercises []sharedExercise `json:"exercises"`
}

type sharedExercise struct {
	// ExerciseID is a catalog exercise, which every account has; Custom describes one of the sender's own.
	ExerciseID    int64                        `json:"exercise_id,omitempty"`
	Custom        *sharedCustom                `json:"custom,omitempty"`
	RestSeconds   int                          `json:"rest_seconds"`
	SupersetGroup *int                         `json:"superset_group,omitempty"`
	Sets          []models.CreateProgramSetReq `json:"sets"`
}

type sharedCustom struct {
	Name             string   `json:"name"`
	MuscleGroup      string   `json:"muscle_group"`
	SecondaryMuscles []string `json:"secondary_muscles"`
	Equipment        string   `json:"equipment"`
	Category         string   `json:"category"`
	TrackingType     string   `json:"tracking_type"`
}

// SharedProgram is a routine a friend sent, as the person it was sent to looks it over.
type SharedProgram struct {
	ID        int64              `json:"id"`
	Name      string             `json:"name"`
	From      string             `json:"from"`
	CreatedAt time.Time          `json:"created_at"`
	Days      []SharedProgramDay `json:"days"`
}

type SharedProgramDay struct {
	Name      string   `json:"name"`
	IsRestDay bool     `json:"is_rest_day"`
	Exercises []string `json:"exercises"`
}

func payloadOf(p models.Program) sharedPayload {
	out := sharedPayload{Name: p.Name, Days: []sharedDay{}}
	for _, d := range p.Days {
		day := sharedDay{Name: d.Name, IsRestDay: d.IsRestDay, Exercises: []sharedExercise{}}
		for _, e := range d.Exercises {
			ex := sharedExercise{RestSeconds: e.RestSeconds, SupersetGroup: e.SupersetGroup, Sets: []models.CreateProgramSetReq{}}
			if e.Exercise.IsCustom {
				ex.Custom = &sharedCustom{Name: e.Exercise.Name}
			}
			ex.ExerciseID = e.ExerciseID
			for _, s := range e.Sets {
				set := models.CreateProgramSetReq{SetNumber: s.SetNumber, TargetReps: s.TargetReps, TargetDuration: s.TargetDuration, TargetDistance: s.TargetDistance}
				for _, drop := range s.Drops {
					set.Drops = append(set.Drops, models.Drop{Reps: drop.Reps})
				}
				ex.Sets = append(ex.Sets, set)
			}
			day.Exercises = append(day.Exercises, ex)
		}
		out.Days = append(out.Days, day)
	}
	return out
}

// Share sends a copy of one of the caller's programs to a friend. Sending the same one again replaces
// the copy still waiting. sql.ErrNoRows when the program is not the caller's.
func (s *FriendStore) Share(uid, programID, friendshipID int64) error {
	// Checked before the program is read, and again in the transaction that writes.
	if _, err := friendOf(s.db, uid, friendshipID); err != nil {
		return err
	}
	program, err := NewProgramStore(s.db).Get(uid, programID, defaultLocale)
	if err != nil {
		return err
	}
	payload := payloadOf(program)
	return inTxDo(s.db, func(tx *sql.Tx) error {
		to, err := friendOf(tx, uid, friendshipID)
		if err != nil {
			return err
		}
		for d := range payload.Days {
			for e := range payload.Days[d].Exercises {
				ex := &payload.Days[d].Exercises[e]
				if ex.Custom == nil {
					continue
				}
				var secondary string
				if err := tx.QueryRow(`SELECT muscle_group, secondary_muscles, equipment, category, tracking_type FROM exercises WHERE id = ?`, ex.ExerciseID).
					Scan(&ex.Custom.MuscleGroup, &secondary, &ex.Custom.Equipment, &ex.Custom.Category, &ex.Custom.TrackingType); err != nil {
					return err
				}
				if err := json.Unmarshal([]byte(secondary), &ex.Custom.SecondaryMuscles); err != nil {
					ex.Custom.SecondaryMuscles = nil
				}
				ex.ExerciseID = 0
			}
		}
		raw, err := json.Marshal(payload)
		if err != nil {
			return err
		}
		if _, err := tx.Exec(`DELETE FROM program_shares WHERE friendship_id = ? AND to_user_id = ? AND source_program_id = ? AND saved_at IS NULL`,
			friendshipID, to, programID); err != nil {
			return err
		}
		var n int
		if err := tx.QueryRow(`SELECT COUNT(*) FROM program_shares WHERE friendship_id = ? AND to_user_id = ? AND saved_at IS NULL`, friendshipID, to).Scan(&n); err != nil {
			return err
		}
		if n >= MaxPendingShares {
			return ErrShareLimit
		}
		_, err = tx.Exec(`INSERT INTO program_shares (friendship_id, to_user_id, source_program_id, payload) VALUES (?, ?, ?, ?)`,
			friendshipID, to, programID, string(raw))
		return err
	})
}

// sharedWith lists the routines waiting for the caller, newest first.
func (s *FriendStore) sharedWith(uid int64, locale string) ([]SharedProgram, error) {
	rows, err := s.db.Query(`SELECT ps.id, ps.payload, ps.created_at, COALESCE(st.display_name, '')
		FROM program_shares ps
		JOIN friendships f ON f.id = ps.friendship_id AND f.accepted_at IS NOT NULL
		LEFT JOIN user_settings st ON st.user_id = CASE WHEN f.requester_id = ps.to_user_id THEN f.addressee_id ELSE f.requester_id END
		WHERE ps.to_user_id = ? AND ps.saved_at IS NULL ORDER BY ps.id DESC`, uid)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []SharedProgram{}
	var payloads []sharedPayload
	ids := []int64{}
	for rows.Next() {
		var sp SharedProgram
		var raw string
		var p sharedPayload
		if err := rows.Scan(&sp.ID, &raw, &sp.CreatedAt, &sp.From); err != nil {
			return nil, err
		}
		if err := json.Unmarshal([]byte(raw), &p); err != nil {
			return nil, err
		}
		sp.Name = p.Name
		out = append(out, sp)
		payloads = append(payloads, p)
		for _, d := range p.Days {
			for _, e := range d.Exercises {
				ids = append(ids, e.ExerciseID)
			}
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	rows.Close() // the pool has one connection
	names, err := s.exerciseNames(ids, locale)
	if err != nil {
		return nil, err
	}
	for i, p := range payloads {
		out[i].Days = []SharedProgramDay{}
		for _, d := range p.Days {
			day := SharedProgramDay{Name: d.Name, IsRestDay: d.IsRestDay, Exercises: []string{}}
			for _, e := range d.Exercises {
				if e.Custom != nil {
					day.Exercises = append(day.Exercises, e.Custom.Name)
				} else {
					day.Exercises = append(day.Exercises, names[e.ExerciseID])
				}
			}
			out[i].Days = append(out[i].Days, day)
		}
	}
	return out, nil
}

func (s *FriendStore) exerciseNames(ids []int64, locale string) (map[int64]string, error) {
	names := map[int64]string{}
	raw, err := json.Marshal(ids)
	if err != nil {
		return nil, err
	}
	join, args := translationJoin(locale)
	rows, err := s.db.Query(`SELECT e.id, `+localizedName+` FROM exercises e`+join+`
		WHERE e.id IN (SELECT value FROM json_each(?)) AND e.owner_user_id IS NULL`, append(args, string(raw))...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var id int64
		var name string
		if err := rows.Scan(&id, &name); err != nil {
			return nil, err
		}
		names[id] = name
	}
	return names, rows.Err()
}

// SaveShared turns a routine sent to the caller into a program of their own and answers its id. A retry
// answers the program the first call made. An exercise the sender made up is matched to the caller's own
// of that name, or made for them.
func (s *FriendStore) SaveShared(uid, id int64) (int64, error) {
	return inTx(s.db, func(tx *sql.Tx) (int64, error) {
		var raw string
		var saved bool
		var program sql.NullInt64
		err := tx.QueryRow(`SELECT payload, saved_at IS NOT NULL, saved_program_id FROM program_shares WHERE id = ? AND to_user_id = ?`, id, uid).
			Scan(&raw, &saved, &program)
		if errors.Is(err, sql.ErrNoRows) || (err == nil && saved && !program.Valid) {
			return 0, ErrShareNotFound
		}
		if err != nil {
			return 0, err
		}
		if saved {
			return program.Int64, nil
		}
		var p sharedPayload
		if err := json.Unmarshal([]byte(raw), &p); err != nil {
			return 0, err
		}
		req := models.CreateProgramRequest{Name: p.Name}
		made := map[string]int64{}
		for _, d := range p.Days {
			day := models.CreateProgramDayReq{Name: d.Name, IsRestDay: d.IsRestDay}
			for _, e := range d.Exercises {
				exercise := e.ExerciseID
				if e.Custom != nil {
					var ok bool
					if exercise, ok = made[e.Custom.Name]; !ok {
						if exercise, err = ownExercise(tx, uid, *e.Custom); err != nil {
							return 0, err
						}
						made[e.Custom.Name] = exercise
					}
				}
				day.Exercises = append(day.Exercises, models.CreateProgramExerciseReq{ExerciseID: exercise, RestSeconds: e.RestSeconds, SupersetGroup: e.SupersetGroup, Sets: e.Sets})
			}
			req.Days = append(req.Days, day)
		}
		pid, err := createProgramTx(tx, uid, req, "")
		if err != nil {
			return 0, err
		}
		_, err = tx.Exec(`UPDATE program_shares SET saved_at = CURRENT_TIMESTAMP, saved_program_id = ? WHERE id = ?`, pid, id)
		return pid, err
	})
}

func ownExercise(tx *sql.Tx, uid int64, c sharedCustom) (int64, error) {
	rows, err := tx.Query(`SELECT id, name FROM exercises WHERE owner_user_id = ? AND archived_at IS NULL`, uid)
	if err != nil {
		return 0, err
	}
	defer rows.Close()
	for rows.Next() {
		var id int64
		var name string
		if err := rows.Scan(&id, &name); err != nil {
			return 0, err
		}
		if strings.EqualFold(name, c.Name) {
			return id, nil
		}
	}
	if err := rows.Err(); err != nil {
		return 0, err
	}
	rows.Close()
	return insertCustomTx(tx, uid, NormalizeCustom(models.CreateExerciseRequest{
		Name: c.Name, MuscleGroup: c.MuscleGroup, SecondaryMuscles: slices.Clone(c.SecondaryMuscles),
		Equipment: c.Equipment, Category: c.Category, TrackingType: c.TrackingType,
	}), "")
}

// DismissShared drops a routine waiting for the caller.
func (s *FriendStore) DismissShared(uid, id int64) error {
	err := s.changed(s.db.Exec(`DELETE FROM program_shares WHERE id = ? AND to_user_id = ? AND saved_at IS NULL`, id, uid))
	if errors.Is(err, ErrFriendNotFound) {
		return ErrShareNotFound
	}
	return err
}
