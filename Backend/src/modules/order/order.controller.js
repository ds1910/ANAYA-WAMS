const mongoose = require("mongoose");

const Dealer = require("../../models/dealer.model");
const Order = require("../../models/order.model");
const Product = require("../../models/product.model");
const { upsertInvoiceFromApprovedOrder } = require("../invoice/invoice.controller");

const ORDER_STATUSES = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  CANCELLED: "CANCELLED",
};

const ORDER_POPULATE = [{ path: "dealer", select: "name dealerCode email phone role isActive" }];

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const toNonNegativeNumber = (value, fieldName) => {
  const parsed = Number(value ?? 0);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw createHttpError(`${fieldName} must be a non-negative number`, 400);
  }

  return parsed;
};

const normalizeOrderReference = (value) => String(value || "").trim().toUpperCase();

const buildOrderReference = () => {
  const suffix = Math.floor(Math.random() * 900000) + 100000;
  return `ORD-${Date.now()}-${suffix}`;
};

const normalizeDateValue = (value, fieldName) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw createHttpError(`${fieldName} must be a valid date`, 400);
  }

  return parsed;
};

const normalizeItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw createHttpError("At least one item is required", 400);
  }

  return items.map((item, index) => {
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw createHttpError(`items[${index}].quantity must be an integer greater than 0`, 400);
    }

    const unitPrice = toNonNegativeNumber(item.unitPrice, `items[${index}].unitPrice`);
    const requiredDate = normalizeDateValue(item.requiredDate, `items[${index}].requiredDate`);
    const expectedDate = normalizeDateValue(item.expectedDate, `items[${index}].expectedDate`);

    if (expectedDate < requiredDate) {
      throw createHttpError(`items[${index}] expectedDate must be on or after requiredDate`, 400);
    }

    const sku = String(item.sku || "").trim().toUpperCase();
    const productName = String(item.productName || "").trim();

    if (!sku || !productName) {
      throw createHttpError(`items[${index}] sku and productName are required`, 400);
    }

    return {
      sku,
      productName,
      brand: String(item.brand || "").trim(),
      segment: String(item.segment || "").trim(),
      fuelType: String(item.fuelType || "").trim(),
      transmission: String(item.transmission || "").trim(),
      engine: String(item.engine || "").trim(),
      mileage: String(item.mileage || "").trim(),
      seating: Number.isFinite(Number(item.seating)) ? Number(item.seating) : undefined,
      quantity,
      requiredDate,
      expectedDate,
      unitPrice,
      lineTotal: quantity * unitPrice,
      note: String(item.note || "").trim(),
    };
  });
};

const normalizeDealerDetails = (input, dealer) => {
  const details = input || {};

  const normalized = {
    dealerName: String(details.dealerName || dealer.name || "").trim(),
    dealerCode: String(details.dealerCode || dealer.dealerCode || "").trim().toUpperCase(),
    contactPerson: String(details.contactPerson || "").trim(),
    phone: String(details.phone || dealer.phone || "").trim(),
    email: String(details.email || dealer.email || "").trim().toLowerCase(),
    gstNumber: String(details.gstNumber || "").trim(),
    deliveryAddress: String(details.deliveryAddress || "").trim(),
  };

  const requiredFields = [
    ["dealerName", "dealerDetails.dealerName"],
    ["dealerCode", "dealerDetails.dealerCode"],
    ["contactPerson", "dealerDetails.contactPerson"],
    ["phone", "dealerDetails.phone"],
    ["email", "dealerDetails.email"],
    ["gstNumber", "dealerDetails.gstNumber"],
    ["deliveryAddress", "dealerDetails.deliveryAddress"],
  ];

  requiredFields.forEach(([field, label]) => {
    if (!normalized[field]) {
      throw createHttpError(`${label} is required`, 400);
    }
  });

  if (normalized.dealerCode !== String(dealer.dealerCode).toUpperCase()) {
    throw createHttpError("dealerDetails.dealerCode must match the authenticated dealer account", 400);
  }

  return normalized;
};

