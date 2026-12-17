const mongoose = require("mongoose");

const floorStatSchema = new mongoose.Schema(
	{
		floorIndex: { type: Number, required: true, min: 0 },
		attempts: { type: Number, default: 0 },
		bestScore: { type: Number, default: 0 },
		passed: { type: Boolean, default: false },
		passedAt: { type: Date, default: null },
	},
	{ _id: false },
);

const progressSchema = new mongoose.Schema(
	{
		student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
		tower: { type: mongoose.Schema.Types.ObjectId, ref: "Tower", required: true },
		floorStats: { type: [floorStatSchema], default: [] },
	},
	{ timestamps: true },
);

progressSchema.index({ student: 1, tower: 1 }, { unique: true });

module.exports = mongoose.model("TowerProgress", progressSchema);
