package stores

import (
	"database/sql"

	"github.com/Cawlumm/lyftr-backend/models"
)

// setVolumeSQL and setRepsSQL are a set's volume and reps with its drops included, for the sets
// table under the given alias. The one SQL statement of that rule; dropTotals is its Go twin.
func setVolumeSQL(alias string) string {
	return `(` + alias + `.reps * ` + alias + `.weight + COALESCE((SELECT SUM(json_extract(d.value, '$.reps') * json_extract(d.value, '$.weight')) FROM json_each(` + alias + `.drops) d), 0))`
}

func setRepsSQL(alias string) string {
	return `(` + alias + `.reps + COALESCE((SELECT SUM(json_extract(d.value, '$.reps')) FROM json_each(` + alias + `.drops) d), 0))`
}

func dropTotals(drops models.Drops) (reps int, volume float64) {
	for _, d := range drops {
		reps += d.Reps
		volume += float64(d.Reps) * d.Weight
	}
	return reps, volume
}

// heldDrops is what each set of a workout or program day held before an edit, by exercise,
// occurrence of that exercise and place in it.
type heldDrops map[int64][][]models.Drops

// storedDrops reads them. The query selects the exercise row's id, its exercise_id and the set's
// drops for one parent, in order.
func storedDrops(tx *sql.Tx, query string, parentID int64) (heldDrops, error) {
	rows, err := tx.Query(query, parentID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	held := heldDrops{}
	last := int64(0)
	for rows.Next() {
		var rowID, exerciseID int64
		var drops models.Drops
		if err := rows.Scan(&rowID, &exerciseID, &drops); err != nil {
			return nil, err
		}
		if rowID != last {
			held[exerciseID] = append(held[exerciseID], nil)
			last = rowID
		}
		at := len(held[exerciseID]) - 1
		held[exerciseID][at] = append(held[exerciseID][at], drops)
	}
	return held, rows.Err()
}

// carry returns the drops for one exercise's sets in an edit. A set sent without the field comes
// from a client older than drops, whose edit would otherwise erase them, so it keeps what was
// stored in its place. With another number of sets the places no longer match and nothing is kept.
func (h heldDrops) carry(exerciseID int64, occurrence int, sent []models.Drops) []models.Drops {
	if occurrence >= len(h[exerciseID]) || len(h[exerciseID][occurrence]) != len(sent) {
		return sent
	}
	out := make([]models.Drops, len(sent))
	for i, d := range sent {
		if out[i] = d; d == nil {
			out[i] = h[exerciseID][occurrence][i]
		}
	}
	return out
}
