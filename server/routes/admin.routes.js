const express = require("express");
const { protect, authorize } = require("../middlewares/auth.middleware");
const {
	listUsers,
	lookupUserByEmail,
	resetUserPassword,
	updateRole,
	updateStatus,
} = require("../controllers/admin.controller");
const validate = require("../middlewares/validator.middleware");
const {
	idParam,
	adminUserLookupRules,
	adminResetPasswordRules,
} = require("../validations/rules");

const router = express.Router();
router.use(protect, authorize("admin"));
router.get("/users", listUsers);
router.get("/users/lookup", adminUserLookupRules, validate, lookupUserByEmail);
router.patch(
	"/users/:id/password",
	idParam(),
	adminResetPasswordRules,
	validate,
	resetUserPassword,
);
router.patch("/users/:id/role", updateRole);
router.patch("/users/:id/status", updateStatus);

module.exports = router;
