const express = require("express");
const { protect, authorize } = require("../middlewares/auth.middleware");
const {
	listUsers,
	suggestUsersByEmail,
	resetUsersPasswords,
	updateRole,
	updateStatus,
} = require("../controllers/admin.controller");
const validate = require("../middlewares/validator.middleware");
const {
	adminEmailSuggestionsRules,
	adminBulkResetPasswordRules,
} = require("../validations/rules");

const router = express.Router();
router.use(protect, authorize("admin"));
router.get("/users", listUsers);
router.get("/users/suggestions", adminEmailSuggestionsRules, validate, suggestUsersByEmail);
router.patch(
	"/users/passwords",
	adminBulkResetPasswordRules,
	validate,
	resetUsersPasswords,
);
router.patch("/users/:id/role", updateRole);
router.patch("/users/:id/status", updateStatus);

module.exports = router;
