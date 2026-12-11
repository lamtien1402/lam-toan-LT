const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
	connect,
	disconnect,
	createUser,
	createQuestions,
	createExam,
} = require("./helpers");

const ExamAttempt = require("../models/ExamAttempt");
const Result = require("../models/Result");

let teacher;
let otherTeacher;
let student;
let questions;

// Đáp án đúng của mọi câu trong helpers là B
const allCorrect = (qs) =>
	qs.map((q) => ({ questionId: q._id, selectedOption: "B" }));

const submit = (user, examId, answers) =>
	user.post("/api/exams/submit").send({ examId, answers });

before(async () => {
	await connect();
	teacher = await createUser("teacher");
	otherTeacher = await createUser("teacher");
	student = await createUser("student");
	questions = await createQuestions(teacher, 4);
});
after(disconnect);

describe("Quản lý đề thi", () => {
	test("học sinh không tạo được đề", async () => {
		const res = await student.post("/api/exams").send({
			title: "x",
			grade: 10,
			duration: 10,
			questions: [questions[0]._id],
		});
		assert.equal(res.status, 403);
	});

	test("đề phải có câu hỏi hợp lệ và tồn tại", async () => {
		const base = { title: "Đề", grade: 10, duration: 10 };
		const cases = [
			{ ...base },
			{ ...base, questions: [] },
			{ ...base, questions: ["abc"] },
			{ ...base, questions: ["507f1f77bcf86cd799439011"] },
			{ ...base, questions: [questions[0]._id], duration: 0 },
			{ ...base, questions: [questions[0]._id], grade: "x" },
			{ ...base, questions: [questions[0]._id], title: "" },
		];
		for (const body of cases) {
			const res = await teacher.post("/api/exams").send(body);
			assert.equal(res.status, 400, JSON.stringify(body));
		}
	});

	test("câu hỏi bị chọn trùng chỉ tính một lần", async () => {
		const res = await teacher.post("/api/exams").send({
			title: "Trùng",
			grade: 10,
			duration: 10,
			questions: [questions[0]._id, questions[0]._id],
		});
		assert.equal(res.status, 201);
		assert.equal(res.body.questions.length, 1);
	});

	test("giáo viên khác xem được đề, chỉ chủ đề được sửa, đóng/mở, xóa", async () => {
		const exam = await createExam(teacher, questions);
		const url = `/api/exams/${exam._id}`;
		const body = { title: "Sửa", grade: 11, duration: 30 };
		assert.equal((await otherTeacher.put(url).send(body)).status, 403);
		assert.equal((await otherTeacher.delete(url)).status, 403);
		assert.equal((await otherTeacher.put(`${url}/toggle-status`)).status, 403);
		const asOther = await otherTeacher.get(`${url}/teacher`);
		assert.equal(asOther.status, 200);
		assert.equal(asOther.body.createdBy.name, teacher.name);
		assert.equal((await student.get(`${url}/teacher`)).status, 403);

		const updated = await teacher.put(url).send(body);
		assert.equal(updated.status, 200);
		assert.equal(updated.body.title, "Sửa");
		assert.equal(updated.body.description, "Mô tả"); // Trường không gửi thì giữ nguyên

		const detail = await teacher.get(`${url}/teacher`);
		assert.equal(detail.body.questions[0].correctAnswer, "B");

		const toggled = await teacher.put(`${url}/toggle-status`);
		assert.equal(toggled.body.isActive, false);
	});

	test("đổi câu hỏi được khi chưa ai làm, bị chặn khi đã có bài làm", async () => {
		const exam = await createExam(teacher, questions);
		const url = `/api/exams/${exam._id}`;
		const body = { title: "Đề", grade: 10, duration: 30 };

		const before = await teacher
			.put(url)
			.send({ ...body, questions: [questions[0]._id, questions[1]._id] });
		assert.equal(before.status, 200);
		assert.equal(before.body.questions.length, 2);

		await student.get(`${url}/take`);
		const during = await teacher.put(url).send({ ...body, questions: [questions[0]._id] });
		assert.equal(during.status, 409);

		// Sửa thông tin khác, giữ nguyên câu hỏi thì vẫn được
		const same = await teacher.put(url).send({
			...body,
			title: "Tên mới",
			questions: [questions[0]._id, questions[1]._id],
		});
		assert.equal(same.status, 200);
	});

	test("xóa đề xóa luôn kết quả và lượt làm dở", async () => {
		const exam = await createExam(teacher, questions);
		await student.get(`/api/exams/${exam._id}/take`);
		await submit(student, exam._id, allCorrect(questions));
		const other = await createUser();
		await other.get(`/api/exams/${exam._id}/take`);

		const res = await teacher.delete(`/api/exams/${exam._id}`);
		assert.equal(res.status, 200);
		assert.equal(await Result.countDocuments({ exam: exam._id }), 0);
		assert.equal(await ExamAttempt.countDocuments({ exam: exam._id }), 0);
	});
});

