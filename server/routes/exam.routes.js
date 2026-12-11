const express = require("express");
const {
	createExam,
	getExamForStudent,
	getExamPdfForStudent,
	cancelAttempt,
	submitExam,
	getExams,
	getExamByIdForTeacher,
	toggleExamStatus,
	deleteExam,
	updateExam,
} = require("../controllers/exam.controller");
const validate = require("../middlewares/validator.middleware");
const {
	examCreateRules,
	examUpdateRules,
	submitRules,
	idParam,
} = require("../validations/rules");
const { protect, authorize } = require("../middlewares/auth.middleware");
const upload = require("../middlewares/upload.middleware");

const router = express.Router();
const teacher = authorize("teacher", "admin");

router.post(
	"/",
	protect,
	teacher,
	upload.single("file"),
	examCreateRules,
	validate,
	createExam,
);
router.get("/", protect, getExams);
router.post("/submit", protect, authorize("guest", "student"), submitRules, validate, submitExam);
router.get("/:id/pdf", protect, authorize("guest", "student"), idParam(), validate, getExamPdfForStudent);
router.get("/:id/take", protect, authorize("guest", "student"), idParam(), validate, getExamForStudent);
router.delete("/:id/attempt", protect, authorize("guest", "student"), idParam(), validate, cancelAttempt);
router.get("/:id/teacher", protect, teacher, idParam(), validate, getExamByIdForTeacher);
router.put("/:id/toggle-status", protect, teacher, idParam(), validate, toggleExamStatus);
router.put("/:id", protect, teacher, idParam(), examUpdateRules, validate, updateExam);
router.delete("/:id", protect, teacher, idParam(), validate, deleteExam);

module.exports = router;
