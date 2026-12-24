package models

import "time"

// BodyProfileRequest is the body of PUT /body/profile: what the calorie and body-fat estimates need
// to know besides weight. All of it is required.
type BodyProfileRequest struct {
	HeightCm float64 `json:"height_cm" validate:"gte=120,lte=230"`
	Sex      string  `json:"sex" validate:"required,oneof=male female"`
	// BirthYear, not an age, so the figure does not go stale.
	BirthYear int    `json:"birth_year" validate:"gte=1900,lte=2200"`
	Activity  string `json:"activity" validate:"required,oneof=sedentary light moderate high"`
	Phase     string `json:"phase" validate:"required,oneof=cut maintain bulk"`
	// PhaseSince is the calendar day the phase began (YYYY-MM-DD): what came before it says
	// nothing about how it is going. Omitted means today.
	PhaseSince string `json:"phase_since"`
}

// BodyProfile is the stored profile; the zero value is an account that has not filled it in.
type BodyProfile = BodyProfileRequest

// MeasurementRequest is the body of POST and PATCH /body/measurements: tape measurements in
// centimetres, nil for one that was not taken. PATCH ignores the day.
type MeasurementRequest struct {
	WaistCm  *float64  `json:"waist_cm" validate:"omitempty,gte=40,lte=250"`
	NeckCm   *float64  `json:"neck_cm" validate:"omitempty,gte=20,lte=80"`
	HipCm    *float64  `json:"hip_cm" validate:"omitempty,gte=50,lte=250"`
	ArmCm    *float64  `json:"arm_cm" validate:"omitempty,gte=12,lte=80"`
	ChestCm  *float64  `json:"chest_cm" validate:"omitempty,gte=50,lte=220"`
	ThighCm  *float64  `json:"thigh_cm" validate:"omitempty,gte=25,lte=130"`
	LoggedAt time.Time `json:"logged_at"`
	LoggedOn string    `json:"logged_on"`
}

// Empty reports whether nothing was measured.
func (r MeasurementRequest) Empty() bool {
	return r.WaistCm == nil && r.NeckCm == nil && r.HipCm == nil && r.ArmCm == nil && r.ChestCm == nil && r.ThighCm == nil
}

type BodyMeasurement struct {
	ID       int64     `json:"id"`
	WaistCm  *float64  `json:"waist_cm"`
	NeckCm   *float64  `json:"neck_cm"`
	HipCm    *float64  `json:"hip_cm"`
	ArmCm    *float64  `json:"arm_cm"`
	ChestCm  *float64  `json:"chest_cm"`
	ThighCm  *float64  `json:"thigh_cm"`
	LoggedAt time.Time `json:"logged_at"`
	// LoggedOn is the calendar day these belong to (see FoodLog.LoggedOn); one entry per day.
	LoggedOn string `json:"logged_on"`
}
