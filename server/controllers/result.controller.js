const Result = require("../models/Result");
const Exam = require("../models/Exam");
const User = require("../models/User");
const Question = require("../models/Question");
const VSATAttempt = require("../models/VSATAttempt");
const VSATTopic = require("../models/VSATTopic");
const { isObjectIdOrHexString } = require("mongoose");
const { HttpError, assertOwner, parsePagination } = require("../utils/http");
const escapeRegex = require("../utils/escapeRegex");
const { getAutomaticScore, getResultEloAward } = require("../utils/elo");
const { essayMax, roundPoints } = require("../utils/essayQuestions");
const { computeBankExamScore, gradeBankQuestionWithConfig, getDefaultBankUnitPoints } = require("./exam.controller");
const assertGradeAccess = require("../utils/gradeAccess");
const { applyQuestionOverrides, sortBankExamQuestions } = require("../utils/examQuestions");
const { orderBankQuestions, displayBankQuestion, originalOptionLabels } = require("../utils/examShuffle");
const { countVSATExams } = require("../utils/studentExamProgress");
const {
	LEARNER_ROLES,
	STUDENT_ROLES,
	GRADES,
	MIN_SCORE_FOR_ANSWERS,
	TF_SUB_LABELS,
} = require("../constants");

const PASS_SCORE = 5;
const SCORE_BUCKETS = [
	{ label: "0 – <2", min: 0, max: 2 },
	{ label: "2 – <4", min: 2, max: 4 },
	{ label: "4 – <6", min: 4, max: 6 },
	{ label: "6 – <8", min: 6, max: 8 },
	{ label: "8 – 10", min: 8, max: Infinity },
];

const round = (value) => Math.round(value * 100) / 100;

const getPdfMaxScore = (exam) => round((exam.answerKey || []).reduce((sum, item) => {
	const unitPoints = item.points ?? (item.type === "short" ? 0.5 : 0.25);
	const units = item.type === "tf" ? (item.correctAnswer || "").split(",").length : 1;
	return sum + Number(unitPoints) * units;
}, 0));

function getHistoryAutomaticMax(exam) {
	if (exam.examType === "pdf") return getPdfMaxScore(exam);
	if (exam.scoringMode !== "manual") return 10;
	const overrides = new Map(
		(exam.questionOverrides || []).map(({ questionId, fields }) => [String(questionId), fields]),
	);
	const questions = (exam.questions || []).map((question) => ({
		...question,
		...overrides.get(String(question._id)),
	}));
	return computeBankExamScore({ ...exam, questions }, []).maxScore;
}

const solutionFields = (source = {}) => {
	const hasLegacySolution =
		source.showExplanation == null &&
		Boolean(source.explanation?.trim() || source.explanationImageUrl);
	if (!source.showExplanation && !hasLegacySolution)
		return { showExplanation: false, explanation: "", explanationImageUrl: "" };
	return {
		showExplanation: true,
		explanation: source.explanation || "",
		explanationImageUrl: source.explanationImageUrl || "",
	};
};

const normalizeShortAnswer = (val) =>
	String(val || "")
		.trim()
		.replace(/\s+/g, "")
		.replace(/\./g, ",")
		.toLowerCase();

const normalizeMatchingPairs = (pairs) => {
	if (!pairs) return {};
	const entries =
		pairs instanceof Map ? Array.from(pairs.entries()) : Object.entries(pairs);
	return Object.fromEntries(
		entries
			.filter(([, v]) => String(v ?? "").trim() !== "")
			.map(([k, v]) => [String(k).trim(), String(v).trim().toUpperCase()]),
	);
};

const gradeBankQuestionReview = (question, selectedOption) => {
	const qType = question?.type || "mcq";

	if (qType === "tf") {
		const statements = Array.isArray(question?.statements) ? question.statements : [];
		const chosenMap =
			selectedOption && typeof selectedOption === "object" && !Array.isArray(selectedOption)
				? selectedOption
				: {};
		let matched = 0;
		const subResults = statements.map((stmt) => {
			const userVal = chosenMap[stmt.key] ?? null;
			const isSubRight = Boolean(userVal && userVal === stmt.answer);
			if (isSubRight) matched += 1;
			return {
				key: stmt.key,
				label: stmt.key,
				text: stmt.text,
				selected: userVal,
				correct: stmt.answer,
				isCorrect: isSubRight,
			};
		});
		const isCorrect = statements.length > 0 && matched === statements.length;
		return {
			isCorrect,
			earnedRatio: statements.length > 0 ? matched / statements.length : 0,
			subResults,
		};
	}

	if (qType === "short") {
		const expected = normalizeShortAnswer(question?.shortAnswer);
		const actual = normalizeShortAnswer(selectedOption);
		const isCorrect = Boolean(expected && actual && actual === expected);
		return { isCorrect, earnedRatio: isCorrect ? 1 : 0 };
	}

	if (qType === "matching") {
		const expectedPairs = normalizeMatchingPairs(question?.matching?.pairs);
		const keys = Object.keys(expectedPairs);
		const actualPairs = normalizeMatchingPairs(selectedOption);
		let matched = 0;
		for (const k of keys) {
			if (actualPairs[k] && actualPairs[k] === expectedPairs[k]) matched += 1;
		}
		const isCorrect = keys.length > 0 && matched === keys.length;
		return {
			isCorrect,
			earnedRatio: keys.length > 0 ? matched / keys.length : 0,
		};
	}

	const isCorrect = Boolean(
		question?.correctAnswer &&
			String(selectedOption ?? "").trim() === String(question.correctAnswer).trim(),
	);
	return { isCorrect, earnedRatio: isCorrect ? 1 : 0 };
};

