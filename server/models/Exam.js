const mongoose = require("mongoose");

const answerKeySchema = new mongoose.Schema(
	{
		number: { type: Number, required: true },
		type: { type: String, enum: ["mcq", "tf", "short"], required: true },
		correctAnswer: { type: String, required: true },
		points: { type: Number, default: 0.25, min: 0 },
		showExplanation: { type: Boolean, default: null },
		explanation: { type: String, default: "", maxlength: 20000 },
		explanationImageUrl: { type: String, default: "" },
	},
	{ _id: false },
);

const questionSolutionSchema = new mongoose.Schema(
	{
		questionId: { type: mongoose.Schema.Types.ObjectId, ref: "Question", required: true },
		showExplanation: { type: Boolean, default: null },
		explanation: { type: String, default: "", maxlength: 20000 },
		explanationImageUrl: { type: String, default: "" },
	},
	{ _id: false },
);

const examSchema = new mongoose.Schema(
	{
		title: { type: String, required: true },
		description: { type: String },
		grade: { type: Number, required: true },
		duration: { type: Number, required: true },
		examType: { type: String, enum: ["bank", "pdf"], default: "bank" },
		pdfUrl: { type: String },
		answerKey: [answerKeySchema],
		questions: [{ type: mongoose.Schema.Types.ObjectId, ref: "Question" }],
		questionSolutions: { type: [questionSolutionSchema], default: [] },
		createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
		isActive: { type: Boolean, default: true },
		maxAttempts: { type: Number, default: 0, min: 0 },
	},
	{ timestamps: true },
);

module.exports = mongoose.model("Exam", examSchema);
