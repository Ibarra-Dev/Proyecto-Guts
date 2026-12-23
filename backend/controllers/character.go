package controllers

import (
	"github.com/Cawlumm/lyftr-backend/middleware"
	"github.com/Cawlumm/lyftr-backend/models"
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

// SetCharacter changes which animal the character is. Its level is the person's own training, so it
// carries over whole, and the answer is the character as it now stands.
func (h *Handler) SetCharacter(c *gin.Context) {
	uid := middleware.UserID(c)
	var req models.SetCharacterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.BindError(c, err)
		return
	}
	if err := validate.Struct(req); err != nil {
		utils.ValidationError(c, err)
		return
	}
	if utils.DBError(c, h.s.Character.SetAnimal(uid, req.Animal)) {
		return
	}
	h.GetCharacter(c)
}
