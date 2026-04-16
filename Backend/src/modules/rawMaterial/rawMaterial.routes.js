const express = require("express");
const asyncHandler = require("../../utils/asyncHandler");
const { authenticate, authorize } = require("../../middlewares/auth.middleware");
const controller = require("./rawMaterial.controller");

const router = express.Router();

// CRUD routes for Raw Material entity.
router.get("/", authenticate, authorize("admin", "dealer"), asyncHandler(controller.getRawMaterials));
router.get("/:id", authenticate, authorize("admin", "dealer"), asyncHandler(controller.getRawMaterialById));
router.post("/", authenticate, authorize("admin"), asyncHandler(controller.createRawMaterial));
router.patch("/:id", authenticate, authorize("admin"), asyncHandler(controller.updateRawMaterialById));
router.delete("/:id", authenticate, authorize("admin"), asyncHandler(controller.deleteRawMaterialById));

module.exports = router;