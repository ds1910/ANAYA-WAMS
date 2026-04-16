const express = require("express");

const asyncHandler = require("../../utils/asyncHandler");
const { authenticate, authorize } = require("../../middlewares/auth.middleware");
const controller = require("./supplierProcurement.controller");

const router = express.Router();

router.post("/requests", authenticate, authorize("admin"), asyncHandler(controller.createSupplierRequest));
router.get("/requests", authenticate, authorize("admin"), asyncHandler(controller.getSupplierRequestsForAdmin));
router.get("/requests/my", authenticate, authorize("supplier"), asyncHandler(controller.getSupplierRequestsForSupplier));

router.post("/quotations", authenticate, authorize("supplier"), asyncHandler(controller.submitSupplierQuotation));
router.get("/quotations", authenticate, authorize("admin"), asyncHandler(controller.getSupplierQuotationsForAdmin));
router.get("/quotations/my", authenticate, authorize("supplier"), asyncHandler(controller.getSupplierQuotationsForSupplier));
router.patch(
  "/quotations/:id/decision",
  authenticate,
  authorize("admin"),
  asyncHandler(controller.decideSupplierQuotation)
);

module.exports = router;
