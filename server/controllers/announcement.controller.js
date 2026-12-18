const Announcement = require("../models/Announcement");
const { HttpError } = require("../utils/http");

exports.listFeedAnnouncements = async (_req, res) => {
	const items = await Announcement.find({ isActive: true })
		.sort({ createdAt: -1 })
		.limit(50)
		.lean();
	res.json({ announcements: items });
};

exports.getLatestAnnouncement = async (_req, res) => {
	const latest = await Announcement.findOne({ isActive: true })
		.sort({ createdAt: -1 })
		.lean();
	res.json({ announcement: latest || null });
};

exports.listAnnouncements = async (_req, res) => {
	const items = await Announcement.find()
		.sort({ createdAt: -1 })
		.lean();
	res.json({ announcements: items });
};

exports.createAnnouncement = async (req, res) => {
	const title = String(req.body?.title || "").trim() || "Thông báo từ Admin";
	const content = String(req.body?.content || "").trim();
	if (!content) throw new HttpError(400, "Vui lòng nhập nội dung thông báo");

	const created = await Announcement.create({
		title,
		content,
		isActive: req.body?.isActive !== false,
		createdBy: req.user._id,
	});
	res.status(201).json({ announcement: created });
};

exports.deleteAnnouncement = async (req, res) => {
	const deleted = await Announcement.findByIdAndDelete(req.params.id);
	if (!deleted) throw new HttpError(404, "Không tìm thấy thông báo");
	res.json({ message: "Đã xóa thông báo" });
};