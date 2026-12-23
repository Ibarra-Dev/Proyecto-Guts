package models

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"
)

// MaxSetDrops caps the drops of one set. The literal in the request tags has to match.
const MaxSetDrops = 20

// Drop is one weight reduction done straight after a set, without rest. It belongs to its set: it
// adds reps and volume, and is never a set, a record or a progression target of its own.
type Drop struct {
	Reps   int     `json:"reps" validate:"gte=0,lte=100000"`
	Weight float64 `json:"weight" validate:"gte=0,lte=100000"` // lbs
}

// Drops is stored as a JSON array in its set's row ('[]' for none), so it is written, replaced and
// deleted with the set. In a request nil means the client did not send the field.
type Drops []Drop

func (d Drops) Value() (driver.Value, error) {
	if len(d) == 0 {
		return "[]", nil
	}
	b, err := json.Marshal([]Drop(d))
	return string(b), err
}

func (d *Drops) Scan(v any) error {
	*d = nil
	var raw []byte
	switch t := v.(type) {
	case nil:
		return nil
	case string:
		raw = []byte(t)
	case []byte:
		raw = t
	default:
		return fmt.Errorf("drops: unsupported %T", v)
	}
	var out []Drop
	if err := json.Unmarshal(raw, &out); err != nil {
		return fmt.Errorf("drops: %w", err)
	}
	if len(out) > 0 {
		*d = out
	}
	return nil
}
