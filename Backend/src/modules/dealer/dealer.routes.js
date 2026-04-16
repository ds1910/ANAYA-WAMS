const express = require("express");
const asyncHandler = require("../../utils/asyncHandler");
const { authenticate, authorize, authorizeSelfOrAdmin } = require("../../middlewares/auth.middleware");
const controller = require("./dealer.controller");

const router = express.Router();

// CRUD routes for Dealer entity.
router.post("/", authenticate, authorize("admin"), asyncHandler(controller.createDealer));
router.get("/", authenticate, authorize("admin"), asyncHandler(controller.getDealers));
router.get("/:id", authenticate, authorizeSelfOrAdmin("id"), asyncHandler(controller.getDealerById));
router.patch("/:id", authenticate, authorize("admin"), asyncHandler(controller.updateDealerById));
router.delete("/:id", authenticate, authorize("admin"), asyncHandler(controller.deleteDealerById));

module.exports = router;