const applySavedQuestionKey = (question, snapshot) => {
	const saved = snapshot?.examType === "bank"
		? snapshot.questions?.[String(question?._id)]
		: null;
	if (!saved) return question;
	const raw = typeof question?.toObject === "function" ? question.toObject() : question;
	const savedStatements = new Map((saved.statements || []).map((item) => [item.key, item.answer]));
	return {
		...raw,
		correctAnswer: saved.correctAnswer,
		shortAnswer: saved.shortAnswer,
		statements: Array.isArray(raw.statements)
			? raw.statements.map((statement) => ({
				...statement,
				...(savedStatements.has(statement.key) ? { answer: savedStatements.get(statement.key) } : {}),
			}))
			: raw.statements,
		matching: raw.matching
			? { ...raw.matching, pairs: saved.matchingPairs ?? raw.matching.pairs }
			: raw.matching,
	};
};

const questionsInReviewOrder = (questions, snapshot) => {
	if (snapshot?.examType !== "bank" || !Array.isArray(snapshot.questionIds)) return questions;
	const byId = new Map(questions.map((question) => [String(question._id), question]));
	return snapshot.questionIds.map((id) => byId.get(id)).filter(Boolean);
};

const isPdfAnswerWrong = (answerItem, keyItem) => {
	const chosen = answerItem?.selectedOption;
	if (!chosen || !String(chosen).trim()) return true;
	if (!keyItem || !keyItem.correctAnswer) return false;

	if (keyItem.type === "tf") {
		const correctParts = String(keyItem.correctAnswer || "").split(",");
		const chosenParts = String(chosen).split(",");
		return correctParts.some((correctVal, idx) => {
			const userVal = chosenParts[idx] || "";
			return userVal !== correctVal;
		});
	}

	if (keyItem.type === "short") {
		return (
			normalizeShortAnswer(chosen) !==
			normalizeShortAnswer(keyItem.correctAnswer)
		);
	}

	return String(chosen).trim() !== String(keyItem.correctAnswer || "").trim();
};

const getWrongQuestionsForResult = (exam, result) => {
	const answers = Array.isArray(result?.answers) ? result.answers : [];

	if (exam.examType === "pdf") {
		const keyItems = result?.answerReviewSnapshot?.examType === "pdf" &&
			Array.isArray(result.answerReviewSnapshot.answerKey)
			? result.answerReviewSnapshot.answerKey
			: Array.isArray(exam.answerKey) ? exam.answerKey : [];
		const ansByNum = new Map(
			answers.map((a) => [Number(a.questionNumber), a]),
		);

		if (keyItems.length > 0) {
			const wrongNums = [];
			keyItems.forEach((keyItem, idx) => {
				const qNum = Number(keyItem.number ?? idx + 1);
				if (isPdfAnswerWrong(ansByNum.get(qNum), keyItem)) {
					wrongNums.push(qNum);
				}
			});
			return wrongNums;
		}

		const wrongNums = [];
		for (const ans of answers) {
			const qNum = Number(ans.questionNumber);
			if (
				Number.isFinite(qNum) &&
				qNum > 0 &&
				(!ans.selectedOption || !String(ans.selectedOption).trim())
			) {
				wrongNums.push(qNum);
			}
		}
		return wrongNums.sort((a, b) => a - b);
	}

	const questions = Array.isArray(exam.questions) ? exam.questions : [];
	const ansByQId = new Map(
		answers
			.filter((a) => a.questionId)
			.map((a) => [String(a.questionId), a]),
	);

	const wrongNums = [];
	questionsInReviewOrder(questions, result?.answerReviewSnapshot).forEach((question, idx) => {
		const matched = ansByQId.get(String(question._id));
		const reviewQuestion = applySavedQuestionKey(question, result?.answerReviewSnapshot);
		const { isCorrect } = gradeBankQuestionReview(
			reviewQuestion,
			matched?.selectedOption,
		);
		if (!isCorrect) wrongNums.push(idx + 1);
	});
	return wrongNums;
};

const getAnswerMinScore = (exam) =>
	exam.answerMinScore ?? (exam.allowAnswersWithoutMinScore === true ? 0 : MIN_SCORE_FOR_ANSWERS);

exports.lockEloByRevealingAnswers = async (req, res) => {
	const result = await Result.findById(req.params.id).select(
		"student exam score essayScore isTrial attemptNumber eloAward eloLocked createdAt",
	);
	if (!result) throw new HttpError(404, "Không tìm thấy kết quả");
	if (String(result.student) !== String(req.user._id)) {
		throw new HttpError(403, "Bạn không có quyền xem bài làm này");
	}
	const exam = await Exam.findById(result.exam).select("answerMinScore allowAnswersWithoutMinScore").lean();
	if (!exam) throw new HttpError(404, "Đề thi đã bị xóa");
	const answerMinScore = getAnswerMinScore(exam);
	if (answerMinScore > 0 && getAutomaticScore(result) < answerMinScore) {
		throw new HttpError(
			403,
			`Cần đạt từ ${answerMinScore} điểm mới được mở đáp án`,
		);
	}
	return res.json(await lockEloForAttempt(result, req.user));
};

