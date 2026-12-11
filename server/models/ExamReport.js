const mongoose = require("mongoose");

const examReportSchema = new mongoose.Schema(
	{
		exam: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Exam",
			required: true,
		},
		result: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Result",
		},
		student: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "User",
			required: true,
		},
		questionNumber: {
			type: Number,
			default: null, // null nếu báo lỗi chung cả đề
		},
		issueType: {
			type: String,
			enum: ["wrong_answer", "typo_error", "other"],
			default: "wrong_answer",
		},
		description: {
			type: String,
			required: true,
			trim: true,
			maxlength: 1000,
		},
		status: {
			type: String,
			enum: ["pending", "resolved"],
			default: "pending",
		},
	},
	{ timestamps: true },
);

module.exports = mongoose.model("ExamReport", examReportSchema);