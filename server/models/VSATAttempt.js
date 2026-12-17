const mongoose = require("mongoose");

const attemptSchema = new mongoose.Schema(
	{
		student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
		exam: { type: mongoose.Schema.Types.ObjectId, ref: "VSATExam", required: true },
		startedAt: { type: Date, default: Date.now, required: true },
		submittedAt: { type: Date, default: null },
		answers: {
			type: mongoose.Schema.Types.Mixed,
			default: () => ({ trueFalse: {}, mcq: {}, matching: {}, shortAnswer: {} }),
		},
		rawScore: { type: Number, default: null, min: 0 },
		maxScore: { type: Number, default: null, min: 0 },
		breakdown: { type: mongoose.Schema.Types.Mixed, default: null },
	},
	{ timestamps: true },
);

attemptSchema.index({ student: 1, exam: 1, submittedAt: 1, startedAt: -1 });

module.exports = mongoose.model("VSATAttempt", attemptSchema);
