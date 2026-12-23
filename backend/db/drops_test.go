package db

import "testing"

// A database from before drops keeps every set, each with none.
func TestSetDropsMigration_keepsExistingSets(t *testing.T) {
	setupMigrationTestDB(t)
	exec := func(q string) {
		t.Helper()
		if _, err := DB.Exec(q); err != nil {
			t.Fatalf("%s: %v", q, err)
		}
	}
	exec(`INSERT INTO users (id, email, password_hash) VALUES (1, 'a@example.com', 'x')`)
	exec(`INSERT INTO exercises (id, name) VALUES (1, 'Squat')`)
	exec(`INSERT INTO workouts (id, user_id, name, started_at) VALUES (1, 1, 'w', '2026-01-01 10:00:00')`)
	exec(`INSERT INTO workout_exercises (id, workout_id, exercise_id) VALUES (1, 1, 1)`)
	exec(`INSERT INTO sets (workout_exercise_id, set_number, reps, weight) VALUES (1, 1, 5, 220.462)`)

	setDropsMigration()
	setDropsMigration() // every boot runs it

	var reps int
	var weight float64
	var drops string
	if err := DB.QueryRow(`SELECT reps, weight, drops FROM sets`).Scan(&reps, &weight, &drops); err != nil {
		t.Fatal(err)
	}
	if reps != 5 || weight != 220.462 || drops != "[]" {
		t.Errorf("set = %d x %v, drops %q", reps, weight, drops)
	}
}
