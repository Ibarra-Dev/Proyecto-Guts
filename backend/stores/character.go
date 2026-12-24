package stores

import (
	"database/sql"
	"errors"
	"time"
)

// The character is worked out from the training log on every read, and only the chosen animal is stored: a history
// logged before it existed counts, and a corrected workout corrects it. Its rules are constants, not
// the person's settings, so changing a goal never takes a level away.
const (
	xpTrainingDay = 100
	xpPerSet      = 5
	maxPaidSets   = 20 // a day pays for this many, so a marathon session is not the way to level
	xpRecord      = 25
	maxPaidPRs    = 3

	missionDays, xpMissionDays     = 3, 150
	missionRecord, xpMissionRecord = 1, 75
	missionSets, xpMissionSets     = 40, 75

	// StreakDays is how many days a week has to hold to keep the streak.
	StreakDays = 2
)

// CharacterStages is the level each form is reached at.
var CharacterStages = []int{1, 3, 8, 15, 25}

type CharacterMission struct {
	ID       string `json:"id"`
	Progress int    `json:"progress"`
	Target   int    `json:"target"`
	XP       int    `json:"xp"`
	Done     bool   `json:"done"`
}

type Character struct {
	Animal     string             `json:"animal"`
	XP         int                `json:"xp"`
	Level      int                `json:"level"`
	LevelXP    int                `json:"level_xp"`
	LevelNeed  int                `json:"level_need"`
	Stage      int                `json:"stage"`
	Stages     []int              `json:"stages"`
	WeekStreak int                `json:"week_streak"`
	Missions   []CharacterMission `json:"missions"`
}

// trainedDay is one exercise's working sets on one local day.
type trainedDay struct {
	day        string
	exerciseID int64
	sets       int
	maxWeight  float64
}

// levelFor turns total XP into a level, the XP into it and the XP it takes. Each level costs 50 more
// than the one before, starting at 100.
func levelFor(xp int) (level, into, need int) {
	level, into, need = 1, xp, 100
	for into >= need {
		into -= need
		level++
		need += 50
	}
	return level, into, need
}

func stageFor(level int) int {
	stage := 1
	for i, at := range CharacterStages {
		if level >= at {
			stage = i + 1
		}
	}
	return stage
}

func weekOf(day string) (time.Time, bool) {
	d, err := time.Parse("2006-01-02", day)
	if err != nil {
		return time.Time{}, false
	}
	return d.AddDate(0, 0, -((int(d.Weekday()) + 6) % 7)), true
}

type characterWeek struct{ days, sets, records int }

func missionsFor(w characterWeek) []CharacterMission {
	m := func(id string, progress, target, xp int) CharacterMission {
		return CharacterMission{ID: id, Progress: min(progress, target), Target: target, XP: xp, Done: progress >= target}
	}
	return []CharacterMission{
		m("days", w.days, missionDays, xpMissionDays),
		m("record", w.records, missionRecord, xpMissionRecord),
		m("sets", w.sets, missionSets, xpMissionSets),
	}
}

// buildCharacter scores rows ordered by day. today is the person's own calendar day.
func buildCharacter(rows []trainedDay, today string) Character {
	xp := 0
	weeks := map[time.Time]characterWeek{}
	best := map[int64]float64{}

	for i := 0; i < len(rows); {
		day, sets, records := rows[i].day, 0, 0
		// A day's exercises are compared with earlier days only, so sets climbing within one day are
		// one record, and a first time is a baseline, not a record.
		top := map[int64]float64{}
		for ; i < len(rows) && rows[i].day == day; i++ {
			sets += rows[i].sets
			top[rows[i].exerciseID] = max(top[rows[i].exerciseID], rows[i].maxWeight)
		}
		for ex, w := range top {
			if best[ex] > 0 && w > best[ex] {
				records++
			}
			best[ex] = max(best[ex], w)
		}
		monday, ok := weekOf(day)
		if !ok {
			continue
		}
		xp += xpTrainingDay + xpPerSet*min(sets, maxPaidSets) + xpRecord*min(records, maxPaidPRs)
		w := weeks[monday]
		weeks[monday] = characterWeek{days: w.days + 1, sets: w.sets + sets, records: w.records + records}
	}
	for _, w := range weeks {
		for _, m := range missionsFor(w) {
			if m.Done {
				xp += m.XP
			}
		}
	}

	c := Character{XP: xp, Stages: CharacterStages}
	c.Level, c.LevelXP, c.LevelNeed = levelFor(xp)
	c.Stage = stageFor(c.Level)
	thisWeek, _ := weekOf(today)
	c.Missions = missionsFor(weeks[thisWeek])
	// The week in progress adds to the streak once it qualifies, and until then does not break it.
	if weeks[thisWeek].days >= StreakDays {
		c.WeekStreak++
	}
	for w := thisWeek.AddDate(0, 0, -7); weeks[w].days >= StreakDays; w = w.AddDate(0, 0, -7) {
		c.WeekStreak++
	}
	return c
}

// DefaultAnimal is the character of someone who has not chosen one.
const DefaultAnimal = "pollito"

// CharacterStore reads the training log for the character.
type CharacterStore struct{ db *sql.DB }

func NewCharacterStore(db *sql.DB) *CharacterStore { return &CharacterStore{db: db} }

// workingSetSQL is what counts as training, for the sets table aliased s.
const workingSetSQL = `s.is_warmup = 0 AND (s.reps > 0 OR s.duration > 0 OR s.distance > 0)`

// Get works out the caller's character. Only working sets count (not a warm-up, and with reps, time
// or distance in them), on each workout's own local day, and a day after today counts for nothing yet.
func (s *CharacterStore) Get(uid int64, today string) (Character, error) {
	rows, err := s.db.Query(`
		SELECT date(`+localTimestamp+`) AS day, we.exercise_id, COUNT(*),
		       MAX(CASE WHEN s.reps > 0 THEN s.weight ELSE 0 END)
		FROM workouts w
		JOIN workout_exercises we ON we.workout_id = w.id
		JOIN sets s ON s.workout_exercise_id = we.id
		WHERE w.user_id = ? AND `+workingSetSQL+`
		GROUP BY day, we.exercise_id
		HAVING day IS NOT NULL AND day <= ?
		ORDER BY day`, uid, today)
	if err != nil {
		return Character{}, err
	}
	defer rows.Close()
	var days []trainedDay
	for rows.Next() {
		var d trainedDay
		if err := rows.Scan(&d.day, &d.exerciseID, &d.sets, &d.maxWeight); err != nil {
			return Character{}, err
		}
		days = append(days, d)
	}
	if err := rows.Err(); err != nil {
		return Character{}, err
	}
	c := buildCharacter(days, today)
	c.Animal, err = chosenAnimal(s.db, uid)
	return c, err
}

// SetAnimal keeps the animal the person chose.
func (s *CharacterStore) SetAnimal(uid int64, animal string) error {
	_, err := s.db.Exec(`INSERT INTO user_settings (user_id, animal) VALUES (?, ?)
		ON CONFLICT(user_id) DO UPDATE SET animal = excluded.animal`, uid, animal)
	return err
}

func chosenAnimal(db *sql.DB, uid int64) (string, error) {
	var animal string
	err := db.QueryRow(`SELECT animal FROM user_settings WHERE user_id = ?`, uid).Scan(&animal)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && animal == "") {
		return DefaultAnimal, nil
	}
	return animal, err
}
