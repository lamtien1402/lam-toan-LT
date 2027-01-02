const mongoose = require("mongoose");

const optionSchema = new mongoose.Schema(
	{
		label: { type: String, required: true },
		text: { type: String, required: true },
	},
	{ _id: false },
);

const statementSchema = new mongoose.Schema(
	{
		content: { type: String, required: true },
		correct: { type: Boolean, required: true },
	},
	{ _id: false },
);

const trueFalseSchema = new mongoose.Schema(
	{
		prompt: { type: String, required: true },
		imageUrl: { type: String, default: "" },
		points: { type: Number, default: 6, min: 0, max: 1000 },
		showExplanation: { type: Boolean, default: null },
		explanation: { type: String, default: "", maxlength: 20000 },
		explanationImageUrl: { type: String, default: "" },
		statements: { type: [statementSchema], required: true },
	},
	{ _id: false },
);

const mcqSchema = new mongoose.Schema(
	{
		prompt: { type: String, required: true },
		imageUrl: { type: String, default: "" },
		points: { type: Number, default: 6, min: 0, max: 1000 },
		showExplanation: { type: Boolean, default: null },
		explanation: { type: String, default: "", maxlength: 20000 },
		explanationImageUrl: { type: String, default: "" },
		options: { type: [optionSchema], required: true },
		correctAnswer: { type: String, enum: ["A", "B", "C", "D"], required: true },
	},
	{ _id: false },
);

const mcqGroupSchema = new mongoose.Schema(
	{
		passage: { type: String, default: "" },
		imageUrl: { type: String, default: "" },
		questions: { type: [mcqSchema], required: true },
	},
	{ _id: false },
);

const matchingItemSchema = new mongoose.Schema(
	{
		content: { type: String, required: true },
		correctOption: { type: String, enum: ["A", "B", "C", "D", "E", "F"], required: true },
	},
	{ _id: false },
);

const matchingSchema = new mongoose.Schema(
	{
		prompt: { type: String, required: true },
		imageUrl: { type: String, default: "" },
		points: { type: Number, default: 6, min: 0, max: 1000 },
		showExplanation: { type: Boolean, default: null },
		explanation: { type: String, default: "", maxlength: 20000 },
		explanationImageUrl: { type: String, default: "" },
		leftItems: { type: [matchingItemSchema], required: true },
		rightOptions: { type: [optionSchema], required: true },
	},
	{ _id: false },
);

const shortAnswerSchema = new mongoose.Schema(
	{
		prompt: { type: String, required: true },
		imageUrl: { type: String, default: "" },
		points: { type: Number, default: 6, min: 0, max: 1000 },
		showExplanation: { type: Boolean, default: null },
		acceptedAnswers: { type: [String], required: true },
		explanation: { type: String, default: "", maxlength: 20000 },
		explanationImageUrl: { type: String, default: "" },
	},
	{ _id: false },
);

const examSchema = new mongoose.Schema(
	{
		title: { type: String, required: true, trim: true, maxlength: 120 },
		description: { type: String, default: "", maxlength: 500 },
		subject: { type: String, default: "Toán" },
		durationMinutes: { type: Number, default: 90, min: 1, max: 180 },
		questionCount: { type: Number, default: 25, min: 1 },
		scoringMode: { type: String, enum: ["manual", "auto10"], default: "manual" },
		maxScore: { type: Number, default: 150, min: 0 },
		isActive: { type: Boolean, default: true },
		sections: {
			trueFalse: { type: [trueFalseSchema], required: true },
			mcqGroups: { type: [mcqGroupSchema], required: true },
			matching: { type: [matchingSchema], required: true },
			shortAnswer: { type: [shortAnswerSchema], required: true },
		},
		createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
	},
	{ timestamps: true },
);

module.exports = mongoose.model("VSATExam", examSchema);
