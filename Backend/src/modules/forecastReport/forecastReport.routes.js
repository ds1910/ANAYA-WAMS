const express = require("express");
const asyncHandler = require("../../utils/asyncHandler");
const controller = require("./forecastReport.controller");

const router = express.Router();

// CRUD routes for ForecastReport entity.
router.post("/", asyncHandler(controller.createForecastReport));
router.get("/", asyncHandler(controller.getForecastReports));
router.get("/:id", asyncHandler(controller.getForecastReportById));
router.patch("/:id", asyncHandler(controller.updateForecastReportById));
router.delete("/:id", asyncHandler(controller.deleteForecastReportById));

module.exports = router;
