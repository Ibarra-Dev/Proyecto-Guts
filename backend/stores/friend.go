package stores

import (
	"crypto/rand"
	"database/sql"
	"errors"
	"math/big"
	"strings"
	"time"

	"github.com/Cawlumm/lyftr-backend/utils"
)

const (
	// maxFriendTies caps one account's friends and open requests together.
	maxFriendTies = 100
	// maxFriendRecords caps the exercises a comparison lists.
	maxFriendRecords = 30
	// friendDays is how far back a comparison adds up training.
	friendDays = 30

	friendCodeLen = 8
	// Nothing that reads as another: no 0/O, 1/I/L.
	friendCodeAlphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
)

var (
	ErrFriendCodeUnknown = errors.New("no account has that friend code")
	ErrFriendCodeOwn     = errors.New("the caller's own friend code")
	ErrFriendAlready     = errors.New("already friends")
	ErrFriendLimit       = errors.New("too many friends or requests")
	ErrFriendNotFound    = errors.New("friendship not found")
)

// FriendStore owns the ties between accounts and is the only place one account's training is read for
// another. What it gives out is FriendPerson and FriendRecord, whole: never an email, a body weight, a
// meal, a note or a workout. The app's privacy page says so; a field added here changes that page.
type FriendStore struct {
	db        *sql.DB
	character *CharacterStore
}

func NewFriendStore(db *sql.DB) *FriendStore {
	return &FriendStore{db: db, character: NewCharacterStore(db)}
}

// FriendPerson is what two friends see of each other. Volume is in lbs.
type FriendPerson struct {
	// ID is the friendship, not the account; 0 on the caller's own row.
	ID int64 `json:"id"`
	// Name is "" for someone who never set one: the email it falls back to elsewhere is not shown.
	Name       string  `json:"name"`
	Animal     string  `json:"animal"`
	Level      int     `json:"level"`
	Stage      int     `json:"stage"`
	XP         int     `json:"xp"`
	WeekStreak int     `json:"week_streak"`
	WeekDays   int     `json:"week_days"`
	Days       int     `json:"days"` // this and the two below: the last 30 days
	Sets       int     `json:"sets"`
	Volume     float64 `json:"volume"`
}

// FriendTie is a request not answered yet.
type FriendTie struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

type Friends struct {
	Code     string          `json:"code"`
	Me       FriendPerson    `json:"me"`
	Friends  []FriendPerson  `json:"friends"`
	Incoming []FriendTie     `json:"incoming"`
	Outgoing []FriendTie     `json:"outgoing"`
	Programs []SharedProgram `json:"programs"`
}

type FriendLift struct {
	Weight float64 `json:"weight"` // lbs
	Reps   int     `json:"reps"`
}

// FriendRecord is the heaviest set of an exercise both have done.
type FriendRecord struct {
	ExerciseID int64      `json:"exercise_id"`
	Name       string     `json:"name"`
	Mine       FriendLift `json:"mine"`
	Theirs     FriendLift `json:"theirs"`
}

type FriendComparison struct {
	Me      FriendPerson   `json:"me"`
	Friend  FriendPerson   `json:"friend"`
	Records []FriendRecord `json:"records"`
}

// Today answers which calendar day it is for an account, in its own zone.
type Today func(uid int64) string

func newFriendCode() (string, error) {
	var b strings.Builder
	for range friendCodeLen {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(len(friendCodeAlphabet))))
		if err != nil {
			return "", err
		}
		b.WriteByte(friendCodeAlphabet[n.Int64()])
	}
	return b.String(), nil
}

// foldFriendCode reads a code as typed or pasted: any case, with or without its dash and spaces.
func foldFriendCode(code string) string {
	return strings.Map(func(r rune) rune {
		if strings.ContainsRune(friendCodeAlphabet, r) {
			return r
		}
		return -1
	}, strings.ToUpper(code))
}

// RenewCode gives the account a new code; the old one stops working at once.
func (s *FriendStore) RenewCode(uid int64) (string, error) {
	for range 5 {
		code, err := newFriendCode()
		if err != nil {
			return "", err
		}
		_, err = s.db.Exec(`UPDATE users SET friend_code = ? WHERE id = ?`, code, uid)
		if err == nil {
			return code, nil
		}
		if !utils.IsUniqueViolation(err) {
			return "", err
		}
	}
	return "", errors.New("no free friend code found")
}

func (s *FriendStore) code(uid int64) (string, error) {
	var code sql.NullString
	if err := s.db.QueryRow(`SELECT friend_code FROM users WHERE id = ?`, uid).Scan(&code); err != nil {
		return "", err
	}
	if code.Valid {
		return code.String, nil
	}
	return s.RenewCode(uid)
}

