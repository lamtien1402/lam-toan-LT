const fs = require("node:fs");
const path = require("node:path");
const { Readable } = require("node:stream");
const Exam = require("../models/Exam");
const Question = require("../models/Question");
const { applyQuestionOverrides, prepareQuestions, saveWithQuestions, sortBankExamQuestions } = require("../utils/examQuestions");
const { createExamShuffle, orderBankQuestions, orderEssayQuestions, originalAnswer, displayBankQuestion } = require("../utils/examShuffle");
const { resolveExamFolder } = require("../utils/examFolder");
const Result = require("../models/Result");
const ExamAttempt = require("../models/ExamAttempt");
const User = require("../models/User");
const { getEloAward, getResultEloAward } = require("../utils/elo");
const { normalizeEssayQuestions, essayMax, roundPoints } = require("../utils/essayQuestions");
const assertGradeAccess = require("../utils/gradeAccess");
const recordAdminAction = require("../utils/adminAudit");
const { regularSolutionStages } = require("../utils/solutionBadge");
const escapeRegex = require("../utils/escapeRegex");
const { generateCandidateNumber, generatePaperExamCode, matchesPaperExamCode, validatePaperIdentity, validatePaperShortAnswers } = require("../utils/paperExam");
const { LEARNER_ROLES, STUDENT_ROLES, MCQ_OPTIONS, TF_OPTIONS } = require("../constants");
const {
	HttpError,
	assertOwner,
	safeSort,
	definedOnly,
} = require("../utils/http");

const SUBMIT_GRACE_SECONDS = 60;
const SORT_FIELDS = ["createdAt", "-createdAt", "duration", "-duration", "title"];
const TF_STATEMENT_KEYS = ["a", "b", "c", "d"];

const getOrStartAttempt = async (student, exam, mode, questionShuffle, displayMode) => {
	const filter = { student, exam };
	const layout = { displayMode, ...(displayMode === "paper" && {
		candidateNumber: generateCandidateNumber(), paperExamCode: generatePaperExamCode(),
	}) };
	try {
		return await ExamAttempt.findOneAndUpdate(
			filter,
			{ $setOnInsert: { startedAt: new Date(), mode, ...layout, ...(questionShuffle && { questionShuffle }) } },
			{ upsert: true, returnDocument: "after" },
		);
	} catch (error) {
		if (error.code === 11000) return ExamAttempt.findOne(filter);
		throw error;
	}
};

const secondsSince = (date) => Math.floor((Date.now() - date.getTime()) / 1000);

const findOwnedExam = async (id, user) => {
	const exam = await Exam.findById(id);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề thi");
	assertOwner(exam.createdBy, user);
	return exam;
};

const readAnswerAccessSetting = (req) => {
	const minimum = req.body.answerMinScore;
	const value = req.body.allowAnswersWithoutMinScore;
	if (minimum === undefined && value === undefined) return {};
	if (req.user.role !== "admin")
		throw new HttpError(403, "Chỉ admin được thiết lập điều kiện xem đáp án.");
	if (minimum !== undefined) {
		if (minimum === null || (typeof minimum === "string" && minimum.trim() === "")) {
			return { answerMinScore: null, allowAnswersWithoutMinScore: false };
		}
		if (typeof minimum === "number" || typeof minimum === "string") {
			const score = Number(minimum);
			if (Number.isFinite(score) && score >= 0) {
				return { answerMinScore: score, allowAnswersWithoutMinScore: score === 0 };
			}
		}
		throw new HttpError(400, "Điểm tối thiểu để xem đáp án phải là số từ 0 trở lên.");
	}
	if (value === true || value === "true") return { answerMinScore: null, allowAnswersWithoutMinScore: true };
	if (value === false || value === "false") return { answerMinScore: null, allowAnswersWithoutMinScore: false };
	throw new HttpError(400, "Điều kiện xem đáp án không hợp lệ.");
};

const readShuffleSetting = (req) => {
	const value = req.body.shuffleQuestions;
	if (value === undefined) return undefined;
	if (req.user.role !== "admin") throw new HttpError(403, "Chỉ admin được thiết lập trộn câu.");
	if (typeof value !== "boolean") throw new HttpError(400, "Thiết lập trộn câu không hợp lệ.");
	return value;
};

const readAllGradesSetting = (req, existing) => {
	const value = req.body.allGrades;
	if (value !== undefined && req.user.role !== "admin")
		throw new HttpError(403, "Chỉ admin được thiết lập đề dành cho tất cả khối.");
	if (value !== undefined && ![true, false, "true", "false"].includes(value))
		throw new HttpError(400, "Phạm vi khối lớp không hợp lệ.");

	const allGrades = value === undefined ? existing?.allGrades === true : value === true || value === "true";
	if (allGrades && (req.body.category ?? existing?.category) === "vsat")
		throw new HttpError(400, "Tùy chọn tất cả khối chỉ dùng cho đề thi thường.");
	return allGrades;
};

const sameQuestions = (exam, ids) =>
	exam.questions.length === ids.length &&
	exam.questions.every((id, index) => String(id) === String(ids[index]));

const normalizeSolutionFields = (source = {}, label = "câu hỏi") => {
	const explanation = String(source.explanation || "");
	const hasExplanation = Boolean(explanation.trim());
	if (explanation.length > 20_000)
		throw new HttpError(400, `Lời giải ${label} không được dài quá 20.000 ký tự`);
	const explanationImageUrl = String(source.explanationImageUrl || "").trim();
	if (explanationImageUrl && !/^https:\/\/\S+$/i.test(explanationImageUrl))
		throw new HttpError(400, `Ảnh lời giải ${label} cần được tải lên từ trình quản lý đề`);
	const showExplanation = typeof source.showExplanation === "boolean"
		? source.showExplanation
		: Boolean(hasExplanation || explanationImageUrl);
	if (showExplanation && !hasExplanation && !explanationImageUrl)
		throw new HttpError(400, `Vui lòng nhập nội dung hoặc thêm ảnh cho lời giải ${label}`);
	return { showExplanation, explanation, explanationImageUrl };
};

const normalizePdfAnswerKey = (items) => {
	if (!Array.isArray(items) || items.length === 0)
		throw new HttpError(400, "Vui lòng thiết lập ít nhất 1 câu hỏi và đáp án");

	return items.map((item) => {
		const number = Number(item?.number);
		const type = item?.type;
		const answer = String(item?.correctAnswer ?? "").trim();
		if (!Number.isInteger(number) || number < 1)
			throw new HttpError(400, "Số thứ tự câu hỏi trong bảng đáp án không hợp lệ");

		if (type === "mcq" && !MCQ_OPTIONS.includes(answer))
			throw new HttpError(
				400,
				`Vui lòng chọn đáp án A, B, C hoặc D cho Câu ${number}`,
			);
		if (type === "tf") {
			const parts = answer.split(",");
			if (parts.length !== 4 || parts.some((part) => !TF_OPTIONS.includes(part)))
				throw new HttpError(
					400,
					`Vui lòng chọn Đúng hoặc Sai cho đủ 4 ý của Câu ${number}`,
				);
		}
		if (type === "short" && !answer)
			throw new HttpError(400, `Vui lòng nhập đáp án cho Câu ${number}`);
		if (!["mcq", "tf", "short"].includes(type))
			throw new HttpError(400, `Loại câu hỏi của Câu ${number} không hợp lệ`);

		return {
			number,
			type,
			correctAnswer: type === "short" ? answer.slice(0, 4) : answer,
			points:
				item.points !== undefined && item.points !== null
					? Math.max(0, Number(item.points))
					: type === "short"
						? 0.5
						: 0.25,
			...normalizeSolutionFields(item, `câu ${number}`),
		};
	});
};

const normalizeQuestionSolutions = (solutions, questionIds) => {
	if (!Array.isArray(solutions)) return [];
	const allowedIds = new Set(questionIds.map(String));
	const seen = new Set();
	return solutions.map((solution) => {
		const questionId = String(solution?.questionId || "");
		if (!allowedIds.has(questionId) || seen.has(questionId))
			throw new HttpError(400, "Lời giải cần gắn với một câu hỏi đã chọn trong đề");
		seen.add(questionId);
		return {
			questionId,
			...normalizeSolutionFields(solution, `câu hỏi ${questionId}`),
		};
	});
};

const getDefaultBankUnitPoints = (question) =>
	question?.type === "short" ? 0.5 : 0.25;

const resolveScoringMode = (exam) =>
	exam?.scoringMode === "manual" ? "manual" : "auto10";