const normalizeMarketSnapshot = (input) => {
  const snapshot = input || {};
  const normalized = {
    sortBy: String(snapshot.sortBy || "").trim(),
    segmentFilter: String(snapshot.segmentFilter || "").trim(),
  };

  if (snapshot.catalogLastUpdatedAt) {
    normalized.catalogLastUpdatedAt = normalizeDateValue(
      snapshot.catalogLastUpdatedAt,
      "marketSnapshot.catalogLastUpdatedAt"
    );
  }

  return normalized;
};

const normalizeSku = (value) => String(value || "").trim().toUpperCase();

const buildOrderProductRequests = (items) => {
  const requestedBySku = new Map();

  for (const item of items || []) {
    const sku = normalizeSku(item && item.sku);
    const quantity = Number(item && item.quantity);

    if (!sku || !Number.isFinite(quantity) || quantity <= 0) {
      continue;
    }

    const existing = requestedBySku.get(sku) || {
      sku,
      productName: String((item && item.productName) || sku).trim(),
      quantity: 0,
    };

    existing.quantity += quantity;
    requestedBySku.set(sku, existing);
  }

  return Array.from(requestedBySku.values());
};

const rollbackProductStockAdjustments = async (adjustments) => {
  for (const adjustment of adjustments || []) {
    await Product.findByIdAndUpdate(adjustment.productId, {
      $inc: { stockQty: adjustment.quantity },
    });
  }
};

const reserveProductStockForOrderApproval = async (order) => {
  const productRequests = buildOrderProductRequests(order.items);

  if (productRequests.length === 0) {
    return {
      updatedProducts: 0,
      totalUnitsDeducted: 0,
      adjustments: [],
    };
  }

  const requestedSkus = productRequests.map((item) => item.sku);
  const products = await Product.find({ sku: { $in: requestedSkus } }).select("_id sku name stockQty");
  const productsBySku = new Map(products.map((product) => [normalizeSku(product.sku), product]));

  const missingSkus = productRequests
    .filter((item) => !productsBySku.has(item.sku))
    .map((item) => item.sku);

  if (missingSkus.length > 0) {
    return Promise.reject(
      createHttpError(`Order contains unknown SKU(s): ${missingSkus.join(", ")}. Sync product catalog and retry.`, 409)
    );
  }

  const insufficientStockRows = productRequests
    .map((request) => {
      const product = productsBySku.get(request.sku);
      const availableQty = Number((product && product.stockQty) || 0);

      if (availableQty >= request.quantity) {
        return null;
      }

      return {
        sku: request.sku,
        productName: product && product.name,
        requiredQty: request.quantity,
        availableQty,
      };
    })
    .filter(Boolean);

  if (insufficientStockRows.length > 0) {
    const shortageSummary = insufficientStockRows
      .map(
        (item) =>
          `${item.productName || item.sku} (${item.sku}): required ${item.requiredQty}, available ${item.availableQty}`
      )
      .join("; ");

    return Promise.reject(createHttpError(`Insufficient product stock for approval. ${shortageSummary}`, 409));
  }

  const adjustments = [];

  for (const request of productRequests) {
    const updatedProduct = await Product.findOneAndUpdate(
      {
        sku: request.sku,
        stockQty: { $gte: request.quantity },
      },
      {
        $inc: { stockQty: -request.quantity },
      },
      {
        new: true,
        select: "_id sku stockQty",
      }
    );

    if (!updatedProduct) {
      await rollbackProductStockAdjustments(adjustments);
      return Promise.reject(
        createHttpError("Product stock changed during approval. Refresh orders and retry.", 409)
      );
    }

    adjustments.push({
      productId: updatedProduct._id,
      quantity: request.quantity,
    });
  }

  return {
    updatedProducts: productRequests.length,
    totalUnitsDeducted: productRequests.reduce((sum, item) => sum + item.quantity, 0),
    adjustments,
  };
};

