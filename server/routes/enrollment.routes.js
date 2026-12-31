const express = require("express");
const EnrollmentSettings = require("../models/EnrollmentSettings");
const { protect, authorize } = require("../middlewares/auth.middleware");
const { ADMIN_ROLES } = require("../constants");
const { HttpError } = require("../utils/http");

const router = express.Router();
const settingsId = "registration";
const phonePattern = /^\+?[\d ()-]{7,24}$/;
const emailPattern = /^[^@\s/:?#]+@[^@\s/:?#]+\.[^@\s/:?#]+$/;

function normalizeContact(value) {
	const text = value.trim();
	if (!text) return "";
	if (phonePattern.test(text)) return `tel:${text.replace(/[ ()-]/g, "")}`;
	if (emailPattern.test(text)) return `mailto:${text}`;
	if (/^[\p{L}\d-]+(?:\.[\p{L}\d-]+)+(?:[/?#]|$)/u.test(text))
		return `https://${text}`;
	return text;
}

function parseContact(value, { webOnly = false } = {}) {
	if (typeof value !== "string" || value.length > 500)
		throw new HttpError(400, "Đường dẫn liên hệ tối đa 500 ký tự.");
	const contactUrl = normalizeContact(value);
	if (contactUrl) {
		let url;
		try {
			url = new URL(contactUrl);
		} catch {
			throw new HttpError(400, "Nhập đường dẫn như zalo.me/…, số điện thoại hoặc email hợp lệ.");
		}
		const isWebLink = url.protocol === "https:" && url.hostname && !url.username && !url.password;
		const isPhone = url.protocol === "tel:" && phonePattern.test(url.pathname) &&
			url.pathname.replace(/\D/g, "").length >= 7;
		const isEmail = url.protocol === "mailto:" && emailPattern.test(url.pathname);
		if (webOnly && !isWebLink)
			throw new HttpError(400, "Nhập link Zalo hợp lệ bắt đầu bằng https:// hoặc zalo.me/.");
		if (!isWebLink && !isPhone && !isEmail)
			throw new HttpError(400, "Đường dẫn liên hệ phải dùng HTTPS, tel: hoặc mailto:.");
	}
	return contactUrl;
}

function parseOption(option) {
	if (!Array.isArray(option?.benefits) || option.benefits.length > 20 ||
		option.benefits.some((benefit) => typeof benefit !== "string" || benefit.length > 250)) {
		throw new HttpError(400, "Mỗi lựa chọn có tối đa 20 quyền lợi, mỗi quyền lợi tối đa 250 ký tự.");
	}
	const contactLabel = option.contactLabel ?? "";
	if (typeof contactLabel !== "string" || contactLabel.trim().length > 80)
		throw new HttpError(400, "Tên nơi liên hệ tối đa 80 ký tự.");
	return {
		contactUrl: parseContact(option.contactUrl),
		zaloUrl: parseContact(option.zaloUrl ?? "", { webOnly: true }),
		contactLabel: contactLabel.trim(),
		benefits: option.benefits.map((benefit) => benefit.trim()).filter(Boolean),
	};
}

router.use(protect);

router.get("/", async (_req, res) => {
	const settings = await EnrollmentSettings.findById(settingsId).select("inPerson fullMaterials -_id").lean();
	res.json(settings ?? {
		inPerson: { benefits: [], contactUrl: "", zaloUrl: "", contactLabel: "" },
		fullMaterials: { benefits: [], contactUrl: "", zaloUrl: "", contactLabel: "" },
	});
});

router.put("/", authorize(...ADMIN_ROLES), async (req, res) => {
	const inPerson = parseOption(req.body?.inPerson);
	const fullMaterials = parseOption(req.body?.fullMaterials);
	await EnrollmentSettings.updateOne(
		{ _id: settingsId },
		{ $set: { inPerson, fullMaterials } },
		{ upsert: true, runValidators: true },
	);
	res.json({ inPerson, fullMaterials });
});

module.exports = router;