const normalizeQuestionConfigs = (configs, questionIds, questionsById = new Map()) => {
	const allowedIds = new Set(questionIds.map(String));
	const configMap = new Map();

	let parsedConfigs = configs;
	if (typeof parsedConfigs === "string") {
		try {
			parsedConfigs = JSON.parse(parsedConfigs);
		} catch {
			parsedConfigs = [];
		}
	}

	if (Array.isArray(parsedConfigs)) {
		for (const cfg of parsedConfigs) {
			const qId = String(cfg?.questionId || "");
			if (!allowedIds.has(qId)) continue;
			const pts = Number(cfg?.points);
			configMap.set(qId, Number.isFinite(pts) && pts >= 0 ? pts : 0);
		}
	}

	return questionIds.map((id) => {
		const key = String(id);
		const fallback = getDefaultBankUnitPoints(questionsById.get(key));
		return {
			questionId: id,
			points: configMap.has(key) ? configMap.get(key) : fallback,
		};
	});
};

// Chuẩn hóa đáp án trả lời ngắn (bỏ khoảng trắng thừa, đổi "." thành ",")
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

const bankAnswerKey = (question) => {
	switch (question.type || "mcq") {
		case "tf":
			return JSON.stringify((question.statements || []).map(({ key, answer }) => [key, answer]));
		case "short":
			return normalizeShortAnswer(question.shortAnswer);
		case "matching":
			return JSON.stringify(Object.entries(normalizeMatchingPairs(question.matching?.pairs)).sort());
		default:
			return String(question.correctAnswer ?? "").trim();
	}
};

async function bankAnswersChanged(exam, overrides) {
	const currentOverrides = new Map(
		exam.questionOverrides.map(({ questionId, fields }) => [String(questionId), fields]),
	);
	const questions = await Question.find({ _id: { $in: overrides.map(({ questionId }) => questionId) } })
		.select("type correctAnswer shortAnswer statements matching")
		.lean();
	const byId = new Map(questions.map((question) => [String(question._id), question]));
	return overrides.some(({ questionId, fields }) => {
		const source = byId.get(questionId);
		if (!source) return true;
		return bankAnswerKey({ ...source, ...currentOverrides.get(questionId) }) !== bankAnswerKey({ ...source, ...fields });
	});
}

const getMatchingPairCount = (question) => {
	const pairs = question?.matching?.pairs;
	if (!pairs) return 0;
	const entries =
		pairs instanceof Map ? Array.from(pairs.entries()) : Object.entries(pairs);
	return entries.filter(([, v]) => String(v ?? "").trim() !== "").length;
};

const gradeBankQuestionWithConfig = (question, selectedOption, unitPoints) => {
	const qType = question?.type || "mcq";
	const pts = Number.isFinite(Number(unitPoints)) ? Math.max(0, Number(unitPoints)) : 0;

	if (qType === "tf") {
		const statements = Array.isArray(question?.statements) ? question.statements : [];
		const maxPoints = statements.length * pts;
		if (statements.length === 0) return { earnedPoints: 0, maxPoints: 0, isFullCorrect: false };
		const chosenMap =
			selectedOption && typeof selectedOption === "object" && !Array.isArray(selectedOption)
				? selectedOption
				: {};
		let matched = 0;
		for (const stmt of statements) {
			if (chosenMap[stmt.key] && chosenMap[stmt.key] === stmt.answer) {
				matched += 1;
			}
		}
		return {
			earnedPoints: matched * pts,
			maxPoints,
			isFullCorrect: matched === statements.length,
		};
	}

	if (qType === "short") {
		const expected = normalizeShortAnswer(question?.shortAnswer);
		const actual = normalizeShortAnswer(selectedOption);
		const ok = Boolean(expected) && actual === expected;
		return { earnedPoints: ok ? pts : 0, maxPoints: pts, isFullCorrect: ok };
	}

	if (qType === "matching") {
		const expectedPairs = normalizeMatchingPairs(question?.matching?.pairs);
		const keys = Object.keys(expectedPairs);
		const pairCount = keys.length || getMatchingPairCount(question);
		const maxPoints = pairCount * pts;
		if (keys.length === 0) return { earnedPoints: 0, maxPoints: 0, isFullCorrect: false };
		const actualPairs = normalizeMatchingPairs(selectedOption);
		let matched = 0;
		for (const k of keys) {
			if (actualPairs[k] && actualPairs[k] === expectedPairs[k]) {
				matched += 1;
			}
		}
		return {
			earnedPoints: matched * pts,
			maxPoints,
			isFullCorrect: matched === keys.length,
		};
	}

	const ok =
		Boolean(question?.correctAnswer) &&
		String(selectedOption ?? "").trim() === String(question.correctAnswer).trim();
	return { earnedPoints: ok ? pts : 0, maxPoints: pts, isFullCorrect: ok };
};

exports.gradeBankQuestionWithConfig = gradeBankQuestionWithConfig;
exports.getDefaultBankUnitPoints = getDefaultBankUnitPoints;

const computeBankExamScore = (exam, answersSource) => {
	const questions = Array.isArray(exam.questions) ? exam.questions : [];
	const totalQuestions = questions.length;
	const answerMap = new Map(
		(answersSource || [])
			.filter((ans) => ans?.questionId)
			.map((ans) => [String(ans.questionId), ans.selectedOption]),
	);
	const configMap = new Map(
		(exam.questionConfigs || []).map((cfg) => [
			String(cfg.questionId),
			Number(cfg.points),
		]),
	);

	let totalEarned = 0;
	let totalMax = 0;
	let correctCount = 0;

	for (const question of questions) {
		const qKey = String(question._id);
		const unitPoints = configMap.has(qKey)
			? configMap.get(qKey)
			: getDefaultBankUnitPoints(question);
		const graded = gradeBankQuestionWithConfig(
			question,
			answerMap.get(qKey),
			unitPoints,
		);
		totalEarned += graded.earnedPoints;
		totalMax += graded.maxPoints;
		if (graded.isFullCorrect) correctCount += 1;
	}

	const scoringMode = resolveScoringMode(exam);
	const score =
		totalMax <= 0
			? 0
			: scoringMode === "manual"
				? parseFloat(totalEarned.toFixed(2))
				: parseFloat(((totalEarned / totalMax) * 10).toFixed(2));

	return {
		score,
		correctCount,
		totalQuestions,
		maxScore: parseFloat(totalMax.toFixed(2)),
		scoringMode,
	};
};
exports.computeBankExamScore = computeBankExamScore;

const normalizeAnswers = (questions, answers) => {
	const questionMap = new Map(questions.map((q) => [String(q._id), q]));
	const selected = new Map();

	for (const answer of Array.isArray(answers) ? answers : []) {
		const qId = String(answer?.questionId || "");
		const question = questionMap.get(qId);
		if (!question) continue;
		const qType = question.type || "mcq";

		if (qType === "mcq" && MCQ_OPTIONS.includes(answer.selectedOption)) {
			selected.set(qId, answer.selectedOption);
		} else if (qType === "short" && String(answer.selectedOption ?? "").trim()) {
			selected.set(qId, normalizeShortAnswer(answer.selectedOption));
		} else if (
			qType === "tf" &&
			answer.selectedOption &&
			typeof answer.selectedOption === "object" &&
			!Array.isArray(answer.selectedOption)
		) {
			const normalizedTf = {};
			for (const k of TF_STATEMENT_KEYS) {
				if (
					answer.selectedOption[k] === "true" ||
					answer.selectedOption[k] === "false"
				) {
					normalizedTf[k] = answer.selectedOption[k];
				}
			}
			if (Object.keys(normalizedTf).length > 0) {
				selected.set(qId, normalizedTf);
			}
		} else if (
			qType === "matching" &&
			answer.selectedOption &&
			typeof answer.selectedOption === "object" &&
			!Array.isArray(answer.selectedOption)
		) {
			const normalizedPairs = normalizeMatchingPairs(answer.selectedOption);
			if (Object.keys(normalizedPairs).length > 0) {
				selected.set(qId, normalizedPairs);
			}
		}
	}

	return questions
		.filter((question) => selected.has(String(question._id)))
		.map((question) => ({
			questionId: question._id,
			selectedOption: selected.get(String(question._id)),
		}));
};

