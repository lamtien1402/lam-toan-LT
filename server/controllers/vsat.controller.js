const VSATExam = require("../models/VSATExam");
const VSATAttempt = require("../models/VSATAttempt");
const User = require("../models/User");
const { HttpError, parsePagination } = require("../utils/http");

const MCQ_LABELS = ["A", "B", "C", "D"];
const MATCH_LABELS = ["A", "B", "C", "D", "E", "F"];
const examDuration = (value = 90) => {
	const minutes = Number(value);
	if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180)
		throw new HttpError(400, "Thời gian thi phải từ 1 đến 180 phút");
	return minutes;
};

const text = (value) => (typeof value === "string" ? value.trim() : "");
const normalizePoints = (value, label) => {
	const points = Number(value ?? 6);
	if (!Number.isFinite(points) || points < 0 || points > 1000)
		throw new HttpError(400, `Điểm của ${label} phải nằm trong khoảng 0–1000`);
	return points;
};

const getQuestionCount = (sections = {}) =>
	(sections.trueFalse?.length || 0) +
	(sections.mcqGroups || []).reduce((count, group) => count + (group.questions?.length || 0), 0) +
	(sections.matching?.length || 0) +
	(sections.shortAnswer?.length || 0);

const getMaxScore = (sections = {}) =>
	(sections.trueFalse || []).reduce((total, question) => total + Number(question.points ?? 6), 0) +
	(sections.mcqGroups || []).reduce((total, group) => total + (group.questions || []).reduce((sum, question) => sum + Number(question.points ?? 6), 0), 0) +
	(sections.matching || []).reduce((total, question) => total + Number(question.points ?? 6), 0) +
	(sections.shortAnswer || []).reduce((total, question) => total + Number(question.points ?? 6), 0);
const roundScore = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const checkImageUrl = (value) => {
	const url = text(value);
	if (url && !/^https:\/\/\S+$/i.test(url))
		throw new HttpError(400, "Ảnh câu hỏi cần được tải lên từ trình quản lý đề");
	return url;
};

const normalizeSolution = (question, label) => {
	const explanation = typeof question?.explanation === "string" ? question.explanation : "";
	const hasExplanation = Boolean(explanation.trim());
	if (explanation.length > 20_000)
		throw new HttpError(400, `Lời giải ${label} không được dài quá 20.000 ký tự`);
	const explanationImageUrl = checkImageUrl(question?.explanationImageUrl);
	const showExplanation = typeof question?.showExplanation === "boolean"
		? question.showExplanation
		: Boolean(hasExplanation || explanationImageUrl);
	if (showExplanation && !hasExplanation && !explanationImageUrl)
		throw new HttpError(400, `Vui lòng nhập nội dung hoặc thêm ảnh cho lời giải ${label}`);
	return { showExplanation, explanation, explanationImageUrl };
};

const publishedSolution = (question, includeExplanations) => {
	const isLegacySolution = question.showExplanation == null &&
		(text(question.explanation) || text(question.explanationImageUrl));
	if (!includeExplanations || (!question.showExplanation && !isLegacySolution)) return {};
	return {
		explanation: question.explanation || "",
		explanationImageUrl: text(question.explanationImageUrl),
	};
};

const normalizeOptions = (options, labels, message) => {
	if (!Array.isArray(options) || options.length !== labels.length)
		throw new HttpError(400, message);
	return labels.map((label, index) => {
		const option = options.find((item) => item?.label === label) || options[index];
		const optionText = text(option?.text);
		if (!optionText) throw new HttpError(400, message);
		return { label, text: optionText };
	});
};

