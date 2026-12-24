package stores

import (
	"fmt"
	"strings"
	"time"
)

// ProgressRecord is a workout beating the heaviest working set of an exercise so far.
type ProgressRecord struct {
	BeforeLbs float64 `json:"before_lbs"`
	BestLbs   float64 `json:"best_lbs"`
}

type ProgressSessionExercise struct {
	ExerciseID int64           `json:"exercise_id"`
	Sets       int             `json:"sets"`
	VolumeLbs  float64         `json:"volume_lbs"`
	Record     *ProgressRecord `json:"record,omitempty"`
}

type ProgressSession struct {
	ID              int64                     `json:"id"`
	Name            string                    `json:"name"`
	StartedAt       time.Time                 `json:"started_at"`
	Day             string                    `json:"day"`
	DurationSeconds int64                     `json:"duration_seconds"`
	Exercises       []ProgressSessionExercise `json:"exercises"`
}

type ProgressExercise struct {
	ID           int64  `json:"id"`
	Name         string `json:"name"`
	MuscleGroup  string `json:"muscle_group"`
	TrackingType string `json:"tracking_type"`
}

// ProgressStats is the caller's whole training history, one small row per workout, oldest first.
// The app picks the period and sums it up itself, so one kept answer serves every period offline.
type ProgressStats struct {
	Sessions  []ProgressSession  `json:"sessions"`
	Exercises []ProgressExercise `json:"exercises"`
}

// Progress reads that history. Sets are working sets of any kind, as the app counts them; volume
// and records need a rep, and a record follows yearRecords' rule: the first weight ever lifted for
// an exercise is the baseline, not a record.
func (s *WorkoutStore) Progress(uid int64, locale string) (ProgressStats, error) {
	out := ProgressStats{Sessions: []ProgressSession{}, Exercises: []ProgressExercise{}}

	rows, err := s.db.Query(
		`SELECT w.id, w.name, w.started_at, date(`+localTimestamp+`), w.duration FROM workouts w
		 WHERE w.user_id = ? AND `+localTimestamp+` IS NOT NULL
		 ORDER BY substr(w.started_at, 1, 19), w.id`, uid)
	if err != nil {
		return out, fmt.Errorf("progress workouts: %w", err)
	}
	defer rows.Close()
	at := map[int64]int{}
	for rows.Next() {
		p := ProgressSession{Exercises: []ProgressSessionExercise{}}
		var started storedTime
		if err := rows.Scan(&p.ID, &p.Name, &started, &p.Day, &p.DurationSeconds); err != nil {
			return out, fmt.Errorf("scan progress workout: %w", err)
		}
		p.StartedAt = started.t
		at[p.ID] = len(out.Sessions)
		out.Sessions = append(out.Sessions, p)
	}
	if err := rows.Err(); err != nil {
		return out, err
	}
	rows.Close() // before the next query (#36: one pool connection per request)

	rows, err = s.db.Query(
		`SELECT w.id, we.exercise_id, COUNT(*),
		        SUM(CASE WHEN st.reps >= 1 THEN `+setVolumeSQL("st")+` ELSE 0 END),
		        MAX(CASE WHEN st.reps >= 1 AND st.weight > 0 THEN st.weight ELSE 0 END)
		 FROM workouts w
		 JOIN workout_exercises we ON we.workout_id = w.id
		 JOIN sets st ON st.workout_exercise_id = we.id
		 WHERE w.user_id = ? AND st.is_warmup = 0
		 GROUP BY w.id, we.exercise_id
		 ORDER BY substr(w.started_at, 1, 19), w.id, MIN(we.order_index), we.exercise_id`, uid)
	if err != nil {
		return out, fmt.Errorf("progress sets: %w", err)
	}
	defer rows.Close()
	best := map[int64]float64{}
	seen := map[int64]bool{}
	var ids []any
	for rows.Next() {
		var workoutID int64
		var e ProgressSessionExercise
		var heaviest float64
		if err := rows.Scan(&workoutID, &e.ExerciseID, &e.Sets, &e.VolumeLbs, &heaviest); err != nil {
			return out, fmt.Errorf("scan progress sets: %w", err)
		}
		i, ok := at[workoutID]
		if !ok {
			continue
		}
		if before := best[e.ExerciseID]; heaviest > before {
			if before > 0 {
				e.Record = &ProgressRecord{BeforeLbs: before, BestLbs: heaviest}
			}
			best[e.ExerciseID] = heaviest
		}
		if !seen[e.ExerciseID] {
			seen[e.ExerciseID] = true
			ids = append(ids, e.ExerciseID)
		}
		out.Sessions[i].Exercises = append(out.Sessions[i].Exercises, e)
	}
	if err := rows.Err(); err != nil {
		return out, err
	}
	rows.Close()
	if len(ids) == 0 {
		return out, nil
	}

	join, args := translationJoin(locale)
	trackCols, trackJoin := ResolvedTrackingTypeSQL("?")
	args = append(append(args, uid), ids...)
	marks := strings.TrimSuffix(strings.Repeat("?,", len(ids)), ",")
	rows, err = s.db.Query(`SELECT e.id, `+localizedName+`, e.muscle_group, `+trackCols+` FROM exercises e`+join+trackJoin+
		` WHERE e.id IN (`+marks+`) ORDER BY e.id`, args...)
	if err != nil {
		return out, fmt.Errorf("progress exercises: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var e ProgressExercise
		var overridden bool
		if err := rows.Scan(&e.ID, &e.Name, &e.MuscleGroup, &e.TrackingType, &overridden); err != nil {
			return out, fmt.Errorf("scan progress exercise: %w", err)
		}
		out.Exercises = append(out.Exercises, e)
	}
	return out, rows.Err()
}
