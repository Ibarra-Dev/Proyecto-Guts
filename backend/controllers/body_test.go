package controllers

import (
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
)

func callBody(t *testing.T, uid int64, h gin.HandlerFunc, method string, body any, id string) (int, any) {
	t.Helper()
	c, w := newContext(uid, method, "/api/v1/body", body)
	if id != "" {
		c.Params = gin.Params{{Key: "id", Value: id}}
	}
	h(c)
	return w.Code, decodeResponse(t, w)["data"]
}

func TestBodyProfile(t *testing.T) {
	setupTestDB(t)
	uid := createTestUser(t)

	code, data := callBody(t, uid, th.GetBodyProfile, http.MethodGet, nil, "")
	if code != 200 || data.(map[string]any)["height_cm"] != 0.0 {
		t.Fatalf("unfilled profile = %d %v", code, data)
	}
	profile := map[string]any{"height_cm": 175.5, "sex": "male", "birth_year": 1998, "activity": "moderate", "phase": "bulk", "phase_since": "2026-11-01"}
	for range 2 {
		if code, data = callBody(t, uid, th.SetBodyProfile, http.MethodPut, profile, ""); code != 200 {
			t.Fatalf("set = %d %v", code, data)
		}
	}
	_, data = callBody(t, uid, th.GetBodyProfile, http.MethodGet, nil, "")
	for k, want := range profile {
		if n, ok := want.(int); ok {
			want = float64(n)
		}
		if got := data.(map[string]any)[k]; got != want {
			t.Errorf("%s = %v, want %v", k, got, want)
		}
	}
	for field, bad := range map[string]any{"height_cm": 17, "sex": "x", "activity": "", "phase": "gain", "birth_year": 12, "phase_since": "yesterday"} {
		broken := map[string]any{}
		for k, v := range profile {
			broken[k] = v
		}
		broken[field] = bad
		if code, _ := callBody(t, uid, th.SetBodyProfile, http.MethodPut, broken, ""); code < 400 || code >= 500 {
			t.Errorf("%s = %v answered %d", field, bad, code)
		}
	}
}

func TestMeasurements_oneEntryADay(t *testing.T) {
	setupTestDB(t)
	uid := createTestUser(t)
	add := func(body map[string]any) map[string]any {
		t.Helper()
		code, data := callBody(t, uid, th.AddMeasurements, http.MethodPost, body, "")
		if code != 200 {
			t.Fatalf("add %v = %d", body, code)
		}
		return data.(map[string]any)
	}
	first := add(map[string]any{"waist_cm": 82.5, "neck_cm": 38, "logged_on": "2026-12-01"})
	second := add(map[string]any{"waist_cm": 82, "arm_cm": 35, "logged_on": "2026-12-01"})
	if second["id"] != first["id"] || second["waist_cm"] != 82.0 || second["neck_cm"] != 38.0 || second["arm_cm"] != 35.0 {
		t.Fatalf("same day = %v, want the first entry with the new sizes over it", second)
	}
	add(map[string]any{"waist_cm": 81, "logged_on": "2026-12-15"})

	// An edit replaces the sizes and keeps the day.
	code, data := callBody(t, uid, th.UpdateMeasurements, http.MethodPatch, map[string]any{"waist_cm": 83, "logged_on": "2020-01-01"}, "1")
	m := data.(map[string]any)
	if code != 200 || m["waist_cm"] != 83.0 || m["neck_cm"] != nil || m["logged_on"] != "2026-12-01" {
		t.Fatalf("edit = %d %v", code, m)
	}
	_, data = callBody(t, uid, th.ListMeasurements, http.MethodGet, nil, "")
	list := data.([]any)
	if len(list) != 2 || list[0].(map[string]any)["logged_on"] != "2026-12-15" {
		t.Fatalf("list = %v, want two, newest first", list)
	}
	if code, _ := callBody(t, uid, th.DeleteMeasurements, http.MethodDelete, nil, "1"); code != 200 {
		t.Errorf("delete = %d", code)
	}
	if code, _ := callBody(t, uid, th.DeleteMeasurements, http.MethodDelete, nil, "1"); code != 404 {
		t.Errorf("second delete = %d, want 404", code)
	}
	for _, bad := range []map[string]any{{}, {"waist_cm": 8}, {"waist_cm": 80, "logged_on": "x"}} {
		if code, _ := callBody(t, uid, th.AddMeasurements, http.MethodPost, bad, ""); code < 400 || code >= 500 {
			t.Errorf("add %v = %d", bad, code)
		}
	}
}