const normalizeSections = (sections = {}) => {
	const trueFalse = Array.isArray(sections.trueFalse) ? sections.trueFalse : [];
	if (trueFalse.length > 100)
		throw new HttpError(400, "Tối đa 100 câu Đúng/Sai");
	const normalizedTrueFalse = trueFalse.map((question, index) => {
		const statements = Array.isArray(question?.statements) ? question.statements : [];
		if (!text(question?.prompt) || statements.length !== 4 || statements.some((item) => !text(item?.content) || typeof item.correct !== "boolean"))
			throw new HttpError(400, "Mỗi câu Đúng/Sai cần phần dẫn và đúng 4 mệnh đề có đáp án");
		return {
			prompt: text(question.prompt),
			imageUrl: checkImageUrl(question.imageUrl),
			points: normalizePoints(question.points, "câu Đúng/Sai"),
			...normalizeSolution(question, `câu Đúng/Sai ${index + 1}`),
			statements: statements.map((item) => ({ content: text(item.content), correct: item.correct })),
		};
	});

	const mcqGroups = Array.isArray(sections.mcqGroups) ? sections.mcqGroups : [];
	const mcqCount = mcqGroups.reduce((total, group) => total + (Array.isArray(group?.questions) ? group.questions.length : 0), 0);
	if (mcqCount > 100 || mcqGroups.some((group) =>
		!Array.isArray(group?.questions) || group.questions.length < 1 || group.questions.length > 5
	))
		throw new HttpError(400, "Tối đa 100 câu trắc nghiệm, mỗi nhóm từ 1 đến 5 câu");
	const normalizedGroups = mcqGroups.map((group) => ({
		passage: text(group.passage),
		imageUrl: checkImageUrl(group.imageUrl),
		questions: group.questions.map((question, questionIndex) => {
			if (!text(question?.prompt) || !MCQ_LABELS.includes(question.correctAnswer))
				throw new HttpError(400, "Mỗi câu trắc nghiệm cần nội dung và đáp án đúng A–D");
			return {
				prompt: text(question.prompt),
				imageUrl: checkImageUrl(question.imageUrl),
				points: normalizePoints(question.points, "câu trắc nghiệm"),
				...normalizeSolution(question, `câu trắc nghiệm ${questionIndex + 1}`),
				options: normalizeOptions(question.options, MCQ_LABELS, "Mỗi câu trắc nghiệm cần đủ 4 phương án A–D"),
				correctAnswer: question.correctAnswer,
			};
		}),
	}));

	const matching = Array.isArray(sections.matching) ? sections.matching : [];
	if (matching.length > 100) throw new HttpError(400, "Tối đa 100 câu nối cột");
	const normalizedMatching = matching.map((question, index) => {
		const leftItems = Array.isArray(question?.leftItems) ? question.leftItems : [];
		if (!text(question?.prompt) || leftItems.length !== 4 || leftItems.some((item) => !text(item?.content) || !MATCH_LABELS.includes(item.correctOption)))
			throw new HttpError(400, "Mỗi câu Ghép hợp cần phần dẫn, 4 ý ở cột trái và đáp án A–F cho từng ý");
		return {
			prompt: text(question.prompt),
			imageUrl: checkImageUrl(question.imageUrl),
			points: normalizePoints(question.points, "câu Ghép hợp"),
			...normalizeSolution(question, `câu Ghép hợp ${index + 1}`),
			leftItems: leftItems.map((item) => ({ content: text(item.content), correctOption: item.correctOption })),
			rightOptions: normalizeOptions(question.rightOptions, MATCH_LABELS, "Mỗi câu Ghép hợp cần đủ 6 lựa chọn A–F"),
		};
	});

	const shortAnswer = Array.isArray(sections.shortAnswer) ? sections.shortAnswer : [];
	if (shortAnswer.length > 100) throw new HttpError(400, "Tối đa 100 câu trả lời ngắn");
	const normalizedShort = shortAnswer.map((question, index) => {
		const acceptedAnswers = Array.isArray(question?.acceptedAnswers)
			? question.acceptedAnswers.map(text).filter(Boolean)
			: [];
		if (!text(question?.prompt) || !acceptedAnswers.length)
			throw new HttpError(400, "Mỗi câu Trả lời ngắn cần nội dung và ít nhất một đáp án chấp nhận");
		return {
			prompt: text(question.prompt),
			imageUrl: checkImageUrl(question.imageUrl),
			points: normalizePoints(question.points, "câu Trả lời ngắn"),
			...normalizeSolution(question, `câu Trả lời ngắn ${index + 1}`),
			acceptedAnswers: [...new Set(acceptedAnswers)],
		};
	});

	const normalized = {
		trueFalse: normalizedTrueFalse,
		mcqGroups: normalizedGroups,
		matching: normalizedMatching,
		shortAnswer: normalizedShort,
	};
	if (!getQuestionCount(normalized)) throw new HttpError(400, "Đề thi cần ít nhất một câu hỏi");
	if (roundScore(getMaxScore(normalized)) <= 0) throw new HttpError(400, "Tổng điểm của đề phải lớn hơn 0");
	return normalized;
};

