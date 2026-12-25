const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { ROLES, GRADES } = require("../constants");

const userSchema = new mongoose.Schema(
	{
		name: { type: String, required: true },
		email: { type: String, required: true, unique: true },
		password: { type: String, required: true },
		tokenVersion: { type: Number, default: 0 },
		role: {
			type: String,
			enum: ROLES,
			default: "guest",
		},
		grade: { type: Number, enum: GRADES, default: null },
		elo: { type: Number, default: 1000, min: 0 },
		guestTrialAt: { type: Date, default: null },
		guestTrialExam: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", default: null },
		guestTrialAttemptId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "ExamAttempt",
			default: null,
		},
		isActive: { type: Boolean, default: true },
		lastLoginAt: { type: Date, default: null },
		deletedAt: { type: Date, default: null },
	},
	{ timestamps: true },
);

// Mã hóa mật khẩu trước khi lưu
userSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
	return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model("User", userSchema);
