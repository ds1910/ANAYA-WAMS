const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const Admin = require("../../models/admin.model");
const Dealer = require("../../models/dealer.model");
const Supplier = require("../../models/supplier.model");
const { COOKIE_NAME } = require("../../middlewares/auth.middleware");

const JWT_SECRET = process.env.JWT_SECRET || "change-this-in-production";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";
const JWT_COOKIE_EXPIRES_MS = Number(process.env.JWT_COOKIE_EXPIRES_MS || 7 * 24 * 60 * 60 * 1000);

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeAuthRole = (role) => {
  const normalizedRole = String(role || "").trim().toLowerCase();
  if (normalizedRole === "admin" || normalizedRole === "dealer" || normalizedRole === "supplier") {
    return normalizedRole;
  }

  return null;
};

const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: JWT_COOKIE_EXPIRES_MS,
  path: "/",
});

const signAccessToken = (payload) => jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

const sanitizeAdmin = (adminDoc) => {
  const admin = adminDoc.toObject ? adminDoc.toObject() : adminDoc;
  return {
    id: admin._id,
    fullName: admin.fullName,
    email: admin.email,
    phone: admin.phone,
    role: "admin",
    adminRole: admin.role,
    isActive: admin.isActive,
    createdAt: admin.createdAt,
    updatedAt: admin.updatedAt,
  };
};

const sanitizeDealer = (dealerDoc) => {
  const dealer = dealerDoc.toObject ? dealerDoc.toObject() : dealerDoc;
  return {
    id: dealer._id,
    name: dealer.name,
    dealerCode: dealer.dealerCode,
    email: dealer.email,
    phone: dealer.phone,
    role: "dealer",
    dealerRole: dealer.role,
    address: dealer.address,
    isActive: dealer.isActive,
    createdAt: dealer.createdAt,
    updatedAt: dealer.updatedAt,
  };
};

const sanitizeSupplier = (supplierDoc) => {
  const supplier = supplierDoc.toObject ? supplierDoc.toObject() : supplierDoc;
  return {
    id: supplier._id,
    name: supplier.name,
    supplierCode: supplier.supplierCode,
    email: supplier.email,
    phone: supplier.phone,
    role: "supplier",
    supplierRole: supplier.role,
    address: supplier.address,
    suppliesRawMaterials: supplier.suppliesRawMaterials,
    isActive: supplier.isActive,
    createdAt: supplier.createdAt,
    updatedAt: supplier.updatedAt,
  };
};

const issueAuthCookie = (res, userId, role, modelRole) => {
  const token = signAccessToken({
    sub: String(userId),
    role,
    modelRole,
  });

  res.cookie(COOKIE_NAME, token, getCookieOptions());
};

const signup = async (req, res, next) => {
  const authRole = normalizeAuthRole(req.body.role);

  if (!authRole) {
    return next(createHttpError("Invalid role. Use role as 'admin', 'dealer' or 'supplier'", 400));
  }

  if (authRole === "admin") {
    const { fullName, email, password, phone } = req.body;

    if (!fullName || !email || !password) {
      return next(createHttpError("fullName, email and password are required for admin signup", 400));
    }

    const existingAdmin = await Admin.findOne({ email: String(email).toLowerCase() });
    if (existingAdmin) {
      return next(createHttpError("Admin with this email already exists", 409));
    }

    const admin = await Admin.create({
      fullName,
      email,
      phone, 
      passwordHash: password,
      role: "ADMIN",
    });

    issueAuthCookie(res, admin._id, "admin", admin.role);

    return res.status(201).json({
      success: true,
      message: "Admin signup successful",
      data: sanitizeAdmin(admin),
    });
  }

  if (authRole === "dealer") {
    const { name, dealerCode, email, password, phone, address } = req.body;

    if (!name || !dealerCode || !password) {
      return next(createHttpError("name, dealerCode and password are required for dealer signup", 400));
    }

    const existingDealerByCode = await Dealer.findOne({ dealerCode: String(dealerCode).toUpperCase() });
    if (existingDealerByCode) {
      return next(createHttpError("Dealer with this dealerCode already exists", 409));
    }

    if (email) {
      const existingDealerByEmail = await Dealer.findOne({ email: String(email).toLowerCase() });
      if (existingDealerByEmail) {
        return next(createHttpError("Dealer with this email already exists", 409));
      }
    }

    const dealer = await Dealer.create({
      name,
      dealerCode,
      email,
      phone,
      address,
      passwordHash: password,
      role: "DEALER",
    });

    issueAuthCookie(res, dealer._id, "dealer", dealer.role);

    return res.status(201).json({
      success: true,
      message: "Dealer signup successful",
      data: sanitizeDealer(dealer),
    });
  }

  const { name, supplierCode, email, password, phone, address } = req.body;

  if (!name || !supplierCode || !password) {
    return next(createHttpError("name, supplierCode and password are required for supplier signup", 400));
  }

  const existingSupplierByCode = await Supplier.findOne({
    supplierCode: String(supplierCode).toUpperCase(),
  });
  if (existingSupplierByCode) {
    return next(createHttpError("Supplier with this supplierCode already exists", 409));
  }

  if (email) {
    const existingSupplierByEmail = await Supplier.findOne({ email: String(email).toLowerCase() });
    if (existingSupplierByEmail) {
      return next(createHttpError("Supplier with this email already exists", 409));
    }
  }

  const supplier = await Supplier.create({
    name,
    supplierCode,
    email,
    phone,
    address,
    passwordHash: password,
    role: "SUPPLIER",
  });

  issueAuthCookie(res, supplier._id, "supplier", supplier.role);

  return res.status(201).json({
    success: true,
    message: "Supplier signup successful",
    data: sanitizeSupplier(supplier),
  });
};

