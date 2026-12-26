const express = require("express");
const {
	getMyResults,
	getAdminRecentResults,
	getExamResults,
	getResultDetail,
	getLeaderboard,
	lockEloByRevealingAnswers,
	revealQuestionSolution,
	saveEssayScore,
} = require("../controllers/result.controller");
const { protect, authorize } = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validator.middleware");
const { idParam } = require("../validations/rules");
const {
	LEARNER_ROLES,
	EXAM_HISTORY_ROLES,
	TEACHER_ROLES,
	ADMIN_ROLES,
} = require("../constants");
const router = express.Router();

router.get("/my-results", protect, authorize(...EXAM_HISTORY_ROLES), getMyResults);
router.get("/admin-history", protect, authorize(...ADMIN_ROLES), getAdminRecentResults);
router.get("/leaderboard", protect, getLeaderboard);
router.post("/:id/essay-score", protect, authorize(...LEARNER_ROLES), idParam(), validate, saveEssayScore);
router.post("/:id/solutions/:number", protect, authorize(...LEARNER_ROLES), idParam(), validate, revealQuestionSolution);
router.post(
	"/:id/reveal-answers",
	protect,
	authorize(...LEARNER_ROLES),
	idParam(),
	validate,
	lockEloByRevealingAnswers,
);
router.get(
	"/exam/:examId",
	protect,
	authorize(...TEACHER_ROLES),
	idParam("examId"),
	validate,
	getExamResults,
);
router.get("/:id", protect, idParam(), validate, getResultDetail);

module.exports = router;
