const mongoose = require("mongoose");

const Quotation = require("../../models/quotation.model");
const Product = require("../../models/product.model");
const RawMaterial = require("../../models/rawMaterial.model");
const Sale = require("../../models/sale.model");
const DecisionReport = require("../../models/decisionReport.model");

const buildSaleNumber = (quotationNumber) => `SALE-${quotationNumber}`;

const getSalesSummary = async () => {
  const allSales = await Sale.find().select("totalAmount soldAt");
  const now = Date.now();
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

  let totalRevenue = 0;
  let last30DaysRevenue = 0;
  let last30DaysApprovedOrders = 0;

  for (const sale of allSales) {
    totalRevenue += Number(sale.totalAmount || 0);
    const soldAtTime = new Date(sale.soldAt).getTime();

    if (now - soldAtTime <= THIRTY_DAYS) {
      last30DaysApprovedOrders += 1;
      last30DaysRevenue += Number(sale.totalAmount || 0);
    }
  }

  return {
    totalApprovedOrders: allSales.length,
    totalRevenue,
    last30DaysApprovedOrders,
    last30DaysRevenue,
  };
};

const getInventorySnapshot = async (quotation) => {
  const lowStockItems = [];
  let productItemCount = 0;
  let rawMaterialItemCount = 0;

  for (const item of quotation.items) {
    if (item.itemType === "PRODUCT" && item.product) {
      productItemCount += 1;
      const productDoc = await Product.findById(item.product).select("name stockQty");

      if (productDoc) {
        const availableQty = Number(productDoc.stockQty || 0);
        const requestedQty = Number(item.quantity || 0);
        const shortageQty = Math.max(0, requestedQty - availableQty);

        if (shortageQty > 0) {
          lowStockItems.push({
            itemType: "PRODUCT",
            itemId: productDoc._id,
            itemName: productDoc.name,
            requestedQty,
            availableQty,
            shortageQty,
          });
        }
      }
    }

    if (item.itemType === "RAW_MATERIAL" && item.rawMaterial) {
      rawMaterialItemCount += 1;
      const rawMaterialDoc = await RawMaterial.findById(item.rawMaterial).select("name availableQty");

      if (rawMaterialDoc) {
        const availableQty = Number(rawMaterialDoc.availableQty || 0);
        const requestedQty = Number(item.quantity || 0);
        const shortageQty = Math.max(0, requestedQty - availableQty);

        if (shortageQty > 0) {
          lowStockItems.push({
            itemType: "RAW_MATERIAL",
            itemId: rawMaterialDoc._id,
            itemName: rawMaterialDoc.name,
            requestedQty,
            availableQty,
            shortageQty,
          });
        }
      }
    }
  }

  return {
    productItemCount,
    rawMaterialItemCount,
    lowStockItems,
  };
};

const buildRecommendation = (inventorySnapshot, salesSummary) => {
  if (inventorySnapshot.lowStockItems.length > 0) {
    return "Low stock detected. Replenish inventory for shortage items before processing similar orders.";
  }

  if (salesSummary.last30DaysApprovedOrders >= 10) {
    return "High recent demand. Increase safety stock for fast-moving items.";
  }

  return "Inventory and trend look stable for this approved order.";
};

const convertApprovedQuotationToSaleAndReport = async (quotationId, approvedBy = null) => {
  const quotation = await Quotation.findById(quotationId)
    .populate("dealer")
    .populate("supplier")
    .populate("items.product")
    .populate("items.rawMaterial");

  if (!quotation) {
    throw new Error("Quotation not found for conversion");
  }

  if (quotation.status !== "ACCEPTED") {
    throw new Error("Only ACCEPTED quotation can be converted to sale");
  }

  let sale = await Sale.findOne({ sourceQuotation: quotation._id });

  if (!sale) {
    sale = await Sale.create({
      sourceQuotation: quotation._id,
      saleNumber: buildSaleNumber(quotation.quotationNumber),
      dealer: quotation.dealer,
      supplier: quotation.supplier,
      items: quotation.items,
      subtotal: quotation.subtotal,
      taxAmount: quotation.taxAmount,
      discountAmount: quotation.discountAmount,
      totalAmount: quotation.totalAmount,
      approvedBy: approvedBy
        ? {
            userId: approvedBy.id,
            role: approvedBy.role,
          }
        : undefined,
    });
  }

  const inventorySnapshot = await getInventorySnapshot(quotation);
  const salesSummary = await getSalesSummary();
  const recommendation = buildRecommendation(inventorySnapshot, salesSummary);

  const report = await DecisionReport.findOneAndUpdate(
    { quotation: quotation._id },
    {
      quotation: quotation._id,
      sale: sale._id,
      generatedFor: "ADMIN",
      inventorySnapshot,
      salesSummary,
      recommendation,
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  return { sale, report };
};

const getSales = async (req, res) => {
  const data = await Sale.find()
    .populate("sourceQuotation")
    .populate("dealer")
    .populate("supplier")
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: data.length, data });
};

const getSaleById = async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid id format");
    error.statusCode = 400;
    return next(error);
  }

  const data = await Sale.findById(id)
    .populate("sourceQuotation")
    .populate("dealer")
    .populate("supplier");

  if (!data) {
    const error = new Error("Resource not found");
    error.statusCode = 404;
    return next(error);
  }

  res.status(200).json({ success: true, data });
};

module.exports = {
  convertApprovedQuotationToSaleAndReport,
  getSales,
  getSaleById,
};