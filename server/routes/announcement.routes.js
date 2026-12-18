const express = require("express");
const authMiddleware = require("../middlewares/auth.middleware");
const constants = require("../constants");
const ctrl = require("../controllers/announcement.controller");

const protect = authMiddleware.protect || authMiddleware;
const authorize =
	authMiddleware.authorize ||
	(() => (_req, _res, next) => next());
const adminRoles = constants.ADMIN_ROLES || ["admin"];

const router = express.Router();

router.use(protect);
router.get("/feed", ctrl.listFeedAnnouncements || ctrl.listAnnouncements);
router.get("/latest", ctrl.getLatestAnnouncement);
router.get("/", authorize(...adminRoles), ctrl.listAnnouncements);
router.post("/", authorize(...adminRoles), ctrl.createAnnouncement);
router.delete("/:id", authorize(...adminRoles), ctrl.deleteAnnouncement);

module.exports = router;