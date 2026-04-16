const express = require("express");
const asyncHandler = require("../../utils/asyncHandler");
const controller = require("./sale.controller");

const router = express.Router();

router.get("/", asyncHandler(controller.getSales));
router.get("/:id", asyncHandler(controller.getSaleById));

module.exports = router;