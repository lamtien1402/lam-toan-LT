const path = require("path");
require("dotenv").config({ quiet: true });
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth.routes");
const adminRoutes = require("./routes/admin.routes");
const examRoutes = require("./routes/exam.routes");
const questionRoutes = require("./routes/question.routes");
const materialRoutes = require("./routes/material.routes");
const towerRoutes = require("./routes/tower.routes");
const vsatRoutes = require("./routes/vsat.routes");
const resultRoutes = require("./routes/result.routes");
const { notFound, errorHandler } = require("./middlewares/error.middleware");
const escapeRegex = require("./utils/escapeRegex");

const app = express();

if (!process.env.CLIENT_URL)
	throw new Error("Thiếu biến môi trường CLIENT_URL");

// CLIENT_URL chứa các địa chỉ frontend, cách nhau bằng dấu phẩy. Dấu * khớp
// một phần tên miền, ví dụ https://math-platform-*.vercel.app cho bản preview
const toOriginPattern = (origin) =>
	new RegExp(
		`^${origin.replace(/\/+$/, "").split("*").map(escapeRegex).join("[a-z0-9-]+")}$`,
		"i",
	);

const allowedOrigins = process.env.CLIENT_URL.split(",")
	.map((origin) => origin.trim())
	.filter(Boolean)
	.map(toOriginPattern);

// Request không có Origin (health check, curl) không chịu ràng buộc CORS
app.use(
	cors({
		origin: (origin, callback) =>
			callback(null, !origin || allowedOrigins.some((p) => p.test(origin))),
		exposedHeaders: ["Accept-Ranges", "Content-Length", "Content-Range", "ETag"],
	}),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// File PDF của dữ liệu mẫu (không lưu trên Cloudinary)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/materials", materialRoutes);
app.use("/api/towers", towerRoutes);
app.use("/api/vsat", vsatRoutes);
app.use("/api/results", resultRoutes);
app.use("/api/reports", require("./routes/report.routes"));
app.use(notFound);
app.use(errorHandler);

module.exports = app;
