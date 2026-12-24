const mongoose = require("mongoose");
const ExamChapter = require("../models/ExamChapter");
const Exam = require("../models/Exam");
const { GRADES } = require("../constants");
const { HttpError } = require("../utils/http");
const { resolveExamFolder } = require("../utils/examFolder");

const nameFields = (value) => {
	if (typeof value !== "string") throw new HttpError(400, "Vui lòng nhập tên thư mục");
	const name = value.normalize("NFC").trim().replace(/\s+/g, " ");
	if (!name || name.length > 120) throw new HttpError(400, "Tên thư mục cần từ 1 đến 120 ký tự");
	return { name, nameKey: name.toLocaleLowerCase("vi") };
};

const folderView = (chapter) => ({
	_id: chapter._id, grade: chapter.grade, name: chapter.name,
	lessons: chapter.lessons.map(({ _id, name }) => ({ _id, name })),
});

exports.listFolders = async (_req, res) => {
	const chapters = await ExamChapter.find().sort({ grade: 1, createdAt: 1, _id: 1 }).lean();
	res.json(chapters.map(folderView));
};

exports.createChapter = async (req, res) => {
	const grade = Number(req.body.grade);
	if (!GRADES.includes(grade)) throw new HttpError(400, "Khối lớp không hợp lệ");
	try {
		const chapter = await ExamChapter.create({ grade, ...nameFields(req.body.name) });
		res.status(201).json(folderView(chapter));
	} catch (error) {
		if (error.code === 11000) throw new HttpError(409, "Tên chương đã tồn tại trong lớp này");
		throw error;
	}
};

exports.renameChapter = async (req, res) => {
	try {
		const chapter = await ExamChapter.findByIdAndUpdate(req.params.id, nameFields(req.body.name),
			{ returnDocument: "after", runValidators: true });
		if (!chapter) throw new HttpError(404, "Không tìm thấy chương");
		res.json(folderView(chapter));
	} catch (error) {
		if (error.code === 11000) throw new HttpError(409, "Tên chương đã tồn tại trong lớp này");
		throw error;
	}
};

exports.createLesson = async (req, res) => {
	const fields = nameFields(req.body.name);
	const chapter = await ExamChapter.findOneAndUpdate(
		{ _id: req.params.id, "lessons.nameKey": { $ne: fields.nameKey } },
		{ $push: { lessons: fields } },
		{ returnDocument: "after", runValidators: true },
	);
	if (!chapter) {
		if (!(await ExamChapter.exists({ _id: req.params.id }))) throw new HttpError(404, "Không tìm thấy chương");
		throw new HttpError(409, "Tên bài đã tồn tại trong chương này");
	}
	res.status(201).json(folderView(chapter));
};

exports.renameLesson = async (req, res) => {
	const fields = nameFields(req.body.name);
	const lessonId = new mongoose.Types.ObjectId(req.params.lessonId);
	const chapter = await ExamChapter.findOneAndUpdate(
		{
			_id: req.params.id,
			"lessons._id": lessonId,
			lessons: { $not: { $elemMatch: { _id: { $ne: lessonId }, nameKey: fields.nameKey } } },
		},
		{ $set: { "lessons.$[item].name": fields.name, "lessons.$[item].nameKey": fields.nameKey } },
		{ arrayFilters: [{ "item._id": lessonId }], returnDocument: "after", runValidators: true },
	);
	if (!chapter) {
		if (!(await ExamChapter.exists({ _id: req.params.id, "lessons._id": lessonId })))
			throw new HttpError(404, "Không tìm thấy bài");
		throw new HttpError(409, "Tên bài đã tồn tại trong chương này");
	}
	res.json(folderView(chapter));
};

exports.moveExam = async (req, res) => {
	const exam = await Exam.findById(req.params.id).select("grade chapterId lessonId");
	if (!exam) throw new HttpError(404, "Không tìm thấy đề thi");
	const folder = await resolveExamFolder(exam.grade, req.body, exam);
	const updated = await Exam.updateOne({ _id: exam._id, grade: exam.grade }, { $set: folder });
	if (!updated.matchedCount) throw new HttpError(409, "Khối lớp hoặc đề thi vừa thay đổi. Hãy tải lại danh sách");
	res.json(folder);
};
