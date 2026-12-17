const express = require("express");
const { protect, authorize } = require("../middlewares/auth.middleware");
const { ADMIN_ROLES, LEARNER_ROLES } = require("../constants");
const upload = require("../middlewares/upload.middleware");
const tower = require("../controllers/tower.controller");

const router = express.Router();
const admin = authorize(...ADMIN_ROLES);
const learner = authorize(...LEARNER_ROLES);

router.use(protect);
router.get("/manage", admin, tower.getManageTowers);
router.post("/upload", admin, upload.single("file"), tower.discardInvalidTowerPdf, tower.uploadTowerPdf);
router.post("/", admin, tower.createTower);
router.get("/", learner, tower.getTowers);
router.get("/:id", learner, tower.getTowerById);
router.put("/:id", admin, tower.updateTower);
router.delete("/:id", admin, tower.deleteTower);
router.post("/:id/floors/:floorIndex/pass", learner, tower.markTheoryPassed);
router.post("/:id/floors/:floorIndex/submit", learner, tower.submitTowerQuiz);

module.exports = router;
