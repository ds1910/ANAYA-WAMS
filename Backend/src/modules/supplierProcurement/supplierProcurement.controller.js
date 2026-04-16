const mongoose = require("mongoose");

const Supplier = require("../../models/supplier.model");
const SupplierRequest = require("../../models/supplierRequest.model");
const SupplierQuotation = require("../../models/supplierQuotation.model");

const CURRENT_REQUEST_STATUSES = ["OPEN", "QUOTED"];
const PAST_REQUEST_STATUSES = ["APPROVED", "REJECTED", "CANCELLED"];

const REQUEST_POPULATE = [
  { path: "supplier", select: "name supplierCode email phone" },
  { path: "rawMaterial", select: "name materialCode unit stockQty" },
  {
    path: "latestQuotation",
    select:
      "quotationNumber status quotedQty unitPrice subtotal taxAmount discountAmount shippingAmount totalAmount currency deliveryLeadDays adminDecision createdAt updatedAt",
  },
];

const QUOTATION_POPULATE = [
  {
    path: "request",
    select:
      "requestNumber requestType itemName quantity unit requiredBy status notes supplier rawMaterial createdBy latestQuotation createdAt updatedAt",
    populate: [
      { path: "supplier", select: "name supplierCode email phone" },
      { path: "rawMaterial", select: "name materialCode unit stockQty" },
    ],
  },
  { path: "supplier", select: "name supplierCode email phone" },
  { path: "adminDecision.decidedBy", select: "name email" },
];

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toBoolean = (value) => {
  if (typeof value === "boolean") {
    return value;
  }

  const normalized = String(value || "")
    .trim()
    .toLowerCase();

  return normalized === "true" || normalized === "1" || normalized === "yes";
};

const buildRequestNumber = () => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `SRQ-${timestamp}-${random}`;
};

const buildQuotationNumber = () => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `SQT-${timestamp}-${random}`;
};

const normalizeStatusScope = (rawScope) => {
  const normalizedScope = String(rawScope || "").trim().toLowerCase();

  if (normalizedScope === "current") {
    return "current";
  }

  if (normalizedScope === "past") {
    return "past";
  }

  return "all";
};

const normalizeRequestStatus = (rawStatus) => {
  const normalized = String(rawStatus || "")
    .trim()
    .toUpperCase();

  if ([...CURRENT_REQUEST_STATUSES, ...PAST_REQUEST_STATUSES].includes(normalized)) {
    return normalized;
  }

  return "";
};

const normalizeQuotationStatus = (rawStatus) => {
  const normalized = String(rawStatus || "")
    .trim()
    .toUpperCase();

  if (["SUBMITTED", "APPROVED", "REJECTED"].includes(normalized)) {
    return normalized;
  }

  return "";
};

const buildRequestFilter = ({ scope, status, supplierId }) => {
  const filter = {};

  if (supplierId) {
    filter.supplier = supplierId;
  }

  const normalizedStatus = normalizeRequestStatus(status);
  if (normalizedStatus) {
    filter.status = normalizedStatus;
    return filter;
  }

  const normalizedScope = normalizeStatusScope(scope);
  if (normalizedScope === "current") {
    filter.status = { $in: CURRENT_REQUEST_STATUSES };
  } else if (normalizedScope === "past") {
    filter.status = { $in: PAST_REQUEST_STATUSES };
  }

  return filter;
};

const getPopulatedRequestById = (id) => SupplierRequest.findById(id).populate(REQUEST_POPULATE);

const getPopulatedQuotationById = (id) =>
  SupplierQuotation.findById(id).populate(QUOTATION_POPULATE);

