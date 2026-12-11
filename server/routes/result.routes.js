const express = require("express");
const {
	getMyResults,
	getExamResults,
	getResultDetail,
	getLeaderboard,
	lockEloByRevealingAnswers,
} = require("../controllers/result.controller");
const { protect, authorize } = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validator.middleware");
const { idParam } = require("../validations/rules");
const router = express.Router();

router.get("/my-results", protect, authorize("student"), getMyResults);
router.get("/leaderboard", protect, getLeaderboard);
router.post(
	"/:id/reveal-answers",
	protect,
	authorize("student", "guest"),
	idParam(),
	validate,
	lockEloByRevealingAnswers,
);
router.get(
	"/exam/:examId",
	protect,
	authorize("teacher", "admin"),
	idParam("examId"),
	validate,
	getExamResults,
);
router.get("/:id", protect, idParam(), validate, getResultDetail);

module.exports = router;
