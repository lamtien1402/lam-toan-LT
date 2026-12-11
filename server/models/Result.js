const mongoose = require("mongoose");

const resultSchema = new mongoose.Schema(
	{
		student: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		exam: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Exam",
			required: true,
		},
		answers: [
			{
				questionId: {
					type: mongoose.Schema.Types.ObjectId,
					ref: "Question",
				},
				questionNumber: { type: Number }, // Dùng cho đề PDF (Câu 1, 2, 3...)
				selectedOption: { type: String }, // VD: "A" hoặc "Đ,S,Đ,S"
			},
		],
		score: { type: Number, required: true },
		correctCount: { type: Number, required: true },
		totalQuestions: { type: Number, required: true },
		timeTaken: { type: Number },
		isTrial: { type: Boolean, default: false },
		attemptNumber: { type: Number, default: 1, min: 1 },
		eloAward: { type: Number, default: 0, min: 0 },
	},
	{ timestamps: true },
);

module.exports = mongoose.model("Result", resultSchema);
