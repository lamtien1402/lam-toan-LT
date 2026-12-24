const mongoose = require("mongoose");

const lessonSchema = new mongoose.Schema({
	name: { type: String, required: true, maxlength: 120 },
	nameKey: { type: String, required: true },
});

const chapterSchema = new mongoose.Schema({
	grade: { type: Number, required: true },
	name: { type: String, required: true, maxlength: 120 },
	nameKey: { type: String, required: true },
	lessons: { type: [lessonSchema], default: [] },
}, { timestamps: true });

chapterSchema.index({ grade: 1, nameKey: 1 }, { unique: true });

module.exports = mongoose.model("ExamChapter", chapterSchema);
