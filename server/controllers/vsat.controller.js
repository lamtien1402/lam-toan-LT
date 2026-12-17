const VSATExam = require("../models/VSATExam");
const VSATAttempt = require("../models/VSATAttempt");
const { HttpError } = require("../utils/http");

const MCQ_LABELS = ["A", "B", "C", "D"];
const MATCH_LABELS = ["A", "B", "C", "D", "E", "F"];
const EXAM_DURATION_MINUTES = 90;

const text = (value) => (typeof value === "string" ? value.trim() : "");
const checkImageUrl = (value) => {
	const url = text(value);
	if (url && !/^https:\/\/\S+$/i.test(url))
		throw new HttpError(400, "Ảnh câu hỏi cần được tải lên từ trình quản lý đề");
	return url;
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
	if (trueFalse.length !== 9)
		throw new HttpError(400, "Phần I cần đúng 9 câu Đúng/Sai");
	const normalizedTrueFalse = trueFalse.map((question) => {
		const statements = Array.isArray(question?.statements) ? question.statements : [];
		if (!text(question?.prompt) || statements.length !== 4 || statements.some((item) => !text(item?.content) || typeof item.correct !== "boolean"))
			throw new HttpError(400, "Mỗi câu Đúng/Sai cần phần dẫn và đúng 4 mệnh đề có đáp án");
		return {
			prompt: text(question.prompt),
			imageUrl: checkImageUrl(question.imageUrl),
			statements: statements.map((item) => ({ content: text(item.content), correct: item.correct })),
		};
	});

	const mcqGroups = Array.isArray(sections.mcqGroups) ? sections.mcqGroups : [];
	const mcqCount = mcqGroups.reduce((total, group) => total + (Array.isArray(group?.questions) ? group.questions.length : 0), 0);
	if (mcqCount !== 6 || mcqGroups.some((group) => !Array.isArray(group.questions) || group.questions.length < 2 || group.questions.length > 5 || !text(group.passage)))
		throw new HttpError(400, "Phần II cần đúng 6 câu, chia thành các nhóm 2–5 câu dùng chung phần dẫn");
	const normalizedGroups = mcqGroups.map((group) => ({
		passage: text(group.passage),
		imageUrl: checkImageUrl(group.imageUrl),
		questions: group.questions.map((question) => {
			if (!text(question?.prompt) || !MCQ_LABELS.includes(question.correctAnswer))
				throw new HttpError(400, "Mỗi câu trắc nghiệm cần nội dung và đáp án đúng A–D");
			return {
				prompt: text(question.prompt),
				imageUrl: checkImageUrl(question.imageUrl),
				options: normalizeOptions(question.options, MCQ_LABELS, "Mỗi câu trắc nghiệm cần đủ 4 phương án A–D"),
				correctAnswer: question.correctAnswer,
			};
		}),
	}));

	const matching = Array.isArray(sections.matching) ? sections.matching : [];
	if (matching.length !== 5) throw new HttpError(400, "Phần III cần đúng 5 câu Ghép hợp");
	const normalizedMatching = matching.map((question) => {
		const leftItems = Array.isArray(question?.leftItems) ? question.leftItems : [];
		if (!text(question?.prompt) || leftItems.length !== 4 || leftItems.some((item) => !text(item?.content) || !MATCH_LABELS.includes(item.correctOption)))
			throw new HttpError(400, "Mỗi câu Ghép hợp cần phần dẫn, 4 ý ở cột trái và đáp án A–F cho từng ý");
		return {
			prompt: text(question.prompt),
			imageUrl: checkImageUrl(question.imageUrl),
			leftItems: leftItems.map((item) => ({ content: text(item.content), correctOption: item.correctOption })),
			rightOptions: normalizeOptions(question.rightOptions, MATCH_LABELS, "Mỗi câu Ghép hợp cần đủ 6 lựa chọn A–F"),
		};
	});

	const shortAnswer = Array.isArray(sections.shortAnswer) ? sections.shortAnswer : [];
	if (shortAnswer.length !== 5) throw new HttpError(400, "Phần IV cần đúng 5 câu Trả lời ngắn");
	const normalizedShort = shortAnswer.map((question) => {
		const acceptedAnswers = Array.isArray(question?.acceptedAnswers)
			? question.acceptedAnswers.map(text).filter(Boolean)
			: [];
		if (!text(question?.prompt) || !acceptedAnswers.length)
			throw new HttpError(400, "Mỗi câu Trả lời ngắn cần nội dung và ít nhất một đáp án chấp nhận");
		return {
			prompt: text(question.prompt),
			imageUrl: checkImageUrl(question.imageUrl),
			acceptedAnswers: [...new Set(acceptedAnswers)],
			explanation: text(question.explanation),
		};
	});

	return {
		trueFalse: normalizedTrueFalse,
		mcqGroups: normalizedGroups,
		matching: normalizedMatching,
		shortAnswer: normalizedShort,
	};
};

