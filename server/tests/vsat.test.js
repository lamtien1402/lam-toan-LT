const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { app, request, connect, disconnect, createUser, createQuestions, withToken } = require("./helpers");
const User = require("../models/User");

let admin, learner, student;
before(async () => {
	await connect();
	admin = await createUser();
	learner = await createUser();
	student = await createUser();
	await User.findByIdAndUpdate(admin._id, { role: "admin" });
	await User.findByIdAndUpdate(learner._id, { role: "vsat" });
});
after(disconnect);

const options = (letters) => [...letters].map((label) => ({ label, text: label }));
const mcq = { prompt: "Chọn B", correctAnswer: "B", options: options("ABCD"),
	explanation: "\na) Đọc đề.\n\nb) Tính $1+1=2$.\nc) So sánh.\nd) Chọn B.\n" };
const sections = {
	trueFalse: [{ prompt: "Đúng sai", statements: [true, false, true, false].map((correct, i) => ({ content: String(i), correct })) }],
	matching: [{
		prompt: "Nối cột", rightOptions: options("ABCDEF"),
		leftItems: [..."BCDE"].map((correctOption, i) => ({ content: String(i), correctOption })),
	}],
	mcqGroups: [{ questions: [mcq] }],
	shortAnswer: [{ prompt: "Một nửa", acceptedAnswers: ["1/2"] }],
};
const answers = {
	trueFalse: [[true, false, true, false]],
	matching: [[..."BCDE"]],
	mcq: [["B"]],
	shortAnswer: ["0,5"],
};

test("admin tạo tài khoản Test để thi mọi khối và VSAT với lịch sử riêng", async () => {
	const credentials = { name: "Test các khối", email: "exam-tester@example.com", password: "Only-for-tests-123" };
	await learner.post("/api/admin/users/test").send(credentials).expect(403);
	const { body: created } = await admin.post("/api/admin/users/test").send({ ...credentials, role: "admin" }).expect(201);
	assert.equal(created.user.role, "test");
	assert.equal(created.user.password, undefined);
	await admin.post("/api/admin/users/test").send(credentials).expect(409);
	const { body: account } = await request(app).post("/api/auth/login").send(credentials).expect(200);
	const tester = withToken(account, account.token);
	await tester.get("/api/admin/users").expect(403);
	for (const grade of [6, 12]) {
		const [question] = await createQuestions(admin, 1, { grade });
		const { body: exam } = await admin.post("/api/exams").send({
			title: `Test lớp ${grade}`, duration: 15, grade, maxAttempts: 1, questions: [question._id],
		}).expect(201);
		const path = `/api/exams/${exam._id}`;
		for (let i = 0; i < 2; i++) {
			await tester.get(path + "/take").expect(200);
			const { body: result } = await tester.post("/api/exams/submit").send({
				examId: exam._id, answers: [{ questionId: question._id, selectedOption: "B" }],
			}).expect(201);
			assert.equal(result.eloAward, 0);
		}
		await admin.put(path + "/toggle-status").expect(200);
		await tester.get(path + "/take").expect(404);
	}
	const { body: normalHistory } = await tester.get("/api/results/my-results").expect(200);
	assert.equal(normalHistory.length, 4);
	assert.ok(normalHistory.every((result) => result.isTrial));
	const { body: vsatExam } = await admin.post("/api/vsat").send({
		title: "V-SAT Test riêng", durationMinutes: 15, sections: { mcqGroups: sections.mcqGroups },
	}).expect(201);
	const path = `/api/vsat/${vsatExam._id}`;
	await tester.get(path + "/take").expect(200);
	await tester.post(path + "/start").expect(201);
	const { body: result } = await tester.post(path + "/submit").send({ answers }).expect(200);
	await tester.get(`/api/vsat/results/${result.attemptId}`).expect(200);
	const { body: managed } = await admin.get("/api/vsat/manage/results").expect(200);
	assert.equal(managed.attempts.some((attempt) => attempt._id === result.attemptId), false);
});