const recalculateResultForExam = (exam, result) => {
	const isPdf = exam.examType === "pdf";

	if (isPdf) {
		const answerKey = Array.isArray(exam.answerKey) ? exam.answerKey : [];
		const totalQuestions = answerKey.length;
		const studentMap = new Map();

		for (const ans of result.answers || []) {
			if (typeof ans?.questionNumber === "number" && ans?.selectedOption) {
				studentMap.set(
					Number(ans.questionNumber),
					String(ans.selectedOption).trim(),
				);
			}
		}

		let rawScore = 0;
		let correctCount = 0;

		for (const item of answerKey) {
			const chosen = studentMap.get(Number(item.number)) || "";
			const unitPoints =
				item.points !== undefined && item.points !== null
					? Number(item.points)
					: item.type === "short"
						? 0.5
						: 0.25;

			if (item.type === "tf") {
				const correctParts = String(item.correctAnswer || "").split(",");
				const chosenParts = chosen ? chosen.split(",") : [];
				let matchedSub = 0;

				for (let i = 0; i < correctParts.length; i++) {
					if (chosenParts[i] && chosenParts[i] === correctParts[i]) {
						matchedSub += 1;
					}
				}

				rawScore += matchedSub * unitPoints;
				if (matchedSub === correctParts.length && correctParts.length > 0) {
					correctCount += 1;
				}
			} else if (item.type === "short") {
				if (
					chosen &&
					normalizeShortAnswer(chosen) === normalizeShortAnswer(item.correctAnswer)
				) {
					rawScore += unitPoints;
					correctCount += 1;
				}
			} else if (chosen && chosen === item.correctAnswer) {
				rawScore += unitPoints;
				correctCount += 1;
			}
		}

		return {
			score: parseFloat(rawScore.toFixed(2)),
			correctCount,
			totalQuestions,
		};
	}

	const gradedExam = computeBankExamScore(exam, result.answers);
	return {
		score: gradedExam.score,
		correctCount: gradedExam.correctCount,
		totalQuestions: gradedExam.totalQuestions,
	};
};

const recalculateEloForStudentExam = (studentResults) => {
	if (!Array.isArray(studentResults) || studentResults.length === 0) return [];

	const firstThree = studentResults.slice(0, 3);
	const lockedResult = firstThree.find((item) => item.eloLocked);

	const targetAward = lockedResult
		? getResultEloAward(lockedResult)
		: firstThree.reduce(
				(highest, item) => Math.max(highest, getResultEloAward(item)),
				0,
			);

	let assignedAward = false;
	return studentResults.map((item, idx) => {
		let nextAward = 0;

		if (idx < 3 && !assignedAward) {
			if (lockedResult) {
				if (String(item._id) === String(lockedResult._id)) {
					nextAward = targetAward;
					assignedAward = true;
				}
			} else if (getResultEloAward(item) === targetAward) {
				nextAward = targetAward;
				assignedAward = true;
			}
		}

		const oldAward = Number(item.eloAward) || 0;
		return {
			resultId: item._id,
			studentId: item.student,
			oldAward,
			nextAward,
			delta: nextAward - oldAward,
		};
	});
};

const regradeAllResultsForExam = async (examId) => {
	const exam = await Exam.findById(examId).populate("questions");
	if (!exam) return { regradedCount: 0, eloUpdatedStudents: 0 };
	applyQuestionOverrides(exam);

	const results = await Result.find({ exam: exam._id })
		.select(
			"_id student answers score essayScore correctCount totalQuestions isTrial eloAward eloLocked createdAt paperWrongExamCode",
		)
		.sort({ createdAt: 1, _id: 1 });

	if (results.length === 0) return { regradedCount: 0, eloUpdatedStudents: 0 };

	const answerReviewSnapshot = createAnswerReviewSnapshot(exam);
	const rescoredList = results.map((res) => {
		const updated = recalculateResultForExam(exam, res);
		if (res.paperWrongExamCode) {
			updated.score = 0;
			updated.correctCount = 0;
		}
		return {
			...res.toObject(),
			score: res.paperWrongExamCode ? 0 : roundPoints(updated.score + (res.essayScore ?? 0)),
			automaticScore: updated.score,
			correctCount: updated.correctCount,
			totalQuestions: updated.totalQuestions,
		};
	});

	const officialByStudent = new Map();
	const nextAwardByResultId = new Map();
	const eloDeltaByStudent = new Map();

	for (const item of rescoredList) {
		if (item.isTrial) {
			nextAwardByResultId.set(String(item._id), 0);
			continue;
		}
		const key = String(item.student);
		if (!officialByStudent.has(key)) officialByStudent.set(key, []);
		officialByStudent.get(key).push(item);
	}

	for (const [studentKey, studentResults] of officialByStudent.entries()) {
		const eloChanges = recalculateEloForStudentExam(studentResults);
		let studentDelta = 0;
		for (const change of eloChanges) {
			nextAwardByResultId.set(String(change.resultId), change.nextAward);
			studentDelta += change.delta;
		}
		if (studentDelta !== 0) {
			eloDeltaByStudent.set(studentKey, studentDelta);
		}
	}

	const resultOps = rescoredList.map((item) => ({
		updateOne: {
			filter: { _id: item._id },
			update: [{
				$set: {
					answerReviewSnapshot: { $literal: answerReviewSnapshot },
					score: item.paperWrongExamCode ? 0 : { $round: [{ $add: [item.automaticScore, { $ifNull: ["$essayScore", 0] }] }, 2] },
					correctCount: item.correctCount,
					totalQuestions: item.totalQuestions,
					eloAward: nextAwardByResultId.get(String(item._id)) ?? 0,
				},
			}],
		},
	}));

	await Result.bulkWrite(resultOps);

	for (const [studentId, delta] of eloDeltaByStudent.entries()) {
		await User.updateOne(
			{
				_id: studentId,
				role: { $in: STUDENT_ROLES },
				$or: [{ elo: { $exists: false } }, { elo: null }],
			},
			{ $set: { elo: 1000 } },
		);
		await User.updateOne(
			{ _id: studentId, role: { $in: STUDENT_ROLES } },
			{ $inc: { elo: delta } },
		);
	}

	return {
		regradedCount: resultOps.length,
		eloUpdatedStudents: eloDeltaByStudent.size,
	};
};

exports.regradeAllResultsForExam = regradeAllResultsForExam;

const clearExamResultsAndRevertElo = async (examId) => {
	const resultsToReset = await Result.find({
		exam: examId,
		isTrial: { $ne: true },
	})
		.select("student eloAward")
		.lean();

	const eloRevertByStudent = new Map();
	for (const item of resultsToReset) {
		const award = Number(item.eloAward) || 0;
		if (!item.student || award === 0) continue;
		const key = String(item.student);
		eloRevertByStudent.set(key, (eloRevertByStudent.get(key) || 0) - award);
	}

	const [deletedResults, deletedAttempts] = await Promise.all([
		Result.deleteMany({ exam: examId }),
		ExamAttempt.deleteMany({ exam: examId }),
	]);

	for (const [studentId, delta] of eloRevertByStudent.entries()) {
		if (delta === 0) continue;
		await User.updateOne(
			{
				_id: studentId,
				role: { $in: STUDENT_ROLES },
				$or: [{ elo: { $exists: false } }, { elo: null }],
			},
			{ $set: { elo: 1000 } },
		);
		await User.updateOne(
			{ _id: studentId, role: { $in: STUDENT_ROLES } },
			{ $inc: { elo: delta } },
		);
	}

	return {
		deletedResultsCount: deletedResults.deletedCount ?? resultsToReset.length,
		deletedAttemptsCount: deletedAttempts.deletedCount ?? 0,
		eloResetStudents: eloRevertByStudent.size,
	};
};

exports.createExam = async (req, res) => {
	const answerAccess = readAnswerAccessSetting(req);
	const shuffleQuestions = readShuffleSetting(req);
	const allGrades = readAllGradesSetting(req);
	const {
		title,
		examCode,
		description,
		grade,
		duration,
		maxAttempts,
		examType,
		answerKey,
		scoringMode,
		category,
	} = req.body;
	const folder = await resolveExamFolder(grade, req.body);

	if (examType === "pdf") {
		if (!req.file) {
			throw new HttpError(400, "Vui lòng tải lên file PDF đề thi");
		}
		let parsedAnswers = [];
		try {
			parsedAnswers =
				typeof answerKey === "string" ? JSON.parse(answerKey) : answerKey;
		} catch {
			throw new HttpError(400, "Dữ liệu bảng đáp án không hợp lệ");
		}

		const normalizedAnswers = normalizePdfAnswerKey(parsedAnswers);
		const pdfUrl = req.file.path?.startsWith("http")
			? req.file.path
			: `/uploads/${req.file.filename}`;

		const exam = await Exam.create({
			title,
			examCode,
			description,
			grade,
			allGrades,
			category,
			...folder,
			duration,
			maxAttempts: maxAttempts || 0,
			...answerAccess,
			examType: "pdf",
			pdfUrl,
			answerKey: normalizedAnswers,
			createdBy: req.user._id,
		});
		return res.status(201).json(exam);
	}

	const exam = new Exam();
	const essayQuestions = normalizeEssayQuestions(req.body.essayQuestions);
	const prepared = await prepareQuestions(req.body, exam._id, req.user._id);
	if (!prepared.ids.length && !essayQuestions.length)
		throw new HttpError(400, "Đề thi phải có ít nhất một câu hỏi.");
	const normalizedConfigs = normalizeQuestionConfigs(prepared.configs, prepared.ids, prepared.byId);
	const questionSolutions = normalizeQuestionSolutions(prepared.solutions, prepared.ids);
	const normalizedScoringMode = essayQuestions.length || scoringMode === "manual" ? "manual" : "auto10";
	exam.set({
		title,
		examCode,
		description,
		grade,
		allGrades,
		category,
		...folder,
		duration,
		maxAttempts,
		...answerAccess,
		examType: "bank",
		shuffleQuestions,
		scoringMode: normalizedScoringMode,
		questions: prepared.ids,
		essayQuestions,
		questionConfigs: normalizedConfigs,
		questionSolutions,
		createdBy: req.user._id,
	});
	await saveWithQuestions(exam, prepared.pending);
	res.status(201).json(exam);
};

