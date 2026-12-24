const mongoose = require("mongoose");
const ExamChapter = require("../models/ExamChapter");
const { HttpError } = require("./http");

const optionalId = (value) => {
	if (value == null || value === "") return null;
	if (!mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, "Mã thư mục không hợp lệ");
	return value;
};

async function resolveExamFolder(grade, body, existing) {
	const sameGrade = existing && Number(existing.grade) === Number(grade);
	const chapterId = optionalId(body.chapterId !== undefined ? body.chapterId : sameGrade ? existing.chapterId : null);
	const sameChapter = sameGrade && String(chapterId) === String(existing.chapterId);
	const lessonId = optionalId(body.lessonId !== undefined ? body.lessonId : sameChapter ? existing.lessonId : null);
	if (!chapterId) {
		if (lessonId) throw new HttpError(400, "Hãy chọn chương trước khi chọn bài");
		return { chapterId: null, lessonId: null };
	}
	const chapter = await ExamChapter.findOne({ _id: chapterId, grade }).select("lessons._id");
	if (!chapter || (lessonId && !chapter.lessons.id(lessonId)))
		throw new HttpError(400, "Chương hoặc bài không thuộc khối lớp đã chọn");
	return { chapterId, lessonId };
}

module.exports = { resolveExamFolder };
