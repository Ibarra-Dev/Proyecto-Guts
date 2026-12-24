package stores

import (
	"database/sql"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/Cawlumm/lyftr-backend/models"
)

const frToday = "2026-12-23" // a Wednesday

func frDay(int64) string { return frToday }

func frSetup(t *testing.T) (s *FriendStore, conn *sql.DB, ana, beto int64) {
	t.Helper()
	conn = testDB(t)
	ana, beto = newUser(t, conn, "ana@example.com"), newUser(t, conn, "beto@example.com")
	for uid, name := range map[int64]string{ana: "Ana", beto: "Beto"} {
		mustExec(t, conn, `INSERT INTO user_settings (user_id, display_name) VALUES (?, ?)`, uid, name)
	}
	return NewFriendStore(conn), conn, ana, beto
}

func frList(t *testing.T, s *FriendStore, uid int64) Friends {
	t.Helper()
	l, err := s.List(uid, frDay, "en")
	if err != nil {
		t.Fatal(err)
	}
	return l
}

// frBefriend makes from and to friends and returns the friendship.
func frBefriend(t *testing.T, s *FriendStore, from, to int64) int64 {
	t.Helper()
	if err := s.Request(from, frList(t, s, to).Code); err != nil {
		t.Fatal(err)
	}
	in := frList(t, s, to).Incoming
	id := in[len(in)-1].ID
	if err := s.Accept(to, id); err != nil {
		t.Fatal(err)
	}
	return id
}

func TestFriends_requestAcceptRemove(t *testing.T) {
	s, _, ana, beto := frSetup(t)
	code := frList(t, s, beto).Code
	if len(code) != friendCodeLen || frList(t, s, beto).Code != code {
		t.Fatalf("code %q must be made once and kept", code)
	}
	if err := s.Request(ana, "ZZZZZZZZ"); !errors.Is(err, ErrFriendCodeUnknown) {
		t.Errorf("unknown code: %v", err)
	}
	if err := s.Request(beto, code); !errors.Is(err, ErrFriendCodeOwn) {
		t.Errorf("own code: %v", err)
	}
	// As people type it, twice.
	for range 2 {
		if err := s.Request(ana, " "+strings.ToLower(code[:4])+"-"+code[4:]+"\n"); err != nil {
			t.Fatal(err)
		}
	}
	out, in := frList(t, s, ana), frList(t, s, beto)
	if len(out.Outgoing) != 1 || len(out.Friends) != 0 || len(in.Incoming) != 1 || in.Incoming[0].Name != "Ana" {
		t.Fatalf("after asking: %+v / %+v", out, in)
	}
	id := in.Incoming[0].ID
	if _, err := s.Compare(ana, id, frDay, "en"); !errors.Is(err, ErrFriendNotFound) {
		t.Errorf("a request not accepted opens nothing: %v", err)
	}
	if err := s.Accept(ana, id); !errors.Is(err, ErrFriendNotFound) {
		t.Errorf("nobody accepts their own request: %v", err)
	}
	if err := s.Accept(beto, id); err != nil {
		t.Fatal(err)
	}
	if err := s.Request(ana, code); !errors.Is(err, ErrFriendAlready) {
		t.Errorf("already friends: %v", err)
	}
	if _, err := s.Compare(ana, id, frDay, "en"); err != nil {
		t.Fatal(err)
	}
	if err := s.Remove(ana, id); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Compare(beto, id, frDay, "en"); !errors.Is(err, ErrFriendNotFound) {
		t.Errorf("ending it closes both sides: %v", err)
	}
}

func TestFriends_askingEachOtherIsAccepting(t *testing.T) {
	s, _, ana, beto := frSetup(t)
	a, b := frList(t, s, ana).Code, frList(t, s, beto).Code
	if err := errors.Join(s.Request(ana, b), s.Request(beto, a)); err != nil {
		t.Fatal(err)
	}
	if l := frList(t, s, ana); len(l.Friends) != 1 || len(l.Outgoing) != 0 {
		t.Errorf("%+v", l)
	}
}