const canUsePaperMode = (exam) => exam.grade === 12 && exam.allGrades !== true;
function assertExamTakeAccess(exam, user) {
	if (!exam) throw new HttpError(404, "Không tìm thấy đề thi");
	if (user.role === "guest" && exam.isPublic !== true)
		throw new HttpError(403, "Đề thi này dành cho học sinh đăng ký");
	assertGradeAccess(user, exam.grade, {
		resourceName: "Đề thi này",
		action: "làm bài thi",
		requireGrade: true,
		allGrades: exam.allGrades,
	});
	if (!exam.isActive) throw new HttpError(404, "Bài thi không tồn tại hoặc đã đóng");
}

exports.getExamTakeOptions = async (req, res) => {
	const exam = await Exam.findById(req.params.id).select("grade allGrades isPublic isActive").lean();
	assertExamTakeAccess(exam, req.user);
	const paused = await ExamAttempt.findOne({
		student: req.user._id, exam: exam._id, pausedAt: { $ne: null },
	}).select("displayMode").lean();
	res.set("Cache-Control", "no-store").json({ paperAllowed: canUsePaperMode(exam), pausedMode: paused ? paused.displayMode || "computer" : null });
};

exports.listPausedExams = async (req, res) => {
	const attempts = await ExamAttempt.find({ student: req.user._id, pausedAt: { $ne: null } })
		.select("exam pausedAt").sort({ pausedAt: -1 })
		.populate("exam", "title grade allGrades isActive isPublic").lean();
	const grade = req.user.role === "vsat" ? 12 : req.user.grade;
	res.set("Cache-Control", "no-store").json(attempts.flatMap(({ exam }) => {
		if (!exam?.isActive || (req.user.role === "guest" && exam.isPublic !== true) ||
			(exam.allGrades !== true && STUDENT_ROLES.includes(req.user.role) && (grade == null || Number(grade) !== Number(exam.grade)))) return [];
		return [{ _id: exam._id, title: exam.title }];
	}));
};

exports.pauseExam = async (req, res) => {
	const exam = await Exam.findById(req.params.id).select("grade allGrades isPublic isActive duration").lean();
	assertExamTakeAccess(exam, req.user);
	const { attemptId, startedAt, answers, flags, questionIndex, paperSheet } = req.body;
	const start = new Date(startedAt);
	const now = new Date();
	const pausedElapsedMs = now - start;
	const filter = { _id: attemptId, student: req.user._id, exam: exam._id };
	if (pausedElapsedMs >= 0 && pausedElapsedMs < exam.duration * 60_000) {
		const paused = await ExamAttempt.updateOne(
			{ ...filter, startedAt: start, pausedAt: null },
			{ $set: {
				startedAt: null,
				pausedAt: now,
				pausedElapsedMs,
				pausedDraft: { answers, flags, questionIndex, paperSheet },
			} },
		);
		if (paused.modifiedCount) return res.json({ paused: true });
	}
	const previous = await ExamAttempt.findOne({ ...filter, pausedAt: { $ne: null } })
		.select("pausedAt pausedElapsedMs").lean();
	if (previous && previous.pausedAt.getTime() - previous.pausedElapsedMs === start.getTime())
		return res.json({ paused: true });
	throw new HttpError(409, "Lượt thi đã thay đổi hoặc hết giờ, không thể tạm dừng.");
};

exports.getExamForStudent = async (req, res) => {
	const exam = await Exam.findById(req.params.id).populate({
		path: "questions",
		select: "type content image options statements.key statements.text matching.leftItems matching.rightItems chapter grade difficulty",
	});
	assertExamTakeAccess(exam, req.user);
	const displayMode = req.query.displayMode === "paper" ? "paper" : "computer";
	if (displayMode === "paper" && !canUsePaperMode(exam))
		throw new HttpError(403, "Chế độ tô phiếu chỉ dành cho đề lớp 12.");

	const isPdf = exam.examType === "pdf";
	const totalItems = isPdf ? exam.answerKey.length : exam.questions.length + (exam.essayQuestions?.length ?? 0);
	if (totalItems === 0)
		return res.status(409).json({ message: "Đề thi chưa có câu hỏi" });

	const isGuest = req.user.role === "guest";
	const isPractice = isGuest || req.user.role === "test";
	const filter = { student: req.user._id, exam: exam._id };
	if (!isPractice && exam.maxAttempts > 0 && !(await ExamAttempt.exists(filter))) {
		const used = await Result.countDocuments({ ...filter, isTrial: { $ne: true } });
		if (used >= exam.maxAttempts)
			return res
				.status(403)
				.json({ message: "Bạn đã dùng hết số lượt làm bài của đề này" });
	}

	const durationSeconds = exam.duration * 60;
	applyQuestionOverrides(exam, { forStudent: true });
	sortBankExamQuestions(exam);
	const nextShuffle = !isPdf && exam.shuffleQuestions
		? createExamShuffle(exam.questions, exam.essayQuestions?.length ?? 0)
		: undefined;
	let attempt = await getOrStartAttempt(
		req.user._id,
		exam._id,
		isPractice ? "practice" : "normal",
		nextShuffle,
		displayMode,
	);
	if (!attempt) throw new HttpError(409, "Lượt thi đã thay đổi. Hãy mở lại đề.");
	if (attempt.pausedAt) {
		if (req.query.resume !== "1")
			throw new HttpError(409, "Đề đang tạm dừng. Hãy chọn Thi tiếp.");
		const { _id, pausedAt, pausedElapsedMs } = attempt;
		attempt = await ExamAttempt.findOneAndUpdate(
			{ _id, pausedAt },
			{
				$set: { startedAt: new Date(Date.now() - pausedElapsedMs) },
				$unset: { pausedAt: "", pausedElapsedMs: "" },
			},
			{ returnDocument: "after" },
		) || await ExamAttempt.findById(_id);
		if (!attempt?.startedAt || attempt.pausedAt)
			throw new HttpError(409, "Lượt thi đã thay đổi. Hãy mở lại đề.");
	}
	if (secondsSince(attempt.startedAt) >= durationSeconds) {
		const { _id, startedAt } = attempt;
		const nextAttempt = { startedAt: new Date(), displayMode };
		const unset = { firstTabSwitchEventId: "", pausedDraft: "" };
		if (displayMode === "paper") {
			nextAttempt.candidateNumber = generateCandidateNumber();
			nextAttempt.paperExamCode = generatePaperExamCode();
		} else {
			unset.candidateNumber = "";
			unset.paperExamCode = "";
		}
		if (nextShuffle) nextAttempt.questionShuffle = nextShuffle;
		else unset.questionShuffle = "";
		attempt = await ExamAttempt.findOneAndUpdate(
			{ _id, startedAt },
			{ $set: nextAttempt, $unset: unset },
			{ returnDocument: "after" },
		) || await ExamAttempt.findById(_id);
		if (!attempt) throw new HttpError(409, "Lượt thi đã thay đổi. Hãy mở lại đề.");
	}

	if (attempt.displayMode === "paper" && !canUsePaperMode(exam)) {
		const snapshot = { _id: attempt._id, startedAt: attempt.startedAt };
		attempt = await ExamAttempt.findOneAndUpdate(snapshot, {
			$set: { displayMode: "computer" },
			$unset: { candidateNumber: "", paperExamCode: "" },
		}, { returnDocument: "after" });
		if (!attempt) throw new HttpError(409, "Lượt thi đã thay đổi. Hãy mở lại đề.");
	}
	if (attempt.displayMode === "paper" && !attempt.paperExamCode) {
		const snapshot = { _id: attempt._id, startedAt: attempt.startedAt };
		attempt = await ExamAttempt.findOneAndUpdate(
			{ ...snapshot, paperExamCode: { $exists: false } },
			{ $set: { paperExamCode: generatePaperExamCode() } },
			{ returnDocument: "after" },
		) || await ExamAttempt.findOne(snapshot);
		if (!attempt) throw new HttpError(409, "Lượt thi đã thay đổi. Hãy mở lại đề.");
	}
	const examData = exam.toObject();
	if (attempt.questionShuffle) {
		examData.questions = orderBankQuestions(examData.questions, attempt.questionShuffle)
			.map((question) => displayBankQuestion(question, attempt.questionShuffle));
	}
	if (examData.essayQuestions)
		examData.essayQuestions = orderEssayQuestions(examData.essayQuestions, attempt.questionShuffle).map(({ content, image, steps }) => ({
			content, image, maxPoints: roundPoints(steps.reduce((sum, step) => sum + step.points, 0)),
		}));
	delete examData.questionSolutions;
	delete examData.questionOverrides;
	if (isPdf) {
		examData.answerSheet = exam.answerKey.map(({ number, type, points }) => ({
			number,
			type,
			points: points ?? (type === "short" ? 0.5 : 0.25),
		}));
		delete examData.answerKey;
		delete examData.pdfUrl;
	}

	res.set("Cache-Control", "no-store").json({
		...examData,
		attemptId: attempt._id,
		displayMode: attempt.displayMode || "computer",
		candidateNumber: attempt.candidateNumber,
		paperExamCode: attempt.paperExamCode,
		startedAt: attempt.startedAt,
		remainingSeconds: durationSeconds - secondsSince(attempt.startedAt),
		tabSwitchWarned: Boolean(attempt.firstTabSwitchEventId),
		pausedDraft: attempt.pausedDraft,
	});
};

