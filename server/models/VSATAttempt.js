const mongoose = require("mongoose");

const attemptSchema = new mongoose.Schema(
	{
		student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
		exam: { type: mongoose.Schema.Types.ObjectId, ref: "VSATExam", required: true },
		startedAt: { type: Date, default: Date.now, required: true },
		submittedAt: { type: Date, default: null },
		isTrial: { type: Boolean, default: false },
		answers: {
			type: mongoose.Schema.Types.Mixed,
			default: () => ({ trueFalse: {}, mcq: {}, matching: {}, shortAnswer: {} }),
		},
		rawScore: { type: Number, default: null, min: 0 },
		maxScore: { type: Number, default: null, min: 0 },
		breakdown: { type: mongoose.Schema.Types.Mixed, default: null },
		// Giữ đúng phiên bản đề và đáp án khi chấm, kể cả khi giáo viên sửa đề sau đó.
		review: { type: mongoose.Schema.Types.Mixed, select: false },
	},
	{ timestamps: true },
);

attemptSchema.index({ student: 1, exam: 1, submittedAt: 1, startedAt: -1 });
attemptSchema.index({ student: 1, submittedAt: -1 });
attemptSchema.index({ submittedAt: -1, _id: -1 });

module.exports = mongoose.model("VSATAttempt", attemptSchema);
