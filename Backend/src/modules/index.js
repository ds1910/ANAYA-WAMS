const express = require("express");

const adminRoutes = require("./admin/admin.routes");
const dealerRoutes = require("./dealer/dealer.routes");
const supplierRoutes = require("./supplier/supplier.routes");
const productRoutes = require("./product/product.routes");
const rawMaterialRoutes = require("./rawMaterial/rawMaterial.routes");
const quotationRoutes = require("./quotation/quotation.routes");
const decisionReportRoutes = require("./decisionReport/decisionReport.routes");
const saleRoutes = require("./sale/sale.routes");
const forecastReportRoutes = require("./forecastReport/forecastReport.routes");
const invoiceRoutes = require("./invoice/invoice.routes");
const supplierProcurementRoutes = require("./supplierProcurement/supplierProcurement.routes");
const authRoutes = require("./auth/auth.routes");
const orderRoutes = require("./order/order.routes");

const router = express.Router();

router.use("/admins", adminRoutes);
router.use("/dealers", dealerRoutes);
router.use("/suppliers", supplierRoutes);
router.use("/products", productRoutes);
router.use("/raw-materials", rawMaterialRoutes);
router.use("/quotations", quotationRoutes);
router.use("/decision-reports", decisionReportRoutes);
router.use("/sales", saleRoutes);
router.use("/forecast-reports", forecastReportRoutes);
router.use("/invoices", invoiceRoutes);
router.use("/supplier-procurement", supplierProcurementRoutes);
router.use("/auth", authRoutes);
router.use("/orders", orderRoutes);

module.exports = router;