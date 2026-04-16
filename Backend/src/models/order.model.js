const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    brand: {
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
    mileage: {
      type: String,
      trim: true,
    },
    seating: {
      type: Number,
      min: 1,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    requiredDate: {
      type: Date,
      required: true,
    },
    expectedDate: {
      type: Date,
      required: true,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    lineTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    note: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    productType: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      default: "FINISHED_CAR",
    },
    orderReference: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    dealer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Dealer",
      required: true,
      index: true,
    },
    dealerDetails: {
      dealerName: {
        type: String,
        required: true,
        trim: true,
      },
      dealerCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
      },
      contactPerson: {
        type: String,
        required: true,
        trim: true,
      },
      phone: {
        type: String,
        required: true,
        trim: true,
      },
      email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
      },
      gstNumber: {
        type: String,
        required: true,
        trim: true,
      },
      deliveryAddress: {
        type: String,
        required: true,
        trim: true,
      },
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: "At least one order item is required",
      },
    },
    totals: {
      subtotal: {
        type: Number,
        required: true,
        min: 0,
      },
      tax: {
        type: Number,
        default: 0,
        min: 0,
      },
      deliveryHandling: {
        type: Number,
        default: 0,
        min: 0,
      },
      grandTotal: {
        type: Number,
        required: true,
        min: 0,
      },
    },
    marketSnapshot: {
      sortBy: {
        type: String,
        trim: true,
      },
      segmentFilter: {
        type: String,
        trim: true,
      },
      catalogLastUpdatedAt: {
        type: Date,
      },
    },
    orderNote: {
      type: String,
      trim: true,
    },
    placedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "CANCELLED"],
      default: "PENDING",
      index: true,
    },
    adminAction: {
      reviewedBy: {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
        },
        role: {
          type: String,
        },
      },
      reviewedAt: {
        type: Date,
      },
      adminRemark: {
        type: String,
        trim: true,
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
