const mongoose = require("mongoose");

const lowStockItemSchema = new mongoose.Schema(
  {
    itemType: {
      type: String,
      enum: ["PRODUCT", "RAW_MATERIAL"],
      required: true,
    },
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    itemName: {
      type: String,
      required: true,
    },
    requestedQty: {
      type: Number,
      required: true,
      min: 0,
    },
    availableQty: {
      type: Number,
      required: true,
      min: 0,
    },
    shortageQty: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const decisionReportSchema = new mongoose.Schema(
  {
    quotation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quotation",
      required: true,
      unique: true,
    },
    sale: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sale",
    },
    generatedFor: {
      type: String,
      enum: ["ADMIN"],
      default: "ADMIN",
    },
    inventorySnapshot: {
      productItemCount: {
        type: Number,
        default: 0,
      },
      rawMaterialItemCount: {
        type: Number,
        default: 0,
      },
      lowStockItems: {
        type: [lowStockItemSchema],
        default: [],
      },
    },
    salesSummary: {
      totalApprovedOrders: {
        type: Number,
        default: 0,
      },
      totalRevenue: {
        type: Number,
        default: 0,
      },
      last30DaysApprovedOrders: {
        type: Number,
        default: 0,
      },
      last30DaysRevenue: {
        type: Number,
        default: 0,
      },
    },
    recommendation: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DecisionReport", decisionReportSchema);