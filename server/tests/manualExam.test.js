const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { connect, disconnect, createUser, createQuestions, request, app } = require("./helpers");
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

test("thoát do chống gian lận hủy lượt thi và cho làm lại từ đầu", async () => {
	const { body: exam } = await teacher.post("/api/exams").send({
		...info, title: "Thi lại sau khi thoát", maxAttempts: 1, ...draft.bankPayload([{ ...rows[2], saveToBank: false }]),
	}).expect(201);
	const path = `/api/exams/${exam._id}`;
	const submit = (body = {}) => student.post("/api/exams/submit").send({
		examId: exam._id, answers: [{ questionId: exam.questions[0], selectedOption: "A" }], ...body,
	});
	const { body: first } = await student.get(path + "/take").expect(200);
	await submit({ violationReason: "Chuyển tab" }).expect(200).expect(({ body }) => assert.equal(body.cancelled, true));
	const { body: second } = await student.get(path + "/take").expect(200);
	assert.notEqual(second.attemptId, first.attemptId);
	await student.delete(`${path}/attempt?attemptId=${second.attemptId}`).expect(200);
	const { body: third } = await student.get(path + "/take").expect(200);
	assert.notEqual(third.attemptId, second.attemptId);
	await student.delete(`${path}/attempt?attemptId=${second.attemptId}`).expect(200);
	const { body: history } = await student.get("/api/results/my-results").expect(200);
	assert.equal(history.some((item) => item.exam?._id === exam._id), false);
	const { body: submitted } = await submit().expect(201);
	assert.equal(submitted.attemptNumber, 1);
	assert.equal(submitted.score, 0);
	const { body: list } = await student.get("/api/exams").expect(200);
	const written = list.find((item) => item._id === exam._id);
	assert.equal(written.attemptCount, 1);
	assert.equal(written.bestScore, 0);
});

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
	const explanation = "\na) Ta có $1+1=2$.\n\nb) Chọn B.\n";
	const key = [{ number: 1, type: "mcq", correctAnswer: "B", points: 1, showExplanation: true, explanation }];
	const { body: exam } = await teacher.post("/api/exams")
		.field("title", "Đề PDF").field("grade", "10").field("duration", "45")
		.field("examType", "pdf").field("answerKey", JSON.stringify(key))
		.attach("file", Buffer.from("%PDF-1.4 test"), "exam.pdf").expect(201);
	assert.equal(exam.examType, "pdf");
	assert.equal(exam.answerKey[0].correctAnswer, "B");
	assert.equal(exam.answerKey[0].explanation, explanation);
	assert.equal(await Question.countDocuments(), count);
});