const sanitizeExam = (exam) => {
	const source = exam.toObject ? exam.toObject() : exam;
	return {
		_id: source._id,
		title: source.title,
		description: source.description,
		subject: source.subject,
		durationMinutes: source.durationMinutes,
		sections: {
			trueFalse: source.sections.trueFalse.map(({ prompt, imageUrl, statements }) => ({
				prompt,
				imageUrl,
				statements: statements.map(({ content }) => ({ content })),
			})),
			mcqGroups: source.sections.mcqGroups.map(({ passage, imageUrl, questions }) => ({
				passage,
				imageUrl,
				questions: questions.map(({ prompt, imageUrl: questionImage, options }) => ({ prompt, imageUrl: questionImage, options })),
			})),
			matching: source.sections.matching.map(({ prompt, imageUrl, leftItems, rightOptions }) => ({
				prompt,
				imageUrl,
				leftItems: leftItems.map(({ content }) => ({ content })),
				rightOptions,
			})),
			shortAnswer: source.sections.shortAnswer.map(({ prompt, imageUrl }) => ({ prompt, imageUrl })),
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
		const score = correctCount === 4 ? 6 : correctCount;
		trueFalseScore += score;
		detail.trueFalse.push({ correctStatements: correctCount, totalStatements: 4, score, maxScore: 6 });
	});
	let mcqScore = 0;
	exam.sections.mcqGroups.forEach((group, groupIndex) => group.questions.forEach((question, questionIndex) => {
		const correct = answers.mcq[groupIndex]?.[questionIndex] === question.correctAnswer;
		const score = correct ? 6 : 0;
		mcqScore += score;
		detail.mcq.push({ groupIndex, questionIndex, correct, score, maxScore: 6 });
	}));
	let matchingScore = 0;
	exam.sections.matching.forEach((question, questionIndex) => {
		const correctCount = question.leftItems.reduce((count, item, itemIndex) => count + (answers.matching[questionIndex]?.[itemIndex] === item.correctOption ? 1 : 0), 0);
		const score = correctCount * 1.5;
		matchingScore += score;
		detail.matching.push({ correctPairs: correctCount, totalPairs: 4, score, maxScore: 6 });
	});
	let shortAnswerScore = 0;
	exam.sections.shortAnswer.forEach((question, questionIndex) => {
		const correct = answersMatch(answers.shortAnswer[questionIndex], question.acceptedAnswers);
		const score = correct ? 6 : 0;
		shortAnswerScore += score;
		detail.shortAnswer.push({ correct, score, maxScore: 6 });
	});
	const rawScore = trueFalseScore + mcqScore + matchingScore + shortAnswerScore;
	return {
		rawScore,
		breakdown: {
			trueFalse: { score: trueFalseScore, maxScore: 54, items: detail.trueFalse },
			mcq: { score: mcqScore, maxScore: 36, items: detail.mcq },
			matching: { score: matchingScore, maxScore: 30, items: detail.matching },
			shortAnswer: { score: shortAnswerScore, maxScore: 30, items: detail.shortAnswer },
		},
	};
};

const submitAttempt = async (attempt, exam, answers = attempt.answers) => {
	const normalizedAnswers = normalizeSubmittedAnswers(exam, answers);
	const result = scoreAttempt(exam, normalizedAnswers);
	attempt.answers = normalizedAnswers;
	attempt.rawScore = result.rawScore;
	attempt.breakdown = result.breakdown;
	attempt.submittedAt = new Date();
	await attempt.save();
	return attempt;
};

