const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const apiRoutes = require("./modules");
const { notFoundHandler, errorHandler } = require("./middlewares/error.middleware");
const { initOrderEvents } = require("./events/order.events");

const app = express();

const defaultAllowedOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
const envAllowedOrigins = (process.env.CORS_ORIGINS || "")
	.split(",")
	.map((origin) => origin.trim())
	.filter(Boolean);
const allowedOrigins = envAllowedOrigins.length ? envAllowedOrigins : defaultAllowedOrigins;
const isProduction = process.env.NODE_ENV === "production";

const corsOptions = {
	origin(origin, callback) {
		if (!origin) {
			return callback(null, true);
		}

		// Keep local development frictionless across changing Vite ports and hostnames.
		if (!isProduction) {
			return callback(null, true);
		}

		if (allowedOrigins.includes(origin)) {
			return callback(null, true);
		}

		const corsError = new Error(`CORS policy: Origin not allowed (${origin})`);
		corsError.statusCode = 403;
		return callback(corsError);

	},
	credentials: true,
};

const apiRateLimiter = rateLimit({
	windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
	max: Number(process.env.RATE_LIMIT_MAX || 300),
	standardHeaders: true,
	legacyHeaders: false,
});

// Register application event listeners once at startup.
initOrderEvents();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.get("/health", (req, res) => {
	res.status(200).json({ status: "ok", message: "Server is running" });
});

app.use("/api", apiRateLimiter);
app.use("/api", apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
