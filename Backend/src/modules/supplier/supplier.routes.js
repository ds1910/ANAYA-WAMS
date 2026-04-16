const express = require("express");
const asyncHandler = require("../../utils/asyncHandler");
const { authenticate, authorize, authorizeSelfOrAdmin } = require("../../middlewares/auth.middleware");
const controller = require("./supplier.controller");

const router = express.Router();

// CRUD routes for Supplier entity.
router.post("/", authenticate, authorize("admin"), asyncHandler(controller.createSupplier));
router.get("/", authenticate, authorize("admin"), asyncHandler(controller.getSuppliers));
router.get("/:id", authenticate, authorizeSelfOrAdmin("id"), asyncHandler(controller.getSupplierById));
router.patch("/:id", authenticate, authorizeSelfOrAdmin("id"), asyncHandler(controller.updateSupplierById));
router.delete("/:id", authenticate, authorize("admin"), asyncHandler(controller.deleteSupplierById));

module.exports = router;