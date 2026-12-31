const { Schema, model } = require("mongoose");

const schema = new Schema({
	actor: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
	action: { type: String, required: true, immutable: true },
	targetIds: { type: [Schema.Types.ObjectId], immutable: true },
	count: Number,
	role: String,
	previousRole: String,
	enabled: Boolean,
	createdAt: { type: Date, default: Date.now, immutable: true },
}, { versionKey: false });

schema.index({ createdAt: -1, _id: -1 });

module.exports = model("AdminAuditEvent", schema);