async function lockEloForAttempt(result, user) {
	if (!STUDENT_ROLES.includes(user.role) || result.isTrial) {
		return { locked: false, eloAdjustment: 0 };
	}

	const examResults = await Result.find({
		student: user._id,
		exam: result.exam,
		isTrial: { $ne: true },
	})
		.select("score essayScore eloAward eloLocked createdAt")
		.sort({ createdAt: 1, _id: 1 })
		.lean();
	const resultIndex = examResults.findIndex(
		(item) => String(item._id) === String(result._id),
	);
	if (resultIndex < 0 || resultIndex >= 3) {
		return { locked: false, eloAdjustment: 0 };
	}

	const existingLock = examResults.find((item) => item.eloLocked);
	if (existingLock) {
		return {
			locked: true,
			newlyLocked: false,
			lockedResultId: String(existingLock._id),
			lockedAttemptNumber:
				examResults.findIndex(
					(item) => String(item._id) === String(existingLock._id),
				) + 1,
			eloAward: getResultEloAward(existingLock),
			eloAdjustment: 0,
		};
	}

	const targetAward = getResultEloAward(result);
	const currentContribution = examResults.reduce(
		(total, item) => total + (Number(item.eloAward) || 0),
		0,
	);
	const eloAdjustment = targetAward - currentContribution;
	let lockedResult;
	try {
		lockedResult = await Result.findOneAndUpdate(
			{ _id: result._id, eloLocked: { $ne: true } },
			{ $set: { eloLocked: true }, $inc: { eloAward: eloAdjustment } },
			{ returnDocument: "after" },
		);
	} catch (error) {
		if (error.code !== 11000) throw error;
		const concurrentLock = await Result.findOne({
			student: user._id,
			exam: result.exam,
			isTrial: { $ne: true },
			eloLocked: true,
		}).select("score essayScore");
		const lockedAttemptNumber =
			examResults.findIndex(
				(item) => String(item._id) === String(concurrentLock?._id),
			) + 1;
		return {
			locked: Boolean(concurrentLock),
			newlyLocked: false,
			lockedResultId: concurrentLock ? String(concurrentLock._id) : null,
			lockedAttemptNumber: lockedAttemptNumber || null,
			eloAward: concurrentLock ? getResultEloAward(concurrentLock) : 0,
			eloAdjustment: 0,
		};
	}
	if (!lockedResult) {
		const concurrentLock = await Result.findOne({
			student: user._id,
			exam: result.exam,
			isTrial: { $ne: true },
			eloLocked: true,
		}).select("score essayScore eloLocked");
		const lockedAttemptNumber =
			examResults.findIndex(
				(item) => String(item._id) === String(concurrentLock?._id),
			) + 1;
		return {
			locked: Boolean(concurrentLock),
			newlyLocked: false,
			lockedResultId: concurrentLock ? String(concurrentLock._id) : null,
			lockedAttemptNumber: lockedAttemptNumber || null,
			eloAward: concurrentLock ? getResultEloAward(concurrentLock) : 0,
			eloAdjustment: 0,
		};
	}

	try {
		await User.updateOne(
			{
				_id: user._id,
				role: user.role,
				$or: [{ elo: { $exists: false } }, { elo: null }],
			},
			{ $set: { elo: 1000 } },
		);
		if (eloAdjustment !== 0) {
			const userUpdate = await User.updateOne(
				{ _id: user._id, role: user.role },
				{ $inc: { elo: eloAdjustment } },
			);
			if (!userUpdate.matchedCount) {
				throw new Error("Không thể cập nhật Elo cho học sinh");
			}
		}
	} catch (error) {
		await Result.updateOne(
			{ _id: lockedResult._id, eloLocked: true },
			{
				$set: { eloLocked: false },
				$inc: { eloAward: -eloAdjustment },
			},
		);
		throw error;
	}

	return {
		locked: true,
		newlyLocked: true,
		lockedResultId: String(lockedResult._id),
		lockedAttemptNumber: resultIndex + 1,
		eloAward: targetAward,
		eloAdjustment,
	};
}

