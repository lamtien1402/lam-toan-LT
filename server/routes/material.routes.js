const express = require("express");
const {
	uploadMaterial,
	createArticle,
	getMaterials,
	getMaterialFilters,
	getMaterialTopics,
	getMaterialById,
	deleteMaterial,
	updateMaterial,
	discardInvalidUpload,
} = require("../controllers/material.controller");
const validate = require("../middlewares/validator.middleware");
const {
	materialUpdateRules,
	materialUploadRules,
	articleRules,
	idParam,
} = require("../validations/rules");
const { protect, authorize } = require("../middlewares/auth.middleware");
const { TEACHER_ROLES } = require("../constants");
const upload = require("../middlewares/upload.middleware");
const router = express.Router();

const teacher = authorize(...TEACHER_ROLES);

router.post(
	"/upload",
	protect,
	teacher,
	upload.single("file"),
	materialUploadRules,
	discardInvalidUpload,
	validate,
	uploadMaterial,
);
router.post("/article", protect, teacher, articleRules, validate, createArticle);
router.get("/", protect, getMaterials); // Người dùng đã đăng nhập có thể xem danh sách
router.get("/filters", protect, getMaterialFilters);
router.get("/topics", protect, getMaterialTopics);
router.get(
	"/:id",
	protect,
	(req, res, next) => {
		if (req.user.role === "guest")
			return res.status(403).json({ message: "Vai trò không thích hợp" });
		next();
	},
	idParam(),
	validate,
	getMaterialById,
);
router.put("/:id", protect, teacher, idParam(), materialUpdateRules, validate, updateMaterial);
router.delete("/:id", protect, teacher, idParam(), validate, deleteMaterial);

module.exports = router;
