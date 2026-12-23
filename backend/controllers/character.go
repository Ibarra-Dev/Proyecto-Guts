package controllers

import (
	"github.com/Cawlumm/lyftr-backend/middleware"
	"github.com/Cawlumm/lyftr-backend/utils"
	"github.com/gin-gonic/gin"
)

// GetCharacter answers with the caller's character, scored up to today in their own zone.
func (h *Handler) GetCharacter(c *gin.Context) {
	uid := middleware.UserID(c)
	today, _ := h.resolveQueryDay(uid, "")
	character, err := h.s.Character.Get(uid, today)
	if utils.DBError(c, err) {
		return
	}
	utils.OK(c, character)
}