exports.revealQuestionSolution = async (req, res) => {
	const number = Number(req.params.number);
	if (!Number.isSafeInteger(number) || number < 1) throw new HttpError(400, "Số câu không hợp lệ");
	const result = await Result.findById(req.params.id)
		.select("student exam score essayScore isTrial +questionShuffle +answerReviewSnapshot").lean();
	if (!result) throw new HttpError(404, "Không tìm thấy kết quả");
	if (String(result.student) !== String(req.user._id)) throw new HttpError(403, "Bạn không có quyền xem bài làm này");
	const exam = await Exam.findById(result.exam).select("examType grade allGrades questions questionSolutions")
		.populate("questions", "type").lean();
	const questionOrder = exam?.examType !== "pdf" && exam
		? questionsInReviewOrder(sortBankExamQuestions(exam).questions, result.answerReviewSnapshot)
		: [];
	const questionId = orderBankQuestions(questionOrder, result.questionShuffle)[number - 1]?._id;
	if (!questionId) throw new HttpError(404, "Không tìm thấy câu hỏi");
	assertGradeAccess(req.user, exam.grade, {
		resourceName: "Đề thi này", action: "xem lời giải", requireGrade: true, allGrades: exam.allGrades,
	});
	const question = await Question.findById(questionId).select("explanation").lean();
	if (!question) throw new HttpError(404, "Không tìm thấy câu hỏi");
	const source = (exam.questionSolutions || []).find((item) => String(item.questionId) === String(questionId)) || question;
	const solution = solutionFields(source);
	if (!solution.showExplanation) throw new HttpError(404, "Câu này chưa có lời giải");
	const elo = await lockEloForAttempt(result, req.user);
	res.json({ ...solution, ...elo });
};

exports.getMyResults = async (req, res) => {
	const results = await Result.find({
		student: req.user._id,
		isTrial: req.user.role === "test" ? true : { $ne: true },
	})
		.select("-answers")
		.populate("exam", "title grade duration examType")
		.sort({ createdAt: -1 });
	res.json(results);
};

const HISTORY_PERIOD_DAYS = { today: 1, "last-7-days": 7, "last-30-days": 30 };
const DAY_MS = 24 * 60 * 60 * 1000;
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

function getSubmissionDateRange(days, now = Date.now()) {
	const midnight = Math.floor((now + VIETNAM_OFFSET_MS) / DAY_MS) * DAY_MS - VIETNAM_OFFSET_MS;
	return { $gte: new Date(midnight - (days - 1) * DAY_MS), $lt: new Date(midnight + DAY_MS) };
}

async function getStudentsWithoutSubmissions(studentFilter, skip, limit) {
	const lookupSubmission = (model, as, match = {}) => ({
		$lookup: {
			from: model.collection.name,
			localField: "_id",
			foreignField: "student",
			pipeline: [
				{ $match: { isTrial: { $ne: true }, ...match } },
				{ $limit: 1 },
				{ $project: { _id: 1 } },
			],
			as,
		},
	});
	const [data] = await User.aggregate([
		{ $match: { role: { $in: STUDENT_ROLES }, deletedAt: null, ...studentFilter } },
		lookupSubmission(Result, "regularSubmission"),
		{ $match: { "regularSubmission.0": { $exists: false } } },
		lookupSubmission(VSATAttempt, "vsatSubmission", { submittedAt: { $ne: null } }),
		{ $match: { "vsatSubmission.0": { $exists: false } } },
		{ $project: { name: 1, grade: 1, role: 1, createdAt: 1 } },
		{ $facet: {
			students: [{ $sort: { name: 1, _id: 1 } }, { $skip: skip }, { $limit: limit }],
			count: [{ $count: "total" }],
		} },
	]);
	return { students: data?.students ?? [], total: data?.count[0]?.total ?? 0 };
}

async function getHistoryAttemptNumber(result) {
	if (Number.isInteger(result.attemptNumber) && result.attemptNumber > 0) return result.attemptNumber;
	if (!result.student || !result.exam) return null;
	const earlier = await Result.countDocuments({
		student: result.student._id,
		exam: result.exam._id,
		isTrial: { $ne: true },
		$or: [
			{ createdAt: { $lt: result.createdAt } },
			{ createdAt: result.createdAt, _id: { $lt: result._id } },
		],
	});
	return earlier + 1;
}

