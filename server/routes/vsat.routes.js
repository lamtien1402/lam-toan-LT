const express = require("express");
const { protect, authorize } = require("../middlewares/auth.middleware");
const { ROLES, ADMIN_ROLES, VSAT_ROLES, EXAM_HISTORY_ROLES } = require("../constants");
const upload = require("../middlewares/upload.middleware");
const vsat = require("../controllers/vsat.controller");
const { idParam } = require("../validations/rules");
const validate = require("../middlewares/validator.middleware");

const router = express.Router();
const admin = authorize(...ADMIN_ROLES);
const learner = (req, res, next) => {
	if (!VSAT_ROLES.includes(req.user.role))
		return res.status(403).json({ message: "Chỉ tài khoản VSAT hoặc tài khoản Test mới được làm bài." });
	next();
};

const topicViewer = authorize(...ROLES.filter((role) => role !== "guest"));

router.get("/catalog", vsat.getExams);

router.use(protect);
router.get("/topics", topicViewer, vsat.getTopics);
router.get("/topics/general", topicViewer, vsat.getGeneralTopic);
router.get("/topics/:id", topicViewer, idParam(), validate, vsat.getTopic);
router.get("/manage/topics", admin, vsat.getManageTopics);
router.post("/manage/topics", admin, vsat.createTopic);
router.put("/manage/topics/:id", admin, idParam(), validate, vsat.updateTopic);
router.delete("/manage/topics/:id", admin, idParam(), validate, vsat.deleteTopic);
router.get("/manage", admin, vsat.getManageExams);
router.get("/manage/results", admin, vsat.getManageResults);
router.get("/manage/results/:id", admin, idParam(), validate, vsat.getManageResult);
router.get("/manage/:id", admin, vsat.getManageExam);
router.post("/upload-image", admin, upload.single("file"), vsat.uploadImage);
router.post("/", admin, vsat.createExam);
router.get("/", vsat.getExams);
router.get("/my-results", learner, vsat.getMyResults);
router.get("/my-progress", authorize(...EXAM_HISTORY_ROLES, ...ADMIN_ROLES), vsat.getMyProgress);
router.get("/results/:id", learner, idParam(), validate, vsat.getResult);
router.post("/:id/submit", learner, vsat.submitExam);
router.put("/:id/attempt", learner, vsat.saveAnswers);
router.post("/:id/start", learner, vsat.startAttempt);
router.get("/:id/take", learner, vsat.getTakeExam);
router.get("/:id/history", learner, vsat.getExamHistory);
router.put("/:id", admin, vsat.updateExam);
router.delete("/:id", admin, vsat.deleteExam);

module.exports = router;