exports.getExams = async (req, res) => {
	const exams = await VSATExam.find({ isActive: true })
		.select("title description subject durationMinutes createdAt")
		.sort({ createdAt: -1 })
		.lean();
	const attempts = await VSATAttempt.find({ student: req.user._id, exam: { $in: exams.map((exam) => exam._id) }, submittedAt: { $ne: null } })
		.sort({ startedAt: -1 })
		.lean();
	const latestByExam = new Map();
	attempts.forEach((attempt) => { if (!latestByExam.has(String(attempt.exam))) latestByExam.set(String(attempt.exam), attempt); });
	res.json(exams.map((exam) => ({ ...exam, latestScore: latestByExam.get(String(exam._id))?.rawScore ?? null })));
};

exports.getManageExams = async (_req, res) => {
	const exams = await VSATExam.find().select("title description durationMinutes isActive createdAt updatedAt").sort({ updatedAt: -1 }).lean();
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
	if (attempt && Date.now() >= attempt.startedAt.getTime() + exam.durationMinutes * 60_000) {
		await submitAttempt(attempt, exam);
		attempt = null;
	}
	const latest = await VSATAttempt.findOne({ student: req.user._id, exam: exam._id, submittedAt: { $ne: null } }).sort({ submittedAt: -1 }).select("_id rawScore breakdown submittedAt").lean();
	res.json({
		exam: sanitizeExam(exam),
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
		return res.json({ _id: attempt._id, startedAt: attempt.startedAt, answers: attempt.answers });
	if (attempt) await submitAttempt(attempt, exam);
	attempt = await VSATAttempt.create({ student: req.user._id, exam: exam._id, startedAt: new Date() });
	res.status(201).json({ _id: attempt._id, startedAt: attempt.startedAt, answers: attempt.answers });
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
	attempt.answers = normalizeSubmittedAnswers(exam, req.body.answers);
	await attempt.save();
	res.json({ savedAt: new Date() });
};

exports.submitExam = async (req, res) => {
	const exam = await VSATExam.findById(req.params.id);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề VSAT");
	const attempt = await VSATAttempt.findOne({ student: req.user._id, exam: exam._id, submittedAt: null }).sort({ startedAt: -1 });
	if (!attempt) throw new HttpError(409, "Bài thi đã được nộp hoặc chưa bắt đầu");
	const acceptedUntil = attempt.startedAt.getTime() + exam.durationMinutes * 60_000 + 30_000;
	if (Date.now() > acceptedUntil) throw new HttpError(409, "Đã hết thời gian làm bài");
	const submitted = await submitAttempt(attempt, exam, req.body.answers ?? attempt.answers);
	res.json({
		attemptId: submitted._id,
		rawScore: submitted.rawScore,
		maxScore: 150,
		breakdown: submitted.breakdown,
		submittedAt: submitted.submittedAt,
	});
};

exports.createExam = async (req, res) => {
	const title = text(req.body.title);
	if (!title) throw new HttpError(400, "Vui lòng nhập tên đề thi");
	const exam = await VSATExam.create({
		title,
		description: text(req.body.description),
		subject: "Toán",
		durationMinutes: EXAM_DURATION_MINUTES,
		isActive: req.body.isActive !== false,
		sections: normalizeSections(req.body.sections),
		createdBy: req.user._id,
	});
	res.status(201).json(exam);
};

exports.updateExam = async (req, res) => {
	const exam = await VSATExam.findById(req.params.id);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề VSAT");
	const title = text(req.body.title);
	if (!title) throw new HttpError(400, "Vui lòng nhập tên đề thi");
	exam.set({
		title,
		description: text(req.body.description),
		subject: "Toán",
		durationMinutes: EXAM_DURATION_MINUTES,
		isActive: req.body.isActive !== false,
		sections: normalizeSections(req.body.sections),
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
		.select("rawScore breakdown submittedAt startedAt")
		.sort({ submittedAt: -1 })
		.lean();
	res.json({ exam, attempts });
};
