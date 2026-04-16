const Quotation = require("../../models/quotation.model");
const mongoose = require("mongoose");
const { orderEvents } = require("../../events/order.events");
const { convertApprovedQuotationToSaleAndReport } = require("../sale/sale.controller");

const QUOTATION_POPULATE = [
  { path: "dealer" },
  { path: "supplier" },
  { path: "items.product" },
  { path: "items.rawMaterial" },
];

const buildCalculatedQuotationPayload = (body) => {
  const items = Array.isArray(body.items) ? body.items : [];

  // Auto-calculate line totals so API clients can send simpler payloads.
  const normalizedItems = items.map((item) => {
    const quantity = Number(item.quantity || 0);
    const unitPrice = Number(item.unitPrice || 0);

    return {
      ...item,
      lineTotal: quantity * unitPrice,
    };
  });

  const subtotal = normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const taxAmount = Number(body.taxAmount || 0);
  const discountAmount = Number(body.discountAmount || 0);
  const totalAmount = subtotal + taxAmount - discountAmount;

  return {
    ...body,
    items: normalizedItems,
    subtotal,
    taxAmount,
    discountAmount,
    totalAmount,
  };
};

const createQuotation = async (req, res) => {
  const payload = buildCalculatedQuotationPayload(req.body);
  const data = await Quotation.create(payload);
  res.status(201).json({ success: true, data });
};

const getQuotations = async (req, res) => {
  const data = await Quotation.find()
    .populate(QUOTATION_POPULATE)
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const getQuotationById = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await Quotation.findById(id).populate(QUOTATION_POPULATE);

  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, data });
};

const updateQuotationById = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const existing = await Quotation.findById(id);

  if (!existing) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  const payload = buildCalculatedQuotationPayload(req.body);
  const data = await Quotation.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  });

  // Trigger decision support processing only when order moves to ACCEPTED.
  if (existing.status !== "ACCEPTED" && data.status === "ACCEPTED") {
    orderEvents.emit("quotation.approved", {
      quotationId: data._id,
      approvedBy: req.user || null,
    });
  }

  res.status(200).json({ success: true, data });
};

const deleteQuotationById = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const deleted = await Quotation.findByIdAndDelete(id);

  if (!deleted) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, message: "Deleted successfully" });
};

const generateDecisionReportByQuotationId = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const { report, sale } = await convertApprovedQuotationToSaleAndReport(id, req.user || null);

  res.status(200).json({
    success: true,
    message: "Decision report and sale generated successfully",
    data: {
      report,
      sale,
    },
  });
};

module.exports = {
  createQuotation,
  getQuotations,
  getQuotationById,
  updateQuotationById,
  deleteQuotationById,
  generateDecisionReportByQuotationId,
};