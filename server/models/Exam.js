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

const questionConfigSchema = new mongoose.Schema(
	{
		questionId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "Question",
			required: true,
		},
		// Với mcq/short: điểm 1 câu đúng | Với tf: điểm 1 ý (a/b/c/d) | Với matching: điểm 1 cặp ghép đúng
		points: { type: Number, default: 0.25, min: 0 },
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

const questionOverrideSchema = new mongoose.Schema(
	{
		questionId: { type: mongoose.Schema.Types.ObjectId, ref: "Question", required: true },
		fields: { type: mongoose.Schema.Types.Mixed, required: true },
	},
	{ _id: false },
);

const examSchema = new mongoose.Schema(
	{
		title: { type: String, required: true },
		examCode: { type: String, trim: true, maxlength: 16, default: "" },
		description: { type: String },
		grade: { type: Number, required: true },
		allGrades: { type: Boolean, default: false },
		category: { type: String, default: "", trim: true },
		chapterId: { type: mongoose.Schema.Types.ObjectId, ref: "ExamChapter", default: null },
		lessonId: { type: mongoose.Schema.Types.ObjectId, default: null },
		duration: { type: Number, required: true },
		examType: { type: String, enum: ["bank", "pdf"], default: "bank" },
		scoringMode: {
			type: String,
			enum: ["auto10", "manual"],
			default: "auto10",
		},
		pdfUrl: { type: String },
		answerKey: [answerKeySchema],
		questions: [{ type: mongoose.Schema.Types.ObjectId, ref: "Question" }],
		essayQuestions: {
			type: [{
				_id: false,
				content: String,
				image: String,
				steps: [{ _id: false, text: String, points: Number }],
			}],
			default: undefined,
		},
		questionConfigs: { type: [questionConfigSchema], default: [] },
		questionSolutions: { type: [questionSolutionSchema], default: [] },
		questionOverrides: { type: [questionOverrideSchema], default: [] },
		createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
		isActive: { type: Boolean, default: true },
		isPublic: { type: Boolean, default: false },
		maxAttempts: { type: Number, default: 0, min: 0 },
		allowAnswersWithoutMinScore: { type: Boolean, default: false },
		answerMinScore: { type: Number, min: 0 },
		shuffleQuestions: { type: Boolean, default: false },
	},
	{ timestamps: true },
);

// The exam list defaults to newest first.
examSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Exam", examSchema);