const sanitizeExam = (exam, { includeExplanations = false } = {}) => {
	const source = exam.toObject ? exam.toObject() : exam;
	return {
		_id: source._id,
		title: source.title,
		description: source.description,
		subject: source.subject,
		durationMinutes: source.durationMinutes,
		maxScore: source.maxScore ?? roundScore(getMaxScore(source.sections)),
		questionCount: getQuestionCount(source.sections),
		sections: {
			trueFalse: source.sections.trueFalse.map((question) => ({
				prompt: question.prompt,
				imageUrl: question.imageUrl,
				points: question.points,
				...publishedSolution(question, includeExplanations),
				statements: question.statements.map(({ content }) => ({ content })),
			})),
			mcqGroups: source.sections.mcqGroups.map((group) => ({
				passage: group.passage,
				imageUrl: group.imageUrl,
				questions: group.questions.map((question) => ({
					prompt: question.prompt,
					imageUrl: question.imageUrl,
					points: question.points,
					...publishedSolution(question, includeExplanations),
					options: question.options,
				})),
			})),
			matching: source.sections.matching.map((question) => ({
				prompt: question.prompt,
				imageUrl: question.imageUrl,
				points: question.points,
				...publishedSolution(question, includeExplanations),
				leftItems: question.leftItems.map(({ content }) => ({ content })),
				rightOptions: question.rightOptions,
			})),
			shortAnswer: source.sections.shortAnswer.map((question) => ({
				prompt: question.prompt,
				imageUrl: question.imageUrl,
				points: question.points,
				...publishedSolution(question, includeExplanations),
			})),
		},
	};
};

const normalizeSubmittedAnswers = (exam, answers = {}) => {
	const result = { trueFalse: {}, mcq: {}, matching: {}, shortAnswer: {} };
	const source = answers && typeof answers === "object" ? answers : {};
	const sourceTF = source.trueFalse || {};
	exam.sections.trueFalse.forEach((question, questionIndex) => {
		const values = Array.isArray(sourceTF[questionIndex]) ? sourceTF[questionIndex] : [];
		result.trueFalse[questionIndex] = question.statements.map((_, statementIndex) => {
			const value = values[statementIndex];
			return typeof value === "boolean" ? value : null;
		});
	});
	const sourceMCQ = source.mcq || {};
	exam.sections.mcqGroups.forEach((group, groupIndex) => {
		const groupAnswers = sourceMCQ[groupIndex] || {};
		result.mcq[groupIndex] = {};
		group.questions.forEach((_, questionIndex) => {
			const value = groupAnswers[questionIndex];
			result.mcq[groupIndex][questionIndex] = MCQ_LABELS.includes(value) ? value : null;
		});
	});
	const sourceMatching = source.matching || {};
	exam.sections.matching.forEach((question, questionIndex) => {
		const questionAnswers = sourceMatching[questionIndex] || {};
		result.matching[questionIndex] = {};
		question.leftItems.forEach((_, itemIndex) => {
			const value = questionAnswers[itemIndex];
			result.matching[questionIndex][itemIndex] = MATCH_LABELS.includes(value) ? value : null;
		});
	});
	const sourceShort = source.shortAnswer || {};
	exam.sections.shortAnswer.forEach((_, questionIndex) => {
		result.shortAnswer[questionIndex] = text(sourceShort[questionIndex]).slice(0, 200);
	});
	return result;
};

const parseNumber = (value) => {
	const normalized = String(value ?? "").trim().replace(/\s/g, "").replace(/,/g, ".");
	if (!normalized) return null;
	const fraction = /^([+-]?(?:\d+\.?\d*|\.\d+))\/([+-]?(?:\d+\.?\d*|\.\d+))$/.exec(normalized);
	if (fraction) {
		const denominator = Number(fraction[2]);
		if (!denominator) return null;
		return Number(fraction[1]) / denominator;
	}
	if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) return null;
	const number = Number(normalized);
	return Number.isFinite(number) ? number : null;
};

const answersMatch = (studentAnswer, acceptedAnswers) => {
	const student = text(studentAnswer).toLocaleLowerCase("vi");
	if (!student) return false;
	return acceptedAnswers.some((accepted) => {
		const expected = text(accepted).toLocaleLowerCase("vi");
		if (student === expected) return true;
		const studentNumber = parseNumber(student);
		const expectedNumber = parseNumber(expected);
		return studentNumber !== null && expectedNumber !== null && Math.abs(studentNumber - expectedNumber) < 1e-9;
	});
};

