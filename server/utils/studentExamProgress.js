const Result = require("../models/Result");
const VSATAttempt = require("../models/VSATAttempt");
const Exam = require("../models/Exam");
const VSATExam = require("../models/VSATExam");

const regular = { model: Result, filter: { isTrial: { $ne: true } } };
const vsat = { model: VSATAttempt, filter: { submittedAt: { $ne: null }, isTrial: { $ne: true } } };

async function countDistinctExams({ model, filter }, students) {
	if (!students.length) return new Map();
	const counts = await model.aggregate([
		{ $match: { ...filter, student: { $in: students } } },
		{ $group: { _id: { student: "$student", exam: "$exam" } } },
		{ $group: { _id: "$_id.student", count: { $sum: 1 } } },
	]);
	return new Map(counts.map(({ _id, count }) => [String(_id), count]));
}

exports.countRegularExams = (students) => countDistinctExams(regular, students);
exports.countVSATExams = (students) => countDistinctExams(vsat, students);

// Mỗi đề chỉ xuất hiện một lần, điểm tối đa của V-SAT lấy từ chính lượt điểm cao nhất.
async function groupExams({ model, filter }, studentId, isVSAT) {
	const score = isVSAT ? "rawScore" : "score";
	const date = isVSAT ? "submittedAt" : "createdAt";
	const groups = await model.aggregate([
		{ $match: { ...filter, student: studentId } },
		{ $sort: { [score]: -1, [date]: -1, _id: -1 } },
		{ $group: {
			_id: "$exam",
			attemptCount: { $sum: 1 },
			bestScore: { $first: "$" + score },
			...(isVSAT && {
				maxScore: { $first: "$maxScore" },
				savedTitle: { $first: "$review.exam.title" },
			}),
			lastSubmittedAt: { $max: "$" + date },
		} },
	]);
	const examModel = isVSAT ? VSATExam : Exam;
	const exams = await examModel.find({ _id: { $in: groups.map((group) => group._id) } })
		.select("title").lean();
	const titles = new Map(exams.map((exam) => [String(exam._id), exam.title]));
	return groups.map((group) => ({
		examId: group._id,
		type: isVSAT ? "vsat" : "regular",
		title: titles.get(String(group._id)) || group.savedTitle || "Đề đã xóa",
		attemptCount: group.attemptCount,
		bestScore: group.bestScore,
		maxScore: group.maxScore ?? null,
		lastSubmittedAt: group.lastSubmittedAt,
	}));
}

exports.getStudentExamProgress = async (studentId) => {
	const [regularExams, vsatExams] = await Promise.all([
		groupExams(regular, studentId, false),
		groupExams(vsat, studentId, true),
	]);
	return {
		examCount: regularExams.length,
		vsatExamCount: vsatExams.length,
		exams: [...regularExams, ...vsatExams].sort((a, b) => b.lastSubmittedAt - a.lastSubmittedAt),
	};
};
