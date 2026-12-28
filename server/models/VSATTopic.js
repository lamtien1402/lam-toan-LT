const mongoose = require("mongoose");
const { GRADES } = require("../constants");

const topicSchema = new mongoose.Schema(
	{
		title: { type: String, required: true, trim: true, maxlength: 120 },
		grades: [{ type: Number, enum: GRADES }],
		exams: [{ type: mongoose.Schema.Types.ObjectId, ref: "VSATExam" }],
	},
	{ timestamps: true },
);

module.exports = mongoose.model("VSATTopic", topicSchema);