test("thư mục theo lớp có chương, bài và xếp đề mà không thay bài làm", async () => {
	const admin = await createUser();
	await User.findByIdAndUpdate(admin._id, { role: "admin" });
	const root = "/api/exams/folders";
	const patch = (user, path, body) => request(app).patch(path).set("Authorization", "Bearer " + user.token).send(body);
	await student.post(root).send({ grade: 10, name: "Chương 1" }).expect(403);
	const create = async (grade, name) => (await admin.post(root).send({ grade, name }).expect(201)).body;
	const chapter = await create(10, "Chương 1");
	const other = await create(10, "Chương 2");
	const differentGrade = await create(11, "Chương 1");
	await admin.post(root).send({ grade: 10, name: " chương 1 " }).expect(409);
	const first = (await admin.post(root + "/" + chapter._id + "/lessons").send({ name: "Bài 1" }).expect(201)).body;
	const lessonId = first.lessons[0]._id;
	const second = (await admin.post(root + "/" + chapter._id + "/lessons").send({ name: "Bài 2" }).expect(201)).body;
	const secondId = second.lessons[1]._id;
	await admin.post(root + "/" + chapter._id + "/lessons").send({ name: "Bài 1" }).expect(409);
	await patch(admin, root + "/" + chapter._id + "/lessons/" + secondId, { name: "Bài 1" }).expect(409);
	await patch(admin, root + "/" + chapter._id + "/lessons/" + lessonId, { name: "Bài 1 đổi tên" }).expect(200);
	await patch(admin, root + "/" + chapter._id, { name: "Chương đổi tên" }).expect(200);

	const payload = { ...info, ...draft.bankPayload([rows[2]]), category: "chapter" };
	await teacher.post("/api/exams").send({ ...payload, chapterId: differentGrade._id }).expect(400);
	await teacher.post("/api/exams").send({ ...payload, chapterId: other._id, lessonId }).expect(400);
	const exam = (await teacher.post("/api/exams").send({ ...payload, chapterId: chapter._id, lessonId }).expect(201)).body;
	assert.equal(exam.chapterId, chapter._id);
	assert.equal(exam.lessonId, lessonId);
	assert.equal(exam.category, "chapter");
	const path = "/api/exams/" + exam._id;
	await student.get(path + "/take").expect(200);
	await student.post("/api/exams/submit").send({ examId: exam._id, answers: [{ questionId: exam.questions[0], selectedOption: "B" }] }).expect(201);
	await patch(student, path + "/folder", { chapterId: "", lessonId: "" }).expect(403);
	await patch(admin, path + "/folder", { chapterId: chapter._id, lessonId: secondId }).expect(200);
	const loaded = (await admin.get(path + "/teacher").expect(200)).body;
	assert.equal(loaded.lessonId, secondId);
	assert.deepEqual(loaded.questions.map((question) => question._id), exam.questions);
	const history = (await student.get("/api/results/my-results").expect(200)).body;
	assert.equal(history.find((result) => result.exam._id === exam._id).score, 0.25);
	const folders = (await student.get(root).expect(200)).body;
	assert.equal(folders.find((item) => item._id === chapter._id).name, "Chương đổi tên");
	assert.equal(folders.find((item) => item._id === other._id).lessons.length, 0);
	assert.equal((await student.get("/api/exams").expect(200)).body.find((item) => item._id === exam._id).lessonId, secondId);
	await patch(admin, path + "/folder", { chapterId: "", lessonId: "" }).expect(200);
	assert.equal((await admin.get(path + "/teacher").expect(200)).body.chapterId, null);

	const pdf = (await teacher.post("/api/exams")
		.field("title", "PDF theo chương").field("grade", "10").field("duration", "45")
		.field("examType", "pdf").field("chapterId", chapter._id).field("lessonId", lessonId)
		.field("answerKey", JSON.stringify([{ number: 1, type: "mcq", correctAnswer: "A", points: 1 }]))
		.attach("file", Buffer.from("%PDF-1.4 test"), "exam.pdf").expect(201)).body;
	assert.equal(pdf.lessonId, lessonId);
	const edited = (await teacher.put("/api/exams/" + pdf._id)
		.send({ title: pdf.title, grade: 10, duration: 45 }).expect(200)).body;
	assert.equal(edited.chapterId, chapter._id);
});

test("mở lời giải câu đúng hoặc sai giữ quyền riêng tư và chốt Elo theo lượt đã nộp", async () => {
	const item = rows[2];
	const explanation = "\na) Ta có $1+1=2$.\n\nb) So sánh.\nc) Kiểm tra.\nd) Chọn B.\n";
	const question = { ...item.question, points: 3, explanation, showExplanation: true };
	const exam = (await teacher.post("/api/exams").send({
		...info, ...draft.bankPayload([
			{ ...item, question, saveToBank: false },
			{ ...item, question: { ...question, points: 7 }, saveToBank: false },
		]),
	}).expect(201)).body;
	const take = "/api/exams/" + exam._id + "/take";
	const submit = (first, second) => student.post("/api/exams/submit").send({
		examId: exam._id, answers: [first, second].map((selectedOption, index) => ({ questionId: exam.questions[index], selectedOption })),
	});
	await student.get(take).expect(200);
	const low = (await submit("A", "A").expect(201)).body;
	await student.post("/api/results/" + low.resultId + "/reveal-answers").send({}).expect(403);
	await student.get(take).expect(200);
	const first = (await submit("A", "B").expect(201)).body;
	assert.equal(first.score, 7);
	const result = "/api/results/" + first.resultId;
	const before = (await student.get(result).expect(200)).body.review[0];
	assert.equal(before.showExplanation, true);
	assert.equal(before.explanation, "");
	const other = await createUser();
	await User.findByIdAndUpdate(other._id, { role: "student", grade: 10 });
	await other.post(result + "/solutions/1").send({}).expect(403);
	const opened = (await student.post(result + "/solutions/1").send({}).expect(200)).body;
	assert.equal(opened.explanation, explanation);
	assert.equal(opened.newlyLocked, true);
	assert.equal(opened.lockedResultId, first.resultId);
	await student.post(result + "/reveal-answers").send({}).expect(200);
	assert.equal((await student.post(result + "/solutions/1").send({}).expect(200)).body.newlyLocked, false);
	await student.get(take).expect(200);
	const second = (await submit("B", "B").expect(201)).body;
	assert.equal(second.score, 10);
	assert.equal(second.eloAward, 0);
	const secondPath = "/api/results/" + second.resultId;
	const correct = (await student.get(secondPath).expect(200)).body.review[0];
	assert.equal(correct.isCorrect, true);
	assert.equal(correct.showExplanation, true);
	assert.equal(correct.explanation, "");
	const reopened = (await student.post(secondPath + "/solutions/1").send({}).expect(200)).body;
	assert.equal(reopened.explanation, explanation);
	assert.equal(reopened.lockedResultId, first.resultId);
	assert.equal(reopened.eloAdjustment, 0);
	const lowSolution = (await student.post("/api/results/" + low.resultId + "/solutions/1").send({}).expect(200)).body;
	assert.equal(lowSolution.explanation, explanation);
});

