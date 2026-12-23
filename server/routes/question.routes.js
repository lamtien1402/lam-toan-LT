const express = require("express");
const {
	createQuestion,
	getQuestions,
	getTopics,
	getChapters,
	getRandomQuestions,
	updateQuestion,
	deleteQuestion,
} = require("../controllers/question.controller");
const { protect, authorize } = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validator.middleware");
const { questionRules, idParam } = require("../validations/rules");
const { TEACHER_ROLES } = require("../constants");
const router = express.Router();

// Chỉ giáo viên và admin được thao tác với ngân hàng câu hỏi
router.use(protect, authorize(...TEACHER_ROLES));
router.post("/", questionRules, validate, createQuestion);
router.get("/", getQuestions);
router.get("/topics", getTopics);
router.get("/chapters", getChapters);
router.get("/random", getRandomQuestions);
router.put("/:id", idParam(), questionRules, validate, updateQuestion);
router.delete("/:id", idParam(), validate, deleteQuestion);

module.exports = router;