const login = async (req, res, next) => {
  const authRole = normalizeAuthRole(req.body.role);
  const password = req.body.password;

  if (!authRole) {
    return next(createHttpError("Invalid role. Use role as 'admin', 'dealer' or 'supplier'", 400));
  }

  if (!password) {
    return next(createHttpError("password is required", 400));
  }

  if (authRole === "admin") {
    const { email } = req.body;

    if (!email) {
      return next(createHttpError("email is required for admin login", 400));
    }

    const admin = await Admin.findOne({ email: String(email).toLowerCase() });

    if (!admin || !admin.passwordHash) {
      return next(createHttpError("Invalid credentials", 401));
    }

    const isPasswordValid = await bcrypt.compare(password, admin.passwordHash);
    if (!isPasswordValid) {
      return next(createHttpError("Invalid credentials", 401));
    }

    if (!admin.isActive) {
      return next(createHttpError("Account is inactive", 403));
    }

    issueAuthCookie(res, admin._id, "admin", admin.role);

    return res.status(200).json({
      success: true,
      message: "Admin login successful",
      data: sanitizeAdmin(admin),
    });
  }

  if (authRole === "dealer") {
    const { email, dealerCode } = req.body;

    if (!email && !dealerCode) {
      return next(createHttpError("email or dealerCode is required for dealer login", 400));
    }

    const dealerQuery = email
      ? { email: String(email).toLowerCase() }
      : { dealerCode: String(dealerCode).toUpperCase() };

    const dealer = await Dealer.findOne(dealerQuery);

    if (!dealer || !dealer.passwordHash) {
      return next(createHttpError("Invalid credentials", 401));
    }

    const isPasswordValid = await bcrypt.compare(password, dealer.passwordHash);
    if (!isPasswordValid) {
      return next(createHttpError("Invalid credentials", 401));
    }

    if (!dealer.isActive) {
      return next(createHttpError("Account is inactive", 403));
    }

    issueAuthCookie(res, dealer._id, "dealer", dealer.role);

    return res.status(200).json({
      success: true,
      message: "Dealer login successful",
      data: sanitizeDealer(dealer),
    });
  }

  const { email, supplierCode } = req.body;

  if (!email && !supplierCode) {
    return next(createHttpError("email or supplierCode is required for supplier login", 400));
  }

  const supplierQuery = email
    ? { email: String(email).toLowerCase() }
    : { supplierCode: String(supplierCode).toUpperCase() };

  const supplier = await Supplier.findOne(supplierQuery);

  if (!supplier || !supplier.passwordHash) {
    return next(createHttpError("Invalid credentials", 401));
  }

  const isPasswordValid = await bcrypt.compare(password, supplier.passwordHash);
  if (!isPasswordValid) {
    return next(createHttpError("Invalid credentials", 401));
  }

  if (!supplier.isActive) {
    return next(createHttpError("Account is inactive", 403));
  }

  issueAuthCookie(res, supplier._id, "supplier", supplier.role);

  return res.status(200).json({
    success: true,
    message: "Supplier login successful",
    data: sanitizeSupplier(supplier),
  });
};

const logout = async (req, res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};

const me = async (req, res, next) => {
  const { id, role } = req.auth;

  if (role === "admin") {
    const admin = await Admin.findById(id);
    if (!admin) {
      return next(createHttpError("User not found", 404));
    }

    return res.status(200).json({
      success: true,
      data: sanitizeAdmin(admin),
    });
  }

  if (role === "dealer") {
    const dealer = await Dealer.findById(id);
    if (!dealer) {
      return next(createHttpError("User not found", 404));
    }

    return res.status(200).json({
      success: true,
      data: sanitizeDealer(dealer),
    });
  }

  if (role === "supplier") {
    const supplier = await Supplier.findById(id);
    if (!supplier) {
      return next(createHttpError("User not found", 404));
    }

    return res.status(200).json({
      success: true,
      data: sanitizeSupplier(supplier),
    });
  }

  return next(createHttpError("Invalid token role", 401));
};

module.exports = {
  signup,
  login,
  logout,
  me,
};