describe("Danh sách đề", () => {
	test("học sinh chỉ thấy đề đang mở, không thấy id câu hỏi", async () => {
		const open = await createExam(teacher, questions, { title: "Đề mở XYZ" });
		const closed = await createExam(teacher, questions, { title: "Đề đóng XYZ" });
		await teacher.put(`/api/exams/${closed._id}/toggle-status`);

		const asStudent = await student.get("/api/exams?search=XYZ");
		assert.deepEqual(asStudent.body.map((e) => e._id), [open._id]);
		assert.equal(asStudent.body[0].questions, undefined);
		assert.equal(asStudent.body[0].questionCount, 4);

		const asTeacher = await teacher.get("/api/exams?search=XYZ");
		assert.equal(asTeacher.body.length, 2);
	});

	test("lọc đề của tôi", async () => {
		const mine = await createExam(otherTeacher, questions, { title: "Của GV khác ABC" });
		const res = await otherTeacher.get("/api/exams?mine=true");
		assert.deepEqual(res.body.map((e) => e._id), [mine._id]);
	});

	test("lớp không phải số không gây lỗi máy chủ", async () => {
		const res = await teacher.get("/api/exams?grade=abc");
		assert.equal(res.status, 400);
	});
});

describe("Làm bài", () => {
	test("đề gửi cho học sinh không chứa đáp án hay lời giải", async () => {
		const exam = await createExam(teacher, questions);
		const res = await student.get(`/api/exams/${exam._id}/take`);
		assert.equal(res.status, 200);
		assert.equal(res.body.questions.length, 4);
		const raw = JSON.stringify(res.body);
		assert.ok(!raw.includes("correctAnswer"));
		assert.ok(!raw.includes("explanation"));
		assert.ok(res.body.remainingSeconds > 2690);
	});

	test("giáo viên không vào làm bài được", async () => {
		const exam = await createExam(teacher, questions);
		assert.equal((await teacher.get(`/api/exams/${exam._id}/take`)).status, 403);
	});

	test("đề đã đóng không vào thi được", async () => {
		const exam = await createExam(teacher, questions);
		await teacher.put(`/api/exams/${exam._id}/toggle-status`);
		assert.equal((await student.get(`/api/exams/${exam._id}/take`)).status, 404);
	});

	test("tải lại trang không làm đồng hồ chạy lại", async () => {
		const exam = await createExam(teacher, questions);
		await student.get(`/api/exams/${exam._id}/take`);
		await ExamAttempt.updateOne(
			{ student: student._id, exam: exam._id },
			{ startedAt: new Date(Date.now() - 600_000) },
		);
		const res = await student.get(`/api/exams/${exam._id}/take`);
		assert.ok(res.body.remainingSeconds <= 2100 && res.body.remainingSeconds > 2090);
	});

	test("chấm điểm đúng, tính trên tổng số câu kể cả câu bỏ trống", async () => {
		const exam = await createExam(teacher, questions);
		await student.get(`/api/exams/${exam._id}/take`);
		const res = await submit(student, exam._id, [
			{ questionId: questions[0]._id, selectedOption: "B" },
			{ questionId: questions[1]._id, selectedOption: "A" },
		]);
		assert.equal(res.status, 201);
		assert.equal(res.body.correctCount, 1);
		assert.equal(res.body.totalQuestions, 4);
		assert.equal(res.body.score, 2.5);
		assert.ok(res.body.resultId);
	});

	test("nộp 2 lần song song chỉ tính một bài", async () => {
		const user = await createUser();
		const exam = await createExam(teacher, questions);
		await user.get(`/api/exams/${exam._id}/take`);
		const responses = await Promise.all([
			submit(user, exam._id, allCorrect(questions)),
			submit(user, exam._id, allCorrect(questions)),
		]);
		assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
		assert.equal(await Result.countDocuments({ student: user._id, exam: exam._id }), 1);
	});

	test("nộp khi chưa bắt đầu bị từ chối", async () => {
		const exam = await createExam(teacher, questions);
		const user = await createUser();
		assert.equal((await submit(user, exam._id, [])).status, 409);
	});

	test("nộp quá giờ bị từ chối, trong thời gian gia hạn vẫn được", async () => {
		const exam = await createExam(teacher, questions, { duration: 1 });
		const user = await createUser();
		const backdate = (seconds) =>
			ExamAttempt.updateOne(
				{ student: user._id, exam: exam._id },
				{ startedAt: new Date(Date.now() - seconds * 1000) },
			);

		await user.get(`/api/exams/${exam._id}/take`);
		await backdate(100);
		const inGrace = await submit(user, exam._id, allCorrect(questions));
		assert.equal(inGrace.status, 201);

		await user.get(`/api/exams/${exam._id}/take`);
		await backdate(130);
		assert.equal((await submit(user, exam._id, [])).status, 409);
	});

	test("bài làm sai định dạng không làm mất lượt thi", async () => {
		const exam = await createExam(teacher, questions);
		const user = await createUser();
		await user.get(`/api/exams/${exam._id}/take`);

		const invalid = await submit(user, exam._id, "khong-phai-mang");
		assert.equal(invalid.status, 400);
		assert.equal(await ExamAttempt.countDocuments({ student: user._id, exam: exam._id }), 1);

		// Phần tử rác bị bỏ qua, phần hợp lệ vẫn được chấm
		const mixed = await submit(user, exam._id, [
			null,
			7,
			{ questionId: "abc", selectedOption: "B" },
			{ questionId: questions[0]._id, selectedOption: "Z" },
			{ questionId: { $ne: 1 }, selectedOption: "B" },
			{ questionId: questions[1]._id, selectedOption: "B" },
		]);
		assert.equal(mixed.status, 201);
		assert.equal(mixed.body.correctCount, 1);
	});

	test("gửi trùng một câu không tăng điểm", async () => {
		const exam = await createExam(teacher, questions);
		const user = await createUser();
		await user.get(`/api/exams/${exam._id}/take`);
		const answer = { questionId: questions[0]._id, selectedOption: "B" };
		const res = await submit(user, exam._id, [answer, answer, answer, answer]);
		assert.equal(res.body.correctCount, 1);
		assert.equal(res.body.score, 2.5);
	});

	test("giới hạn số lượt: được làm tiếp lượt đang dở, hết lượt thì bị chặn", async () => {
		const exam = await createExam(teacher, questions, { maxAttempts: 1 });
		const user = await createUser();
		const url = `/api/exams/${exam._id}/take`;

		assert.equal((await user.get(url)).status, 200);
		assert.equal((await user.get(url)).status, 200); // Tải lại trang khi đang làm
		await submit(user, exam._id, allCorrect(questions));
		assert.equal((await user.get(url)).status, 403);
	});

	test("không giới hạn lượt thì làm lại được và danh sách có điểm cao nhất", async () => {
		const exam = await createExam(teacher, questions, { title: "Làm lại QWE" });
		const user = await createUser();
		await user.get(`/api/exams/${exam._id}/take`);
		await submit(user, exam._id, allCorrect(questions));
		await user.get(`/api/exams/${exam._id}/take`);
		await submit(user, exam._id, []);

		const list = await user.get("/api/exams?search=QWE");
		assert.equal(list.body[0].attemptCount, 2);
		assert.equal(list.body[0].bestScore, 10);
	});
});