exports.getExamPdfForStudent = async (req, res) => {
	if (!LEARNER_ROLES.includes(req.user.role))
		throw new HttpError(403, "Bạn không có quyền xem đề thi này");

	const exam = await Exam.findById(req.params.id).select("examType pdfUrl grade allGrades isPublic");
	if (!exam || exam.examType !== "pdf" || !exam.pdfUrl)
		throw new HttpError(404, "Không tìm thấy file đề thi");
	if (req.user.role === "guest" && exam.isPublic !== true)
		throw new HttpError(403, "Đề thi này dành cho học sinh đăng ký");
	assertGradeAccess(req.user, exam.grade, {
		resourceName: "Đề thi này",
		action: "làm bài thi",
		requireGrade: true,
		allGrades: exam.allGrades,
	});

	const attempt = await ExamAttempt.findOne({
		student: req.user._id,
		exam: exam._id,
		pausedAt: null,
	}).select("_id");
	if (!attempt) throw new HttpError(403, "Bạn chưa bắt đầu làm đề thi này");
	let upstreamUrl;
	if (exam.pdfUrl.startsWith("/uploads/")) {
		const uploadsRoot = path.resolve(__dirname, "../uploads");
		const filePath = path.resolve(
			uploadsRoot,
			decodeURIComponent(exam.pdfUrl.slice("/uploads/".length)),
		);
		const relativePath = path.relative(uploadsRoot, filePath);
		if (
			relativePath === ".." ||
			relativePath.startsWith(`..${path.sep}`) ||
			path.isAbsolute(relativePath)
		)
			throw new HttpError(502, "Đường dẫn file đề thi không hợp lệ");

		let fileStats;
		try {
			fileStats = await fs.promises.stat(filePath);
		} catch {
			throw new HttpError(404, "Không tìm thấy file đề thi");
		}
		if (!fileStats.isFile()) throw new HttpError(404, "Không tìm thấy file đề thi");
		if (fileStats.size === 0) throw new HttpError(502, "File đề thi không có dữ liệu");

		let start = 0;
		let end = fileStats.size - 1;
		let status = 200;
		if (req.headers.range) {
			const rangeMatch = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
			if (!rangeMatch || (!rangeMatch[1] && !rangeMatch[2])) {
				res.setHeader("Content-Range", `bytes */${fileStats.size}`);
				return res.status(416).end();
			}
			start = rangeMatch[1]
				? Number(rangeMatch[1])
				: Math.max(0, fileStats.size - Number(rangeMatch[2]));
			end = rangeMatch[2] ? Number(rangeMatch[2]) : end;
			if (start > end || start >= fileStats.size) {
				res.setHeader("Content-Range", `bytes */${fileStats.size}`);
				return res.status(416).end();
			}
			end = Math.min(end, fileStats.size - 1);
			status = 206;
		}

		res.status(status);
		res.setHeader("Content-Type", "application/pdf");
		res.setHeader("Content-Disposition", 'inline; filename="exam.pdf"');
		res.setHeader("Cache-Control", "private, no-store");
		res.setHeader("Accept-Ranges", "bytes");
		res.setHeader("Content-Length", end - start + 1);
		if (status === 206)
			res.setHeader("Content-Range", `bytes ${start}-${end}/${fileStats.size}`);
		const localStream = fs.createReadStream(filePath, { start, end });
		localStream.on("error", (error) => {
			if (!res.destroyed) res.destroy(error);
		});
		localStream.pipe(res);
		return;
	}

	try {
		const parsedUrl = new URL(exam.pdfUrl);
		if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== "res.cloudinary.com")
			throw new Error("Unsupported PDF host");
		upstreamUrl = parsedUrl.toString();
	} catch {
		throw new HttpError(502, "Đường dẫn file đề thi không hợp lệ");
	}

	const upstreamHeaders = req.headers.range ? { range: req.headers.range } : undefined;
	const upstream = await fetch(upstreamUrl, { headers: upstreamHeaders });
	if (!upstream.ok && upstream.status !== 206)
		throw new HttpError(502, "Không thể tải file PDF của đề thi");

	res.status(upstream.status);
	res.setHeader("Content-Type", "application/pdf");
	res.setHeader("Content-Disposition", 'inline; filename="exam.pdf"');
	res.setHeader("Cache-Control", "private, no-store");
	for (const header of ["accept-ranges", "content-length", "content-range", "etag"])
		if (upstream.headers.has(header))
			res.setHeader(header, upstream.headers.get(header));

	if (!upstream.body) return res.end();
	const stream = Readable.fromWeb(upstream.body);
	stream.on("error", (error) => {
		if (!res.destroyed) res.destroy(error);
	});
	stream.pipe(res);
};

