package stores

import (
	"testing"
)

func TestProgress(t *testing.T) {
	s, conn, uid := yrSetup(t)
	other := newUser(t, conn, "progress-other@example.com")
	bench := yrExercise(t, conn, "Bench", "chest")
	plank := yrExercise(t, conn, "Plank", "abdominals")

	// 02:00 UTC at -360 is still the evening before.
	w1 := yrWorkout(t, conn, uid, "2026-03-03 02:00:00", -360, 100)
	yrBlock(t, conn, w1, bench, yrSet{weight: 200, reps: 5, warmup: true}, yrSet{weight: 100, reps: 5}, yrSet{weight: 100, reps: 5})
	yrBlock(t, conn, w1, plank, yrSet{reps: 0})
	w2 := yrWorkout(t, conn, uid, "2026-03-05 18:00:00", 0, 200)
	yrBlock(t, conn, w2, bench, yrSet{weight: 110, reps: 5})
	// The drop adds volume; its weight is never a record.
	if _, err := conn.Exec(`UPDATE sets SET drops = '[{"reps":10,"weight":50}]' WHERE weight = 110`); err != nil {
		t.Fatal(err)
	}
	w3 := yrWorkout(t, conn, uid, "2026-03-07 18:00:00", 0, 300)
	yrBlock(t, conn, w3, bench, yrSet{weight: 110, reps: 5})
	empty := yrWorkout(t, conn, uid, "2026-03-09 18:00:00", 0, 60)
	yrBlock(t, conn, yrWorkout(t, conn, other, "2026-03-04 18:00:00", 0, 60), bench, yrSet{weight: 500, reps: 5})

	p, err := s.Progress(uid, "en")
	if err != nil {
		t.Fatal(err)
	}
	if len(p.Sessions) != 4 || p.Sessions[0].ID != w1 || p.Sessions[3].ID != empty {
		t.Fatalf("sessions = %+v", p.Sessions)
	}
	first := p.Sessions[0]
	if first.Day != "2026-03-02" || len(first.Exercises) != 2 {
		t.Fatalf("first = %+v", first)
	}
	if e := first.Exercises[0]; e.Sets != 2 || e.VolumeLbs != 1000 || e.Record != nil {
		t.Errorf("first bench = %+v, want 2 sets, 1000 lb and no record", e)
	}
	if e := first.Exercises[1]; e.ExerciseID != plank || e.Sets != 1 || e.VolumeLbs != 0 {
		t.Errorf("plank = %+v, want its timed set counted without volume", e)
	}
	second := p.Sessions[1].Exercises[0]
	if second.VolumeLbs != 1050 || second.Record == nil || second.Record.BeforeLbs != 100 || second.Record.BestLbs != 110 {
		t.Errorf("second bench = %+v", second)
	}
	if p.Sessions[2].Exercises[0].Record != nil {
		t.Error("equalling a best is not a record")
	}
	if p.Sessions[3].Exercises == nil {
		t.Error("a workout with no sets must send an empty list, not null")
	}
	if len(p.Exercises) != 2 || p.Exercises[0].Name != "Bench" || p.Exercises[0].MuscleGroup != "chest" || p.Exercises[0].TrackingType != "weight_reps" {
		t.Errorf("exercises = %+v", p.Exercises)
	}
}

func TestProgress_empty(t *testing.T) {
	s, _, uid := yrSetup(t)
	p, err := s.Progress(uid, "es")
	if err != nil || p.Sessions == nil || p.Exercises == nil || len(p.Sessions) != 0 {
		t.Fatalf("empty = %+v, %v", p, err)
	}
}