async function getRecentVSATResults(topic, { student, createdAt }, { page, skip, limit }) {
	const filter = {
		isTrial: { $ne: true },
		submittedAt: createdAt ?? { $ne: null },
		...(student && { student }),
	};
	if (topic === "general") {
		filter.exam = { $nin: await VSATTopic.distinct("exams") };
	} else if (topic !== "all") {
		if (!isObjectIdOrHexString(topic)) throw new HttpError(400, "Chủ đề VSAT không hợp lệ.");
		const room = await VSATTopic.findById(topic).select("exams").lean();
		if (!room) throw new HttpError(404, "Không tìm thấy chủ đề VSAT.");
		filter.exam = { $in: room.exams };
	}
	const [attempts, total] = await Promise.all([
		VSATAttempt.find(filter)
			.select("student exam rawScore maxScore submittedAt review.exam.title")
			.populate("student", "name grade role")
			.populate("exam", "title")
			.sort({ submittedAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
		VSATAttempt.countDocuments(filter),
	]);
	const results = await Promise.all(attempts.map(async (attempt) => {
		const earlier = attempt.student && attempt.exam ? await VSATAttempt.countDocuments({
			student: attempt.student._id,
			exam: attempt.exam._id,
			isTrial: { $ne: true },
			$or: [
				{ submittedAt: { $ne: null, $lt: attempt.submittedAt } },
				{ submittedAt: attempt.submittedAt, _id: { $lt: attempt._id } },
			],
		}) : null;
		return {
			_id: attempt._id,
			vsat: true,
			studentName: attempt.student?.name || "Tài khoản đã xóa",
			studentGrade: attempt.student?.grade ?? null,
			studentRole: attempt.student?.role ?? null,
			examTitle: attempt.review?.exam?.title || attempt.exam?.title || "Đề thi đã xóa",
			attemptNumber: earlier == null ? null : earlier + 1,
			score: attempt.rawScore,
			maxScore: attempt.maxScore,
			createdAt: attempt.submittedAt,
		};
	}));
	return { page, totalPages: Math.ceil(total / limit), results };
}

exports.getAdminRecentResults = async (req, res) => {
	const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 25, maxLimit: 100 });
	const name = String(req.query.name || "").trim().slice(0, 100);
	const grade = String(req.query.grade || "").trim();
	const period = String(req.query.period || "all");
	const vsatTopic = String(req.query.vsatTopic || "");
	const nameFilter = name ? { name: { $regex: escapeRegex(name), $options: "i" } } : {};
	let gradeFilter = {};
	if (grade === "unassigned") {
		gradeFilter = { role: "student", grade: null };
	} else if (grade) {
		const numericGrade = Number(grade);
		if (!GRADES.includes(numericGrade)) throw new HttpError(400, "Khối lớp không hợp lệ.");
		gradeFilter = numericGrade === 12
			? { $or: [{ role: "student", grade: 12 }, { role: "vsat" }] }
			: { role: "student", grade: numericGrade };
	}
	const studentFilter = { ...nameFilter, ...gradeFilter };
	if (period === "not-submitted") {
		const { students, total } = await getStudentsWithoutSubmissions(studentFilter, skip, limit);
		return res.json({ page, total, totalPages: Math.ceil(total / limit), students });
	}

	const filter = { isTrial: { $ne: true } };
	if (Object.hasOwn(HISTORY_PERIOD_DAYS, period)) {
		filter.createdAt = getSubmissionDateRange(HISTORY_PERIOD_DAYS[period]);
	} else if (period !== "all") {
		throw new HttpError(400, "Bộ lọc thời gian nộp không hợp lệ.");
	}
	if (name || grade) {
		const students = await User.distinct("_id", studentFilter);
		filter.student = { $in: students };
	}
	if (vsatTopic) return res.json(await getRecentVSATResults(vsatTopic, filter, { page, skip, limit }));
	const [results, total] = await Promise.all([
		Result.find(filter)
			.select("student exam attemptNumber score essayScore essayMaxScore createdAt")
			.populate("student", "name grade role")
			.populate({
				path: "exam",
				select: "title examType scoringMode answerKey.type answerKey.points answerKey.correctAnswer questions questionConfigs questionOverrides",
				populate: {
					path: "questions",
					select: "type statements.key statements.answer matching.pairs",
				},
			})
			.sort({ createdAt: -1, _id: -1 })
			.skip(skip)
			.limit(limit)
			.lean(),
		Result.countDocuments(filter),
	]);
	const automaticMaxByExam = new Map();
	for (const { exam } of results) {
		if (exam && !automaticMaxByExam.has(String(exam._id))) {
			automaticMaxByExam.set(String(exam._id), getHistoryAutomaticMax(exam));
		}
	}
	res.json({
		page,
		totalPages: Math.ceil(total / limit),
		results: await Promise.all(results.map(async (result) => ({
			_id: result._id,
			studentName: result.student?.name || "Tài khoản đã xóa",
			studentGrade: result.student?.grade ?? null,
			studentRole: result.student?.role ?? null,
			examTitle: result.exam?.title || "Đề thi đã xóa",
			attemptNumber: await getHistoryAttemptNumber(result),
			score: result.score,
			maxScore: result.exam
				? roundPoints(automaticMaxByExam.get(String(result.exam._id)) + (result.essayMaxScore ?? 0))
				: null,
			...(result.essayMaxScore > 0 && { essayPending: result.essayScore == null, essayScore: result.essayScore }),
			createdAt: result.createdAt,
		}))),
	});
};

exports.getLeaderboard = async (req, res) => {
	const [students, performances] = await Promise.all([
		User.find({ role: { $in: STUDENT_ROLES }, deletedAt: null })
			.select("name elo createdAt")
			.lean(),
		Result.aggregate([
			{ $match: { isTrial: { $ne: true } } },
			{ $sort: { score: -1, timeTaken: 1, createdAt: 1 } },
			{
				$group: {
					_id: { student: "$student", exam: "$exam" },
					bestScore: { $first: "$score" },
				},
			},
			{
				$group: {
					_id: "$_id.student",
					averageBestScore: { $avg: "$bestScore" },
					examsAttempted: { $sum: 1 },
				},
			},
		]),
	]);
	const performanceByStudent = new Map(
		performances.map((item) => [String(item._id), item]),
	);
	const vsatCounts = req.user.role === "admin"
		? await countVSATExams(students.map((student) => student._id))
		: null;
	const leaderboard = students.map((student) => {
		const performance = performanceByStudent.get(String(student._id));
		return {
			_id: student._id,
			name: student.name,
			elo: student.elo ?? 1000,
			averageBestScore: performance?.averageBestScore ?? 0,
			examsAttempted: performance?.examsAttempted ?? 0,
			...(vsatCounts && { vsatExamCount: vsatCounts.get(String(student._id)) ?? 0 }),
			createdAt: student.createdAt,
		};
	});
	leaderboard.sort(
		(a, b) =>
			b.elo - a.elo ||
			b.averageBestScore - a.averageBestScore ||
			b.examsAttempted - a.examsAttempted ||
			new Date(a.createdAt) - new Date(b.createdAt) ||
			a.name.localeCompare(b.name, "vi"),
	);
	res.json(
		leaderboard.map((student, index) => ({
			...student,
			averageBestScore: round(student.averageBestScore),
			rank: index + 1,
		})),
	);
};

