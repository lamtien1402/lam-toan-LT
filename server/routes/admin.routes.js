const express = require("express");
const { protect, authorize } = require("../middlewares/auth.middleware");
const {
	listUsers,
	createTestUser,
	getUserExamProgress,
	suggestUsersByEmail,
	resetUsersPasswords,
	deleteStudentAccounts,
	updateRole,
	updateStatus,
	updateGrade,
} = require("../controllers/admin.controller");
const validate = require("../middlewares/validator.middleware");
const {
	adminEmailSuggestionsRules,
	authRules,
	adminBulkResetPasswordRules,
	adminUserIdsRules,
	adminGradeRules,
	idParam,
} = require("../validations/rules");
const { ADMIN_ROLES } = require("../constants");

const router = express.Router();
router.use(protect, authorize(...ADMIN_ROLES));
router.get("/users", listUsers);
router.post("/users/test", authRules, validate, createTestUser);
router.get("/users/:id/exams", idParam(), validate, getUserExamProgress);
router.get("/users/suggestions", adminEmailSuggestionsRules, validate, suggestUsersByEmail);
router.patch(
	"/users/passwords",
	adminBulkResetPasswordRules,
	validate,
	resetUsersPasswords,
);
router.patch("/users/:id/role", updateRole);
router.post("/users/bulk-delete", adminUserIdsRules, validate, deleteStudentAccounts);
router.patch("/users/:id/status", updateStatus);
router.patch("/users/:id/grade", idParam(), adminGradeRules, validate, updateGrade);

module.exports = router;
