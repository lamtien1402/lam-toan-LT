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
const MAX_RANDOM = 50;

const pickFields = ({
	content,
	image,
	options,
	correctAnswer,
	explanation,
	topic,
	grade,
	difficulty,
}) => ({
	content,
	...(image !== undefined
		? { image: typeof image === "string" ? image.trim() : "" }
		: {}),
	options,
	correctAnswer,
	explanation,
	topic,
	grade,
	difficulty,
});

const buildFilter = ({ grade, topic, difficulty, search }) => {
	const filter = {};
	if (grade) filter.grade = Number(grade);
	if (topic) filter.topic = { $regex: escapeRegex(topic), $options: "i" };
	if (difficulty) filter.difficulty = String(difficulty);
	if (search) filter.content = { $regex: escapeRegex(search), $options: "i" };
	return filter;
};

const findOwnedQuestion = async (id, user) => {
	const question = await Question.findById(id);
	if (!question) throw new HttpError(404, "Không tìm thấy câu hỏi");
	assertOwner(question.createdBy, user);
	return question;
};

exports.createQuestion = async (req, res) => {
	const question = await Question.create({
		...pickFields(req.body),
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
	const topics = await Question.distinct("topic", filter);
	res.json(topics.sort((a, b) => a.localeCompare(b, "vi")));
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
	const previousCorrectAnswer = question.correctAnswer;

	question.set(definedOnly(pickFields(req.body)));
	await question.save();

	let regradedExams = 0;
	let regradedCount = 0;
	let eloUpdatedStudents = 0;

	if (question.correctAnswer !== previousCorrectAnswer) {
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