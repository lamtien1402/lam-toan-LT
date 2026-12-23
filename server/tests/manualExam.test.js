const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { connect, disconnect, createUser, createQuestions } = require("./helpers");
const User = require("../models/User");
const Question = require("../models/Question");

let teacher, student, draft, rows;
const info = { title: "Đề thường", grade: 10, duration: 50, examType: "bank", scoringMode: "manual" };

before(async () => {
	await connect();
	teacher = await createUser();
	student = await createUser();
	await User.findByIdAndUpdate(teacher._id, { role: "teacher" });
	await User.findByIdAndUpdate(student._id, { role: "student", grade: 10 });
	draft = await import("../../client/src/pages/Exam/bankDraft.js");
	const { parseVSAT } = await import("../../client/src/pages/VSAT/parseVSAT.js");
	const parsed = parseVSAT(`Câu 1. Xét các ý
a) A
b) B
c) C
d) D
Đáp án: Đ S Đ S
Câu 2. Nối cột
1) Một
2) Hai
3) Ba
4) Bốn
A) 1
B) 2
C) 3
D) 4
E) 5
F) 6
Đáp án: A B C D
Câu 3. Chọn B
A. 1
B. 2
C. 3
D. 4
Đáp án: B
Lời giải: Hai
Câu 4. [TLN] Một nửa
Đáp án: 0,5`);
	assert.deepEqual(parsed.errors, []);
	rows = parsed.rows.map(({ type, question }) => ({
		...draft.newBankRow(type, question), saveToBank: type === "mcq",
		chapter: type === "mcq" ? "1" : "9",
	}));
});
after(disconnect);

test("dán bốn dạng, lưu riêng, mở lại, chấm điểm và bảo vệ đáp án", async () => {
	assert.equal(rows.find(draft.bankError), undefined);
	assert.equal(draft.bankTotal(rows), 2.75);
	const { body: exam } = await teacher.post("/api/exams").send({ ...info, ...draft.bankPayload(rows) }).expect(201);
	const path = "/api/exams/" + exam._id;
	assert.deepEqual(exam.questionConfigs.map((cfg) => cfg.questionId), exam.questions);
	assert.equal(exam.questionSolutions[2].explanation, "Hai");
	const questions = (await teacher.get("/api/questions?grade=10").expect(200)).body;
	assert.equal(questions.total, 1);
	assert.equal(questions.questions[0].chapter, "Chương 1");
	assert.deepEqual((await teacher.get("/api/questions/chapters?grade=10")).body, ["Chương 1"]);
	assert.equal((await teacher.get("/api/questions/random?grade=10")).body.length, 1);
	await teacher.post("/api/exams").send({ ...info, questions: [exam.questions[0]] }).expect(400);
	const loaded = (await teacher.get(path + "/teacher").expect(200)).body;
	const reopened = draft.loadBankRows(loaded);
	assert.deepEqual(draft.bankPayload(reopened).questions, exam.questions);
	assert.equal(reopened[1].question.leftItems[2].correctOption, "C");
	assert.equal(reopened[0].question.statements[1].correct, false);
	assert.equal(reopened[3].question.acceptedAnswersText, "0,5");
	const take = await student.get(path + "/take").expect(200);
	assert.doesNotMatch(JSON.stringify(take.body.questions), /"answer"|"pairs"|"shortAnswer"|"correctAnswer"|"explanation"/);
	const answers = [{ a: "true", b: "false", c: "true", d: "false" }, { 1: "A", 2: "B", 3: "C", 4: "D" }, "B", "0.5"];
	const submitted = await student.post("/api/exams/submit").send({ examId: exam._id,
		answers: answers.map((selectedOption, i) => ({ questionId: exam.questions[i], selectedOption })),
	}).expect(201);
	assert.equal(submitted.body.score, 2.75);
	assert.equal(submitted.body.correctCount, 4);
	const count = await Question.countDocuments();
	await teacher.put(path).send({ ...info, ...draft.bankPayload(rows) }).expect(409);
	assert.equal(await Question.countDocuments(), count);
});

test("phối hợp câu cũ, bản sao và câu riêng, không ghi đè ngân hàng", async () => {
	const [source] = await createQuestions(teacher, 1);
	const original = draft.fromBank(source);
	const changed = { ...original, question: { ...original.question, correctAnswer: "A" } };
	const { body: exam } = await teacher.post("/api/exams").send({ ...info, ...draft.bankPayload([original, rows[0]]) }).expect(201);
	const path = "/api/exams/" + exam._id;
	const { body: updated } = await teacher.put(path).send({ ...info, ...draft.bankPayload([changed]) }).expect(200);
	assert.notEqual(updated.questions[0], source._id);
	assert.equal((await Question.findById(source._id)).correctAnswer, "B");
	assert.equal(await Question.findById(exam.questions[1]), null);
	await teacher.delete(path).expect(200);
	assert.equal(await Question.findById(updated.questions[0]), null);
	assert.ok(await Question.findById(source._id));
});

test("không để sót câu mới khi một đáp án sai định dạng", async () => {
	const payload = draft.bankPayload(rows);
	payload.manualQuestions[3].question.shortAnswer = "12345";
	const count = await Question.countDocuments();
	await teacher.post("/api/exams").send({ ...info, ...payload }).expect(400);
	assert.equal(await Question.countDocuments(), count);
	await teacher.post("/api/exams").send({ ...info, questions: ["manual-1"] }).expect(400);
});

test("đề PDF vẫn lưu bảng đáp án riêng, không thêm câu vào ngân hàng", async () => {
	const count = await Question.countDocuments();
	const key = [{ number: 1, type: "mcq", correctAnswer: "B", points: 1 }];
	const { body: exam } = await teacher.post("/api/exams")
		.field("title", "Đề PDF").field("grade", "10").field("duration", "45")
		.field("examType", "pdf").field("answerKey", JSON.stringify(key))
		.attach("file", Buffer.from("%PDF-1.4 test"), "exam.pdf").expect(201);
	assert.equal(exam.examType, "pdf");
	assert.equal(exam.answerKey[0].correctAnswer, "B");
	assert.equal(await Question.countDocuments(), count);
});
