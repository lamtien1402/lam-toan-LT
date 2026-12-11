const express = require("express");
const {
	uploadMaterial,
	createArticle,
	getMaterials,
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
const upload = require("../middlewares/upload.middleware");
const router = express.Router();

const teacher = authorize("teacher", "admin");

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
router.get("/", protect, getMaterials); // Cả hs và gv đều xem được
router.get("/topics", protect, getMaterialTopics);
router.get("/:id", protect, idParam(), validate, getMaterialById);
router.put("/:id", protect, teacher, idParam(), materialUpdateRules, validate, updateMaterial);
router.delete("/:id", protect, teacher, idParam(), validate, deleteMaterial);

module.exports = router;