const syncDealerOrderStatus = async (order) => {
  const now = new Date();

  const updated = await Dealer.updateOne(
    {
      _id: order.dealer,
      "orderHistory.order": order._id,
    },
    {
      $set: {
        "orderHistory.$.status": order.status,
        "orderHistory.$.updatedAt": now,
      },
    }
  );

  if (updated.matchedCount > 0) {
    return;
  }

  await Dealer.findByIdAndUpdate(order.dealer, {
    $push: {
      orderHistory: {
        order: order._id,
        orderReference: order.orderReference,
        status: order.status,
        placedAt: order.placedAt || order.createdAt,
        updatedAt: now,
      },
    },
  });
};

const createOrder = async (req, res, next) => {
  const dealerId = req.auth && req.auth.id;

  if (!mongoose.Types.ObjectId.isValid(dealerId)) {
    return next(createHttpError("Invalid authenticated dealer id", 401));
  }

  const dealer = await Dealer.findById(dealerId).select("name dealerCode email phone isActive");

  if (!dealer) {
    return next(createHttpError("Dealer not found", 404));
  }

  if (!dealer.isActive) {
    return next(createHttpError("Dealer account is inactive", 403));
  }

  try {
    const items = normalizeItems(req.body.items);
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const tax = toNonNegativeNumber(req.body.totals && req.body.totals.tax, "totals.tax");
    const deliveryHandling = toNonNegativeNumber(
      req.body.totals && req.body.totals.deliveryHandling,
      "totals.deliveryHandling"
    );

    const orderReferenceInput = normalizeOrderReference(req.body.orderReference);
    const orderReference = orderReferenceInput || buildOrderReference();

    const order = await Order.create({
      productType: String(req.body.productType || "FINISHED_CAR").trim().toUpperCase(),
      orderReference,
      dealer: dealer._id,
      dealerDetails: normalizeDealerDetails(req.body.dealerDetails, dealer),
      items,
      totals: {
        subtotal,
        tax,
        deliveryHandling,
        grandTotal: subtotal + tax + deliveryHandling,
      },
      marketSnapshot: normalizeMarketSnapshot(req.body.marketSnapshot),
      orderNote: String(req.body.orderNote || "").trim(),
      placedAt: req.body.placedAt ? normalizeDateValue(req.body.placedAt, "placedAt") : new Date(),
      status: ORDER_STATUSES.PENDING,
    });

    await Dealer.findByIdAndUpdate(dealer._id, {
      $push: {
        orderHistory: {
          order: order._id,
          orderReference: order.orderReference,
          status: order.status,
          placedAt: order.placedAt,
          updatedAt: order.updatedAt,
        },
      },
    });

    const data = await Order.findById(order._id).populate(ORDER_POPULATE);

    return res.status(201).json({
      success: true,
      message: "Order placed successfully",
      data,
    });
  } catch (error) {
    if (error && error.code === 11000 && error.keyPattern && error.keyPattern.orderReference) {
      return next(createHttpError("Order reference already exists. Please retry.", 409));
    }

    return next(error);
  }
};