const summarize = (results) => {
	const scores = results.map((result) => result.score);
	const count = scores.length;
	return {
		submissions: count,
		students: new Set(results.map((r) => String(r.student?._id))).size,
		average: count ? round(scores.reduce((a, b) => a + b, 0) / count) : 0,
		highest: count ? Math.max(...scores) : 0,
		lowest: count ? Math.min(...scores) : 0,
		passRate: count
			? round((scores.filter((s) => s >= PASS_SCORE).length / count) * 100)
			: 0,
		distribution: SCORE_BUCKETS.map(({ label, min, max }) => ({
			label,
			count: scores.filter((s) => s >= min && s < max).length,
		})),
	};
};

const buildQuestionStats = (questions, results) => {
	const questionById = new Map(questions.map((q) => [String(q._id), q]));
	const statsMap = new Map();
	for (const question of questions) {
		statsMap.set(String(question._id), {
			_id: question._id,
			type: question.type || "mcq",
			content: question.content,
			correct: 0,
			earnedUnits: 0,
			correctAnswer: question.correctAnswer,
		});
	}
	for (const result of results) {
		for (const answer of result.answers || []) {
			const qId = String(answer.questionId);
			const stat = statsMap.get(qId);
			const question = questionById.get(qId);
			if (!stat || !question) continue;
			const graded = gradeBankQuestionReview(
				applySavedQuestionKey(question, result.answerReviewSnapshot),
				answer.selectedOption,
			);
			stat.earnedUnits += graded.earnedRatio;
			if (graded.isCorrect) stat.correct += 1;
		}
	}
	return [...statsMap.values()].map(({ earnedUnits, ...stat }) => ({
		...stat,
		correctRate: results.length
			? round((earnedUnits / results.length) * 100)
			: 0,
	}));
};

exports.getExamResults = async (req, res) => {
	const exam = await Exam.findById(req.params.examId).populate(
		"questions",
		"type content correctAnswer statements shortAnswer matching.pairs",
	);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề thi");
	assertOwner(exam.createdBy, req.user);
	applyQuestionOverrides(exam);
	sortBankExamQuestions(exam);

	const results = await Result.find({ exam: exam._id, isTrial: { $ne: true } })
		.select("+answerReviewSnapshot")
		.populate("student", "name email")
		.sort({ score: -1, timeTaken: 1 })
		.lean();

	const questionCount =
		exam.examType === "pdf"
			? (exam.answerKey?.length ?? 0)
			: exam.questions.length + (exam.essayQuestions?.length ?? 0);

	const bankScoring = exam.examType === "pdf" ? null : computeBankExamScore(exam, []);
	const maxScore =
		exam.examType === "pdf"
			? getPdfMaxScore(exam)
			: roundPoints(bankScoring.maxScore + essayMax(exam.essayQuestions));

	res.json({
		exam: {
			_id: exam._id,
			title: exam.title,
			grade: exam.grade,
			allGrades: exam.allGrades,
			duration: exam.duration,
			examType: exam.examType || "bank",
			...(bankScoring && { scoringMode: bankScoring.scoringMode }),
			questionCount,
			maxScore,
		},
		summary: summarize(results),
		questionStats:
			exam.examType === "pdf"
				? []
				: buildQuestionStats(exam.questions, results),
		results: results.map(({ answers, answerReviewSnapshot, ...result }) => ({
			...result,
			wrongQuestions: getWrongQuestionsForResult(exam, { answers, answerReviewSnapshot }),
		})),
	});
};

exports.saveEssayScore = async (req, res) => {
	const result = await Result.findOne({ _id: req.params.id, student: req.user._id })
		.select("essayMaxScore essayScore").lean();
	if (!result) throw new HttpError(404, "Không tìm thấy bài làm của bạn.");
	if (!(result.essayMaxScore > 0)) throw new HttpError(400, "Bài này không có phần tự luận.");
	const { essayScore } = req.body;
	if (!Number.isFinite(essayScore) || essayScore < 0 || essayScore > result.essayMaxScore ||
		Math.abs(essayScore - roundPoints(essayScore)) > 1e-8)
		throw new HttpError(400, `Điểm tự chấm phải từ 0 đến ${result.essayMaxScore}, tối đa hai chữ số thập phân.`);

	const updated = await Result.findOneAndUpdate(
		{ _id: result._id, student: req.user._id, essayScore: null },
		[{ $set: { essayScore, score: { $round: [{ $add: ["$score", essayScore] }, 2] } } }],
		{ updatePipeline: true, returnDocument: "after" },
	).select("score essayScore").lean();
	if (!updated) throw new HttpError(409, "Điểm tự luận của lượt này đã được lưu. Hãy tải lại bài làm.");
	res.json({ score: updated.score, essayScore: updated.essayScore, automaticScore: getAutomaticScore(updated) });
};

