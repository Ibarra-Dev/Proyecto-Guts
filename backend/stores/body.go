package stores

import (
	"database/sql"
	"errors"

	"github.com/Cawlumm/lyftr-backend/models"
)

// BodyStore owns all SQL for body_profiles and body_measurements.
type BodyStore struct{ db *sql.DB }

func NewBodyStore(db *sql.DB) *BodyStore { return &BodyStore{db: db} }

// Profile returns the caller's profile, or the zero one when it was never filled in.
func (s *BodyStore) Profile(uid int64) (models.BodyProfile, error) {
	var p models.BodyProfile
	err := s.db.QueryRow(`SELECT height_cm, sex, birth_year, activity, phase, phase_since FROM body_profiles WHERE user_id = ?`, uid).
		Scan(&p.HeightCm, &p.Sex, &p.BirthYear, &p.Activity, &p.Phase, &p.PhaseSince)
	if errors.Is(err, sql.ErrNoRows) {
		return models.BodyProfile{}, nil
	}
	return p, err
}

func (s *BodyStore) SetProfile(uid int64, p models.BodyProfile) error {
	_, err := s.db.Exec(`INSERT INTO body_profiles (user_id, height_cm, sex, birth_year, activity, phase, phase_since)
		VALUES (?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(user_id) DO UPDATE SET height_cm = excluded.height_cm, sex = excluded.sex, birth_year = excluded.birth_year,
			activity = excluded.activity, phase = excluded.phase, phase_since = excluded.phase_since`,
		uid, p.HeightCm, p.Sex, p.BirthYear, p.Activity, p.Phase, p.PhaseSince)
	return err
}

const measurementCols = `id, waist_cm, neck_cm, hip_cm, arm_cm, chest_cm, thigh_cm, logged_at, logged_on`

func scanMeasurement(row interface{ Scan(...any) error }) (models.BodyMeasurement, error) {
	var m models.BodyMeasurement
	err := row.Scan(&m.ID, &m.WaistCm, &m.NeckCm, &m.HipCm, &m.ArmCm, &m.ChestCm, &m.ThighCm, &m.LoggedAt, &m.LoggedOn)
	return m, err
}

// Measurements lists the caller's entries, newest day first.
func (s *BodyStore) Measurements(uid int64, limit, offset int) ([]models.BodyMeasurement, error) {
	rows, err := s.db.Query(`SELECT `+measurementCols+` FROM body_measurements WHERE user_id = ?
		ORDER BY logged_on DESC LIMIT ? OFFSET ?`, uid, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	list := []models.BodyMeasurement{}
	for rows.Next() {
		m, err := scanMeasurement(rows)
		if err != nil {
			return nil, err
		}
		list = append(list, m)
	}
	return list, rows.Err()
}

// AddMeasurements files sizes under a day. A day holds one entry, and what this one leaves out
// stays as it was: the waist in the morning and the arm at night are one day's measurements. It is
// also what makes a retry safe.
func (s *BodyStore) AddMeasurements(uid int64, req models.MeasurementRequest, day string) (models.BodyMeasurement, error) {
	return scanMeasurement(s.db.QueryRow(`INSERT INTO body_measurements
		(user_id, waist_cm, neck_cm, hip_cm, arm_cm, chest_cm, thigh_cm, logged_at, logged_on)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(user_id, logged_on) DO UPDATE SET
			waist_cm = COALESCE(excluded.waist_cm, waist_cm), neck_cm = COALESCE(excluded.neck_cm, neck_cm),
			hip_cm = COALESCE(excluded.hip_cm, hip_cm), arm_cm = COALESCE(excluded.arm_cm, arm_cm),
			chest_cm = COALESCE(excluded.chest_cm, chest_cm), thigh_cm = COALESCE(excluded.thigh_cm, thigh_cm),
			logged_at = excluded.logged_at
		RETURNING `+measurementCols,
		uid, req.WaistCm, req.NeckCm, req.HipCm, req.ArmCm, req.ChestCm, req.ThighCm, req.LoggedAt, day))
}

// UpdateMeasurements replaces an entry's sizes, so one left out is cleared; its day stays.
// sql.ErrNoRows when it is not the caller's.
func (s *BodyStore) UpdateMeasurements(uid, id int64, b models.MeasurementRequest) (models.BodyMeasurement, error) {
	return scanMeasurement(s.db.QueryRow(`UPDATE body_measurements
		SET waist_cm = ?, neck_cm = ?, hip_cm = ?, arm_cm = ?, chest_cm = ?, thigh_cm = ?
		WHERE id = ? AND user_id = ? RETURNING `+measurementCols,
		b.WaistCm, b.NeckCm, b.HipCm, b.ArmCm, b.ChestCm, b.ThighCm, id, uid))
}

func (s *BodyStore) DeleteMeasurements(uid, id int64) (int64, error) {
	res, err := s.db.Exec(`DELETE FROM body_measurements WHERE id = ? AND user_id = ?`, id, uid)
	if err != nil {
		return 0, err
	}
	return res.RowsAffected()
}
