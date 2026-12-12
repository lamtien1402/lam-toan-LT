const mongoose = require("mongoose");

const isFile = function () {
	return this.type === "file";
};

const materialSchema = new mongoose.Schema(
	{
		title: { type: String, required: true },
		description: { type: String },
		// file: tải file lên; article: soạn trực tiếp trên web
		type: { type: String, enum: ["file", "article"], default: "file" },
		content: { type: String }, // Nội dung bài soạn (hỗ trợ LaTeX)
		fileUrl: { type: String, required: isFile }, // Đường dẫn file PDF/Word
		topic: { type: String },
		semester: { type: String, enum: ["1", "2"] },
		chapter: { type: String, trim: true },
		grade: { type: Number },
		cloudinaryId: { type: String, required: isFile }, // Lưu req.file.filename
		uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
	},
	{ timestamps: true },
);

module.exports = mongoose.model("Material", materialSchema);
