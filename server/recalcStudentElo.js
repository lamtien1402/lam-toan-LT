require("dotenv").config();
const mongoose = require("mongoose");
const User = require("./models/User");
const Result = require("./models/Result");
const Exam = require("./models/Exam");
const { getEloAward } = require("./utils/elo");

const TARGET_IDENTIFIER = "springschool"; // khớp username hoặc name

const calcExamElo = (examResults) => {
	if (!Array.isArray(examResults) || examResults.length === 0) return 0;
	const firstThree = examResults.slice(0, 3);
	const locked = firstThree.find((item) => item.eloLocked);
	if (locked) return getEloAward(locked.score);
	return firstThree.reduce(
		(maxAward, item) => Math.max(maxAward, getEloAward(item.score)),
		0,
	);
};

const run = async () => {
	await mongoose.connect(process.env.MONGO_URI);

	const student = await User.findOne({
		role: "student",
		$or: [{ username: TARGET_IDENTIFIER }, { name: TARGET_IDENTIFIER }],
	});

	if (!student) {
		console.log("Không tìm thấy học sinh:", TARGET_IDENTIFIER);
		await mongoose.disconnect();
		return;
	}

	const existingExamIds = await Exam.distinct("_id");
	const existingSet = new Set(existingExamIds.map((id) => String(id)));

	const results = await Result.find({
		student: student._id,
		isTrial: { $ne: true },
		exam: { $in: existingExamIds },
	})
		.select("_id exam score eloLocked createdAt")
		.sort({ createdAt: 1, _id: 1 })
		.lean();

	const byExam = new Map();
	for (const r of results) {
		const examKey = String(r.exam);
		if (!existingSet.has(examKey)) continue;
		if (!byExam.has(examKey)) byExam.set(examKey, []);
		byExam.get(examKey).push(r);
	}

	let totalAward = 0;
	for (const examResults of byExam.values()) {
		totalAward += calcExamElo(examResults);
	}

	const oldElo = student.elo ?? 1000;
	const nextElo = 1000 + totalAward;

	await User.updateOne({ _id: student._id }, { $set: { elo: nextElo } });

	console.log(
		`Đã cập nhật riêng cho ${student.name || student.username} (${student._id}): ${oldElo} -> ${nextElo} Elo (từ ${byExam.size} đề còn tồn tại)`,
	);

	await mongoose.disconnect();
};

run().catch((err) => {
	console.error(err);
	process.exit(1);
});