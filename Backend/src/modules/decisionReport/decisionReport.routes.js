const express = require("express");
const asyncHandler = require("../../utils/asyncHandler");
const controller = require("./decisionReport.controller");

const router = express.Router();

router.get("/feasibility", asyncHandler(controller.getFeasibilityReportByOrder));
router.get("/", asyncHandler(controller.getDecisionReports));
router.get("/:id", asyncHandler(controller.getDecisionReportById));

module.exports = router;