// Request asks the owner of a code to be friends. Asking twice changes nothing, and asking someone who
// already asked the caller makes them friends.
func (s *FriendStore) Request(uid int64, code string) error {
	return inTxDo(s.db, func(tx *sql.Tx) error {
		var other int64
		err := tx.QueryRow(`SELECT id FROM users WHERE friend_code = ?`, foldFriendCode(code)).Scan(&other)
		if errors.Is(err, sql.ErrNoRows) {
			return ErrFriendCodeUnknown
		}
		if err != nil {
			return err
		}
		if other == uid {
			return ErrFriendCodeOwn
		}
		var id, requester int64
		var accepted bool
		err = tx.QueryRow(`SELECT id, requester_id, accepted_at IS NOT NULL FROM friendships
			WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`, uid, other, other, uid).
			Scan(&id, &requester, &accepted)
		switch {
		case err == nil && accepted:
			return ErrFriendAlready
		case err == nil && requester == uid:
			return nil
		case err == nil:
			_, err = tx.Exec(`UPDATE friendships SET accepted_at = CURRENT_TIMESTAMP WHERE id = ?`, id)
			return err
		case !errors.Is(err, sql.ErrNoRows):
			return err
		}
		for _, u := range []int64{uid, other} {
			var n int
			if err := tx.QueryRow(`SELECT COUNT(*) FROM friendships WHERE requester_id = ? OR addressee_id = ?`, u, u).Scan(&n); err != nil {
				return err
			}
			if n >= maxFriendTies {
				return ErrFriendLimit
			}
		}
		_, err = tx.Exec(`INSERT INTO friendships (requester_id, addressee_id) VALUES (?, ?)`, uid, other)
		return err
	})
}

// Accept answers a request made to the caller. Accepting again changes nothing.
func (s *FriendStore) Accept(uid, id int64) error {
	return s.changed(s.db.Exec(`UPDATE friendships SET accepted_at = COALESCE(accepted_at, CURRENT_TIMESTAMP) WHERE id = ? AND addressee_id = ?`, id, uid))
}

// Remove ends a friendship, declines a request or takes one back, from either side.
func (s *FriendStore) Remove(uid, id int64) error {
	return s.changed(s.db.Exec(`DELETE FROM friendships WHERE id = ? AND (requester_id = ? OR addressee_id = ?)`, id, uid, uid))
}

func (s *FriendStore) changed(res sql.Result, err error) error {
	if err != nil {
		return err
	}
	n, err := res.RowsAffected()
	if err == nil && n == 0 {
		return ErrFriendNotFound
	}
	return err
}

// friendOf is the gate to another account: the account at the other end of an accepted friendship of
// the caller's, else ErrFriendNotFound, whether the id exists or not.
func friendOf(q interface {
	QueryRow(string, ...any) *sql.Row
}, uid, id int64) (int64, error) {
	var other int64
	err := q.QueryRow(`SELECT CASE WHEN requester_id = ? THEN addressee_id ELSE requester_id END FROM friendships
		WHERE id = ? AND accepted_at IS NOT NULL AND (requester_id = ? OR addressee_id = ?)`, uid, id, uid, uid).Scan(&other)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, ErrFriendNotFound
	}
	return other, err
}

// List is the caller's own page: their code, their friends beside them, and what waits for an answer.
func (s *FriendStore) List(uid int64, today Today, locale string) (Friends, error) {
	out := Friends{Friends: []FriendPerson{}, Incoming: []FriendTie{}, Outgoing: []FriendTie{}, Programs: []SharedProgram{}}
	var err error
	if out.Code, err = s.code(uid); err != nil {
		return out, err
	}
	if out.Me, err = s.person(uid, today); err != nil {
		return out, err
	}
	rows, err := s.db.Query(`SELECT f.id, f.requester_id = ?, f.accepted_at IS NOT NULL, o.id, COALESCE(st.display_name, '')
		FROM friendships f
		JOIN users o ON o.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
		LEFT JOIN user_settings st ON st.user_id = o.id
		WHERE f.requester_id = ? OR f.addressee_id = ? ORDER BY f.id`, uid, uid, uid, uid)
	if err != nil {
		return out, err
	}
	defer rows.Close()
	friends := map[int64]int64{} // friendship -> account
	var order []int64
	for rows.Next() {
		var tie FriendTie
		var other int64
		var mine, accepted bool
		if err := rows.Scan(&tie.ID, &mine, &accepted, &other, &tie.Name); err != nil {
			return out, err
		}
		switch {
		case accepted:
			friends[tie.ID] = other
			order = append(order, tie.ID)
		case mine:
			out.Outgoing = append(out.Outgoing, tie)
		default:
			out.Incoming = append(out.Incoming, tie)
		}
	}
	if err := rows.Err(); err != nil {
		return out, err
	}
	rows.Close() // the pool has one connection
	for _, id := range order {
		p, err := s.person(friends[id], today)
		if err != nil {
			return out, err
		}
		p.ID = id
		out.Friends = append(out.Friends, p)
	}
	out.Programs, err = s.sharedWith(uid, locale)
	return out, err
}

