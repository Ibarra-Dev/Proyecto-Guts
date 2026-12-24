package controllers

import (
	"database/sql"
	"errors"
	"strconv"

	"github.com/Cawlumm/lyftr-backend/config"
	"github.com/Cawlumm/lyftr-backend/middleware"
	"github.com/Cawlumm/lyftr-backend/models"
	"github.com/Cawlumm/lyftr-backend/stores"
	"github.com/Cawlumm/lyftr-backend/utils"
	"github.com/gin-gonic/gin"
)

// todayFor answers each person's own calendar day, so a friend in another zone is scored as they are.
func (h *Handler) todayFor(uid int64) string {
	day, _ := h.resolveQueryDay(uid, "")
	return day
}

// friendFailed answers an error of the friend store and reports whether there was one.
func friendFailed(c *gin.Context, err error) bool {
	for _, k := range []struct {
		err    error
		code   utils.Code
		params map[string]any
	}{
		{stores.ErrFriendCodeUnknown, utils.CodeFriendCodeUnknown, nil},
		{stores.ErrFriendCodeOwn, utils.CodeFriendCodeOwn, nil},
		{stores.ErrFriendAlready, utils.CodeFriendAlready, nil},
		{stores.ErrFriendLimit, utils.CodeFriendLimit, nil},
		{stores.ErrFriendNotFound, utils.CodeFriendNotFound, nil},
		{stores.ErrShareNotFound, utils.CodeSharedProgramNotFound, nil},
		{stores.ErrShareLimit, utils.CodeSharedProgramLimit, map[string]any{"limit": stores.MaxPendingShares}},
		{stores.ErrCustomLimit, utils.CodeCustomExerciseLimit, map[string]any{"limit": stores.MaxCustomExercises}},
		{sql.ErrNoRows, utils.CodeProgramNotFound, nil},
	} {
		if errors.Is(err, k.err) {
			utils.Fail(c, k.code, k.params)
			return true
		}
	}
	return utils.DBError(c, err)
}

// pathID reads the :id of the path; anything that is no id is answered with invalid.
func pathID(c *gin.Context, invalid utils.Code) (int64, bool) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		utils.Fail(c, invalid, nil)
		return 0, false
	}
	return id, true
}

func (h *Handler) ListFriends(c *gin.Context) {
	friends, err := h.s.Friend.List(middleware.UserID(c), h.todayFor, requestLocale(c))
	if friendFailed(c, err) {
		return
	}
	utils.OK(c, friends)
}

// RequestFriend asks the owner of a code to be friends. Until they accept, neither sees more of the
// other than a name.
func (h *Handler) RequestFriend(c *gin.Context) {
	uid := middleware.UserID(c)
	if config.C.DemoMode {
		utils.Fail(c, utils.CodeDemoAccountProtected, nil)
		return
	}
	var req models.FriendRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.BindError(c, err)
		return
	}
	if err := validate.Struct(req); err != nil {
		utils.ValidationError(c, err)
		return
	}
	if ok, wait := h.friendCodes.Allow(strconv.FormatInt(uid, 10)); !ok {
		middleware.Reject(c, wait)
		return
	}
	if friendFailed(c, h.s.Friend.Request(uid, req.FriendCode)) {
		return
	}
	h.ListFriends(c)
}

// RenewFriendCode replaces the caller's code, for one that reached the wrong person.
func (h *Handler) RenewFriendCode(c *gin.Context) {
	code, err := h.s.Friend.RenewCode(middleware.UserID(c))
	if friendFailed(c, err) {
		return
	}
	utils.OK(c, gin.H{"code": code})
}

func (h *Handler) CompareFriend(c *gin.Context) {
	id, ok := pathID(c, utils.CodeInvalidID)
	if !ok {
		return
	}
	cmp, err := h.s.Friend.Compare(middleware.UserID(c), id, h.todayFor, requestLocale(c))
	if friendFailed(c, err) {
		return
	}
	utils.OK(c, cmp)
}

func (h *Handler) AcceptFriend(c *gin.Context) {
	id, ok := pathID(c, utils.CodeInvalidID)
	if !ok || friendFailed(c, h.s.Friend.Accept(middleware.UserID(c), id)) {
		return
	}
	h.ListFriends(c)
}

func (h *Handler) RemoveFriend(c *gin.Context) {
	id, ok := pathID(c, utils.CodeInvalidID)
	if !ok || friendFailed(c, h.s.Friend.Remove(middleware.UserID(c), id)) {
		return
	}
	utils.OK(c, gin.H{"deleted": true})
}

func (h *Handler) ShareProgram(c *gin.Context) {
	id, ok := pathID(c, utils.CodeInvalidProgramID)
	if !ok {
		return
	}
	var req models.ShareProgramRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		utils.BindError(c, err)
		return
	}
	if err := validate.Struct(req); err != nil {
		utils.ValidationError(c, err)
		return
	}
	if friendFailed(c, h.s.Friend.Share(middleware.UserID(c), id, req.FriendID)) {
		return
	}
	utils.OK(c, gin.H{"shared": true})
}

func (h *Handler) SaveSharedProgram(c *gin.Context) {
	id, ok := pathID(c, utils.CodeInvalidID)
	if !ok {
		return
	}
	program, err := h.s.Friend.SaveShared(middleware.UserID(c), id)
	if friendFailed(c, err) {
		return
	}
	utils.OK(c, gin.H{"program_id": program})
}

func (h *Handler) DismissSharedProgram(c *gin.Context) {
	id, ok := pathID(c, utils.CodeInvalidID)
	if !ok || friendFailed(c, h.s.Friend.DismissShared(middleware.UserID(c), id)) {
		return
	}
	utils.OK(c, gin.H{"deleted": true})
}
