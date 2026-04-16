const mongoose = require("mongoose");
const DecisionReport = require("../../models/decisionReport.model");
const Order = require("../../models/order.model");
const Product = require("../../models/product.model");
const RawMaterial = require("../../models/rawMaterial.model");

const ORDER_STATUSES = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
};

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const roundQty = (value) => Number(toNumber(value).toFixed(2));

const normalizeSku = (value) => String(value || "").trim().toUpperCase();

const isElectricFuelType = (value) => {
  const normalized = String(value || "").trim().toLowerCase();
  return normalized.includes("electric") || normalized.includes("ev");
};

const buildFeasibilityStatus = ({ productShortageUnits, rawMaterialShortageCount }) => {
  if (productShortageUnits <= 0) {
    return "Feasible";
  }

  if (rawMaterialShortageCount > 0) {
    return "Not Feasible";
  }

  return "Partially Feasible";
};

const buildRecommendation = ({ productShortageUnits, rawMaterialShortageCount }) => {
  if (productShortageUnits <= 0) {
    return "Current finished-car stock is sufficient for this order. Dispatch can proceed without manufacturing backfill.";
  }

  if (rawMaterialShortageCount > 0) {
    return "Raw material shortages were detected for manufacturing backfill. Replenish missing materials before approving full fulfillment.";
  }

  return "Finished-car stock is short, but required raw materials are available to manufacture the remaining units.";
};

const getSalesSummary = async () => {
  const allOrders = await Order.find().select("status totals.grandTotal updatedAt");

  let pendingOrderCount = 0;
  let approvedOrderCount = 0;
  let rejectedOrderCount = 0;
  let totalPendingValue = 0;
  let lastUpdatedAt = 0;

  for (const order of allOrders) {
    const status = String(order.status || "").trim().toUpperCase();

    if (status === ORDER_STATUSES.PENDING) {
      pendingOrderCount += 1;
      totalPendingValue += toNumber(order?.totals?.grandTotal);
    }

    if (status === ORDER_STATUSES.APPROVED) {
      approvedOrderCount += 1;
    }

    if (status === ORDER_STATUSES.REJECTED) {
      rejectedOrderCount += 1;
    }

    const updatedAtTime = new Date(order.updatedAt || order.createdAt || Date.now()).getTime();
    if (Number.isFinite(updatedAtTime) && updatedAtTime > lastUpdatedAt) {
      lastUpdatedAt = updatedAtTime;
    }
  }

  return {
    pendingOrderCount,
    approvedOrderCount,
    rejectedOrderCount,
    totalPendingValue: roundQty(totalPendingValue),
    lastUpdatedAt: new Date(lastUpdatedAt || Date.now()).toISOString(),
  };
};