exports.submitExam = async (req, res) => {
	const { examId, attemptId, startedAt } = req.body;
	// Các phiên bản giao diện cũ gửi lý do thoát phòng qua API nộp bài.
	if (typeof req.body.violationReason === "string" && req.body.violationReason.trim()) {
		await discardAttempt(req.user, examId, req.body.attemptId);
		return res.json({ cancelled: true, message: "Đã hủy lượt thi" });
	}
	const exam = await Exam.findById(examId).populate("questions");
	if (!exam) return res.status(404).json({ message: "Bài thi không tồn tại" });
	if (req.user.role === "guest" && exam.isPublic !== true)
		throw new HttpError(403, "Đề thi này dành cho học sinh đăng ký");
	assertGradeAccess(req.user, exam.grade, {
		resourceName: "Đề thi này",
		action: "nộp bài thi",
		requireGrade: true,
		allGrades: exam.allGrades,
	});
	applyQuestionOverrides(exam);

	const isPdf = exam.examType === "pdf";
	const totalQuestions = isPdf ? exam.answerKey.length : exam.questions.length;
	if (totalQuestions === 0 && !exam.essayQuestions?.length)
		return res.status(400).json({ message: "Dữ liệu bài làm không hợp lệ" });

	const attemptFilter = { student: req.user._id, exam: examId };
	const attemptLookup = {
		...attemptFilter,
		pausedAt: null,
		...(attemptId && { _id: attemptId }),
		...(startedAt && { startedAt: new Date(startedAt) }),
	};
	const attempt = await ExamAttempt.findOne(attemptLookup);
	if (!attempt)
		return res
			.status(409)
			.json({ message: "Bài làm này đã được nộp hoặc chưa bắt đầu" });

	const elapsed = secondsSince(attempt.startedAt);
	const durationSeconds = exam.duration * 60;
	const isTest = req.user.role === "test";
	if (!isTest && elapsed > durationSeconds + SUBMIT_GRACE_SECONDS)
		return res.status(409).json({ message: "Đã quá thời gian làm bài" });

	let incomingAnswers = req.body.answers;
	let paperInvalidShort;
	let paperWrongExamCode;
	if (attempt.displayMode === "paper" && !isTest) {
		validatePaperIdentity(req.body.paperSheet, attempt.candidateNumber);
		const shortQuestions = isPdf
			? exam.answerKey.filter(({ type }) => type === "short").map(({ number }) => number)
			: orderBankQuestions(exam.questions, attempt.questionShuffle)
				.filter(({ type }) => type === "short").map(({ _id }) => String(_id));
		const verified = validatePaperShortAnswers({
			paper: req.body.paperSheet,
			answers: incomingAnswers,
			shortQuestions,
			idField: isPdf ? "questionNumber" : "questionId",
		});
		incomingAnswers = verified.answers;
		paperInvalidShort = verified.invalidShort;
		paperWrongExamCode = Boolean(attempt.paperExamCode) &&
			!matchesPaperExamCode(req.body.paperSheet.markedExamCode, attempt.paperExamCode);
		if (paperWrongExamCode) incomingAnswers = [];
	}
	const consumed = await ExamAttempt.findOneAndDelete({ ...attemptLookup, _id: attempt._id, startedAt: attempt.startedAt });
	if (!consumed) throw new HttpError(409, "Bài làm này đã được nộp hoặc đã bắt đầu lại");

	let answers = [];
	let correctCount = 0;
	let score = 0;

	if (isPdf) {
		const studentMap = new Map();
		for (const ans of incomingAnswers) {
			if (typeof ans?.questionNumber === "number" && ans?.selectedOption) {
				studentMap.set(ans.questionNumber, String(ans.selectedOption).trim());
			}
		}

		let rawScore = 0;
		for (const item of exam.answerKey) {
			const chosen = studentMap.get(item.number) || "";
			const unitPoints =
				item.points !== undefined && item.points !== null
					? item.points
					: item.type === "short"
						? 0.5
						: 0.25;

			if (chosen) {
				answers.push({ questionNumber: item.number, selectedOption: chosen });
			}

			if (item.type === "tf") {
				const correctParts = (item.correctAnswer || "").split(",");
				const chosenParts = chosen.split(",");
				let matchedSub = 0;
				for (let i = 0; i < correctParts.length; i++) {
					if (chosenParts[i] && chosenParts[i] === correctParts[i]) {
						matchedSub += 1;
					}
				}
				rawScore += matchedSub * unitPoints;
				if (matchedSub === correctParts.length && correctParts.length > 0) {
					correctCount += 1;
				}
			} else if (item.type === "short") {
				if (
					chosen &&
					normalizeShortAnswer(chosen) ===
						normalizeShortAnswer(item.correctAnswer)
				) {
					rawScore += unitPoints;
					correctCount += 1;
				}
			} else if (chosen === item.correctAnswer) {
				rawScore += unitPoints;
				correctCount += 1;
			}
		}

		score = parseFloat(rawScore.toFixed(2));
	} else {
		const submittedAnswers = attempt.questionShuffle
			? incomingAnswers.map((answer) => originalAnswer(answer, attempt.questionShuffle))
			: incomingAnswers;
		const normalizedAnswers = normalizeAnswers(exam.questions, submittedAnswers);
		const gradedExam = computeBankExamScore(exam, normalizedAnswers);
		answers = normalizedAnswers;
		correctCount = gradedExam.correctCount;
		score = gradedExam.score;
	}

	if (paperWrongExamCode) {
		score = 0;
		correctCount = 0;
	}
	const isTrial = ["guest", "test"].includes(req.user.role) || attempt.mode === "practice";
	const previousResults = isTrial
		? []
		: await Result.find({
				student: req.user._id,
				exam: examId,
				isTrial: { $ne: true },
			})
			.select("score essayScore eloAward eloLocked createdAt")
			.sort({ createdAt: 1, _id: 1 })
			.lean();
	const attemptNumber = isTrial ? 1 : previousResults.length + 1;
	let eloAward = 0;
	if (!isTrial && STUDENT_ROLES.includes(req.user.role)) {
		const lockedResult = previousResults.find((item) => item.eloLocked);
		const firstThreeResults = previousResults.slice(0, 3);
		const highestEligibleAward = firstThreeResults.reduce(
			(highest, item) => Math.max(highest, getResultEloAward(item)),
			attemptNumber <= 3 ? getEloAward(score) : 0,
		);
		const targetAward = lockedResult
			? getResultEloAward(lockedResult)
			: highestEligibleAward;
		const currentExamContribution = previousResults.reduce(
			(total, item) => total + (Number(item.eloAward) || 0),
			0,
		);
		eloAward = targetAward - currentExamContribution;
	}

	const essayQuestions = orderEssayQuestions(exam.essayQuestions || [], attempt.questionShuffle);
	const restoreAttempt = () => ExamAttempt.create({
		...attemptFilter,
		_id: attempt._id,
		startedAt: attempt.startedAt,
		mode: attempt.mode || "normal",
		questionShuffle: attempt.questionShuffle,
		firstTabSwitchEventId: attempt.firstTabSwitchEventId,
		displayMode: attempt.displayMode,
		candidateNumber: attempt.candidateNumber,
		paperExamCode: attempt.paperExamCode,
	});
	let result;
	try {
		result = await Result.create({
			student: req.user._id,
			exam: examId,
			answers,
			essayQuestions: essayQuestions.length ? essayQuestions.map((question) => question.toObject()) : undefined,
			essayMaxScore: essayQuestions.length ? essayMax(essayQuestions) : undefined,
			answerReviewSnapshot: createAnswerReviewSnapshot(exam),
			questionShuffle: attempt.questionShuffle,
			paperInvalidShort,
			paperWrongExamCode,
			...(paperWrongExamCode && essayQuestions.length ? { essayScore: 0 } : {}),
			score,
			correctCount,
			totalQuestions,
			timeTaken: Math.min(elapsed, durationSeconds),
			isTrial,
			attemptNumber,
			eloAward,
		});
	} catch (error) {
		await restoreAttempt();
		throw error;
	}

	if (eloAward !== 0) {
		try {
			await User.updateOne(
				{
					_id: req.user._id,
					role: { $in: STUDENT_ROLES },
					$or: [{ elo: { $exists: false } }, { elo: null }],
				},
				{ $set: { elo: 1000 } },
			);
			const userUpdate = await User.updateOne(
				{ _id: req.user._id, role: { $in: STUDENT_ROLES } },
				{ $inc: { elo: eloAward } },
			);
			if (!userUpdate.matchedCount) {
				throw new Error("Không thể cập nhật Elo cho học sinh");
			}
		} catch (error) {
			await Result.deleteOne({ _id: result._id });
			await restoreAttempt();
			throw error;
		}
	}

	res.status(201).json({
		message: "Nộp bài thành công",
		resultId: result._id,
		score: result.score,
		paperWrongExamCode,
		correctCount,
		totalQuestions,
		attemptNumber,
		eloAward,
	});
};

const getStudentProgress = async (studentId, practice = false) => {
	const rows = await Result.aggregate([
		{ $match: { student: studentId, isTrial: practice ? true : { $ne: true } } },
		{
			$group: {
				_id: "$exam",
				attemptCount: { $sum: 1 },
				bestScore: { $max: "$score" },
			},
		},
	]);
	return new Map(rows.map((row) => [String(row._id), row]));
};

exports.getPublicCatalog = async (req, res) => {
	const { search, sort } = req.query;
	const match = { isActive: true };
	if (typeof search === "string" && search.trim())
		match.title = { $regex: escapeRegex(search.trim().slice(0, 120)), $options: "i" };
	const sortKey = safeSort(sort, SORT_FIELDS, "-createdAt");
	const field = sortKey.replace(/^-/, "");
	const size = (path) => ({ $size: { $ifNull: [path, []] } });
	const exams = await Exam.aggregate([
		{ $match: match },
		{ $sort: { [field]: sortKey.startsWith("-") ? -1 : 1, _id: -1 } },
		...regularSolutionStages(),
		{ $project: {
			title: 1, description: 1, duration: 1, grade: 1, allGrades: 1, category: 1,
			isActive: 1, isPublic: 1, createdAt: 1, chapterId: 1,
			hasDetailedSolutions: 1,
			questionCount: {
				$cond: [
					{ $eq: ["$examType", "pdf"] },
					size("$answerKey"),
					{ $add: [size("$questions"), size("$essayQuestions")] },
				],
			},
		} },
	]);
	res.json(exams);
};

