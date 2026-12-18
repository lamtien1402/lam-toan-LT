const mongoose = require("mongoose");

const announcementSchema = new mongoose.Schema(
	{
		title: { type: String, trim: true, maxlength: 140, default: "Thông báo từ Admin" },
		content: { type: String, required: true, trim: true, maxlength: 2000 },
		isActive: { type: Boolean, default: true },
		createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
	},
	{ timestamps: true },
);

module.exports = mongoose.model("Announcement", announcementSchema);