const getMyOrders = async (req, res) => {
  const dealerId = req.auth.id;
  const requestedStatus = String(req.query.status || "").trim().toUpperCase();

  const filter = { dealer: dealerId };
  if (requestedStatus && Object.values(ORDER_STATUSES).includes(requestedStatus)) {
    filter.status = requestedStatus;
  }

  const data = await Order.find(filter).sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const getOrders = async (req, res) => {
  const requestedStatus = String(req.query.status || "").trim().toUpperCase();

  const filter = {};
  if (requestedStatus && Object.values(ORDER_STATUSES).includes(requestedStatus)) {
    filter.status = requestedStatus;
  }

  const data = await Order.find(filter).populate(ORDER_POPULATE).sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const getPendingOrders = async (req, res) => {
  const data = await Order.find({ status: ORDER_STATUSES.PENDING })
    .populate(ORDER_POPULATE)
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const getOrderById = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(createHttpError("Invalid id format", 400));
  }

  const data = await Order.findById(id).populate(ORDER_POPULATE);

  if (!data) {
    return next(createHttpError("Resource not found", 404));
  }

  const isAdmin = req.auth.role === "admin";
  const isOwnerDealer = req.auth.role === "dealer" && String(data.dealer._id || data.dealer) === String(req.auth.id);

  if (!isAdmin && !isOwnerDealer) {
    return next(createHttpError("Forbidden: you can only view your own order", 403));
  }

  return res.status(200).json({ success: true, data });
};

const updateOrderStatus = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(createHttpError("Invalid id format", 400));
  }

  const status = String(req.body.status || "").trim().toUpperCase();

  if (![ORDER_STATUSES.APPROVED, ORDER_STATUSES.REJECTED].includes(status)) {
    return next(createHttpError("Status must be APPROVED or REJECTED", 400));
  }

  const adminRemark = String(req.body.adminRemark || "").trim();

  if (status === ORDER_STATUSES.REJECTED && !adminRemark) {
    return next(createHttpError("Please add a rejection remark before rejecting this order", 400));
  }

  const order = await Order.findById(id);

  if (!order) {
    return next(createHttpError("Resource not found", 404));
  }

  if (order.status !== ORDER_STATUSES.PENDING) {
    return next(createHttpError("Only pending orders can be approved or rejected", 409));
  }

  let stockSync = {
    updatedProducts: 0,
    totalUnitsDeducted: 0,
  };
  let appliedStockAdjustments = [];
  let isOrderSaved = false;
  let isInvoiceGenerated = false;
  let generatedInvoice = null;

  try {
    if (status === ORDER_STATUSES.APPROVED) {
      const stockReservation = await reserveProductStockForOrderApproval(order);
      stockSync = {
        updatedProducts: stockReservation.updatedProducts,
        totalUnitsDeducted: stockReservation.totalUnitsDeducted,
      };
      appliedStockAdjustments = stockReservation.adjustments;
    }

    order.status = status;
    order.adminAction = {
      reviewedBy: {
        userId: req.auth.id,
        role: req.auth.role,
      },
      reviewedAt: new Date(),
      adminRemark,
    };

    await order.save();
    isOrderSaved = true;

    if (status === ORDER_STATUSES.APPROVED) {
      generatedInvoice = await upsertInvoiceFromApprovedOrder(order, req.auth, {
        note: adminRemark,
      });
      isInvoiceGenerated = true;
    }

    await syncDealerOrderStatus(order);

    const data = await Order.findById(order._id).populate(ORDER_POPULATE);
    const message =
      status === ORDER_STATUSES.REJECTED
        ? "Order rejected successfully. Rejection remark saved."
        : `Order approved successfully. Product stock synced for ${stockSync.totalUnitsDeducted} unit(s) and invoice ${
            generatedInvoice.invoiceNumber
          } sent to dealer.`;

    return res.status(200).json({
      success: true,
      message,
      data,
      stockSync,
      invoice: generatedInvoice,
    });
  } catch (error) {
    if (
      status === ORDER_STATUSES.APPROVED &&
      isOrderSaved &&
      !isInvoiceGenerated &&
      appliedStockAdjustments.length > 0
    ) {
      try {
        order.status = ORDER_STATUSES.PENDING;
        order.adminAction = {};
        await order.save();
        await syncDealerOrderStatus(order);
        await rollbackProductStockAdjustments(appliedStockAdjustments);
      } catch (rollbackError) {
        console.error("Failed to rollback order after invoice generation failure:", rollbackError.message);
      }
    } else if (!isOrderSaved && appliedStockAdjustments.length > 0) {
      try {
        await rollbackProductStockAdjustments(appliedStockAdjustments);
      } catch (rollbackError) {
        console.error("Failed to rollback product stock adjustments:", rollbackError.message);
      }
    }

    return next(error);
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  getOrders,
  getPendingOrders,
  getOrderById,
  updateOrderStatus,
};
