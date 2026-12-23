package stores

import (
	"database/sql"
	"reflect"
	"testing"
	"time"

	"github.com/Cawlumm/lyftr-backend/models"
)

func dropWorkout(ex int64, sets ...models.CreateSetReq) models.CreateWorkoutRequest {
	return models.CreateWorkoutRequest{
		Name: "w", StartedAt: time.Date(2026, 3, 2, 12, 0, 0, 0, time.UTC),
		Exercises: []models.CreateWorkoutExerciseReq{{ExerciseID: ex, Sets: sets}},
	}
}

func saveDropWorkout(t *testing.T, conn *sql.DB, uid int64, req models.CreateWorkoutRequest) int64 {
	t.Helper()
	var wid int64
	if err := inTxDo(conn, func(tx *sql.Tx) (err error) {
		wid, err = createWorkoutTx(tx, uid, req)
		return err
	}); err != nil {
		t.Fatal(err)
	}
	return wid
}

func TestDrops_addVolumeButNoSetAndNoRecord(t *testing.T) {
	conn := testDB(t)
	s := NewWorkoutStore(conn)
	uid := newUser(t, conn, "drops@example.com")
	ex := yrExercise(t, conn, "Leg Extension", "quadriceps")
	// 12x100 with drops 10x80 and 8x60: 1200 + 800 + 480.
	saveDropWorkout(t, conn, uid, dropWorkout(ex,
		models.CreateSetReq{Reps: 12, Weight: 100, Drops: models.Drops{{Reps: 10, Weight: 80}, {Reps: 8, Weight: 60}}},
		models.CreateSetReq{Reps: 5, Weight: 50},
	))
	const volume, reps = 2480.0 + 250, 35

	h, err := s.HistoryForExercise(uid, ex, 10)
	if err != nil {
		t.Fatal(err)
	}
	if h[0].TotalVolume != volume || h[0].SetsCount != 2 || h[0].MaxWeight != 100 {
		t.Errorf("history = %+v", h[0])
	}
	p, err := s.ExerciseProgress(uid, ex, "")
	if err != nil {
		t.Fatal(err)
	}
	if pt := p.Points[0]; pt.Volume != volume || pt.TotalReps != reps || pt.BestReps != 12 || len(pt.Sets) != 2 || len(pt.Sets[0].Drops) != 2 {
		t.Errorf("progress = %+v", pt)
	}
	y, err := s.YearReview(uid, 2026, "en")
	if err != nil {
		t.Fatal(err)
	}
	if y.VolumeLbs != volume || y.Sets != 2 || y.Reps != reps {
		t.Errorf("year = sets %d reps %d volume %v", y.Sets, y.Reps, y.VolumeLbs)
	}
	pr, err := s.PRForExercise(uid, ex)
	if err != nil || pr.Weight != 100 || pr.Reps != 12 {
		t.Errorf("pr = %+v, %v", pr, err)
	}
	c, err := NewCharacterStore(conn).Get(uid, "2026-03-02")
	if err != nil {
		t.Fatal(err)
	}
	if c.Missions[2].Progress != 2 {
		t.Errorf("character counts %d sets, want 2", c.Missions[2].Progress)
	}
}

func TestDrops_workoutUpdate(t *testing.T) {
	conn := testDB(t)
	s := NewWorkoutStore(conn)
	uid := newUser(t, conn, "drops@example.com")
	ex := yrExercise(t, conn, "Leg Extension", "quadriceps")
	drops := models.Drops{{Reps: 10, Weight: 80.5}}
	wid := saveDropWorkout(t, conn, uid, dropWorkout(ex, models.CreateSetReq{Reps: 12, Weight: 100}, models.CreateSetReq{Reps: 12, Weight: 100, Drops: drops}))

	update := func(sets ...models.CreateSetReq) []models.Drops {
		t.Helper()
		w, err := s.Update(uid, wid, dropWorkout(ex, sets...), "en")
		if err != nil {
			t.Fatal(err)
		}
		var out []models.Drops
		for _, st := range w.Exercises[0].Sets {
			out = append(out, st.Drops)
		}
		return out
	}
	// A client older than drops leaves the field out; its edit keeps them.
	if got := update(models.CreateSetReq{Reps: 11, Weight: 100}, models.CreateSetReq{Reps: 12, Weight: 100}); !reflect.DeepEqual(got, []models.Drops{nil, drops}) {
		t.Errorf("an edit without the field = %v", got)
	}
	// With a set removed the places no longer say which set the drops were on.
	other := saveDropWorkout(t, conn, uid, dropWorkout(ex, models.CreateSetReq{Reps: 1, Drops: drops}, models.CreateSetReq{Reps: 2}))
	if w, err := s.Update(uid, other, dropWorkout(ex, models.CreateSetReq{Reps: 2}), "en"); err != nil || w.Exercises[0].Sets[0].Drops != nil {
		t.Errorf("drops moved to another set: %+v, %v", w.Exercises, err)
	}
	// An empty list is "none".
	if got := update(models.CreateSetReq{Reps: 11, Drops: models.Drops{}}, models.CreateSetReq{Reps: 12, Drops: models.Drops{}}); !reflect.DeepEqual(got, []models.Drops{nil, nil}) {
		t.Errorf("clearing = %v", got)
	}
}

func TestDrops_programRoundTrip(t *testing.T) {
	conn := testDB(t)
	s := NewProgramStore(conn)
	uid := newUser(t, conn, "drops@example.com")
	ex := yrExercise(t, conn, "Leg Extension", "quadriceps")
	drops := models.Drops{{Reps: 10, Weight: 80}, {Reps: 8, Weight: 60}}
	req := func(d models.Drops) models.CreateProgramRequest {
		return models.CreateProgramRequest{Name: "p", Days: []models.CreateProgramDayReq{{
			Exercises: []models.CreateProgramExerciseReq{{ExerciseID: ex, Sets: []models.CreateProgramSetReq{{TargetReps: 12, TargetWeight: 100, Drops: d}}}},
		}}}
	}
	p, err := s.Create(uid, req(drops), "en")
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name       string
		sent, want models.Drops
	}{{"not sent", nil, drops}, {"emptied", models.Drops{}, nil}} {
		got, err := s.Update(uid, p.ID, req(tc.sent), "en")
		if err != nil {
			t.Fatal(err)
		}
		if d := got.Days[0].Exercises[0].Sets[0].Drops; !reflect.DeepEqual(d, tc.want) {
			t.Errorf("%s: drops = %v, want %v", tc.name, d, tc.want)
		}
	}
}