for (const key of [...Object.keys(sections), "all"]) {
	test(`publish, take and score V-SAT: ${key}`, async () => {
		const count = key === "all" ? 4 : 1;
		const created = await admin.post("/api/vsat").send({
			title: key, durationMinutes: 15, sections: key === "all" ? sections : { [key]: sections[key] },
		}).expect(201);
		const exam = created.body;
		assert.equal(exam.questionCount, count);
		assert.equal(exam.durationMinutes, 15);
		const path = "/api/vsat/" + exam._id;
		const list = await student.get("/api/vsat").expect(200);
		assert.equal(list.body[0]._id, exam._id);
		await student.get(path + "/take").expect(403);
		const take = await learner.get(path + "/take").expect(200);
		assert.doesNotMatch(JSON.stringify(take.body.exam), /"correct|"acceptedAnswers|"explanation/);
		await learner.post(path + "/start").expect(201);
		await learner.put(path + "/attempt").send({ answers }).expect(200);
		const result = await learner.post(path + "/submit").send({}).expect(200);
		assert.equal(result.body.rawScore, 6 * count);
		assert.equal(result.body.maxScore, 6 * count);
		if (key === "mcqGroups") assert.equal(result.body.exam.sections.mcqGroups[0].questions[0].explanation, mcq.explanation);
	});
}

test("reject empty exams and incomplete MCQs", async () => {
	for (const invalid of [{}, { mcqGroups: [{ questions: [] }] }, { mcqGroups: [{ questions: [{ ...mcq, options: [] }] }] }]) {
		await admin.post("/api/vsat").send({ title: "Test", sections: invalid }).expect(400);
	}
});

test("hide drafts, allow existing groups and edits to a single type", async () => {
	const created = await admin.post("/api/vsat").send({
		title: "Draft", isActive: false, sections: { mcqGroups: [{ passage: "Dữ kiện", questions: [mcq, mcq] }] },
	}).expect(201);
	const list = await learner.get("/api/vsat").expect(200);
	assert.equal(list.body.some((item) => item._id === created.body._id), false);
	const edited = await admin.put("/api/vsat/" + created.body._id).send({
		title: "Edited", sections: { shortAnswer: sections.shortAnswer },
	}).expect(200);
	assert.equal(edited.body.questionCount, 1);
	assert.deepEqual(edited.body.sections.mcqGroups, []);
});

test("lịch sử V-SAT chỉ chứa lượt đã nộp của chính học sinh, lưu đúng đề và đáp án từng lần", async () => {
	const exam = (await admin.post("/api/vsat").send({
		title: "Bản đầu", sections: { ...sections, mcqGroups: [{ passage: "Dữ kiện", questions: [mcq, mcq] }] },
	}).expect(201)).body;
	const path = "/api/vsat/" + exam._id;
	const start = (await learner.post(path + "/start").expect(201)).body;
	const detail = "/api/vsat/results/" + start._id;
	await learner.get(detail).expect(404);
	const submitted = (await learner.post(path + "/submit").send({
		attemptId: start._id, answers: {
			trueFalse: [[false, false, true, null]], matching: [["A", "C", "D", "E"]],
			mcq: [["B", "D"]], shortAnswer: ["0,5"],
		},
	}).expect(200)).body;
	assert.equal(submitted.correctCount, 2);
	assert.equal(submitted.totalQuestions, 5);
	assert.deepEqual(submitted.correctAnswers.mcq, [["B", "B"]]);
	assert.equal(submitted.answers.trueFalse[0][0], false);
	assert.deepEqual(submitted.correctAnswers.matching[0], [..."BCDE"]);
	await admin.get(detail).expect(404);
	await student.get(detail).expect(403);
	const next = (await learner.post(path + "/start").expect(201)).body;
	const adminHistory = "/api/vsat/manage/results";
	await learner.get(adminHistory).expect(403);
	await learner.get(adminHistory + "/" + start._id).expect(403);
	await admin.get(adminHistory + "/" + next._id).expect(404);
	await learner.put(path + "/attempt").send({ attemptId: start._id, answers }).expect(409);
	await learner.post(path + "/submit").send({ attemptId: start._id, answers }).expect(409);
	const take = (await learner.get(path + "/take").expect(200)).body;
	assert.doesNotMatch(JSON.stringify(take), /"correct|"acceptedAnswers|"explanation|"review/);
	await learner.post(path + "/submit").send({ attemptId: next._id, answers: {} }).expect(200);
	await admin.put(path).send({ title: "Đề mới", sections: { shortAnswer: sections.shortAnswer } }).expect(200);
	const history = (await learner.get("/api/vsat/my-results").expect(200)).body;
	assert.equal(history[0].title, "Bản đầu");
	assert.equal(history[0]._id, next._id);
	assert.equal(history[0].correctCount, 0);
	assert.doesNotMatch(JSON.stringify(history), /"answers"|"correctAnswers"|"explanation"/);
	assert.deepEqual((await learner.get(detail).expect(200)).body, submitted);
	const list = (await admin.get(adminHistory + "?limit=1").expect(200)).body;
	assert.equal(list.attempts[0]._id, next._id);
	assert.equal(list.attempts[0].title, "Bản đầu");
	assert.equal(list.attempts[0].rawScore, 0);
	assert.doesNotMatch(JSON.stringify(list), /"answers"|"review"|"breakdown"|"correctAnswers"/);
	assert.equal((await admin.get(adminHistory + "?limit=1&page=2")).body.attempts[0]._id, start._id);
	const review = (await admin.get(adminHistory + "/" + start._id).expect(200)).body;
	assert.ok(review.studentName);
	assert.deepEqual(review.answers, submitted.answers);
	assert.deepEqual(review.correctAnswers, submitted.correctAnswers);
});

test("lượt hết giờ chấm theo câu đã lưu và mở được bản đối chiếu", async () => {
	const exam = (await admin.post("/api/vsat").send({ title: "Hết giờ", sections, durationMinutes: 1 }).expect(201)).body;
	const path = "/api/vsat/" + exam._id;
	const start = (await learner.post(path + "/start").expect(201)).body;
	await learner.put(path + "/attempt").send({ answers }).expect(200);
	await require("../models/VSATAttempt").findByIdAndUpdate(start._id, { startedAt: new Date(Date.now() - 120000) });
	const take = (await learner.get(path + "/take").expect(200)).body;
	assert.equal(take.expiredAttemptId, start._id);
	const result = (await learner.get("/api/vsat/results/" + start._id).expect(200)).body;
	assert.equal(result.timeTaken, 60);
	assert.equal(result.correctCount, 4);
});

test("admin xem tổng số đề riêng biệt và điểm tốt nhất của mỗi học sinh từ hai danh sách", async () => {
	const pupil = await createUser();
	await User.findByIdAndUpdate(pupil._id, { role: "vsat", grade: 12 });
	const Exam = require("../models/Exam");
	const Result = require("../models/Result");
	const [first, second, trial] = await Exam.create(
		["Đề thường 1", "Đề thường 2", "Đề của khách"].map((title) => ({ title, grade: 12, duration: 45 })),
	);
	await Result.create([
		{ exam: first._id, score: 10 },
		{ exam: first._id, score: 6 },
		{ exam: second._id, score: 7 },
		{ exam: trial._id, score: 9, isTrial: true },
	].map((result) => ({ student: pupil._id, totalQuestions: 1, correctCount: 0, ...result })));
	const vsatExam = (await admin.post("/api/vsat").send({
		title: "Đề V-SAT", sections: { shortAnswer: sections.shortAnswer },
	}).expect(201)).body;
	const vsatPath = "/api/vsat/" + vsatExam._id;
	for (const answer of ["0,5", "3"]) {
		await pupil.post(vsatPath + "/start").expect(201);
		await pupil.post(vsatPath + "/submit").send({ answers: { shortAnswer: [answer] } }).expect(200);
	}
	const unfinished = (await admin.post("/api/vsat").send({
		title: "Đề đang làm", sections: { shortAnswer: sections.shortAnswer },
	}).expect(201)).body;
	await pupil.post("/api/vsat/" + unfinished._id + "/start").expect(201);

	const path = "/api/admin/users/" + pupil._id + "/exams";
	await pupil.get(path).expect(403);
	const data = (await admin.get(path).expect(200)).body;
	assert.equal(data.examCount, 2);
	assert.equal(data.vsatExamCount, 1);
	assert.equal(data.exams.length, 3);
	assert.equal(data.exams.reduce((sum, exam) => sum + exam.attemptCount, 0), 5);
	assert.deepEqual(data.exams.filter((exam) => exam.type === "regular")
		.map((exam) => [exam.title, exam.attemptCount, exam.bestScore]).sort(),
		[["Đề thường 1", 2, 10], ["Đề thường 2", 1, 7]]);
	const vsatResult = data.exams.find((exam) => exam.type === "vsat");
	assert.equal(vsatResult.attemptCount, 2);
	assert.equal(vsatResult.bestScore, 6);
	assert.equal(vsatResult.maxScore, 6);
	const users = (await admin.get("/api/admin/users?search=" + encodeURIComponent(pupil.email)).expect(200)).body.users;
	assert.equal(users[0].examCount, 2);
	assert.equal(users[0].vsatExamCount, 1);
	const row = (await admin.get("/api/results/leaderboard").expect(200)).body.find((entry) => entry._id === pupil._id);
	assert.equal(row.examsAttempted, 2);
	assert.equal(row.vsatExamCount, 1);
	const publicRow = (await pupil.get("/api/results/leaderboard").expect(200)).body.find((entry) => entry._id === pupil._id);
	assert.equal(publicRow.examsAttempted, 2);
	assert.equal(publicRow.vsatExamCount, undefined);
	assert.equal(publicRow.rank, row.rank);
});