describe("Kết quả", () => {
	let exam;
	let firstStudent;
	let secondStudent;
	let resultId;

	before(async () => {
		exam = await createExam(teacher, questions, { title: "Đề bảng điểm" });
		firstStudent = await createUser();
		secondStudent = await createUser();

		await firstStudent.get(`/api/exams/${exam._id}/take`);
		const first = await submit(firstStudent, exam._id, allCorrect(questions));
		resultId = first.body.resultId;

		await secondStudent.get(`/api/exams/${exam._id}/take`);
		await submit(secondStudent, exam._id, [
			{ questionId: questions[0]._id, selectedOption: "B" },
			{ questionId: questions[1]._id, selectedOption: "C" },
		]);
	});

	test("học sinh chỉ thấy lịch sử của mình", async () => {
		const res = await firstStudent.get("/api/results/my-results");
		assert.equal(res.status, 200);
		assert.equal(res.body.length, 1);
		assert.equal(res.body[0].exam.title, "Đề bảng điểm");
		assert.equal((await teacher.get("/api/results/my-results")).status, 403);
	});

	test("xem lại bài có đáp án, lời giải, câu bỏ trống", async () => {
		const res = await secondStudent.get(
			`/api/results/${(await secondStudent.get("/api/results/my-results")).body[0]._id}`,
		);
		assert.equal(res.status, 200);
		assert.equal(res.body.review.length, 4);
		assert.equal(res.body.review[0].isCorrect, true);
		assert.equal(res.body.review[1].selectedOption, "C");
		assert.equal(res.body.review[1].isCorrect, false);
		assert.equal(res.body.review[2].selectedOption, null);
		assert.equal(res.body.review[2].isCorrect, false);
		assert.equal(res.body.review[0].correctAnswer, "B");
		assert.ok(res.body.review[0].explanation);
	});

	test("không xem được bài của người khác", async () => {
		assert.equal((await secondStudent.get(`/api/results/${resultId}`)).status, 403);
		assert.equal((await otherTeacher.get(`/api/results/${resultId}`)).status, 403);
		assert.equal((await teacher.get(`/api/results/${resultId}`)).status, 200);
	});

	test("bảng điểm có thống kê đúng và chỉ chủ đề xem được", async () => {
		assert.equal((await otherTeacher.get(`/api/results/exam/${exam._id}`)).status, 403);
		assert.equal((await firstStudent.get(`/api/results/exam/${exam._id}`)).status, 403);

		const res = await teacher.get(`/api/results/exam/${exam._id}`);
		assert.equal(res.status, 200);
		const { summary, results, questionStats } = res.body;
		assert.equal(summary.submissions, 2);
		assert.equal(summary.students, 2);
		assert.equal(summary.average, 6.25);
		assert.equal(summary.highest, 10);
		assert.equal(summary.lowest, 2.5);
		assert.equal(summary.passRate, 50);
		assert.deepEqual(summary.distribution.map((d) => d.count), [0, 1, 0, 0, 1]);
		assert.equal(results[0].score, 10); // Điểm cao trước
		assert.equal(results[0].answers, undefined);
		assert.deepEqual(questionStats.map((q) => q.correctRate), [100, 50, 50, 50]);
	});

	test("đề chưa có bài làm vẫn trả thống kê rỗng", async () => {
		const empty = await createExam(teacher, questions);
		const res = await teacher.get(`/api/results/exam/${empty._id}`);
		assert.equal(res.status, 200);
		assert.equal(res.body.summary.submissions, 0);
		assert.equal(res.body.summary.average, 0);
	});
});