exports.getExams = async (req, res) => {
	const { search, sort, mine } = req.query;
	const isAdmin = req.user.role === "admin";
	const isStudent = STUDENT_ROLES.includes(req.user.role);
	const isTester = req.user.role === "test";
	const isGuest = req.user.role === "guest";
	const query = {};

	if (search) query.title = { $regex: escapeRegex(search), $options: "i" };
	if (mine === "true" && !isStudent) query.createdBy = req.user._id;

	const [exams, progress, solutionFlags] = await Promise.all([
		Exam.find(query)
			.select(
				"-questionOverrides -questionSolutions -pdfUrl -answerKey.correctAnswer -answerKey.explanation -answerKey.explanationImageUrl -essayQuestions.content -essayQuestions.image -essayQuestions.steps",
			)
			.populate("createdBy", "name")
			.sort(safeSort(sort, SORT_FIELDS))
			.lean(),
		isStudent || isTester || isGuest ? getStudentProgress(req.user._id, isTester || isGuest) : new Map(),
		Exam.aggregate([
			{ $match: query },
			...regularSolutionStages(),
			{ $project: { hasDetailedSolutions: 1 } },
		]),
	]);
	const withSolutions = new Set(solutionFlags.filter((exam) => exam.hasDetailedSolutions).map(({ _id }) => String(_id)));
	const submittedStudents = isAdmin && exams.length
		? await Result.aggregate([
			{ $match: { exam: { $in: exams.map(({ _id }) => _id) }, isTrial: { $ne: true } } },
			{ $group: { _id: { exam: "$exam", student: "$student" } } },
			{ $group: { _id: "$_id.exam", count: { $sum: 1 } } },
		])
		: [];
	const submittedStudentCounts = new Map(submittedStudents.map(({ _id, count }) => [String(_id), count]));
	res.json(
		exams.map(({ questions, answerKey, essayQuestions, ...exam }) => {
			delete exam.pdfUrl;
			delete exam.questionSolutions;
			return {
				...exam,
				hasDetailedSolutions: withSolutions.has(String(exam._id)),
				questionCount:
					exam.examType === "pdf"
						? (answerKey?.length ?? 0)
						: (questions?.length ?? 0) + (essayQuestions?.length ?? 0),
				attemptCount: progress.get(String(exam._id))?.attemptCount ?? 0,
				bestScore: progress.get(String(exam._id))?.bestScore ?? null,
				...(isAdmin && { submittedStudentCount: submittedStudentCounts.get(String(exam._id)) ?? 0 }),
			};
		}),
	);
};

exports.getExamByIdForTeacher = async (req, res) => {
	const exam = await Exam.findById(req.params.id)
		.populate("questions")
		.populate("createdBy", "name");
	if (!exam) return res.status(404).json({ message: "Không tìm thấy đề thi" });
	applyQuestionOverrides(exam);
	sortBankExamQuestions(exam);
	const { questionOverrides, ...data } = exam.toJSON();
	res.json(data);
};

exports.uploadQuestionSolutionImage = async (req, res, next) => {
	if (!req.file) throw new HttpError(400, "Vui lòng chọn ảnh lời giải");
	const extension = String(req.file.originalname || "")
		.toLowerCase()
		.split(".")
		.pop();
	if (!["jpg", "jpeg", "png"].includes(extension)) {
		const { removeStoredFile } = require("../utils/materialStorage");
		await removeStoredFile({
			cloudinaryId: req.file.filename,
			fileUrl: req.file.path,
		});
		return next(new HttpError(400, "Chỉ chấp nhận ảnh JPG hoặc PNG"));
	}
	res.status(201).json({ imageUrl: req.file.path });
};

exports.toggleExamStatus = async (req, res) => {
	const exam = await findOwnedExam(req.params.id, req.user);
	exam.isActive = !exam.isActive;
	await exam.save();
	await recordAdminAction(req.user, "exam.status_changed", [exam._id], { enabled: exam.isActive });
	res.json({
		message: `Đề thi đã được ${exam.isActive ? "Mở" : "Đóng"}`,
		isActive: exam.isActive,
	});
};

exports.toggleExamPublicAccess = async (req, res) => {
	const exam = await Exam.findById(req.params.id);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề thi");
	exam.isPublic = exam.isPublic !== true;
	await exam.save();
	await recordAdminAction(req.user, "exam.visibility_changed", [exam._id], { enabled: exam.isPublic });
	res.json({
		message: exam.isPublic ? "Đã cho phép khách thi đề này" : "Đã giới hạn đề này cho học sinh được cấp quyền",
		isPublic: exam.isPublic,
	});
};

function createAnswerReviewSnapshot(exam) {
	if (exam.examType === "pdf") {
		return {
			version: 1,
			examType: "pdf",
			answerKey: (exam.answerKey || []).map(({ number, type, correctAnswer, points }) => ({
				number,
				type,
				correctAnswer,
				points,
			})),
		};
	}

	const { questions } = sortBankExamQuestions({ questions: [...exam.questions] });
	const questionKeys = {};
	for (const question of questions) {
		const questionId = String(question._id);
		const pairs = question.matching?.pairs || {};
		questionKeys[questionId] = {
			correctAnswer: question.correctAnswer ?? null,
			shortAnswer: question.shortAnswer ?? null,
			statements: (question.statements || []).map(({ key, answer }) => ({ key, answer })),
			matchingPairs: pairs instanceof Map ? Object.fromEntries(pairs) : pairs,
		};
	}

	return {
		version: 1,
		examType: "bank",
		questions: questionKeys,
		questionIds: questions.map(({ _id }) => String(_id)),
		questionConfigs: Object.fromEntries(
			(exam.questionConfigs || []).map(({ questionId, points }) => [String(questionId), Number(points)]),
		),
	};
}

exports.updateExamContent = async (req, res) => {
	const exam = await findOwnedExam(req.params.id, req.user);
	if (exam.examType === "pdf") throw new HttpError(400, "Vui lòng sửa đề PDF trong trang Sửa đề thi.");
	const { questionId, question, solution, essayIndex, essayQuestion, updatedAt } = req.body;
	if (exam.updatedAt?.toISOString() !== updatedAt)
		throw new HttpError(409, "Đề đã được cập nhật. Hãy tải lại trang trước khi sửa tiếp.");

	const fields = {};
	let changes;
	let shouldRegrade = false;
	if (essayIndex !== undefined) {
		if (!Number.isInteger(essayIndex) || !exam.essayQuestions?.[essayIndex])
			throw new HttpError(404, "Không tìm thấy câu tự luận trong đề.");
		const [updatedEssay] = normalizeEssayQuestions([essayQuestion]);
		fields.essayQuestions = exam.essayQuestions.map((item, index) =>
			index === essayIndex ? updatedEssay : item.toObject(),
		);
		changes = { essayIndex, essayQuestion: updatedEssay };
	} else {
		const ids = exam.questions.map(String);
		if (typeof questionId !== "string" || !ids.includes(questionId))
			throw new HttpError(404, "Không tìm thấy câu hỏi trong đề.");

		changes = { questionId, question: {} };
		if (question !== undefined) {
			if (!question || typeof question !== "object" || Array.isArray(question))
				throw new HttpError(400, "Nội dung câu hỏi không hợp lệ.");
			const draftId = "manual-inline";
			const prepared = await prepareQuestions({
				grade: exam.grade,
				questions: ids.map((id) => id === questionId ? draftId : id),
				manualQuestions: [{ id: draftId, sourceQuestionId: questionId, question }],
			}, exam._id, req.user._id, { preserveIds: ids });
			const override = prepared.overrides[0];
			shouldRegrade = await bankAnswersChanged(exam, [override]);
			fields.questionOverrides = [
				...exam.questionOverrides.filter((item) => String(item.questionId) !== questionId),
				override,
			];
			Object.assign(changes.question, override.fields);
		}
		if (solution !== undefined) {
			if (!solution || typeof solution !== "object" || Array.isArray(solution))
				throw new HttpError(400, "Lời giải không hợp lệ.");
			const normalized = normalizeSolutionFields(solution, "câu hỏi");
			fields.questionSolutions = [
				...exam.questionSolutions.filter((item) => String(item.questionId) !== questionId),
				{ questionId, ...normalized },
			];
			Object.assign(changes.question, normalized);
		}
		if (!Object.keys(fields).length) throw new HttpError(400, "Chưa có nội dung chỉnh sửa.");
	}

	const saved = await Exam.findOneAndUpdate(
		{ _id: exam._id, updatedAt: exam.updatedAt, __v: exam.__v },
		{ $set: fields, $inc: { __v: 1 } },
		{ returnDocument: "after", runValidators: true },
	).select("updatedAt").lean();
	if (!saved) throw new HttpError(409, "Đề đã được cập nhật. Hãy tải lại trang trước khi sửa tiếp.");
	await recordAdminAction(req.user, "exam.content_changed", [exam._id]);
	const regradeSummary = shouldRegrade
		? await regradeAllResultsForExam(exam._id)
		: { regradedCount: 0, eloUpdatedStudents: 0 };
	res.json({ ...changes, updatedAt: saved.updatedAt, ...regradeSummary });
};

