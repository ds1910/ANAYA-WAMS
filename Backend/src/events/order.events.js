const EventEmitter = require("events");
const { convertApprovedQuotationToSaleAndReport } = require("../modules/sale/sale.controller");

const orderEvents = new EventEmitter();

let isInitialized = false;

const initOrderEvents = () => {
  if (isInitialized) return;
  isInitialized = true;

  orderEvents.on("quotation.approved", async ({ quotationId, approvedBy }) => {
    try {
      await convertApprovedQuotationToSaleAndReport(quotationId, approvedBy);
    } catch (error) {
      console.error("Decision support event failed:", error.message);
    }
  });
};

module.exports = {
  orderEvents,
  initOrderEvents,
};