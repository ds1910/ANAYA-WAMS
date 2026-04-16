const express = require("express");

const asyncHandler = require("../../utils/asyncHandler");
const { authenticate, authorize } = require("../../middlewares/auth.middleware");
const controller = require("./order.controller");

const router = express.Router();

router.post("/", authenticate, authorize("dealer"), asyncHandler(controller.createOrder));
router.get("/my", authenticate, authorize("dealer"), asyncHandler(controller.getMyOrders));
router.get("/pending", authenticate, authorize("admin"), asyncHandler(controller.getPendingOrders));
router.patch("/:id/status", authenticate, authorize("admin"), asyncHandler(controller.updateOrderStatus));
router.get("/", authenticate, authorize("admin"), asyncHandler(controller.getOrders));
router.get("/:id", authenticate, authorize("admin", "dealer"), asyncHandler(controller.getOrderById));

module.exports = router;
