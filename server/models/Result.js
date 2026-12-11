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
	},
	{ timestamps: true },
);

module.exports = mongoose.model("Result", resultSchema);