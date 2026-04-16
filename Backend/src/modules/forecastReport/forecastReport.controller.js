const mongoose = require("mongoose");
const ForecastReport = require("../../models/forecastReport.model");

const createForecastReport = async (req, res) => {
  const data = await ForecastReport.create(req.body);
  res.status(201).json({ success: true, data });
};

const getForecastReports = async (req, res) => {
  const data = await ForecastReport.find().sort({ createdAt: -1 });
  res.status(200).json({ success: true, count: data.length, data });
};

const getForecastReportById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await ForecastReport.findById(id);
  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  return res.status(200).json({ success: true, data });
};

const updateForecastReportById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await ForecastReport.findByIdAndUpdate(id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  return res.status(200).json({ success: true, data });
};

const deleteForecastReportById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await ForecastReport.findByIdAndDelete(id);
  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  return res.status(200).json({ success: true, message: "Deleted successfully" });
};

module.exports = {
  createForecastReport,
  getForecastReports,
  getForecastReportById,
  updateForecastReportById,
  deleteForecastReportById,
};
