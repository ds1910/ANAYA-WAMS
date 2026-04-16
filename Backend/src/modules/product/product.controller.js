const Product = require("../../models/product.model");
const mongoose = require("mongoose");

const PRODUCT_POPULATE = {
  path: "materialRequirements.rawMaterial",
  select: "name materialCode unit availableQty isActive",
};

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeText = (value) => String(value || "").trim();

const roundQty = (value) => Number(toNumber(value).toFixed(3));

const normalizeMaterialRequirements = (requirements) => {
  if (!Array.isArray(requirements)) {
    return [];
  }

  const deduped = new Map();

  for (const requirement of requirements) {
    let rawMaterialId = requirement && requirement.rawMaterial;

    if (rawMaterialId && typeof rawMaterialId === "object") {
      rawMaterialId = rawMaterialId._id || rawMaterialId.id;
    }

    const normalizedRawMaterialId = normalizeText(rawMaterialId);
    if (!mongoose.Types.ObjectId.isValid(normalizedRawMaterialId)) {
      continue;
    }

    const requiredQty = toNumber(requirement && requirement.requiredQty);
    if (requiredQty <= 0) {
      continue;
    }

    const unit = normalizeText(requirement && requirement.unit);
    const existing = deduped.get(normalizedRawMaterialId);

    if (existing) {
      existing.requiredQty = roundQty(existing.requiredQty + requiredQty);
      if (!existing.unit && unit) {
        existing.unit = unit;
      }

      continue;
    }

    const record = {
      rawMaterial: normalizedRawMaterialId,
      requiredQty: roundQty(requiredQty),
    };

    if (unit) {
      record.unit = unit;
    }

    deduped.set(normalizedRawMaterialId, record);
  }

  return Array.from(deduped.values());
};

const buildProductPayload = (input = {}, options = {}) => {
  const { isPartialUpdate = false } = options;
  const payload = { ...input };

  if (Object.prototype.hasOwnProperty.call(input, "materialRequirements")) {
    payload.materialRequirements = normalizeMaterialRequirements(input.materialRequirements);
  } else if (!isPartialUpdate) {
    payload.materialRequirements = [];
  }

  return payload;
};

const createProduct = async (req, res) => {
  const payload = buildProductPayload(req.body);
  const created = await Product.create(payload);
  const data = await Product.findById(created._id).populate(PRODUCT_POPULATE);

  res.status(201).json({ success: true, data });
};

const getProducts = async (req, res) => {
  const data = await Product.find().populate(PRODUCT_POPULATE).sort({ createdAt: -1 });
  res.status(200).json({ success: true, count: data.length, data });
};

const getProductById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await Product.findById(id).populate(PRODUCT_POPULATE);
  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, data });
};

const updateProductById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const payload = buildProductPayload(req.body, {
    isPartialUpdate: true,
  });

  const data = await Product.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  }).populate(PRODUCT_POPULATE);

  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, data });
};

const deleteProductById = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await Product.findByIdAndDelete(id);
  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, message: "Deleted successfully" });
};

module.exports = {
  createProduct,
  getProducts,
  getProductById,
  updateProductById,
  deleteProductById,
};