func TestFriends_renewedCodeEndsTheOld(t *testing.T) {
	s, _, ana, beto := frSetup(t)
	old := frList(t, s, beto).Code
	fresh, err := s.RenewCode(beto)
	if err != nil || fresh == old {
		t.Fatalf("%q -> %q, %v", old, fresh, err)
	}
	if err := s.Request(ana, old); !errors.Is(err, ErrFriendCodeUnknown) {
		t.Errorf("the old code still works: %v", err)
	}
}

func TestFriends_compare(t *testing.T) {
	s, conn, ana, beto := frSetup(t)
	eva := newUser(t, conn, "eva@example.com")
	id := frBefriend(t, s, ana, beto)
	bench, row := yrExercise(t, conn, "Bench", "chest"), yrExercise(t, conn, "Row", "back")
	yrBlock(t, conn, yrWorkout(t, conn, ana, "2026-12-22 12:00:00", 0, 600), bench, yrSet{200, 5, true}, yrSet{100, 5, false}, yrSet{100, 8, false})
	yrBlock(t, conn, yrWorkout(t, conn, ana, "2026-12-01 12:00:00", 0, 600), row, yrSet{90, 5, false})
	yrBlock(t, conn, yrWorkout(t, conn, beto, "2026-10-01 12:00:00", 0, 600), bench, yrSet{120, 3, false})
	yrBlock(t, conn, yrWorkout(t, conn, beto, "2026-12-30 12:00:00", 0, 600), bench, yrSet{500, 3, false})
	yrBlock(t, conn, yrWorkout(t, conn, eva, "2026-12-22 12:00:00", 0, 600), bench, yrSet{900, 3, false})

	c, err := s.Compare(ana, id, frDay, "en")
	if err != nil {
		t.Fatal(err)
	}
	if c.Me.Name != "Ana" || c.Me.WeekDays != 1 || c.Me.Days != 2 || c.Me.Sets != 3 || c.Me.Volume != 1750 {
		t.Errorf("me: %+v", c.Me)
	}
	if c.Friend.Name != "Beto" || c.Friend.ID != id || c.Friend.Days != 0 || c.Friend.XP != 105 {
		t.Errorf("friend: %+v", c.Friend)
	}
	// Row is only Ana's, a warm-up and a day still to come are no record.
	if len(c.Records) != 1 || c.Records[0].Mine != (FriendLift{100, 8}) || c.Records[0].Theirs != (FriendLift{120, 3}) {
		t.Errorf("records: %+v", c.Records)
	}
}