const scoreAttempt = (exam, answers) => {
	const detail = { trueFalse: [], mcq: [], matching: [], shortAnswer: [] };
	let trueFalseScore = 0;
	exam.sections.trueFalse.forEach((question, questionIndex) => {
		const studentValues = answers.trueFalse[questionIndex] || [];
		const correctCount = question.statements.reduce((count, statement, statementIndex) => count + (studentValues[statementIndex] === statement.correct ? 1 : 0), 0);
		const points = Number(question.points ?? 6);
		const score = points * (correctCount === 4 ? 1 : correctCount / 6);
		trueFalseScore += score;
		detail.trueFalse.push({ correctStatements: correctCount, totalStatements: 4, score, maxScore: points });
	});
	let mcqScore = 0;
	exam.sections.mcqGroups.forEach((group, groupIndex) => group.questions.forEach((question, questionIndex) => {
		const correct = answers.mcq[groupIndex]?.[questionIndex] === question.correctAnswer;
		const points = Number(question.points ?? 6);
		const score = correct ? points : 0;
		mcqScore += score;
		detail.mcq.push({ groupIndex, questionIndex, correct, score, maxScore: points });
	}));
	let matchingScore = 0;
	exam.sections.matching.forEach((question, questionIndex) => {
		const correctCount = question.leftItems.reduce((count, item, itemIndex) => count + (answers.matching[questionIndex]?.[itemIndex] === item.correctOption ? 1 : 0), 0);
		const points = Number(question.points ?? 6);
		const score = correctCount * (points / question.leftItems.length);
		matchingScore += score;
		detail.matching.push({ correctPairs: correctCount, totalPairs: question.leftItems.length, score, maxScore: points });
	});
	let shortAnswerScore = 0;
	exam.sections.shortAnswer.forEach((question, questionIndex) => {
		const correct = answersMatch(answers.shortAnswer[questionIndex], question.acceptedAnswers);
		const points = Number(question.points ?? 6);
		const score = correct ? points : 0;
		shortAnswerScore += score;
		detail.shortAnswer.push({ correct, score, maxScore: points });
	});
	const rawScore = roundScore(trueFalseScore + mcqScore + matchingScore + shortAnswerScore);
	const maxScore = roundScore(getMaxScore(exam.sections));
	return {
		rawScore,
		maxScore,
		breakdown: {
			trueFalse: { score: roundScore(trueFalseScore), maxScore: roundScore(detail.trueFalse.reduce((total, item) => total + item.maxScore, 0)), items: detail.trueFalse },
			mcq: { score: roundScore(mcqScore), maxScore: roundScore(detail.mcq.reduce((total, item) => total + item.maxScore, 0)), items: detail.mcq },
			matching: { score: roundScore(matchingScore), maxScore: roundScore(detail.matching.reduce((total, item) => total + item.maxScore, 0)), items: detail.matching },
			shortAnswer: { score: roundScore(shortAnswerScore), maxScore: roundScore(detail.shortAnswer.reduce((total, item) => total + item.maxScore, 0)), items: detail.shortAnswer },
		},
	};
};

const makeReview = (exam) => ({
	exam: sanitizeExam(exam, { includeExplanations: true }),
	correctAnswers: {
		trueFalse: exam.sections.trueFalse.map((q) => q.statements.map((s) => s.correct)),
		matching: exam.sections.matching.map((q) => q.leftItems.map((item) => item.correctOption)),
		mcq: exam.sections.mcqGroups.map((group) => group.questions.map((q) => q.correctAnswer)),
		shortAnswer: exam.sections.shortAnswer.map((q) => [...q.acceptedAnswers]),
	},
});

const attemptSummary = (attempt) => {
	const items = Object.values(attempt.breakdown || {}).flatMap((part) => part.items || []);
	const correctCount = items.filter((item) => item.correct === true ||
		(item.totalStatements && item.correctStatements === item.totalStatements) ||
		(item.totalPairs && item.correctPairs === item.totalPairs)).length;
	const timeTaken = Math.max(0, Math.floor((attempt.submittedAt - attempt.startedAt) / 1000));
	const minutes = attempt.review?.exam?.durationMinutes ?? attempt.exam?.durationMinutes;
	return {
		_id: attempt._id, rawScore: attempt.rawScore, maxScore: attempt.maxScore,
		submittedAt: attempt.submittedAt, correctCount, totalQuestions: items.length,
		timeTaken: minutes ? Math.min(timeTaken, minutes * 60) : timeTaken,
	};
};

