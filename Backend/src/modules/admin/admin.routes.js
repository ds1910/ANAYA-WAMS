const express = require("express");
const asyncHandler = require("../../utils/asyncHandler");
const { authenticate, authorize } = require("../../middlewares/auth.middleware");
const controller = require("./admin.controller");

const router = express.Router();

// CRUD routes for Admin entity.
router.post("/", authenticate, authorize("admin"), asyncHandler(controller.createAdmin));
router.get("/", authenticate, authorize("admin"), asyncHandler(controller.getAdmins));
router.get("/:id", authenticate, authorize("admin"), asyncHandler(controller.getAdminById));
router.patch("/:id", authenticate, authorize("admin"), asyncHandler(controller.updateAdminById));
router.delete("/:id", authenticate, authorize("admin"), asyncHandler(controller.deleteAdminById));

module.exports = router;