exports.getResultDetail = async (req, res) => {
	const result = await Result.findById(req.params.id)
		.select("+answerReviewSnapshot +essayQuestions +questionShuffle")
		.populate("student", "name email")
		.populate({
			path: "exam",
			select:
				"title grade allGrades duration examType pdfUrl answerKey questions questionConfigs questionSolutions questionOverrides createdBy answerMinScore allowAnswersWithoutMinScore",
			populate: {
				path: "questions",
				select:
					"type content options correctAnswer statements shortAnswer matching explanation image topic difficulty",
			},
		});
	if (!result) throw new HttpError(404, "Không tìm thấy kết quả");

	if (LEARNER_ROLES.includes(req.user.role)) {
		if (String(result.student?._id) !== String(req.user._id))
			throw new HttpError(403, "Bạn không có quyền xem bài làm này");
	} else {
		assertOwner(result.exam?.createdBy, req.user);
	}
	if (!result.exam) throw new HttpError(404, "Đề thi đã bị xóa");
	assertGradeAccess(req.user, result.exam.grade, {
		resourceName: "Đề thi này",
		action: "xem lại bài thi",
		requireGrade: true,
		allGrades: result.exam.allGrades,
	});

	const isPdf = result.exam.examType === "pdf";
	const answerMinScore = getAnswerMinScore(result.exam);
	const canRevealAnswers = !LEARNER_ROLES.includes(req.user.role) ||
		answerMinScore === 0 || getAutomaticScore(result) >= answerMinScore;
	applyQuestionOverrides(result.exam);
	sortBankExamQuestions(result.exam);

	if (isPdf) {
		const currentAnswerKey = result.exam.answerKey || [];
		const savedAnswerKey = result.answerReviewSnapshot?.examType === "pdf"
			? result.answerReviewSnapshot.answerKey
			: null;
		const reviewAnswerKey = Array.isArray(savedAnswerKey) ? savedAnswerKey : currentAnswerKey;
		const selectedByNum = new Map(
			result.answers.map((a) => [Number(a.questionNumber), a.selectedOption]),
		);

		const stats = {
			mcq: { correct: 0, total: 0, earnedPoints: 0, maxPoints: 0 },
			tf: {
				correctSub: 0,
				totalSub: 0,
				correctQuestions: 0,
				totalQuestions: 0,
				earnedPoints: 0,
				maxPoints: 0,
			},
			short: { correct: 0, total: 0, earnedPoints: 0, maxPoints: 0 },
		};

		const review = reviewAnswerKey.map((item) => {
			const chosen = selectedByNum.get(item.number) ?? null;
			const unitPoints =
				item.points !== undefined && item.points !== null
					? item.points
					: item.type === "short"
						? 0.5
						: 0.25;

			if (item.type === "tf") {
				const correctParts = (item.correctAnswer || "").split(",");
				const chosenParts = chosen ? chosen.split(",") : [];
				let matchedSub = 0;

				const subResults = correctParts.map((correctVal, idx) => {
					const userVal = chosenParts[idx] || null;
					const isSubRight = Boolean(userVal && userVal === correctVal);
					if (isSubRight) matchedSub += 1;
					return {
						label: TF_SUB_LABELS[idx] || String(idx + 1),
						selected: userVal,
						correct: correctVal,
						isCorrect: isSubRight,
					};
				});

				const earned = round(matchedSub * unitPoints);
				const max = round(correctParts.length * unitPoints);
				const allRight =
					matchedSub === correctParts.length && correctParts.length > 0;

				stats.tf.totalQuestions += 1;
				stats.tf.totalSub += correctParts.length;
				stats.tf.correctSub += matchedSub;
				if (allRight) stats.tf.correctQuestions += 1;
				stats.tf.earnedPoints = round(stats.tf.earnedPoints + earned);
				stats.tf.maxPoints = round(stats.tf.maxPoints + max);

				return {
					_id: `pdf-q-${item.number}`,
					number: item.number,
					type: "tf",
					selectedOption: chosen,
					correctAnswer: item.correctAnswer,
					points: unitPoints,
					earnedPoints: earned,
					maxPoints: max,
					isCorrect: allRight,
					subResults,
				};
			}

			if (item.type === "short") {
				const isRight = Boolean(
					chosen &&
						normalizeShortAnswer(chosen) ===
							normalizeShortAnswer(item.correctAnswer),
				);
				const earned = isRight ? round(unitPoints) : 0;

				stats.short.total += 1;
				if (isRight) stats.short.correct += 1;
				stats.short.earnedPoints = round(stats.short.earnedPoints + earned);
				stats.short.maxPoints = round(stats.short.maxPoints + unitPoints);

				return {
					_id: `pdf-q-${item.number}`,
					number: item.number,
					type: "short",
					selectedOption: chosen,
					correctAnswer: item.correctAnswer,
					points: unitPoints,
					earnedPoints: earned,
					maxPoints: round(unitPoints),
					isCorrect: isRight,
				};
			}

			const isRight = Boolean(chosen && chosen === item.correctAnswer);
			const earned = isRight ? round(unitPoints) : 0;

			stats.mcq.total += 1;
			if (isRight) stats.mcq.correct += 1;
			stats.mcq.earnedPoints = round(stats.mcq.earnedPoints + earned);
			stats.mcq.maxPoints = round(stats.mcq.maxPoints + unitPoints);

			return {
				_id: `pdf-q-${item.number}`,
				number: item.number,
				type: "mcq",
				selectedOption: chosen,
				correctAnswer: item.correctAnswer,
				points: unitPoints,
				earnedPoints: earned,
				maxPoints: round(unitPoints),
				isCorrect: isRight,
			};
		});
		const answerByQuestion = new Map(currentAnswerKey.map((item) => [
			`${item.type}-${item.number}`, item,
		]));
		const reviewWithSolutions = review.map((item) => ({
			...item,
			...solutionFields(answerByQuestion.get(`${item.type}-${item.number}`)),
		}));

		return res.json({
			_id: result._id,
			score: result.score,
			canRevealAnswers,
			answerMinScore,
			correctCount: result.correctCount,
			totalQuestions: result.totalQuestions,
			timeTaken: result.timeTaken,
			createdAt: result.createdAt,
			attemptNumber: result.attemptNumber,
			paperInvalidShort: result.paperInvalidShort,
			paperWrongExamCode: result.paperWrongExamCode,
			eloAward: result.eloAward,
			student: result.student,
			exam: {
				_id: result.exam._id,
				title: result.exam.title,
				grade: result.exam.grade,
				duration: result.exam.duration,
				examType: "pdf",
				pdfUrl: result.exam.pdfUrl,
			},
			stats,
			review: reviewWithSolutions,
		});
	}

	const selected = new Map(
		result.answers.map((a) => [String(a.questionId), a.selectedOption]),
	);
	const solutionsByQuestion = new Map(
		(result.exam.questionSolutions || []).map((solution) => [
			String(solution.questionId),
			solution,
		]),
	);
	const pointsByQuestion = new Map(
		(result.exam.questionConfigs || []).map((cfg) => [
			String(cfg.questionId),
			Number(cfg.points),
		]),
	);
	const savedPointsByQuestion = result.answerReviewSnapshot?.examType === "bank"
		? result.answerReviewSnapshot.questionConfigs
		: null;
	const originalQuestions = questionsInReviewOrder(result.exam.questions, result.answerReviewSnapshot);
	const displayedQuestions = orderBankQuestions(originalQuestions, result.questionShuffle);

	res.json({
		_id: result._id,
		score: result.score,
		canRevealAnswers,
		answerMinScore,
		...(result.essayQuestions?.length && {
			essay: {
				questions: result.essayQuestions,
				maxScore: result.essayMaxScore,
				score: result.essayScore ?? null,
				automaticScore: getAutomaticScore(result),
			},
		}),
		correctCount: result.correctCount,
		totalQuestions: result.totalQuestions,
		timeTaken: result.timeTaken,
		createdAt: result.createdAt,
		attemptNumber: result.attemptNumber,
		paperInvalidShort: result.paperInvalidShort,
		paperWrongExamCode: result.paperWrongExamCode,
		eloAward: result.eloAward,
		student: result.student,
		exam: {
			_id: result.exam._id,
			title: result.exam.title,
			grade: result.exam.grade,
			duration: result.exam.duration,
			examType: "bank",
		},
		review: displayedQuestions.map((question, index) => {
			const qId = String(question._id);
			const reviewQuestion = applySavedQuestionKey(question, result.answerReviewSnapshot);
			const solution = solutionsByQuestion.get(qId);
			const effectiveSolution = solution
				? solutionFields(solution)
				: solutionFields(question);
			const chosen = selected.get(qId) ?? null;
			const graded = gradeBankQuestionReview(reviewQuestion, chosen);
			const unitPoints = savedPointsByQuestion
				? savedPointsByQuestion[qId]
				: pointsByQuestion.get(qId);
			const { maxPoints, earnedPoints } = gradeBankQuestionWithConfig(
				reviewQuestion, chosen, unitPoints ?? getDefaultBankUnitPoints(reviewQuestion),
			);
			const rawQuestion = reviewQuestion.toObject?.() || reviewQuestion;
			const normalizedMatching = reviewQuestion.matching
				? {
						...rawQuestion.matching,
						pairs: normalizeMatchingPairs(reviewQuestion.matching.pairs),
					}
				: rawQuestion.matching;

			return displayBankQuestion({
				...rawQuestion,
				...(reviewQuestion.matching ? { matching: normalizedMatching } : {}),
				...(LEARNER_ROLES.includes(req.user.role) ? {
					showExplanation: effectiveSolution.showExplanation,
					explanation: "",
					explanationImageUrl: "",
				} : effectiveSolution),
				number: index + 1,
				originalOptionLabels: originalOptionLabels(result.questionShuffle, qId),
				points: round(maxPoints),
				maxPoints: round(maxPoints),
				earnedPoints: round(earnedPoints),
				selectedOption: chosen,
				isCorrect: graded.isCorrect,
				...(graded.subResults ? { subResults: graded.subResults } : {}),
			}, result.questionShuffle);
		}),
	});
};
