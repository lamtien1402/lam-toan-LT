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
	resetExamResults,
	deleteExam,
	updateExam,
	uploadQuestionSolutionImage,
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
const { LEARNER_ROLES, TEACHER_ROLES } = require("../constants");

const router = express.Router();
const teacher = authorize(...TEACHER_ROLES);

router.post("/upload-solution-image", protect, teacher, upload.single("file"), uploadQuestionSolutionImage);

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
router.post("/submit", protect, authorize(...LEARNER_ROLES), submitRules, validate, submitExam);
router.get("/:id/pdf", protect, authorize(...LEARNER_ROLES), idParam(), validate, getExamPdfForStudent);
router.get("/:id/take", protect, authorize(...LEARNER_ROLES), idParam(), validate, getExamForStudent);
router.delete("/:id/attempt", protect, authorize(...LEARNER_ROLES), idParam(), validate, cancelAttempt);
router.get("/:id/teacher", protect, teacher, idParam(), validate, getExamByIdForTeacher);
router.put("/:id/toggle-status", protect, teacher, idParam(), validate, toggleExamStatus);
router.post("/:id/reset", protect, teacher, idParam(), validate, resetExamResults);
router.put("/:id", protect, teacher, idParam(), examUpdateRules, validate, updateExam);
router.delete("/:id", protect, teacher, idParam(), validate, deleteExam);

module.exports = router;