// Compare puts the caller beside one friend.
func (s *FriendStore) Compare(uid, id int64, today Today, locale string) (FriendComparison, error) {
	out := FriendComparison{Records: []FriendRecord{}}
	other, err := friendOf(s.db, uid, id)
	if err != nil {
		return out, err
	}
	if out.Me, err = s.person(uid, today); err != nil {
		return out, err
	}
	if out.Friend, err = s.person(other, today); err != nil {
		return out, err
	}
	out.Friend.ID = id
	out.Records, err = s.records(uid, other, today(uid), today(other), locale)
	return out, err
}

func (s *FriendStore) person(uid int64, today Today) (FriendPerson, error) {
	day := today(uid)
	c, err := s.character.Get(uid, day)
	if err != nil {
		return FriendPerson{}, err
	}
	p := FriendPerson{Animal: c.Animal, Level: c.Level, Stage: c.Stage, XP: c.XP, WeekStreak: c.WeekStreak}
	err = s.db.QueryRow(`SELECT display_name FROM user_settings WHERE user_id = ?`, uid).Scan(&p.Name)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return p, err
	}
	end, err := time.Parse(time.DateOnly, day)
	if err != nil {
		return p, err
	}
	// The same working sets the character counts, on each workout's own local day.
	rows, err := s.db.Query(`SELECT date(`+localTimestamp+`) AS day, COUNT(*), SUM(`+setVolumeSQL("s")+`)
		FROM workouts w
		JOIN workout_exercises we ON we.workout_id = w.id
		JOIN sets s ON s.workout_exercise_id = we.id
		WHERE w.user_id = ? AND `+workingSetSQL+`
		GROUP BY day HAVING day > ? AND day <= ?`, uid, end.AddDate(0, 0, -friendDays).Format(time.DateOnly), day)
	if err != nil {
		return p, err
	}
	defer rows.Close()
	thisWeek, _ := weekOf(day)
	for rows.Next() {
		var on string
		var sets int
		var volume float64
		if err := rows.Scan(&on, &sets, &volume); err != nil {
			return p, err
		}
		p.Days++
		p.Sets += sets
		p.Volume += volume
		if w, ok := weekOf(on); ok && w.Equal(thisWeek) {
			p.WeekDays++
		}
	}
	return p, rows.Err()
}

// records lists the catalog exercises both have lifted a weight on, the ones they do most first. Custom
// exercises are each person's own, and stay out.
func (s *FriendStore) records(uid, other int64, today, otherToday, locale string) ([]FriendRecord, error) {
	const best = `SELECT exercise_id, weight, reps, sets FROM (
			SELECT we.exercise_id, s.weight, s.reps, COUNT(*) OVER (PARTITION BY we.exercise_id) AS sets,
			       ROW_NUMBER() OVER (PARTITION BY we.exercise_id ORDER BY s.weight DESC, s.reps DESC) AS place
			FROM workouts w
			JOIN workout_exercises we ON we.workout_id = w.id
			JOIN sets s ON s.workout_exercise_id = we.id
			WHERE w.user_id = ? AND s.is_warmup = 0 AND s.reps >= 1 AND s.weight > 0 AND date(` + localTimestamp + `) <= ?
		) WHERE place = 1`
	join, joinArgs := translationJoin(locale)
	args := append([]any{uid, today, other, otherToday}, joinArgs...)
	rows, err := s.db.Query(`WITH mine AS (`+best+`), theirs AS (`+best+`)
		SELECT e.id, `+localizedName+`, mine.weight, mine.reps, theirs.weight, theirs.reps
		FROM mine JOIN theirs ON theirs.exercise_id = mine.exercise_id
		JOIN exercises e ON e.id = mine.exercise_id`+join+`
		WHERE e.owner_user_id IS NULL
		ORDER BY min(mine.sets, theirs.sets) DESC, e.id LIMIT ?`, append(args, maxFriendRecords)...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []FriendRecord{}
	for rows.Next() {
		var r FriendRecord
		if err := rows.Scan(&r.ExerciseID, &r.Name, &r.Mine.Weight, &r.Mine.Reps, &r.Theirs.Weight, &r.Theirs.Reps); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}
