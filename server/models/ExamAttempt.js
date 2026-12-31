const mongoose = require("mongoose");

// Lượt làm bài đang diễn ra: server tự ghi giờ bắt đầu, xóa khi học sinh nộp bài
const examAttemptSchema = new mongoose.Schema({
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
	mode: {
		type: String,
		enum: ["practice", "normal", "focus", "hard"],
		default: "normal",
	},
	// Lượt bị bỏ dở quá 1 ngày sẽ được MongoDB tự dọn
	startedAt: { type: Date, default: Date.now, expires: "1d" },
	// A paused attempt has no running start time and is ignored by the TTL index.
	pausedAt: Date,
	pausedElapsedMs: Number,
	pausedDraft: mongoose.Schema.Types.Mixed,
	questionShuffle: { type: mongoose.Schema.Types.Mixed },
	displayMode: { type: String, enum: ["computer", "paper"], default: "computer" },
	candidateNumber: String,
	paperExamCode: String,
	firstTabSwitchEventId: String,
});

examAttemptSchema.index({ student: 1, exam: 1 }, { unique: true });

module.exports = mongoose.model("ExamAttempt", examAttemptSchema);
