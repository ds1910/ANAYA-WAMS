require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 8097;

const startServer = async () => {
	try {
		await connectDB();

		const server = app.listen(Number(PORT), () => {
			console.log(`Server started on port ${PORT}`);
		});

		server.on("error", (error) => {
			if (error.code === "EADDRINUSE") {
				console.error(
					`Failed to start server: Port ${PORT} is already in use. Stop the conflicting process or change PORT.`
				);
				process.exit(1);
			}

			console.error("Failed to start server:", error.message);
			process.exit(1);
		});
	} catch (error) {
		console.error("Failed to start server:", error.message);
		process.exit(1);
	}
};

startServer();