test("admin sửa câu trong đề đã thi, giữ câu gốc và chấm lại bài đã nộp", async () => {
	const admin = await createUser();
	await User.findByIdAndUpdate(admin._id, { role: "admin" });
	const [source] = await createQuestions(teacher, 1);
	const payload = { ...info, title: "Sửa sau khi nộp", scoringMode: "auto10",
		...draft.bankPayload([draft.fromBank(source), rows[0], rows[1], rows[3]]) };
	const { body: exam } = await teacher.post("/api/exams").send(payload).expect(201);
	const path = `/api/exams/${exam._id}`;
	const submit = () => student.post("/api/exams/submit").send({ examId: exam._id, answers: [
		{ questionId: exam.questions[0], selectedOption: "A" },
		{ questionId: exam.questions[1], selectedOption: { a: "false", b: "false", c: "true", d: "false" } },
		{ questionId: exam.questions[2], selectedOption: { 1: "E", 2: "B", 3: "C", 4: "D" } },
		{ questionId: exam.questions[3], selectedOption: "0.6" },
	] });
	await student.get(path + "/take").expect(200);
	const { body: first } = await submit().expect(201);
	assert.equal(first.correctCount, 0);
	const { body: original } = await admin.get(path + "/teacher").expect(200);
	const [mcq, tf, matching, short] = draft.loadBankRows(original);
	const revised = [
		{ ...mcq, question: { ...mcq.question, prompt: "Câu hỏi đã sửa", correctAnswer: "A" } },
		{ ...tf, question: { ...tf.question, statements: tf.question.statements.map((statement, i) =>
			i === 0 ? { content: "Ý đã sửa", correct: false } : statement) } },
		{ ...matching, question: { ...matching.question, leftItems: matching.question.leftItems.map((item, i) =>
			i === 0 ? { ...item, correctOption: "E" } : item) } },
		{ ...short, question: { ...short.question, acceptedAnswersText: "0,6" } },
	];
	const count = await Question.countDocuments();
	const { body: updated } = await admin.put(path).send({ ...payload, ...draft.bankPayload(revised) }).expect(200);
	assert.deepEqual(updated.questions, exam.questions);
	assert.equal(updated.regradedCount, 1);
	assert.equal(await Question.countDocuments(), count);
	assert.equal((await Question.findById(source._id)).correctAnswer, "B");
	const { body: edited } = await admin.get(path + "/teacher").expect(200);
	assert.equal(edited.questions[0].correctAnswer, "A");
	assert.equal(edited.questions[1].statements[0].answer, "false");
	assert.equal(edited.questions[2].matching.pairs["1"], "E");
	assert.equal(edited.questions[3].shortAnswer, "0,6");
	const { body: savedAgain } = await admin.put(path).send({ ...payload, ...draft.bankPayload(draft.loadBankRows(edited)) }).expect(200);
	assert.equal(savedAgain.regradedCount, 0);
	const { body: result } = await student.get(`/api/results/${first.resultId}`).expect(200);
	assert.equal(result.score, 10);
	assert.equal(result.review[0].content, "Câu hỏi đã sửa");
	assert.equal(result.review[0].selectedOption, "A");
	const { body: take } = await student.get(path + "/take").expect(200);
	assert.equal(take.questions[1].statements[0].text, "Ý đã sửa");
	assert.doesNotMatch(JSON.stringify(take), /"questionOverrides"|"answer"|"correctAnswer"|"pairs"|"shortAnswer"/);
	assert.equal((await submit().expect(201)).body.score, 10);
	await admin.put(path).send({ ...payload, ...draft.bankPayload([tf, mcq, matching, short]) }).expect(409);
});
