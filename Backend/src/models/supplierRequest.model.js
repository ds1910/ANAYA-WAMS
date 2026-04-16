const mongoose = require("mongoose");

const supplierRequestSchema = new mongoose.Schema(
  {
    requestNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
    requestType: {
      type: String,
      enum: ["RAW_MATERIAL", "SERVICE", "OTHER"],
      default: "RAW_MATERIAL",
    },
    itemName: {
      type: String,
      required: true,
      trim: true,
    },
    rawMaterial: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RawMaterial",
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.0001,
    },
    unit: {
      type: String,
      trim: true,
      default: "units",
    },
    requiredBy: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["OPEN", "QUOTED", "APPROVED", "REJECTED", "CANCELLED"],
      default: "OPEN",
      index: true,
    },
    latestQuotation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SupplierQuotation",
    },
  },
  { timestamps: true }
);

supplierRequestSchema.index({ supplier: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model("SupplierRequest", supplierRequestSchema);
