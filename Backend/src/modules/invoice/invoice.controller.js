const mongoose = require("mongoose");

const Invoice = require("../../models/invoice.model");

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeSku = (value) => String(value || "").trim().toUpperCase();

const buildInvoiceNumber = (orderReference, orderId) => {
  const normalizedReference = String(orderReference || "").trim().toUpperCase();
  if (normalizedReference) {
    return `INV-${normalizedReference}`;
  }

  return `INV-${String(orderId || "").trim().toUpperCase()}`;
};

const buildDealerSnapshot = (order) => {
  const details = order && order.dealerDetails ? order.dealerDetails : {};

  return {
    dealerName: String(details.dealerName || "Unknown Dealer").trim(),
    dealerCode: String(details.dealerCode || "N/A").trim().toUpperCase(),
    contactPerson: String(details.contactPerson || "").trim(),
    phone: String(details.phone || "").trim(),
    email: String(details.email || "").trim().toLowerCase(),
    gstNumber: String(details.gstNumber || "").trim(),
    deliveryAddress: String(details.deliveryAddress || "").trim(),
  };
};

const buildInvoiceItems = (order) => {
  const orderItems = Array.isArray(order && order.items) ? order.items : [];

  return orderItems
    .filter((item) => normalizeSku(item && item.sku) && toNumber(item && item.quantity) > 0)
    .map((item) => {
      const quantity = Math.max(1, Math.floor(toNumber(item.quantity)));
      const unitPrice = toNumber(item.unitPrice);
      const computedLineTotal = quantity * unitPrice;

      return {
        sku: normalizeSku(item.sku),
        productName: String(item.productName || item.sku || "Unknown Product").trim(),
        brand: String(item.brand || "").trim(),
        segment: String(item.segment || "").trim(),
        quantity,
        unitPrice,
        lineTotal: toNumber(item.lineTotal) > 0 ? toNumber(item.lineTotal) : computedLineTotal,
      };
    });
};

const buildInvoicePayloadFromOrder = (order, generatedBy = null, options = {}) => {
  const items = buildInvoiceItems(order);
  const dealerSnapshot = buildDealerSnapshot(order);

  const subtotal = toNumber(order && order.totals && order.totals.subtotal);
  const tax = toNumber(order && order.totals && order.totals.tax);
  const deliveryHandling = toNumber(order && order.totals && order.totals.deliveryHandling);
  const grandTotal = toNumber(order && order.totals && order.totals.grandTotal);

  return {
    invoiceNumber: buildInvoiceNumber(order.orderReference, order._id),
    order: order._id,
    orderReference: String(order.orderReference || "").trim().toUpperCase(),
    dealer: order.dealer,
    productType: String(order.productType || "FINISHED_CAR").trim().toUpperCase(),
    dealerSnapshot,
    items,
    totals: {
      subtotal,
      tax,
      deliveryHandling,
      grandTotal,
    },
    currency: "INR",
    paymentTerms: String(options.paymentTerms || "Net 7 days").trim(),
    status: "SENT",
    generatedBy: generatedBy
      ? {
          userId: generatedBy.id,
          role: generatedBy.role,
        }
      : undefined,
    generatedAt: new Date(),
    sentToDealerAt: new Date(),
    note: String(options.note || "").trim(),
  };
};

const upsertInvoiceFromApprovedOrder = async (order, generatedBy = null, options = {}) => {
  if (!order || !order._id) {
    throw createHttpError("Order details are required to generate invoice", 500);
  }

  const payload = buildInvoicePayloadFromOrder(order, generatedBy, options);

  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw createHttpError("Cannot generate invoice: order has no billable items", 409);
  }

  const invoice = await Invoice.findOneAndUpdate(
    { order: order._id },
    payload,
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  return invoice;
};

const canAccessInvoice = (invoice, auth) => {
  if (!invoice || !auth) {
    return false;
  }

  if (auth.role === "admin") {
    return true;
  }

  return auth.role === "dealer" && String(invoice.dealer) === String(auth.id);
};

const getInvoices = async (req, res) => {
  const filter = {};

  if (req.query.orderId && mongoose.Types.ObjectId.isValid(req.query.orderId)) {
    filter.order = req.query.orderId;
  }

  if (req.query.dealerId && mongoose.Types.ObjectId.isValid(req.query.dealerId)) {
    filter.dealer = req.query.dealerId;
  }

  const data = await Invoice.find(filter)
    .populate("order", "orderReference status placedAt")
    .populate("dealer", "name dealerCode email phone")
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const getMyInvoices = async (req, res) => {
  const data = await Invoice.find({ dealer: req.auth.id })
    .populate("order", "orderReference status placedAt")
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const getInvoiceById = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(createHttpError("Invalid id format", 400));
  }

  const data = await Invoice.findById(id)
    .populate("order", "orderReference status placedAt")
    .populate("dealer", "name dealerCode email phone");

  if (!data) {
    return next(createHttpError("Invoice not found", 404));
  }

  if (!canAccessInvoice(data, req.auth)) {
    return next(createHttpError("Forbidden: you cannot access this invoice", 403));
  }

  return res.status(200).json({ success: true, data });
};

