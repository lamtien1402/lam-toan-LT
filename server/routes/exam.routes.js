const express = require("express");
const {
	createExam,
	getExamForStudent,
	getExamTakeOptions,
	listPausedExams,
	pauseExam,
	getExamPdfForStudent,
	cancelAttempt,
	recordExamTabSwitch,
	submitExam,
	getExams,
	getPublicCatalog,
	getExamByIdForTeacher,
	toggleExamStatus,
	toggleExamPublicAccess,
	resetExamResults,
	deleteExam,
	updateExam,
	updateExamContent,
	uploadQuestionSolutionImage,
} = require("../controllers/exam.controller");
const validate = require("../middlewares/validator.middleware");
const {
	examCreateRules,
	examUpdateRules,
	submitRules,
	examTabSwitchRules,
	examPauseRules,
	idParam,
} = require("../validations/rules");
const { protect, authorize } = require("../middlewares/auth.middleware");
const upload = require("../middlewares/upload.middleware");
const { LEARNER_ROLES, TEACHER_ROLES, ADMIN_ROLES } = require("../constants");
const folders = require("../controllers/examFolder.controller");

const router = express.Router();
const teacher = authorize(...TEACHER_ROLES);
const admin = authorize(...ADMIN_ROLES);
const learner = authorize(...LEARNER_ROLES);

router.get("/folders", protect, folders.listFolders);
router.post("/folders", protect, admin, folders.createChapter);
router.patch("/folders/:id", protect, admin, idParam(), validate, folders.renameChapter);
router.post("/folders/:id/lessons", protect, admin, idParam(), validate, folders.createLesson);
router.patch("/folders/:id/lessons/:lessonId", protect, admin, idParam(), idParam("lessonId"), validate, folders.renameLesson);
router.patch("/:id/folder", protect, admin, idParam(), validate, folders.moveExam);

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
router.get("/catalog", getPublicCatalog);
router.get("/", protect, getExams);
router.get("/paused", protect, learner, listPausedExams);
router.post("/submit", protect, authorize(...LEARNER_ROLES), submitRules, validate, submitExam);
router.get("/:id/pdf", protect, authorize(...LEARNER_ROLES), idParam(), validate, getExamPdfForStudent);
router.get("/:id/take", protect, authorize(...LEARNER_ROLES), idParam(), validate, getExamForStudent);
router.get("/:id/take-options", protect, authorize(...LEARNER_ROLES), idParam(), validate, getExamTakeOptions);
router.post("/:id/attempt/pause", protect, learner, idParam(), examPauseRules, validate, pauseExam);
router.post("/:id/attempt/tab-switch", protect, authorize(...LEARNER_ROLES), idParam(), examTabSwitchRules, validate, recordExamTabSwitch);
router.delete("/:id/attempt", protect, authorize(...LEARNER_ROLES), idParam(), validate, cancelAttempt);
router.get("/:id/teacher", protect, teacher, idParam(), validate, getExamByIdForTeacher);
router.put("/:id/toggle-status", protect, teacher, idParam(), validate, toggleExamStatus);
router.put("/:id/toggle-public", protect, admin, idParam(), validate, toggleExamPublicAccess);
router.post("/:id/reset", protect, teacher, idParam(), validate, resetExamResults);
router.put("/:id", protect, teacher, idParam(), examUpdateRules, validate, updateExam);
router.patch("/:id/content", protect, admin, idParam(), validate, updateExamContent);
router.delete("/:id", protect, teacher, idParam(), validate, deleteExam);

module.exports = router;