func TestSharedProgram_isACopyOfThePlanAlone(t *testing.T) {
	s, conn, ana, beto := frSetup(t)
	id := frBefriend(t, s, ana, beto)
	ex, programs := NewExerciseStore(conn), NewProgramStore(conn)
	bench := yrExercise(t, conn, "Bench", "chest")
	own, err := ex.CreateCustom(ana, models.CreateExerciseRequest{Name: "Ana press", MuscleGroup: "chest", TrackingType: "reps", Description: "SECRET steps"})
	if err != nil {
		t.Fatal(err)
	}
	group := 1
	program, err := programs.Create(ana, models.CreateProgramRequest{Name: "Push", Notes: "SECRET", Days: []models.CreateProgramDayReq{
		{Name: "A", Exercises: []models.CreateProgramExerciseReq{
			{ExerciseID: bench, Notes: "SECRET", RestSeconds: 90, SupersetGroup: &group, Sets: []models.CreateProgramSetReq{{SetNumber: 1, TargetReps: 8, TargetWeight: 222.5, Drops: models.Drops{{Reps: 6, Weight: 111.5}}}}},
			{ExerciseID: own.ID, SupersetGroup: &group, Sets: []models.CreateProgramSetReq{{SetNumber: 1, TargetReps: 12}}},
		}}, {Name: "Rest", IsRestDay: true},
	}}, "en")
	if err != nil {
		t.Fatal(err)
	}
	for range 2 { // sending it again replaces the one waiting
		if err := s.Share(ana, program.ID, id); err != nil {
			t.Fatal(err)
		}
	}
	if err := s.Share(beto, program.ID, id); !errors.Is(err, sql.ErrNoRows) {
		t.Errorf("sharing someone else's program: %v", err)
	}
	var raw string
	if err := conn.QueryRow(`SELECT payload FROM program_shares`).Scan(&raw); err != nil {
		t.Fatal(err)
	}
	for _, private := range []string{"SECRET", "222.5", "111.5"} {
		if strings.Contains(raw, private) {
			t.Errorf("the copy carries %q: %s", private, raw)
		}
	}
	// What happens to the original after it was sent changes nothing.
	if _, err := programs.Delete(ana, program.ID); err != nil {
		t.Fatal(err)
	}
	waiting := frList(t, s, beto).Programs
	if len(waiting) != 1 || waiting[0].From != "Ana" || len(waiting[0].Days) != 2 || strings.Join(waiting[0].Days[0].Exercises, ",") != "Bench,Ana press" {
		t.Fatalf("waiting: %+v", waiting)
	}
	if _, err := s.SaveShared(ana, waiting[0].ID); !errors.Is(err, ErrShareNotFound) {
		t.Errorf("only the person it was sent to saves it: %v", err)
	}
	pid, err := s.SaveShared(beto, waiting[0].ID)
	if err != nil {
		t.Fatal(err)
	}
	if again, err := s.SaveShared(beto, waiting[0].ID); err != nil || again != pid {
		t.Errorf("a retry made another: %d, %v", again, err)
	}
	got, err := programs.Get(beto, pid, "en")
	if err != nil {
		t.Fatal(err)
	}
	exs := got.Days[0].Exercises
	if got.Name != "Push" || !got.Days[1].IsRestDay || exs[0].RestSeconds != 90 || exs[0].Sets[0].TargetReps != 8 || exs[0].Sets[0].Drops[0].Reps != 6 || exs[1].SupersetGroup == nil {
		b, _ := json.Marshal(got)
		t.Errorf("saved: %s", b)
	}
	if exs[1].ExerciseID == own.ID || exs[1].Exercise.Name != "Ana press" || exs[1].Exercise.TrackingType != "reps" || ex.VisibleTo(beto, []int64{exs[1].ExerciseID}) != nil {
		t.Errorf("the sender's own exercise has to become the friend's: %+v", exs[1])
	}
	if len(frList(t, s, beto).Programs) != 0 {
		t.Error("a saved routine still waits")
	}
}

func TestSharedProgram_goesWithTheFriendship(t *testing.T) {
	s, conn, ana, beto := frSetup(t)
	id := frBefriend(t, s, ana, beto)
	p, err := NewProgramStore(conn).Create(ana, models.CreateProgramRequest{Name: "Push"}, "en")
	if err != nil {
		t.Fatal(err)
	}
	if err := s.Share(ana, p.ID, id); err != nil {
		t.Fatal(err)
	}
	if err := s.Remove(beto, id); err != nil {
		t.Fatal(err)
	}
	if err := s.Share(ana, p.ID, id); !errors.Is(err, ErrFriendNotFound) {
		t.Errorf("sharing after it ended: %v", err)
	}
	if n := tableCount(t, conn, `SELECT COUNT(*) FROM program_shares`); n != 0 {
		t.Errorf("%d routines left waiting", n)
	}
	frBefriend(t, s, ana, beto)
	if err := NewUserStore(conn).Delete(ana); err != nil {
		t.Fatal(err)
	}
	if l := frList(t, s, beto); len(l.Friends) != 0 {
		t.Errorf("a deleted account is still a friend: %+v", l.Friends)
	}
}
