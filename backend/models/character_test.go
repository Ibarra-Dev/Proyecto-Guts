package models

import (
	"os"
	"reflect"
	"regexp"
	"strings"
	"testing"
)

// The app offers the animals it has pictures of, so a name only one side knows is a choice that fails.
func TestAnimalsMatchTheApp(t *testing.T) {
	src, err := os.ReadFile("../../apps/app/src/components/character/art.ts")
	if err != nil {
		t.Fatal(err)
	}
	m := regexp.MustCompile(`ANIMALS = \[(.*?)\]`).FindSubmatch(src)
	if m == nil {
		t.Fatal("no ANIMALS list in art.ts")
	}
	app := strings.Fields(strings.NewReplacer("'", "", ",", " ").Replace(string(m[1])))
	field, _ := reflect.TypeOf(SetCharacterRequest{}).FieldByName("Animal")
	_, list, _ := strings.Cut(field.Tag.Get("validate"), "oneof=")
	if server := strings.Fields(list); !reflect.DeepEqual(app, server) {
		t.Errorf("app offers %v, server takes %v", app, server)
	}
}
