const express = require("express");

const asyncHandler = require("../../utils/asyncHandler");
const { authenticate } = require("../../middlewares/auth.middleware");
const controller = require("./auth.controller");

const router = express.Router();

router.post("/signup", asyncHandler(controller.signup));
router.post("/login", asyncHandler(controller.login));
router.post("/logout", asyncHandler(controller.logout));
router.get("/me", authenticate, asyncHandler(controller.me));

module.exports = router;
