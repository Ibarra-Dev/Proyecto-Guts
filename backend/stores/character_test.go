package stores

import "testing"

func TestLevelFor(t *testing.T) {
	for _, tc := range []struct{ xp, level, into, need int }{
		{0, 1, 0, 100}, {99, 1, 99, 100}, {100, 2, 0, 150}, {249, 2, 149, 150}, {250, 3, 0, 200},
	} {
		if l, i, n := levelFor(tc.xp); l != tc.level || i != tc.into || n != tc.need {
			t.Errorf("levelFor(%d) = %d, %d, %d; want %d, %d, %d", tc.xp, l, i, n, tc.level, tc.into, tc.need)
		}
	}
}

func TestStageFor(t *testing.T) {
	for level, want := range map[int]int{1: 1, 2: 1, 3: 2, 7: 2, 8: 3, 14: 3, 15: 4, 24: 4, 25: 5, 90: 5} {
		if got := stageFor(level); got != want {
			t.Errorf("stageFor(%d) = %d, want %d", level, got, want)
		}
	}
}

func TestBuildCharacter_empty(t *testing.T) {
	c := buildCharacter(nil, "2026-12-23")
	if c.XP != 0 || c.Level != 1 || c.Stage != 1 || c.WeekStreak != 0 || len(c.Missions) != 3 {
		t.Errorf("unexpected: %+v", c)
	}
}

func TestBuildCharacter_dayIsCapped(t *testing.T) {
	c := buildCharacter([]trainedDay{{"2026-12-21", 1, 500, 100}}, "2026-12-23")
	// The day, 20 paid sets, and the week's 40-set mission.
	if want := 100 + 100 + 75; c.XP != want {
		t.Errorf("xp = %d, want %d", c.XP, want)
	}
}

func TestBuildCharacter_recordNeedsAnEarlierDay(t *testing.T) {
	first := []trainedDay{{"2026-12-21", 1, 1, 100}, {"2026-12-21", 1, 1, 120}}
	if c := buildCharacter(first, "2026-12-23"); c.Missions[1].Progress != 0 {
		t.Error("a first time is a baseline, not a record")
	}
	if c := buildCharacter(append(first, trainedDay{"2026-12-22", 1, 1, 120}), "2026-12-23"); c.Missions[1].Done {
		t.Error("matching the best is not a record")
	}
	if c := buildCharacter(append(first, trainedDay{"2026-12-22", 1, 1, 121}), "2026-12-23"); !c.Missions[1].Done {
		t.Error("beating it is")
	}
}

func TestBuildCharacter_streak(t *testing.T) {
	// Two days in each of the weeks of Dec 7 and Dec 14; today is Wednesday Dec 23.
	rows := []trainedDay{{"2026-12-07", 1, 1, 0}, {"2026-12-09", 1, 1, 0}, {"2026-12-14", 1, 1, 0}, {"2026-12-20", 1, 1, 0}}
	if c := buildCharacter(rows, "2026-12-23"); c.WeekStreak != 2 {
		t.Errorf("a week still open must not break the streak: %d", c.WeekStreak)
	}
	rows = append(rows, trainedDay{"2026-12-21", 1, 1, 0}, trainedDay{"2026-12-22", 1, 1, 0})
	if c := buildCharacter(rows, "2026-12-23"); c.WeekStreak != 3 {
		t.Errorf("streak = %d, want 3", c.WeekStreak)
	}
	c := buildCharacter(rows, "2027-01-06")
	if c.WeekStreak != 0 {
		t.Errorf("a missed week ends it: %d", c.WeekStreak)
	}
	if c.XP != buildCharacter(rows, "2026-12-23").XP {
		t.Error("stopping must never take XP away")
	}
}

func TestCharacterStore_Get(t *testing.T) {
	_, conn, uid := yrSetup(t)
	other := newUser(t, conn, "other@example.com")
	ex := yrExercise(t, conn, "Bench", "chest")
	// 03:00 UTC at -360 is the evening before.
	yrBlock(t, conn, yrWorkout(t, conn, uid, "2026-12-22 03:00:00", -360, 600), ex, yrSet{100, 5, false}, yrSet{200, 5, true}, yrSet{100, 0, false})
	yrBlock(t, conn, yrWorkout(t, conn, uid, "2026-12-30 12:00:00", 0, 600), ex, yrSet{300, 5, false})
	yrBlock(t, conn, yrWorkout(t, conn, other, "2026-12-22 12:00:00", 0, 600), ex, yrSet{300, 5, false})

	c, err := NewCharacterStore(conn).Get(uid, "2026-12-21")
	if err != nil {
		t.Fatal(err)
	}
	// One day, one working set: no warm-up, empty set, future workout or other person's.
	if c.XP != 105 || c.Missions[0].Progress != 1 || c.Missions[2].Progress != 1 {
		t.Errorf("unexpected: %+v", c)
	}
}
