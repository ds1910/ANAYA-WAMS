const express = require("express");
const asyncHandler = require("../../utils/asyncHandler");
const controller = require("./quotation.controller");

const router = express.Router();

// CRUD routes for Quotation entity.
router.post("/", asyncHandler(controller.createQuotation));
router.get("/", asyncHandler(controller.getQuotations));
router.get("/:id", asyncHandler(controller.getQuotationById));
router.patch("/:id", asyncHandler(controller.updateQuotationById));
router.post("/:id/analyze", asyncHandler(controller.generateDecisionReportByQuotationId));
router.delete("/:id", asyncHandler(controller.deleteQuotationById));

module.exports = router;