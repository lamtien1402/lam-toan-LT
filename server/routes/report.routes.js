const express = require("express");
const {
	createReport,
	getReportsByExam,
	toggleReportStatus,
} = require("../controllers/report.controller");
const { protect, authorize } = require("../middlewares/auth.middleware");
const { STUDENT_ROLES, TEACHER_ROLES } = require("../constants");

const router = express.Router();

router.post("/", protect, authorize(...STUDENT_ROLES), createReport);
router.get(
	"/exam/:examId",
	protect,
	authorize(...TEACHER_ROLES),
	getReportsByExam,
);
router.put(
	"/:id/toggle",
	protect,
	authorize(...TEACHER_ROLES),
	toggleReportStatus,
);

module.exports = router;
