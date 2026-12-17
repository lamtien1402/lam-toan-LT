const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
	{
		content: { type: String, required: true, trim: true },
		options: {
			type: [
				{
					label: { type: String, enum: ["A", "B", "C", "D"], required: true },
					text: { type: String, required: true, trim: true },
				},
			],
			default: [],
		},
		correctAnswer: { type: String, enum: ["A", "B", "C", "D"], required: true },
		explanation: { type: String, default: "" },
	},
	{ _id: true },
);

const answerKeySchema = new mongoose.Schema(
	{
		number: { type: Number, required: true, min: 1 },
		correctAnswer: { type: String, enum: ["A", "B", "C", "D"], required: true },
	},
	{ _id: false },
);

const floorSchema = new mongoose.Schema(
	{
		title: { type: String, required: true, trim: true },
		description: { type: String, default: "" },
		behavior: { type: String, enum: ["theory", "quiz"], required: true },
		theoryPdfUrl: { type: String, default: "" },
		theoryPdfId: { type: String, default: "" },
		quizMode: { type: String, enum: ["questions", "pdf"], default: "questions" },
		quizPdfUrl: { type: String, default: "" },
		quizPdfId: { type: String, default: "" },
		passingPercent: { type: Number, min: 0, max: 100, default: 70 },
		questions: { type: [questionSchema], default: [] },
		answerKey: { type: [answerKeySchema], default: [] },
	},
	{ _id: true },
);

const towerSchema = new mongoose.Schema(
	{
		title: { type: String, required: true, trim: true, maxlength: 100 },
		description: { type: String, default: "", maxlength: 500 },
		groupType: { type: String, enum: ["grade", "vsat"], required: true },
		grade: { type: Number, min: 6, max: 12, default: null },
		defaultKey: { type: String, unique: true, sparse: true },
		floors: { type: [floorSchema], default: [] },
		createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
	},
	{ timestamps: true },
);

towerSchema.index({ groupType: 1, grade: 1, createdAt: -1 });

module.exports = mongoose.model("Tower", towerSchema);
