const mongoose = require("mongoose");

const topItemSchema = new mongoose.Schema(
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
    totalQtySold: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const monthlyRevenueSchema = new mongoose.Schema(
  {
    month: {
      type: String,
      required: true,
    },
    revenue: {
      type: Number,
      required: true,
      min: 0,
    },
    orders: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const forecastReportSchema = new mongoose.Schema(
  {
    generatedBy: {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
      },
      role: {
        type: String,
      },
    },
    periodDays: {
      type: Number,
      default: 90,
      min: 7,
    },
    basedOnSalesCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    summary: {
      totalRevenue: {
        type: Number,
        default: 0,
        min: 0,
      },
      averageOrderValue: {
        type: Number,
        default: 0,
        min: 0,
      },
      dailyAverageRevenue: {
        type: Number,
        default: 0,
        min: 0,
      },
      forecastRevenueNext30Days: {
        type: Number,
        default: 0,
        min: 0,
      },
      expectedOrdersNext30Days: {
        type: Number,
        default: 0,
        min: 0,
      },
    },
    monthlyTrend: {
      type: [monthlyRevenueSchema],
      default: [],
    },
    topSellingItems: {
      type: [topItemSchema],
      default: [],
    },
    recommendation: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ForecastReport", forecastReportSchema);