const resultDetail = (attempt, review) => ({
	...attemptSummary(attempt),
	attemptId: attempt._id,
	breakdown: attempt.breakdown,
	answers: attempt.answers,
	...review,
});

const submitAttempt = async (attempt, exam, answers = attempt.answers, isTester = false) => {
	const normalizedAnswers = normalizeSubmittedAnswers(exam, answers);
	const result = scoreAttempt(exam, normalizedAnswers);
	const submitted = await VSATAttempt.findOneAndUpdate(
		{ _id: attempt._id, submittedAt: null },
		{ $set: { ...result, answers: normalizedAnswers, review: makeReview(exam), submittedAt: new Date(),
			isTrial: isTester || attempt.isTrial === true } },
		{ returnDocument: "after" },
	).select("+review").lean();
	if (!submitted) throw new HttpError(409, "Lượt thi này đã kết thúc");
	return submitted;
};

exports.getMyResults = async (req, res) => {
	const attempts = await VSATAttempt.find({ student: req.user._id, submittedAt: { $ne: null } })
		.select("exam review.exam.title review.exam.durationMinutes rawScore maxScore startedAt submittedAt breakdown")
		.populate("exam", "title durationMinutes")
		.sort({ submittedAt: -1 }).lean();
	res.json(attempts.map((attempt) => ({
		...attemptSummary(attempt),
		title: attempt.review?.exam?.title ?? attempt.exam?.title ?? "Đề V-SAT",
	})));
};

