const mongoose = require("mongoose");

const optionSchema = new mongoose.Schema(
	{
		label: { type: String, required: true, trim: true }, // A, B, C, D
		text: { type: String, required: true, trim: true },
	},
	{ _id: false },
);

const tfStatementSchema = new mongoose.Schema(
	{
		key: { type: String, enum: ["a", "b", "c", "d"], required: true },
		text: { type: String, required: true, trim: true },
		answer: { type: String, enum: ["true", "false"], required: true },
	},
	{ _id: false },
);

const matchingItemSchema = new mongoose.Schema(
	{
		key: { type: String, required: true, trim: true }, // Cột 1: 1, 2... | Cột 2: A, B...
		text: { type: String, required: true, trim: true },
	},
	{ _id: false },
);

const matchingSchema = new mongoose.Schema(
	{
		leftItems: { type: [matchingItemSchema], default: [] },
		rightItems: { type: [matchingItemSchema], default: [] },
		// Map: { "1": "E", "2": "A" }
		pairs: { type: Map, of: String, default: {} },
	},
	{ _id: false },
);

const questionSchema = new mongoose.Schema(
	{
		type: {
			type: String,
			enum: ["mcq", "tf", "short", "matching"],
			default: "mcq",
		},
		content: { type: String, required: true }, // Có thể chứa mã LaTeX
		image: { type: String, default: "" }, // URL hoặc data URL (base64) hình đính kèm

		// Dạng trắc nghiệm (mcq)
		options: { type: [optionSchema], default: undefined },
		correctAnswer: { type: String, default: undefined }, // Lưu label đáp án đúng (VD: 'A')

		// Dạng Đúng / Sai 4 ý (tf)
		statements: { type: [tfStatementSchema], default: undefined },

		// Dạng trả lời ngắn 4 ô ký tự (short)
		shortAnswer: { type: String, default: undefined, trim: true },

		// Dạng ghép cột VSAT (matching)
		matching: { type: matchingSchema, default: undefined },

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

questionSchema.pre("validate", function () {
	const qType = this.type || "mcq";

	if (qType === "mcq") {
		if (!Array.isArray(this.options) || this.options.length < 2) {
			this.invalidate("options", "Câu trắc nghiệm cần ít nhất 2 lựa chọn.");
		}
		if (!this.correctAnswer) {
			this.invalidate("correctAnswer", "Câu trắc nghiệm cần có đáp án đúng.");
		}
		return;
	}

	if (qType === "tf") {
		if (!Array.isArray(this.statements) || this.statements.length !== 4) {
			this.invalidate("statements", "Câu Đúng / Sai cần đủ 4 ý a, b, c, d.");
		}
		return;
	}

	if (qType === "short") {
		const cleaned = String(this.shortAnswer || "")
			.replace(/\s+/g, "")
			.toUpperCase();
		if (!cleaned || cleaned.length > 4) {
			this.invalidate("shortAnswer", "Câu trả lời ngắn cần từ 1 đến 4 ký tự.");
			return;
		}
		this.shortAnswer = cleaned;
		return;
	}

	if (qType === "matching") {
		const left = this.matching?.leftItems || [];
		const right = this.matching?.rightItems || [];
		if (left.length < 2 || right.length < 2) {
			this.invalidate(
				"matching",
				"Câu ghép cột cần ít nhất 2 mục ở mỗi cột.",
			);
		}
	}
});

questionSchema.index({ type: 1, grade: 1, topic: 1, difficulty: 1 });

module.exports = mongoose.model("Question", questionSchema);