const createSupplierRequest = async (req, res, next) => {
  const supplierInput = String(req.body.supplierId || req.body.supplier || "").trim();
  const sendToAll =
    toBoolean(req.body.sendToAll) ||
    String(req.body.supplierScope || "")
      .trim()
      .toUpperCase() === "ALL" ||
    supplierInput.toUpperCase() === "ALL";
  const rawMaterialId = String(req.body.rawMaterialId || req.body.rawMaterial || "").trim();
  const itemName = String(req.body.itemName || "").trim();
  const quantity = toNumber(req.body.quantity, Number.NaN);

  if (!sendToAll && (!supplierInput || !isValidObjectId(supplierInput))) {
    return next(createHttpError("Valid supplierId is required", 400));
  }

  if (rawMaterialId && !isValidObjectId(rawMaterialId)) {
    return next(createHttpError("Invalid rawMaterialId format", 400));
  }

  if (!itemName) {
    return next(createHttpError("itemName is required", 400));
  }

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return next(createHttpError("quantity must be greater than zero", 400));
  }

  const requestTemplate = {
    createdBy: req.auth.id,
    requestType: req.body.requestType,
    itemName,
    rawMaterial: rawMaterialId || undefined,
    quantity,
    unit: String(req.body.unit || "units").trim() || "units",
    requiredBy: req.body.requiredBy || undefined,
    notes: String(req.body.notes || "").trim() || undefined,
    status: "OPEN",
  };

  let targetSuppliers = [];

  if (sendToAll) {
    targetSuppliers = await Supplier.find({ isActive: { $ne: false } }).select("_id");

    if (targetSuppliers.length === 0) {
      return next(createHttpError("No active suppliers found to receive this request", 404));
    }
  } else {
    const supplier = await Supplier.findById(supplierInput).select("_id isActive");

    if (!supplier || supplier.isActive === false) {
      return next(createHttpError("Supplier not found or inactive", 404));
    }

    targetSuppliers = [supplier];
  }

  const createdRecords = await SupplierRequest.insertMany(
    targetSuppliers.map((supplier) => ({
      ...requestTemplate,
      requestNumber: buildRequestNumber(),
      supplier: supplier._id,
    }))
  );

  const recordIds = createdRecords.map((record) => record._id);
  const populatedRecords = await SupplierRequest.find({ _id: { $in: recordIds } })
    .populate(REQUEST_POPULATE)
    .sort({ createdAt: -1 });

  res.status(201).json({
    success: true,
    message: sendToAll
      ? `Supplier request sent to ${populatedRecords.length} suppliers successfully`
      : "Supplier request created successfully",
    count: populatedRecords.length,
    data: populatedRecords[0] || null,
    records: populatedRecords,
  });
};