exports.getManageResults = async (req, res) => {
	const { limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
	const admins = await User.distinct("_id", { role: "admin" });
	const filter = { submittedAt: { $ne: null }, student: { $nin: admins }, isTrial: { $ne: true } };
	const [attempts, total] = await Promise.all([
		VSATAttempt.find(filter)
			.select("student exam review.exam.title rawScore maxScore submittedAt")
			.populate("student", "name").populate("exam", "title")
			.sort({ submittedAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
		VSATAttempt.countDocuments(filter),
	]);
	res.json({ totalPages: Math.ceil(total / limit), attempts: attempts.map((a) => ({
		_id: a._id, studentName: a.student?.name || "Tài khoản đã xóa",
		title: a.review?.exam?.title || a.exam?.title || "Đề V-SAT",
		rawScore: a.rawScore, maxScore: a.maxScore, submittedAt: a.submittedAt,
	})) });
};

async function readResult(filter, includeStudent = false) {
	const query = VSATAttempt.findOne({ ...filter, submittedAt: { $ne: null } }).select("+review");
	if (includeStudent) query.populate("student", "name");
	const attempt = await query.lean();
	if (!attempt) throw new HttpError(404, "Không tìm thấy bài thi V-SAT đã nộp");
	const student = includeStudent ? { studentName: attempt.student?.name || "Tài khoản đã xóa" } : {};
	if (attempt.review) return { ...student, ...resultDetail(attempt, attempt.review) };
	// Lượt thi cũ không có bản lưu đề. Không đối chiếu với đáp án đã bị thay đổi.
	const exam = await VSATExam.findById(attempt.exam);
	if (exam && exam.updatedAt && exam.updatedAt <= attempt.submittedAt)
		return { ...student, ...resultDetail(attempt, makeReview(exam)) };
	return { ...student, ...attemptSummary(attempt), breakdown: attempt.breakdown, title: exam?.title };
}

exports.getResult = async (req, res) => res.json(await readResult({ _id: req.params.id, student: req.user._id }));
exports.getManageResult = async (req, res) => res.json(await readResult({ _id: req.params.id }, true));

exports.getExams = async (req, res) => {
	const exams = await VSATExam.find({ isActive: true })
		.select("title description subject durationMinutes questionCount maxScore sections.trueFalse.points sections.mcqGroups.questions.points sections.matching.points sections.shortAnswer.points createdAt")
		.sort({ createdAt: -1, _id: -1 })
		.lean();
	const attempts = await VSATAttempt.find({ student: req.user._id, exam: { $in: exams.map((exam) => exam._id) }, submittedAt: { $ne: null } })
		.select("exam rawScore")
		.sort({ startedAt: -1 })
		.lean();
	const latestByExam = new Map();
	attempts.forEach((attempt) => { if (!latestByExam.has(String(attempt.exam))) latestByExam.set(String(attempt.exam), attempt); });
	res.json(exams.map((exam) => ({
		...exam,
		questionCount: exam.questionCount ?? getQuestionCount(exam.sections),
		maxScore: exam.maxScore ?? roundScore(getMaxScore(exam.sections)),
		latestScore: latestByExam.get(String(exam._id))?.rawScore ?? null,
		latestAttemptId: latestByExam.get(String(exam._id))?._id ?? null,
	})));
};

exports.getManageExams = async (_req, res) => {
	const exams = await VSATExam.find().select("title description durationMinutes questionCount maxScore isActive createdAt updatedAt").sort({ updatedAt: -1 }).lean();
	res.json(exams);
};

exports.getManageExam = async (req, res) => {
	const exam = await VSATExam.findById(req.params.id);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề VSAT");
	res.json(exam);
};

exports.getTakeExam = async (req, res) => {
	const exam = await VSATExam.findById(req.params.id);
	if (!exam || (!exam.isActive && req.user.role !== "admin")) throw new HttpError(404, "Không tìm thấy đề VSAT đang mở");
	let attempt = await VSATAttempt.findOne({ student: req.user._id, exam: exam._id, submittedAt: null }).sort({ startedAt: -1 });
	let expiredAttemptId;
	if (attempt && Date.now() >= attempt.startedAt.getTime() + exam.durationMinutes * 60_000) {
		await submitAttempt(attempt, exam, attempt.answers, req.user.role === "test");
		expiredAttemptId = attempt._id;
		attempt = null;
	}
	const latest = await VSATAttempt.findOne({ student: req.user._id, exam: exam._id, submittedAt: { $ne: null } }).sort({ submittedAt: -1 }).select("_id rawScore maxScore submittedAt").lean();
	res.json({
		exam: sanitizeExam(exam),
		expiredAttemptId,
		activeAttempt: attempt ? {
			_id: attempt._id,
			startedAt: attempt.startedAt,
			answers: attempt.answers,
			remainingSeconds: Math.max(0, Math.ceil((attempt.startedAt.getTime() + exam.durationMinutes * 60_000 - Date.now()) / 1000)),
		} : null,
		latestResult: latest || null,
	});
};

exports.startAttempt = async (req, res) => {
	const exam = await VSATExam.findById(req.params.id);
	if (!exam || !exam.isActive) throw new HttpError(404, "Không tìm thấy đề VSAT đang mở");
	let attempt = await VSATAttempt.findOne({ student: req.user._id, exam: exam._id, submittedAt: null }).sort({ startedAt: -1 });
	if (attempt && Date.now() < attempt.startedAt.getTime() + exam.durationMinutes * 60_000)
		return res.json({
			_id: attempt._id, startedAt: attempt.startedAt, answers: attempt.answers,
			remainingSeconds: Math.ceil((attempt.startedAt.getTime() + exam.durationMinutes * 60_000 - Date.now()) / 1000),
		});
	if (attempt) await submitAttempt(attempt, exam, attempt.answers, req.user.role === "test");
	attempt = await VSATAttempt.create({ student: req.user._id, exam: exam._id, startedAt: new Date(), isTrial: req.user.role === "test" });
	res.status(201).json({ _id: attempt._id, startedAt: attempt.startedAt, answers: attempt.answers, remainingSeconds: exam.durationMinutes * 60 });
};

const findActiveAttempt = async (req) => {
	const [exam, attempt] = await Promise.all([
		VSATExam.findById(req.params.id),
		VSATAttempt.findOne({ student: req.user._id, exam: req.params.id, submittedAt: null }).sort({ startedAt: -1 }),
	]);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề VSAT");
	if (!attempt) throw new HttpError(409, "Bạn chưa bắt đầu làm đề này");
	if (attempt.startedAt.getTime() + exam.durationMinutes * 60_000 <= Date.now())
		throw new HttpError(409, "Đã hết thời gian làm bài. Hãy nộp bài để xem kết quả.");
	return { exam, attempt };
};

exports.saveAnswers = async (req, res) => {
	const { exam, attempt } = await findActiveAttempt(req);
	if (req.body.attemptId && String(attempt._id) !== req.body.attemptId)
		throw new HttpError(409, "Lượt thi này đã kết thúc");
	const update = await VSATAttempt.updateOne({ _id: attempt._id, submittedAt: null },
		{ $set: { answers: normalizeSubmittedAnswers(exam, req.body.answers) } });
	if (!update.matchedCount) throw new HttpError(409, "Lượt thi này đã kết thúc");
	res.json({ savedAt: new Date() });
};

exports.submitExam = async (req, res) => {
	const exam = await VSATExam.findById(req.params.id);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề VSAT");
	const attempt = await VSATAttempt.findOne({ student: req.user._id, exam: exam._id, submittedAt: null }).sort({ startedAt: -1 });
	if (!attempt) throw new HttpError(409, "Bài thi đã được nộp hoặc chưa bắt đầu");
	if (req.body.attemptId && String(attempt._id) !== req.body.attemptId)
		throw new HttpError(409, "Lượt thi này đã kết thúc");
	const acceptedUntil = attempt.startedAt.getTime() + exam.durationMinutes * 60_000 + 30_000;
	const answers = Date.now() > acceptedUntil ? attempt.answers : req.body.answers ?? attempt.answers;
	const submitted = await submitAttempt(attempt, exam, answers, req.user.role === "test");
	res.json(resultDetail(submitted, submitted.review));
};

exports.createExam = async (req, res) => {
	const title = text(req.body.title);
	if (!title) throw new HttpError(400, "Vui lòng nhập tên đề thi");
	const sections = normalizeSections(req.body.sections);
	const exam = await VSATExam.create({
		title,
		description: text(req.body.description),
		subject: "Toán",
		durationMinutes: examDuration(req.body.durationMinutes),
		isActive: req.body.isActive !== false,
		sections,
		maxScore: roundScore(getMaxScore(sections)),
		questionCount: getQuestionCount(sections),
		createdBy: req.user._id,
	});
	res.status(201).json(exam);
};

exports.updateExam = async (req, res) => {
	const exam = await VSATExam.findById(req.params.id);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề VSAT");
	const title = text(req.body.title);
	if (!title) throw new HttpError(400, "Vui lòng nhập tên đề thi");
	const sections = normalizeSections(req.body.sections);
	exam.set({
		title,
		description: text(req.body.description),
		subject: "Toán",
		durationMinutes: examDuration(req.body.durationMinutes ?? exam.durationMinutes),
		isActive: req.body.isActive !== false,
		sections,
		maxScore: roundScore(getMaxScore(sections)),
		questionCount: getQuestionCount(sections),
	});
	await exam.save();
	await VSATAttempt.deleteMany({ exam: exam._id, submittedAt: null });
	res.json(exam);
};

exports.deleteExam = async (req, res) => {
	const exam = await VSATExam.findByIdAndDelete(req.params.id);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề VSAT");
	await VSATAttempt.deleteMany({ exam: exam._id });
	res.json({ message: "Đã xóa đề VSAT" });
};

exports.uploadImage = async (req, res, next) => {
	if (!req.file) throw new HttpError(400, "Vui lòng chọn ảnh");
	const extension = String(req.file.originalname || "").toLowerCase().split(".").pop();
	if (!["jpg", "jpeg", "png"].includes(extension)) {
		const { removeStoredFile } = require("../utils/materialStorage");
		await removeStoredFile({ cloudinaryId: req.file.filename, fileUrl: req.file.path });
		return next(new HttpError(400, "Chỉ chấp nhận ảnh JPG hoặc PNG"));
	}
	res.status(201).json({ imageUrl: req.file.path });
};

exports.getExamHistory = async (req, res) => {
	const exam = await VSATExam.findById(req.params.id).select("_id title durationMinutes");
	if (!exam) throw new HttpError(404, "Không tìm thấy đề VSAT");
	const attempts = await VSATAttempt.find({ student: req.user._id, exam: exam._id, submittedAt: { $ne: null } })
		.select("rawScore maxScore breakdown submittedAt startedAt")
		.sort({ submittedAt: -1 })
		.lean();
	res.json({ exam, attempts });
};
