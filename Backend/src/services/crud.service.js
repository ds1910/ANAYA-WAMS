const mongoose = require("mongoose");

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const createOne = (Model) => async (req, res) => {
  const data = await Model.create(req.body);
  res.status(201).json({ success: true, data });
};

const getAll = (Model, populate = "") => async (req, res) => {
  const query = Model.find();

  if (populate) {
    query.populate(populate);
  }

  const data = await query.sort({ createdAt: -1 });
  res.status(200).json({ success: true, count: data.length, data });
};

const getOneById = (Model, populate = "") => async (req, res, next) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const query = Model.findById(id);

  if (populate) {
    query.populate(populate);
  }

  const data = await query;

  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, data });
};

const updateOneById = (Model) => async (req, res, next) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await Model.findByIdAndUpdate(id, req.body, {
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

const deleteOneById = (Model) => async (req, res, next) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await Model.findByIdAndDelete(id);

  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, message: "Deleted successfully" });
};

module.exports = {
  createOne,
  getAll,
  getOneById,
  updateOneById,
  deleteOneById,
};