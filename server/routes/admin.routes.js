const express = require("express");
const { protect, authorize } = require("../middlewares/auth.middleware");
const {
	listUsers,
	listAuditEvents,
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
const User = require("../models/User");

const router = express.Router();
router.use(protect, authorize(...ADMIN_ROLES));
router.get("/online-count", async (_req, res) => {
	const activeSince = new Date(Date.now() - 5 * 60_000);
	const count = await User.countDocuments({
		lastSeenAt: { $gte: activeSince },
		deletedAt: null,
		isActive: { $ne: false },
	});
	res.set("Cache-Control", "no-store").json({ count });
});
router.get("/users", listUsers);
router.get("/audit-events", listAuditEvents);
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