const getInvoiceByOrderId = async (req, res, next) => {
  const { orderId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    return next(createHttpError("Invalid order id format", 400));
  }

  const data = await Invoice.findOne({ order: orderId })
    .populate("order", "orderReference status placedAt")
    .populate("dealer", "name dealerCode email phone");

  if (!data) {
    return next(createHttpError("Invoice not found for this order", 404));
  }

  if (!canAccessInvoice(data, req.auth)) {
    return next(createHttpError("Forbidden: you cannot access this invoice", 403));
  }

  return res.status(200).json({ success: true, data });
};

const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");

const formatCurrency = (value) => {
  const numeric = toNumber(value);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(numeric);
};

const formatDate = (value) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
};

const buildInvoiceHtml = (invoice) => {
  const items = Array.isArray(invoice.items) ? invoice.items : [];

  const itemRows = items
    .map(
      (item, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${escapeHtml(item.productName)}</td>
          <td>${escapeHtml(item.sku)}</td>
          <td>${escapeHtml(item.quantity)}</td>
          <td>${escapeHtml(formatCurrency(item.unitPrice))}</td>
          <td>${escapeHtml(formatCurrency(item.lineTotal))}</td>
        </tr>
      `
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(invoice.invoiceNumber)}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 24px; color: #1a1a1a; }
    .head { display: flex; justify-content: space-between; align-items: start; margin-bottom: 20px; }
    h1, h2 { margin: 0; }
    .meta { font-size: 13px; color: #444; line-height: 1.5; }
    .block { margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #d7d7d7; padding: 8px; font-size: 13px; }
    th { background: #f3f6fa; text-align: left; }
    .totals { margin-top: 14px; width: 360px; margin-left: auto; }
    .totals div { display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; }
    .grand { font-weight: 700; border-top: 1px solid #d7d7d7; margin-top: 6px; padding-top: 6px; }
    .note { margin-top: 12px; font-size: 13px; color: #444; }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <h1>ANAYA WAMS Invoice</h1>
      <div class="meta">Invoice Number: <strong>${escapeHtml(invoice.invoiceNumber)}</strong></div>
      <div class="meta">Issued At: <strong>${escapeHtml(formatDate(invoice.generatedAt || invoice.createdAt))}</strong></div>
      <div class="meta">Order Reference: <strong>${escapeHtml(invoice.orderReference)}</strong></div>
    </div>
    <div class="meta">
      <div><strong>Dealer</strong></div>
      <div>${escapeHtml(invoice.dealerSnapshot.dealerName)}</div>
      <div>${escapeHtml(invoice.dealerSnapshot.dealerCode)}</div>
      <div>${escapeHtml(invoice.dealerSnapshot.email || "")}</div>
      <div>${escapeHtml(invoice.dealerSnapshot.phone || "")}</div>
      <div>${escapeHtml(invoice.dealerSnapshot.deliveryAddress || "")}</div>
    </div>
  </div>

  <div class="block">
    <h2>Items</h2>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Product</th>
          <th>SKU</th>
          <th>Qty</th>
          <th>Unit Price</th>
          <th>Line Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
      </tbody>
    </table>
  </div>

  <div class="totals">
    <div><span>Subtotal</span><strong>${escapeHtml(formatCurrency(invoice.totals.subtotal))}</strong></div>
    <div><span>Tax</span><strong>${escapeHtml(formatCurrency(invoice.totals.tax))}</strong></div>
    <div><span>Delivery &amp; Handling</span><strong>${escapeHtml(formatCurrency(invoice.totals.deliveryHandling))}</strong></div>
    <div class="grand"><span>Grand Total</span><strong>${escapeHtml(formatCurrency(invoice.totals.grandTotal))}</strong></div>
  </div>

  <div class="note">
    <div><strong>Payment Terms:</strong> ${escapeHtml(invoice.paymentTerms || "Net 7 days")}</div>
    <div><strong>Status:</strong> ${escapeHtml(invoice.status)}</div>
    ${invoice.note ? `<div><strong>Note:</strong> ${escapeHtml(invoice.note)}</div>` : ""}
  </div>
</body>
</html>`;
};

const downloadInvoiceById = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(createHttpError("Invalid id format", 400));
  }

  const data = await Invoice.findById(id);

  if (!data) {
    return next(createHttpError("Invoice not found", 404));
  }

  if (!canAccessInvoice(data, req.auth)) {
    return next(createHttpError("Forbidden: you cannot download this invoice", 403));
  }

  const html = buildInvoiceHtml(data);
  const fileName = `${String(data.invoiceNumber || "invoice").toLowerCase()}.html`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename=\"${fileName}\"`);

  return res.status(200).send(html);
};

module.exports = {
  upsertInvoiceFromApprovedOrder,
  getInvoices,
  getMyInvoices,
  getInvoiceById,
  getInvoiceByOrderId,
  downloadInvoiceById,
};
