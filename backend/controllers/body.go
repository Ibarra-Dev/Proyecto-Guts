package controllers

import (
	"database/sql"
	"errors"
	"strconv"

	"github.com/Cawlumm/lyftr-backend/middleware"
	"github.com/Cawlumm/lyftr-backend/models"
	"github.com/Cawlumm/lyftr-backend/utils"
	"github.com/gin-gonic/gin"
)

func (h *Handler) GetBodyProfile(c *gin.Context) {
	p, err := h.s.Body.Profile(middleware.UserID(c))
	if utils.DBError(c, err) {
		return
	}
	utils.OK(c, p)
}

// SetBodyProfile replaces the whole profile: every estimate needs all of it.
func (h *Handler) SetBodyProfile(c *gin.Context) {
	uid := middleware.UserID(c)
	var p models.BodyProfileRequest
	if err := c.ShouldBindJSON(&p); err != nil {
		utils.BindError(c, err)
		return
	}
	if err := validate.Struct(p); err != nil {
		utils.ValidationError(c, err)
		return
	}
	day, ok := h.resolveQueryDay(uid, p.PhaseSince)
	if !ok {
		utils.Fail(c, utils.CodeInvalidDate, nil)
		return
	}
	p.PhaseSince = day
	if utils.DBError(c, h.s.Body.SetProfile(uid, p)) {
		return
	}
	utils.OK(c, p)
}

func (h *Handler) ListMeasurements(c *gin.Context) {
	limit, offset := 90, 0
	if l, err := strconv.Atoi(c.Query("limit")); err == nil && l > 0 && l <= 1000 {
		limit = l
	}
	if o, err := strconv.Atoi(c.Query("offset")); err == nil && o >= 0 {
		offset = o
	}
	list, err := h.s.Body.Measurements(middleware.UserID(c), limit, offset)
	if utils.DBError(c, err) {
		return
	}
	utils.OK(c, list)
}

func (h *Handler) bindMeasurements(c *gin.Context) (models.MeasurementRequest, bool) {
	var req models.MeasurementRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.BindError(c, err)
		return req, false
	}
	if err := validate.Struct(req); err != nil {
		utils.ValidationError(c, err)
		return req, false
	}
	if req.Empty() {
		utils.Fail(c, utils.CodeNoMeasurements, nil)
		return req, false
	}
	return req, true
}

func (h *Handler) AddMeasurements(c *gin.Context) {
	uid := middleware.UserID(c)
	req, ok := h.bindMeasurements(c)
	if !ok {
		return
	}
	req.LoggedAt = normalizeLoggedAt(req.LoggedAt)
	day, ok := h.resolveDay(uid, req.LoggedOn, req.LoggedAt)
	if !ok {
		utils.Fail(c, utils.CodeInvalidLoggedOn, nil)
		return
	}
	m, err := h.s.Body.AddMeasurements(uid, req, day)
	if utils.DBError(c, err) {
		return
	}
	utils.OK(c, m)
}

func (h *Handler) UpdateMeasurements(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		utils.Fail(c, utils.CodeInvalidID, nil)
		return
	}
	req, ok := h.bindMeasurements(c)
	if !ok {
		return
	}
	m, err := h.s.Body.UpdateMeasurements(middleware.UserID(c), id, req)
	if errors.Is(err, sql.ErrNoRows) {
		utils.Fail(c, utils.CodeEntryNotFound, nil)
		return
	}
	if utils.DBError(c, err) {
		return
	}
	utils.OK(c, m)
}

func (h *Handler) DeleteMeasurements(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		utils.Fail(c, utils.CodeInvalidID, nil)
		return
	}
	n, err := h.s.Body.DeleteMeasurements(middleware.UserID(c), id)
	if utils.DBError(c, err) {
		return
	}
	if n == 0 {
		utils.Fail(c, utils.CodeEntryNotFound, nil)
		return
	}
	utils.OK(c, gin.H{"deleted": true})
}
