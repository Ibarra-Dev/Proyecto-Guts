package controllers

import (
	"net/http"
	"testing"
)

func TestSetCharacter(t *testing.T) {
	setupTestDB(t)
	uid := createTestUser(t)
	animal := func() any {
		c, w := newContext(uid, http.MethodGet, "/character", nil)
		th.GetCharacter(c)
		return decodeResponse(t, w)["data"].(map[string]any)["animal"]
	}
	if got := animal(); got != "pollito" {
		t.Errorf("before choosing = %v", got)
	}
	// Chosen, chosen again, and one that does not exist, which leaves the last one in place.
	for _, tc := range []struct {
		send, want string
		status     int
	}{{"lobito", "lobito", 200}, {"pollito", "pollito", 200}, {"lobito", "lobito", 200}, {"dragon", "lobito", 422}, {"", "lobito", 422}} {
		c, w := newContext(uid, http.MethodPut, "/character", map[string]any{"animal": tc.send})
		th.SetCharacter(c)
		if w.Code != tc.status {
			t.Errorf("%q: status = %d, want %d: %s", tc.send, w.Code, tc.status, w.Body)
		}
		if got := animal(); got != tc.want {
			t.Errorf("after %q = %v, want %s", tc.send, got, tc.want)
		}
	}
}
