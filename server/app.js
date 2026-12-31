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
const announcementRoutes = require("./routes/announcement.routes");
const enrollmentRoutes = require("./routes/enrollment.routes");
const { notFound, errorHandler } = require("./middlewares/error.middleware");
const escapeRegex = require("./utils/escapeRegex");

const app = express();
app.disable("x-powered-by");

// Set only when the deployment has a known, trusted proxy topology.
const proxyHops = process.env.TRUST_PROXY_HOPS;
if (proxyHops !== undefined) {
	if (!/^[0-9]$/.test(proxyHops)) throw new Error("TRUST_PROXY_HOPS must be an integer from 0 to 9");
	app.set("trust proxy", Number(proxyHops));
}

app.use((_req, res, next) => {
	res.set("X-Content-Type-Options", "nosniff");
	next();
});

if (!process.env.CLIENT_URL)
	throw new Error("Thiếu biến môi trường CLIENT_URL");

const toOriginPattern = (origin) =>
	new RegExp(
		`^${origin.replace(/\/+$/, "").split("*").map(escapeRegex).join("[a-z0-9-]+")}$`,
		"i",
	);

const allowedOrigins = process.env.CLIENT_URL.split(",")
	.map((origin) => origin.trim())
	.filter(Boolean)
	.map(toOriginPattern);

app.use(
	cors({
		origin: (origin, callback) =>
			callback(null, !origin || allowedOrigins.some((p) => p.test(origin))),
		exposedHeaders: ["Accept-Ranges", "Content-Length", "Content-Range", "ETag"],
	}),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/auth", (_req, res, next) => {
	res.set("Cache-Control", "no-store");
	next();
}, authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/materials", materialRoutes);
app.use("/api/towers", towerRoutes);
app.use("/api/vsat", vsatRoutes);
app.use("/api/results", resultRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/enrollment", enrollmentRoutes);
app.use("/api/reports", require("./routes/report.routes"));
app.use(notFound);
app.use(errorHandler);

module.exports = app;
