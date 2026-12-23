const mongoose = require("mongoose");
const Question = require("../models/Question");
const Exam = require("../models/Exam");
const { regradeAllResultsForExam } = require("./exam.controller");
const escapeRegex = require("../utils/escapeRegex");
const {
	HttpError,
	assertOwner,
	parsePagination,
	safeSort,
	definedOnly,
} = require("../utils/http");

const SORT_FIELDS = ["createdAt", "-createdAt", "grade", "-grade"];
const { VALID_TYPES, normalizePairsObject, normalizeShortAnswer, normalizeChapter, pickFields } = require("../utils/questionFields");
const MAX_RANDOM = 50;

const buildAnswerSnapshot = (question) => {
	const qType = question?.type || "mcq";
	if (qType === "tf") {
		return JSON.stringify(
			(question?.statements || []).map((s) => ({
				key: s.key,
				answer: s.answer,
			})),
		);
	}
	if (qType === "short") {
		return normalizeShortAnswer(question?.shortAnswer);
	}
	if (qType === "matching") {
		return JSON.stringify(normalizePairsObject(question?.matching?.pairs));
	}
	return String(question?.correctAnswer ?? "").trim();
};

const buildFilter = ({ type, grade, topic, chapter, difficulty, search }) => {
	const filter = { examOnlyFor: null };
	if (typeof chapter === "string" && chapter.trim()) filter.chapter = normalizeChapter(chapter);
	if (type && VALID_TYPES.includes(String(type))) {
		filter.type = String(type);
	}
	if (grade) filter.grade = Number(grade);
	if (topic) filter.topic = { $regex: escapeRegex(topic), $options: "i" };
	if (difficulty) filter.difficulty = String(difficulty);
	if (search) filter.content = { $regex: escapeRegex(search), $options: "i" };
	return filter;
};

const findOwnedQuestion = async (id, user) => {
	const question = await Question.findOne({ _id: id, examOnlyFor: null });
	if (!question) throw new HttpError(404, "Không tìm thấy câu hỏi");
	assertOwner(question.createdBy, user);
	return question;
};

exports.createQuestion = async (req, res) => {
	const payload = pickFields(req.body);
	if (!payload.type) payload.type = "mcq";

	const question = await Question.create({
		...payload,
		createdBy: req.user._id,
	});
	res.status(201).json(question);
};

// Lấy danh sách câu hỏi để giáo viên soạn đề (Có lọc và phân trang)
exports.getQuestions = async (req, res) => {
	const filter = buildFilter(req.query);
	const { page, limit, skip } = parsePagination(req.query, {
		defaultLimit: 20,
	});

	const [questions, total] = await Promise.all([
		Question.find(filter)
			.sort(safeSort(req.query.sort, SORT_FIELDS))
			.skip(skip)
			.limit(limit),
		Question.countDocuments(filter),
	]);

	res.json({
		questions,
		total,
		totalPages: Math.ceil(total / limit),
		currentPage: page,
	});
};

// Danh sách chuyên đề hiện có, dùng cho ô lọc
exports.getTopics = async (req, res) => {
	const filter = req.query.grade ? { grade: Number(req.query.grade) } : {};
	const topics = await Question.distinct("topic", { ...filter, examOnlyFor: null });
	res.json(topics.filter(Boolean).sort((a, b) => a.localeCompare(b, "vi")));
};

exports.getChapters = async (req, res) => {
	const filter = buildFilter({ grade: req.query.grade });
	const chapters = await Question.distinct("chapter", filter);
	res.json(chapters.filter(Boolean).sort((a, b) => a.localeCompare(b, "vi", { numeric: true })));
};

// Lấy ngẫu nhiên câu hỏi theo bộ lọc để soạn đề nhanh
exports.getRandomQuestions = async (req, res) => {
	const count = Math.min(
		Math.max(parseInt(req.query.count, 10) || 10, 1),
		MAX_RANDOM,
	);
	const filter = buildFilter(req.query);
	const excluded = String(req.query.exclude || "")
		.split(",")
		.filter((id) => mongoose.isValidObjectId(id))
		.map((id) => new mongoose.Types.ObjectId(id));
	if (excluded.length) filter._id = { $nin: excluded };

	const questions = await Question.aggregate([
		{ $match: filter },
		{ $sample: { size: count } },
	]);
	res.json(questions);
};

exports.updateQuestion = async (req, res) => {
	const question = await findOwnedQuestion(req.params.id, req.user);
	const previousAnswerSnapshot = buildAnswerSnapshot(question);

	const picked = pickFields(req.body);
	question.set(definedOnly(picked));
	if (picked.type === "tf") {
		question.set("options", undefined);
		question.set("correctAnswer", undefined);
		question.set("shortAnswer", undefined);
		question.set("matching", undefined);
	} else if (picked.type === "short") {
		question.set("options", undefined);
		question.set("correctAnswer", undefined);
		question.set("statements", undefined);
		question.set("matching", undefined);
	} else if (picked.type === "matching") {
		question.set("options", undefined);
		question.set("correctAnswer", undefined);
		question.set("statements", undefined);
		question.set("shortAnswer", undefined);
	} else if (picked.type === "mcq") {
		question.set("statements", undefined);
		question.set("shortAnswer", undefined);
		question.set("matching", undefined);
	}

	await question.save();

	const nextAnswerSnapshot = buildAnswerSnapshot(question);

	let regradedExams = 0;
	let regradedCount = 0;
	let eloUpdatedStudents = 0;

	if (nextAnswerSnapshot !== previousAnswerSnapshot) {
		const affectedExams = await Exam.find({ questions: question._id })
			.select("_id")
			.lean();

		for (const examItem of affectedExams) {
			const summary = await regradeAllResultsForExam(examItem._id);
			regradedExams += 1;
			regradedCount += summary.regradedCount || 0;
			eloUpdatedStudents += summary.eloUpdatedStudents || 0;
		}
	}

	res.json({
		...question.toObject(),
		regradedExams,
		regradedCount,
		eloUpdatedStudents,
	});
};

exports.deleteQuestion = async (req, res) => {
	const question = await findOwnedQuestion(req.params.id, req.user);
	// Câu hỏi đã nằm trong đề mà bị xóa thì đề và bài làm cũ sẽ sai lệch
	if (await Exam.exists({ questions: question._id }))
		throw new HttpError(409, "Câu hỏi đang được dùng trong đề thi, không thể xóa");

	await question.deleteOne();
	res.json({ message: "Xóa câu hỏi thành công" });
};
