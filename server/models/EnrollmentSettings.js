const { Schema, model } = require("mongoose");

const optionSchema = new Schema({
	benefits: { type: [String], default: [] },
	contactUrl: { type: String, default: "" },
	zaloUrl: { type: String, default: "" },
	contactLabel: { type: String, default: "", maxlength: 80 },
}, { _id: false });

module.exports = model("EnrollmentSettings", new Schema({
	_id: String,
	inPerson: { type: optionSchema, required: true },
	fullMaterials: { type: optionSchema, required: true },
}, { timestamps: true }));
