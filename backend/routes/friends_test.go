package routes

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"github.com/Cawlumm/lyftr-backend/config"
	"github.com/Cawlumm/lyftr-backend/db"
	"github.com/Cawlumm/lyftr-backend/stores"
)

func (a *api) friends(token string) stores.Friends {
	a.t.Helper()
	code, raw := a.callJSON("GET", apiPrefix+"/friends", token, nil)
	var out struct {
		Data stores.Friends `json:"data"`
	}
	if err := json.Unmarshal(raw, &out); code != http.StatusOK || err != nil {
		a.t.Fatalf("GET /friends = %d %s (%v)", code, raw, err)
	}
	return out.Data
}

func (a *api) befriend(from, to string) int64 {
	a.t.Helper()
	a.mustOK("POST", "/friends", from, map[string]any{"friend_code": a.friends(to).Code})
	id := a.friends(to).Incoming[0].ID
	a.mustOK("POST", fmt.Sprintf("/friends/%d/accept", id), to, nil)
	return id
}

// The privacy page promises what a friend sees and what nobody does. A tells the server everything it
// can hold; this reads all a friend is given and looks for the rest.
func TestAFriendSeesTrainingAndNothingElse(t *testing.T) {
	a := newAPI(t)
	res, err := db.DB.Exec(`INSERT INTO exercises (name, muscle_group, category) VALUES ('Catalog Bench', 'chest', 'strength')`)
	if err != nil {
		t.Fatal(err)
	}
	catalog, _ := res.LastInsertId()
	friend, _ := a.register("friend@example.com")
	a.create(friend, "/workouts", workoutBody("mine", catalog))
	A, _ := a.register(tenantAEmail)
	a.mustOK("PUT", "/settings", A, map[string]any{"display_name": "Ana"})
	custom, _ := a.create(A, "/exercises", customExerciseBody(tenantAMarker+" custom"))
	a.create(A, "/workouts", workoutBody(tenantAMarker, catalog))
	a.create(A, "/workouts", workoutBody(tenantAMarker, custom))
	a.create(A, "/weight", map[string]any{"weight": 311.7, "notes": tenantAMarker})
	food := foodBody(tenantAMarker)
	food["calories"] = 7313
	a.create(A, "/food", food)
	a.create(A, "/programs", programBody(tenantAMarker, catalog))
	a.mustOK("PUT", "/active-session", A, map[string]any{"data": tenantAMarker})

	id := a.befriend(A, friend)
	for _, path := range []string{"/friends", fmt.Sprintf("/friends/%d", id)} {
		code, raw := a.callJSON("GET", apiPrefix+path, friend, nil)
		if code != http.StatusOK || !strings.Contains(string(raw), "Ana") {
			t.Fatalf("GET %s = %d %s", path, code, raw)
		}
		if found := leaks(raw); len(found) > 0 {
			t.Errorf("GET %s gives a friend %v: %s", path, found, raw)
		}
	}
	if _, raw := a.callJSON("GET", fmt.Sprintf("%s/friends/%d", apiPrefix, id), friend, nil); !strings.Contains(string(raw), "Catalog Bench") {
		t.Errorf("the exercise both do is not compared: %s", raw)
	}
}

func TestFriendsAreOffOnADemo(t *testing.T) {
	a := newAPI(t)
	token, _ := a.register("one@example.com")
	prev := *config.C
	config.C.DemoMode = true
	t.Cleanup(func() { *config.C = prev })
	if code, raw := a.callJSON("POST", apiPrefix+"/friends", token, map[string]any{"friend_code": "ZZZZZZZZ"}); code != http.StatusForbidden {
		t.Errorf("asking on a demo = %d %s", code, raw)
	}
}
