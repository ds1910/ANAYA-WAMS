const Dealer = require("../../models/dealer.model");
const mongoose = require("mongoose");

const createDealer = async (req, res) => {
  const data = await Dealer.create(req.body);
  res.status(201).json({ success: true, data });
};

const getDealers = async (req, res) => {
  const data = await Dealer.find().sort({ createdAt: -1 });
  res.status(200).json({ success: true, count: data.length, data });
};

const getDealerById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await Dealer.findById(id);
  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, data });
};

const updateDealerById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await Dealer.findByIdAndUpdate(id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, data });
};

const deleteDealerById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await Dealer.findByIdAndDelete(id);
  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, message: "Deleted successfully" });
};

module.exports = {
  createDealer,
  getDealers,
  getDealerById,
  updateDealerById,
  deleteDealerById,
};