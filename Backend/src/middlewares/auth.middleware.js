const jwt = require("jsonwebtoken");

const COOKIE_NAME = "token";
const JWT_SECRET = process.env.JWT_SECRET || "change-this-in-production";

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeRole = (role) => String(role || "").trim().toLowerCase();

const getTokenFromRequest = (req) => {
  if (req.cookies && req.cookies[COOKIE_NAME]) {
    return req.cookies[COOKIE_NAME];
  }

  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer")) {
    return authHeader.slice(7).trim();
  }

  return null;
};

const authenticate = (req, res, next) => {
  const token = getTokenFromRequest(req);

  if (!token) {
    return next(createHttpError("Authentication required", 401));
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.auth = {
      id: decoded.sub,
      role: normalizeRole(decoded.role),
      modelRole: decoded.modelRole,
    };

    if (!req.auth.id || !req.auth.role) {
      return next(createHttpError("Invalid token payload", 401));
    }

    return next();
  } catch (error) {
    return next(createHttpError("Invalid or expired token", 401));
  }
};

const authorize = (...allowedRoles) => {
  const normalizedAllowedRoles = allowedRoles.map(normalizeRole).filter(Boolean);

  return (req, res, next) => {
    if (!req.auth || !req.auth.role) {
      return next(createHttpError("Authentication required", 401));
    }

    if (normalizedAllowedRoles.includes(req.auth.role)) {
      return next();
    }

    return next(createHttpError("Forbidden: insufficient role permissions", 403));
  };
};

const authorizeSelfOrAdmin = (idParam = "id") => (req, res, next) => {
  if (!req.auth || !req.auth.role || !req.auth.id) {
    return next(createHttpError("Authentication required", 401));
  }

  if (req.auth.role === "admin") {
    return next();
  }

  if (req.auth.role === "dealer" && String(req.params[idParam]) === String(req.auth.id)) {
    return next();
  }

  if (req.auth.role === "supplier" && String(req.params[idParam]) === String(req.auth.id)) {
    return next();
  }

  return next(createHttpError("Forbidden: you can only access your own profile", 403));
};

module.exports = {
  authenticate,
  authorize,
  authorizeSelfOrAdmin,
  COOKIE_NAME,
};