exports.updateExam = async (req, res) => {
	const exam = await findOwnedExam(req.params.id, req.user);
	const allGrades = readAllGradesSetting(req, exam);
	const answerAccess = readAnswerAccessSetting(req);
	const shuffleQuestions = exam.examType === "pdf" ? undefined : readShuffleSetting(req);
	const {
		title,
		examCode,
		description,
		grade,
		duration,
		maxAttempts,
		questions,
		answerKey,
		scoringMode,
		category,
	} = req.body;
	const folder = await resolveExamFolder(grade, req.body, exam);

	let shouldRegrade = false;
	let nextScoringMode;
	const essayQuestions = exam.examType === "pdf"
		? []
		: req.body.essayQuestions === undefined
			? (exam.essayQuestions || [])
			: normalizeEssayQuestions(req.body.essayQuestions);

	if (scoringMode !== undefined) {
		if (scoringMode !== "auto10" && scoringMode !== "manual") {
			throw new HttpError(400, "Chế độ tính điểm không hợp lệ");
		}
		nextScoringMode = essayQuestions.length ? "manual" : scoringMode;
		if (resolveScoringMode(exam) !== nextScoringMode) {
			exam.scoringMode = nextScoringMode;
			shouldRegrade = true;
		}
	}

	if (exam.examType === "pdf" && questions) throw new HttpError(400, "Đề PDF không dùng danh sách câu hỏi");
	const previousIds = exam.questions.map(String);
	let preserveIds;
	if (questions && !sameQuestions(exam, questions)) {
		const [hasResult, hasAttempt] = await Promise.all([
			Result.exists({ exam: exam._id }),
			ExamAttempt.exists({ exam: exam._id }),
		]);
		if (hasResult || hasAttempt) preserveIds = previousIds;
	}
	const prepared = questions ? await prepareQuestions(req.body, exam._id, req.user._id, { preserveIds }) : null;
	if (exam.examType !== "pdf") {
		if (!(prepared?.ids ?? exam.questions).length && !essayQuestions.length)
			throw new HttpError(400, "Đề thi phải có ít nhất một câu hỏi.");
		if (req.body.essayQuestions !== undefined) exam.essayQuestions = essayQuestions;
		if (essayQuestions.length && resolveScoringMode(exam) !== "manual") {
			nextScoringMode = "manual";
			shouldRegrade = true;
		}
	}
	const questionSolutions = prepared ? prepared.solutions : req.body.questionSolutions;
	const questionConfigs = prepared ? prepared.configs : req.body.questionConfigs;
	if (prepared) {
		const { ids } = prepared;
		if (!sameQuestions(exam, ids)) {
			shouldRegrade = true;
			exam.questions = ids;
			const retained = new Set(ids);
			exam.questionOverrides = exam.questionOverrides.filter(({ questionId }) => retained.has(String(questionId)));
			exam.questionSolutions =
				questionSolutions !== undefined
					? normalizeQuestionSolutions(questionSolutions, ids)
					: (exam.questionSolutions || []).filter((solution) =>
							ids.some((id) => String(id) === String(solution.questionId)),
						);
		}
		if (prepared.overrides.length) {
			shouldRegrade ||= await bankAnswersChanged(exam, prepared.overrides);
			const revisedIds = new Set(prepared.overrides.map(({ questionId }) => questionId));
			exam.questionOverrides = [
				...exam.questionOverrides.filter(({ questionId }) => !revisedIds.has(String(questionId))),
				...prepared.overrides,
			];
		}
	}
	if (questionSolutions !== undefined)
		exam.questionSolutions = normalizeQuestionSolutions(
			questionSolutions,
			exam.questions,
		);

	if (exam.examType === "pdf" && answerKey !== undefined) {
		const nextKey = normalizePdfAnswerKey(answerKey);
		shouldRegrade ||= exam.answerKey.length !== nextKey.length || nextKey.some((item, i) => {
			const saved = exam.answerKey[i];
			return item.number !== saved.number || item.type !== saved.type ||
				item.correctAnswer !== saved.correctAnswer || item.points !== saved.points;
		});
		exam.answerKey = nextKey;
	} else if (exam.examType !== "pdf") {
		const questionsById = prepared?.byId ?? new Map(
			(await Question.find({ _id: { $in: exam.questions } }).select("type")).map((q) => [String(q._id), q]),
		);
		if (questionConfigs !== undefined) {
			const nextConfigs = normalizeQuestionConfigs(
				questionConfigs,
				exam.questions,
				questionsById,
			);
			const savedPoints = new Map(exam.questionConfigs.map(({ questionId, points }) => [String(questionId), points]));
			shouldRegrade ||= nextConfigs.some(({ questionId, points }) => points !== savedPoints.get(String(questionId)));
			exam.questionConfigs = nextConfigs;
		} else if (questions) {
			exam.questionConfigs = normalizeQuestionConfigs(
				exam.questionConfigs,
				exam.questions,
				questionsById,
			);
		}
	}

	exam.set(
		definedOnly({
			title,
			examCode,
			description,
			grade,
			allGrades,
			category,
			...folder,
			duration,
			maxAttempts,
			...answerAccess,
			shuffleQuestions,
			scoringMode: nextScoringMode,
		}),
	);
	await saveWithQuestions(exam, prepared?.pending);
	if (prepared) {
		const removed = previousIds.filter((id) => !prepared.ids.includes(id));
		if (removed.length) await Question.deleteMany({ examOnlyFor: exam._id, _id: { $in: removed } });
	}

	await recordAdminAction(req.user, "exam.updated", [exam._id]);
	const regradeSummary = shouldRegrade
		? await regradeAllResultsForExam(exam._id)
		: { regradedCount: 0, eloUpdatedStudents: 0 };

	const { questionOverrides, ...data } = exam.toObject();
	res.json({
		...data,
		...regradeSummary,
	});
};

exports.resetExamResults = async (req, res) => {
	const exam = await findOwnedExam(req.params.id, req.user);
	const resetSummary = await clearExamResultsAndRevertElo(exam._id);
	await recordAdminAction(req.user, "exam.results_reset", [exam._id]);
	res.json({
		message: "Đã reset toàn bộ điểm và Elo của đề thi này",
		...resetSummary,
	});
};

exports.deleteExam = async (req, res) => {
	const exam = await findOwnedExam(req.params.id, req.user);
	const resetSummary = await clearExamResultsAndRevertElo(exam._id);
	await exam.deleteOne();
	await Question.deleteMany({ examOnlyFor: exam._id });
	await recordAdminAction(req.user, "exam.deleted", [exam._id]);
	res.json({
		message: "Xóa đề thi và reset toàn bộ điểm, Elo liên quan thành công",
		...resetSummary,
	});
};

const discardAttempt = async (user, examId, attemptId) => {
	if (attemptId !== undefined && (typeof attemptId !== "string" || !/^[a-f\d]{24}$/i.test(attemptId)))
		throw new HttpError(400, "Mã lượt thi không hợp lệ");
	await ExamAttempt.findOneAndDelete({
		student: user._id,
		exam: examId,
		pausedAt: null,
		...(attemptId !== undefined && { _id: attemptId }),
	});
};

exports.cancelAttempt = async (req, res) => {
	await discardAttempt(req.user, req.params.id, req.query.attemptId);
	res.json({ cancelled: true, message: "Đã hủy lượt thi" });
};

exports.recordExamTabSwitch = async (req, res) => {
	if (req.user.role === "test") return res.json({ action: "ignored" });
	const { attemptId, startedAt, eventId } = req.body;
	const currentAttempt = {
		_id: attemptId,
		student: req.user._id,
		exam: req.params.id,
		startedAt: new Date(startedAt),
		pausedAt: null,
	};
	const warned = await ExamAttempt.findOneAndUpdate(
		{ ...currentAttempt, firstTabSwitchEventId: null },
		{ $set: { firstTabSwitchEventId: eventId } },
		{ returnDocument: "after" },
	).select("_id");
	if (warned) return res.json({ action: "warned" });

	// Only a different event can consume the next chance. A retry of the
	// warning request must never cancel the exam.
	const cancelled = await ExamAttempt.findOneAndDelete({
		...currentAttempt,
		firstTabSwitchEventId: { $exists: true, $nin: [null, eventId] },
	});
	if (cancelled) {
		return res.json({ action: "cancelled" });
	}
	const duplicate = await ExamAttempt.exists({ ...currentAttempt, firstTabSwitchEventId: eventId });
	res.json({ action: duplicate ? "warned" : "missing" });
};
