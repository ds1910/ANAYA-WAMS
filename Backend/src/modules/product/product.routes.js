const express = require("express");
const asyncHandler = require("../../utils/asyncHandler");
const { authenticate, authorize } = require("../../middlewares/auth.middleware");
const controller = require("./product.controller");

const router = express.Router();

// CRUD routes for Product entity.
router.get("/", authenticate, authorize("admin", "dealer"), asyncHandler(controller.getProducts));
router.get("/:id", authenticate, authorize("admin", "dealer"), asyncHandler(controller.getProductById));
router.post("/", authenticate, authorize("admin"), asyncHandler(controller.createProduct));
router.patch("/:id", authenticate, authorize("admin"), asyncHandler(controller.updateProductById));
router.delete("/:id", authenticate, authorize("admin"), asyncHandler(controller.deleteProductById));

module.exports = router;