const getSupplierRequestsForAdmin = async (req, res, next) => {
  const supplierId = String(req.query.supplierId || "").trim();

  if (supplierId && !isValidObjectId(supplierId)) {
    return next(createHttpError("Invalid supplierId format", 400));
  }

  const filter = buildRequestFilter({
    scope: req.query.scope,
    status: req.query.status,
    supplierId: supplierId || undefined,
  });

  const data = await SupplierRequest.find(filter)
    .populate(REQUEST_POPULATE)
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const getSupplierRequestsForSupplier = async (req, res) => {
  const filter = buildRequestFilter({
    scope: req.query.scope,
    status: req.query.status,
    supplierId: req.auth.id,
  });

  const data = await SupplierRequest.find(filter)
    .populate(REQUEST_POPULATE)
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const submitSupplierQuotation = async (req, res, next) => {
  const supplierId = req.auth.id;
  const requestId = String(req.body.requestId || "").trim();

  if (!requestId || !isValidObjectId(requestId)) {
    return next(createHttpError("Valid requestId is required", 400));
  }

  const requestRecord = await SupplierRequest.findById(requestId);
  if (!requestRecord) {
    return next(createHttpError("Supplier request not found", 404));
  }

  if (String(requestRecord.supplier) !== String(supplierId)) {
    return next(createHttpError("Forbidden: request is not assigned to this supplier", 403));
  }

  if (!["OPEN", "QUOTED"].includes(requestRecord.status)) {
    return next(createHttpError("Request is closed for new quotations", 409));
  }

  const existingQuotation = await SupplierQuotation.findOne({
    request: requestRecord._id,
    supplier: supplierId,
  });

  if (existingQuotation) {
    return next(createHttpError("Quotation already submitted for this request", 409));
  }

  const quotedQty = toNumber(req.body.quotedQty, requestRecord.quantity);
  const unitPrice = toNumber(req.body.unitPrice, Number.NaN);
  const taxAmount = toNumber(req.body.taxAmount, 0);
  const discountAmount = toNumber(req.body.discountAmount, 0);
  const shippingAmount = toNumber(req.body.shippingAmount, 0);

  if (!Number.isFinite(quotedQty) || quotedQty <= 0) {
    return next(createHttpError("quotedQty must be greater than zero", 400));
  }

  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    return next(createHttpError("unitPrice must be zero or greater", 400));
  }

  const subtotal = quotedQty * unitPrice;
  const totalAmount = Math.max(0, subtotal + taxAmount + shippingAmount - discountAmount);

  const quotation = await SupplierQuotation.create({
    quotationNumber: buildQuotationNumber(),
    request: requestRecord._id,
    supplier: supplierId,
    quotedQty,
    unitPrice,
    subtotal,
    taxAmount,
    discountAmount,
    shippingAmount,
    totalAmount,
    currency: req.body.currency,
    deliveryLeadDays: toNumber(req.body.deliveryLeadDays, 0),
    notes: String(req.body.notes || "").trim() || undefined,
    status: "SUBMITTED",
  });

  requestRecord.status = "QUOTED";
  requestRecord.latestQuotation = quotation._id;
  await requestRecord.save();

  const populated = await getPopulatedQuotationById(quotation._id);

  res.status(201).json({
    success: true,
    message: "Quotation submitted successfully",
    data: populated,
  });
};

const getSupplierQuotationsForAdmin = async (req, res, next) => {
  const supplierId = String(req.query.supplierId || "").trim();
  const requestId = String(req.query.requestId || "").trim();
  const status = normalizeQuotationStatus(req.query.status);

  if (supplierId && !isValidObjectId(supplierId)) {
    return next(createHttpError("Invalid supplierId format", 400));
  }

  if (requestId && !isValidObjectId(requestId)) {
    return next(createHttpError("Invalid requestId format", 400));
  }

  const filter = {};
  if (supplierId) {
    filter.supplier = supplierId;
  }
  if (requestId) {
    filter.request = requestId;
  }
  if (status) {
    filter.status = status;
  }

  const data = await SupplierQuotation.find(filter)
    .populate(QUOTATION_POPULATE)
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const getSupplierQuotationsForSupplier = async (req, res) => {
  const status = normalizeQuotationStatus(req.query.status);

  const filter = {
    supplier: req.auth.id,
  };

  if (status) {
    filter.status = status;
  }

  const data = await SupplierQuotation.find(filter)
    .populate(QUOTATION_POPULATE)
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const decideSupplierQuotation = async (req, res, next) => {
  const { id } = req.params;

  if (!isValidObjectId(id)) {
    return next(createHttpError("Invalid id format", 400));
  }

  const decision = String(req.body.decision || req.body.status || "")
    .trim()
    .toUpperCase();

  if (!["APPROVED", "REJECTED"].includes(decision)) {
    return next(createHttpError("decision must be APPROVED or REJECTED", 400));
  }

  const quotation = await SupplierQuotation.findById(id).populate("request");

  if (!quotation) {
    return next(createHttpError("Supplier quotation not found", 404));
  }

  if (quotation.status !== "SUBMITTED") {
    return next(createHttpError("Quotation has already been decided", 409));
  }

  quotation.status = decision;
  quotation.adminDecision = {
    remark: String(req.body.remark || "").trim() || undefined,
    decidedAt: new Date(),
    decidedBy: req.auth.id,
  };
  await quotation.save();

  if (quotation.request?._id) {
    await SupplierRequest.findByIdAndUpdate(quotation.request._id, {
      status: decision,
      latestQuotation: quotation._id,
    });
  }

  const populated = await getPopulatedQuotationById(quotation._id);

  res.status(200).json({
    success: true,
    message: `Quotation ${decision.toLowerCase()} successfully`,
    data: populated,
  });
};

module.exports = {
  createSupplierRequest,
  getSupplierRequestsForAdmin,
  getSupplierRequestsForSupplier,
  submitSupplierQuotation,
  getSupplierQuotationsForAdmin,
  getSupplierQuotationsForSupplier,
  decideSupplierQuotation,
};
