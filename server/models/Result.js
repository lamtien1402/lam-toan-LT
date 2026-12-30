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
				// Hỗ trợ cả string (mcq, short, pdf) lẫn object (tf: { a, b, c, d }, matching: { "1": "A" })
				selectedOption: { type: mongoose.Schema.Types.Mixed, default: null },
			},
		],
		// Answers and point values used to grade this submission.
		answerReviewSnapshot: { type: mongoose.Schema.Types.Mixed, select: false },
		questionShuffle: { type: mongoose.Schema.Types.Mixed, select: false },
		paperInvalidShort: { type: [Number], default: undefined },
		paperWrongExamCode: { type: Boolean, default: undefined },
		essayQuestions: { type: [mongoose.Schema.Types.Mixed], default: undefined, select: false },
		essayMaxScore: Number,
		essayScore: { type: Number, default: undefined },
		score: { type: Number, required: true },
		correctCount: { type: Number, required: true },
		totalQuestions: { type: Number, required: true },
		timeTaken: { type: Number },
		isTrial: { type: Boolean, default: false },
		attemptNumber: { type: Number, default: 1, min: 1 },
		// Phần chênh lệch Elo được cộng/trừ để tổng theo đề luôn là mức tốt nhất.
		eloAward: { type: Number, default: 0 },
		eloLocked: { type: Boolean, default: false },
	},
	{ timestamps: true },
);

resultSchema.index(
	{ student: 1, exam: 1 },
	{ unique: true, partialFilterExpression: { eloLocked: true } },
);
resultSchema.index({ student: 1, exam: 1, createdAt: 1 });
resultSchema.index({ createdAt: -1, _id: -1 });
// Supports the teacher gradebook query and its score/time ordering per exam.
resultSchema.index({ exam: 1, score: -1, timeTaken: 1 });

module.exports = mongoose.model("Result", resultSchema);