const getFeasibilityReportByOrder = async (req, res, next) => {
  const orderId = String(req.query.orderId || req.params.orderId || "").trim();

  if (!orderId) {
    return next(createHttpError("orderId query parameter is required", 400));
  }

  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    return next(createHttpError("Invalid orderId format", 400));
  }

  const order = await Order.findById(orderId).select(
    "orderReference dealerDetails items totals status placedAt createdAt updatedAt"
  );

  if (!order) {
    return next(createHttpError("Order not found", 404));
  }

  const requestedBySku = new Map();

  for (const item of order.items || []) {
    const sku = normalizeSku(item?.sku);
    const quantity = toNumber(item?.quantity);

    if (!sku || quantity <= 0) {
      continue;
    }

    const existing = requestedBySku.get(sku) || {
      sku,
      productName: String(item?.productName || sku).trim(),
      fuelType: String(item?.fuelType || "").trim(),
      unit: "pcs",
      requestedQty: 0,
    };

    existing.requestedQty += quantity;
    requestedBySku.set(sku, existing);
  }

  const skuList = Array.from(requestedBySku.keys());
  const products = await Product.find({ sku: { $in: skuList } }).select(
    "sku name stockQty fuelType unit materialRequirements"
  );
  const productsBySku = new Map(products.map((product) => [normalizeSku(product.sku), product]));

  const stockAndMaterialItems = [];
  const lowStockItems = [];
  const rawMaterialDemandById = new Map();
  const unmappedMaterialShortages = [];
  let productShortageUnits = 0;
  let evShortageUnits = 0;

  for (const [sku, item] of requestedBySku.entries()) {
    const product = productsBySku.get(sku);
    const requestedQty = roundQty(item.requestedQty);
    const availableQty = roundQty(product ? product.stockQty : 0);
    const shortageQty = roundQty(Math.max(0, requestedQty - availableQty));
    const unit = String(product?.unit || item?.unit || "pcs").trim() || "pcs";
    const itemName = String(product?.name || item?.productName || sku).trim() || sku;
    const fuelType = String(product?.fuelType || item?.fuelType || "").trim();

    const stockItem = {
      itemType: "PRODUCT",
      itemId: product?._id || sku,
      itemCode: sku,
      itemName,
      requiredQty: requestedQty,
      availableQty,
      shortageQty,
      unit,
      status: shortageQty > 0 ? "Shortage" : "Covered",
    };

    stockAndMaterialItems.push(stockItem);

    if (shortageQty > 0) {
      lowStockItems.push(stockItem);
      productShortageUnits += shortageQty;

      if (isElectricFuelType(fuelType)) {
        evShortageUnits += shortageQty;
      }

      const productRequirements = Array.isArray(product?.materialRequirements)
        ? product.materialRequirements
        : [];

      if (productRequirements.length === 0) {
        unmappedMaterialShortages.push({
          sku,
          itemName,
          shortageQty,
          unit,
        });
        continue;
      }

      for (const requirement of productRequirements) {
        const rawMaterialId = String(requirement?.rawMaterial || "").trim();
        if (!mongoose.Types.ObjectId.isValid(rawMaterialId)) {
          continue;
        }

        const perUnitQty = toNumber(requirement?.requiredQty);
        if (perUnitQty <= 0) {
          continue;
        }

        const requiredQty = roundQty(shortageQty * perUnitQty);
        if (requiredQty <= 0) {
          continue;
        }

        const existingDemand = rawMaterialDemandById.get(rawMaterialId) || {
          requiredQty: 0,
          unit: String(requirement?.unit || "").trim(),
        };

        existingDemand.requiredQty = roundQty(existingDemand.requiredQty + requiredQty);
        if (!existingDemand.unit) {
          existingDemand.unit = String(requirement?.unit || "").trim();
        }

        rawMaterialDemandById.set(rawMaterialId, existingDemand);
      }
    }
  }

  const rawMaterialIds = Array.from(rawMaterialDemandById.keys());
  const rawMaterials =
    rawMaterialIds.length > 0
      ? await RawMaterial.find({ _id: { $in: rawMaterialIds } }).select(
          "name materialCode availableQty unit isActive"
        )
      : [];
  const rawMaterialsById = new Map(rawMaterials.map((rawMaterial) => [String(rawMaterial._id), rawMaterial]));

  let rawMaterialShortageCount = 0;

  for (const [rawMaterialId, demand] of rawMaterialDemandById.entries()) {
    const rawMaterial = rawMaterialsById.get(rawMaterialId);
    const requiredQty = roundQty(demand.requiredQty);

    if (requiredQty <= 0) {
      continue;
    }

    const availableQty = roundQty(rawMaterial && rawMaterial.isActive !== false ? rawMaterial.availableQty : 0);
    const shortageQty = roundQty(Math.max(0, requiredQty - availableQty));

    const materialItem = {
      itemType: "RAW_MATERIAL",
      itemId: rawMaterial?._id || rawMaterialId,
      itemCode:
        String(rawMaterial?.materialCode || `MATERIAL-${rawMaterialId.slice(-6)}`).trim() || "N/A",
      itemName: String(rawMaterial?.name || "Mapped Raw Material").trim(),
      requiredQty,
      availableQty,
      shortageQty,
      unit: String(demand.unit || rawMaterial?.unit || "units").trim() || "units",
      status: shortageQty > 0 ? "Shortage" : "Covered",
    };

    stockAndMaterialItems.push(materialItem);

    if (shortageQty > 0) {
      lowStockItems.push(materialItem);
      rawMaterialShortageCount += 1;
    }
  }

  for (const item of unmappedMaterialShortages) {
    const materialItem = {
      itemType: "RAW_MATERIAL",
      itemId: `UNMAPPED-${item.sku}`,
      itemCode: `UNMAPPED-${item.sku}`,
      itemName: `Raw material mapping missing for ${item.itemName}`,
      requiredQty: roundQty(item.shortageQty),
      availableQty: 0,
      shortageQty: roundQty(item.shortageQty),
      unit: String(item.unit || "units").trim() || "units",
      status: "Shortage",
    };

    stockAndMaterialItems.push(materialItem);
    lowStockItems.push(materialItem);
    rawMaterialShortageCount += 1;
  }

  const salesSummary = await getSalesSummary();
  const feasibilityStatus = buildFeasibilityStatus({
    productShortageUnits,
    rawMaterialShortageCount,
  });

  const recommendation = buildRecommendation({
    productShortageUnits,
    rawMaterialShortageCount,
  });

  return res.status(200).json({
    success: true,
    data: {
      generatedFor: "ADMIN",
      generatedAt: new Date().toISOString(),
      orderId: order._id,
      orderReference: order.orderReference,
      dealerName: order?.dealerDetails?.dealerName || "Unknown dealer",
      dealerCode: order?.dealerDetails?.dealerCode || "N/A",
      feasibilityStatus,
      manufacturingPlan: {
        shortageUnits: roundQty(productShortageUnits),
        evShortageUnits: roundQty(evShortageUnits),
        rawMaterialShortageCount,
        canManufactureFromRawMaterials:
          productShortageUnits <= 0 || rawMaterialShortageCount === 0,
      },
      inventorySnapshot: {
        productItemCount: requestedBySku.size,
        rawMaterialItemCount: rawMaterials.length,
        lowStockItems,
        feasibilityItems: stockAndMaterialItems,
      },
      salesSummary,
      recommendation,
    },
  });
};

const getDecisionReports = async (req, res) => {
  const data = await DecisionReport.find()
    .populate("quotation")
    .populate("sale")
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const getDecisionReportById = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await DecisionReport.findById(id)
    .populate("quotation")
    .populate("sale");

  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, data });
};

module.exports = {
  getDecisionReports,
  getDecisionReportById,
  getFeasibilityReportByOrder,
};