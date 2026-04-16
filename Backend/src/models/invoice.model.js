const mongoose = require("mongoose");

const invoiceItemSchema = new mongoose.Schema(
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
    quantity: {
      type: Number,
      required: true,
      min: 1,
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
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      unique: true,
      index: true,
    },
    orderReference: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    dealer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Dealer",
      required: true,
      index: true,
    },
    productType: {
      type: String,
      default: "FINISHED_CAR",
      uppercase: true,
      trim: true,
    },
    dealerSnapshot: {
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
        trim: true,
      },
      phone: {
        type: String,
        trim: true,
      },
      email: {
        type: String,
        lowercase: true,
        trim: true,
      },
      gstNumber: {
        type: String,
        trim: true,
      },
      deliveryAddress: {
        type: String,
        trim: true,
      },
    },
    items: {
      type: [invoiceItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: "At least one invoice item is required",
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
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      trim: true,
    },
    paymentTerms: {
      type: String,
      default: "Net 7 days",
      trim: true,
    },
    status: {
      type: String,
      enum: ["DRAFT", "SENT"],
      default: "SENT",
    },
    generatedBy: {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
      },
      role: {
        type: String,
      },
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
    sentToDealerAt: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Invoice", invoiceSchema);
