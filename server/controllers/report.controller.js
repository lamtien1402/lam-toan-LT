const ExamReport = require("../models/ExamReport");
const Exam = require("../models/Exam");
const Result = require("../models/Result");
const { HttpError, assertOwner } = require("../utils/http");

// [Học sinh] Gửi báo cáo sai đáp án hoặc lỗi đề
exports.createReport = async (req, res) => {
	const { examId, resultId, questionNumber, issueType, description } = req.body;
	if (!description || !String(description).trim()) {
		throw new HttpError(400, "Vui lòng nhập nội dung góp ý / mô tả lỗi");
	}

	const exam = await Exam.findById(examId);
	if (!exam) throw new HttpError(404, "Không tìm thấy đề thi");
	let reportedNumber = questionNumber == null || questionNumber === "" ? null : Number(questionNumber);
	if (resultId && reportedNumber != null) {
		const result = await Result.findOne({ _id: resultId, exam: examId, student: req.user._id })
			.select("_id +questionShuffle +answerReviewSnapshot").lean();
		if (!result) throw new HttpError(404, "Không tìm thấy bài làm của bạn.");
		const order = result.questionShuffle?.questionOrder;
		if (order) {
			const originalIndex = result.answerReviewSnapshot?.questionIds?.indexOf(order[reportedNumber - 1]);
			if (originalIndex == null || originalIndex < 0)
				throw new HttpError(400, "Số câu không hợp lệ.");
			reportedNumber = originalIndex + 1;
		}
	}

	const report = await ExamReport.create({
		exam: exam._id,
		result: resultId || undefined,
		student: req.user._id,
		questionNumber: reportedNumber,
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
