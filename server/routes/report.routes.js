const express = require("express");
const {
	createReport,
	getReportsByExam,
	toggleReportStatus,
} = require("../controllers/report.controller");
const { protect, authorize } = require("../middlewares/auth.middleware");

const router = express.Router();

router.post("/", protect, authorize("student"), createReport);
router.get(
	"/exam/:examId",
	protect,
	authorize("teacher", "admin"),
	getReportsByExam,
);
router.put(
	"/:id/toggle",
	protect,
	authorize("teacher", "admin"),
	toggleReportStatus,
);

module.exports = router;