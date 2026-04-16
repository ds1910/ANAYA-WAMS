const express = require("express");

const asyncHandler = require("../../utils/asyncHandler");
const { authenticate, authorize } = require("../../middlewares/auth.middleware");
const controller = require("./invoice.controller");

const router = express.Router();

router.get("/my", authenticate, authorize("dealer"), asyncHandler(controller.getMyInvoices));
router.get(
  "/order/:orderId",
  authenticate,
  authorize("admin", "dealer"),
  asyncHandler(controller.getInvoiceByOrderId)
);
router.get(
  "/:id/download",
  authenticate,
  authorize("admin", "dealer"),
  asyncHandler(controller.downloadInvoiceById)
);
router.get("/:id", authenticate, authorize("admin", "dealer"), asyncHandler(controller.getInvoiceById));
router.get("/", authenticate, authorize("admin"), asyncHandler(controller.getInvoices));

module.exports = router;
