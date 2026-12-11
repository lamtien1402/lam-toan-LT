const ExamReport = require("../models/ExamReport");
const Exam = require("../models/Exam");
const { HttpError, assertOwner } = require("../utils/http");

// [Học sinh] Gửi báo cáo sai đáp án hoặc lỗi đề
exports.createReport = async (req, res) => {
	const { examId, resultId, questionNumber, issueType, description } = req.body;
	if (!description || !String(description).trim()) {
		throw new HttpError(400, "Vui lòng nhập nội dung góp ý / mô tả lỗi");
	}

	const exam = await Exam.findById(examId);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề thi");

	const report = await ExamReport.create({
		exam: exam._id,
		result: resultId || undefined,
		student: req.user._id,
		questionNumber:
			questionNumber !== undefined && questionNumber !== null && questionNumber !== ""
				? Number(questionNumber)
				: null,
		issueType: ["wrong_answer", "typo_error", "other"].includes(issueType)
			? issueType
			: "wrong_answer",
		description: String(description).trim(),
	});

	res.status(201).json({
		message: "Đã gửi báo cáo góp ý tới giáo viên!",
		report,
	});
};

// [Giáo viên / Admin] Lấy danh sách báo cáo lỗi của 1 đề thi
exports.getReportsByExam = async (req, res) => {
	const exam = await Exam.findById(req.params.examId);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề thi");
	assertOwner(exam.createdBy, req.user);

	const reports = await ExamReport.find({ exam: exam._id })
		.populate("student", "name email")
		.sort({ status: 1, createdAt: -1 })
		.lean();

	res.json(reports);
};

// [Giáo viên / Admin] Đánh dấu đã xử lý / mở lại báo cáo
exports.toggleReportStatus = async (req, res) => {
	const report = await ExamReport.findById(req.params.id).populate("exam");
	if (!report) throw new HttpError(404, "Không tìm thấy báo cáo");
	assertOwner(report.exam?.createdBy, req.user);

	report.status = report.status === "pending" ? "resolved" : "pending";
	await report.save();
	res.json(report);
};