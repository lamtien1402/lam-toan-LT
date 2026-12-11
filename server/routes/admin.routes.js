const express = require("express");
const { protect, authorize } = require("../middlewares/auth.middleware");
const {
	listUsers,
	updateRole,
	updateStatus,
} = require("../controllers/admin.controller");

const router = express.Router();
router.use(protect, authorize("admin"));
router.get("/users", listUsers);
router.patch("/users/:id/role", updateRole);
router.patch("/users/:id/status", updateStatus);

module.exports = router;
