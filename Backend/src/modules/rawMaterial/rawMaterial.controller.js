const RawMaterial = require("../../models/rawMaterial.model");
const Product = require("../../models/product.model");
const mongoose = require("mongoose");

const createRawMaterial = async (req, res) => {
  const data = await RawMaterial.create(req.body);
  res.status(201).json({ success: true, data });
};

const getRawMaterials = async (req, res) => {
  const data = await RawMaterial.find().populate("supplier").sort({ createdAt: -1 });
  res.status(200).json({ success: true, count: data.length, data });
};

const getRawMaterialById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await RawMaterial.findById(id).populate("supplier");
  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, data });
};

const updateRawMaterialById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await RawMaterial.findByIdAndUpdate(id, req.body, {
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

const deleteRawMaterialById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await RawMaterial.findByIdAndDelete(id);
  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  await Product.updateMany(
    {},
    {
      $pull: {
        materialRequirements: {
          rawMaterial: data._id,
        },
      },
    }
  );

  res.status(200).json({ success: true, message: "Deleted successfully" });
};

module.exports = {
  createRawMaterial,
  getRawMaterials,
  getRawMaterialById,
  updateRawMaterialById,
  deleteRawMaterialById,
};