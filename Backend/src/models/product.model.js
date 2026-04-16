const mongoose = require("mongoose");

const materialRequirementSchema = new mongoose.Schema(
  {
    rawMaterial: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RawMaterial",
      required: true,
    },
    requiredQty: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    sku: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    brand: {
      type: String,
      trim: true,
    },
    variant: {
      type: String,
      trim: true,
    },
    segment: {
      type: String,
      trim: true,
    },
    fuelType: {
      type: String,
      trim: true,
    },
    transmission: {
      type: String,
      trim: true,
    },
    engine: {
      type: String,
      trim: true,
    },
    power: {
      type: String,
      trim: true,
    },
    mileage: {
      type: String,
      trim: true,
    },
    seating: {
      type: Number,
      min: 1,
      max: 12,
    },
    warehouse: {
      type: String,
      trim: true,
    },
    launchTag: {
      type: String,
      trim: true,
      uppercase: true,
    },
    leadTimeDays: {
      type: Number,
      default: 14,
      min: 0,
    },
    demandIndex: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      default: "pcs",
    },
    stockQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    materialRequirements: {
      type: [materialRequirementSchema],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);