const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
	{
		content: { type: String, required: true }, // Có thể chứa mã LaTeX
		image: { type: String, default: "" }, // URL hoặc data URL (base64) hình đính kèm
		options: [
			{
				label: { type: String, required: true }, // A, B, C, D
				text: { type: String, required: true },
			},
		],
		correctAnswer: { type: String, required: true }, // Lưu label của đáp án đúng (VD: 'A')
		explanation: { type: String }, // Lời giải, hiện cho học sinh sau khi nộp bài
		topic: { type: String, required: true }, // Đại số, Hình học, Giải tích...
		grade: { type: Number, required: true }, // Lớp 10, 11, 12
		difficulty: {
			type: String,
			enum: ["easy", "medium", "hard"],
			required: true,
		},
		createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
	},
	{ timestamps: true },
);

questionSchema.index({ grade: 1, topic: 1, difficulty: 1 });

module.exports = mongoose.model("Question", questionSchema);