const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const {
	connect,
	disconnect,
	createUser,
	questionBody,
	createQuestions,
	createExam,
} = require("./helpers");

let teacher;
let otherTeacher;
let student;
let admin;

before(async () => {
	await connect();
	teacher = await createUser("teacher");
	otherTeacher = await createUser("teacher");
	student = await createUser("student");
	const User = require("../models/User");
	await User.updateMany({ _id: { $in: [teacher._id, otherTeacher._id] } }, { role: "teacher" });
	await User.updateOne({ _id: student._id }, { role: "student", grade: 10 });
	const raw = await createUser("student");
	await User.updateOne({ _id: raw._id }, { role: "admin" });
	admin = raw;
});
after(disconnect);

describe("Phân quyền ngân hàng câu hỏi", () => {
	test("học sinh không xem hay tạo được câu hỏi", async () => {
		assert.equal((await student.get("/api/questions")).status, 403);
		assert.equal((await student.get("/api/questions/random")).status, 403);
		assert.equal((await student.post("/api/questions").send(questionBody())).status, 403);
	});

	test("giáo viên không sửa/xóa được câu của người khác, admin thì được", async () => {
		const [question] = await createQuestions(teacher, 1);
		const url = `/api/questions/${question._id}`;
		assert.equal((await otherTeacher.put(url).send(questionBody())).status, 403);
		assert.equal((await otherTeacher.delete(url)).status, 403);
		assert.equal(
			(await admin.put(url).send(questionBody({ content: "Admin sửa" }))).status,
			200,
		);
		assert.equal((await admin.delete(url)).status, 200);
	});
});

describe("CRUD câu hỏi", () => {
	test("kiểm tra đầu vào", async () => {
		const cases = [
			{ content: "" },
			{ correctAnswer: "E" },
			{ difficulty: "x" },
			{ grade: 13 },
			{ grade: "abc" },
			{ chapter: "a".repeat(121) },
			{ options: [{ label: "A", text: "1" }] },
			{
				options: ["A", "A", "C", "D"].map((label) => ({ label, text: "x" })),
			},
			{
				options: ["A", "B", "C", "D"].map((label) => ({ label, text: "" })),
			},
		];
		for (const overrides of cases) {
			const res = await teacher.post("/api/questions").send(questionBody(overrides));
			assert.equal(res.status, 400, JSON.stringify(overrides));
		}
	});

	test("chỉ cần lớp, có thể thêm, lọc và bỏ chương mà không mất chủ đề cũ", async () => {
		const base = questionBody({ grade: 11, topic: undefined, difficulty: undefined });
		const created = await teacher.post("/api/questions").send(base).expect(201);
		assert.equal(created.body.chapter, "");
		const url = "/api/questions/" + created.body._id;
		await teacher.put(url).send({ ...base, topic: "Cũ", chapter: " 2 " }).expect(200);
		assert.deepEqual((await teacher.get("/api/questions/chapters?grade=11")).body, ["Chương 2"]);
		assert.deepEqual((await teacher.get("/api/questions/chapters?grade=10")).body, []);
		assert.equal((await teacher.get("/api/questions?grade=11&chapter=2")).body.total, 1);
		const updated = await teacher.put(url).send({ ...base, chapter: "" }).expect(200);
		assert.equal(updated.body.topic, "Cũ");
		assert.equal(updated.body.chapter, "");
		await teacher.post("/api/questions").send({ ...base, topic: "", chapter: "" }).expect(201);
		await teacher.post("/api/questions").send({ ...base, grade: undefined }).expect(400);
	});

	test("tạo xong createdBy là người gọi dù client gửi giá trị khác", async () => {
		const res = await teacher
			.post("/api/questions")
			.send(questionBody({ createdBy: otherTeacher._id }));
		assert.equal(res.status, 201);
		assert.equal(res.body.createdBy, teacher._id);
		assert.equal(res.body.explanation, "Vì $1 + 1 = 2$");
	});

	test("cập nhật không đổi được chủ sở hữu", async () => {
		const [question] = await createQuestions(teacher, 1);
		const res = await teacher
			.put(`/api/questions/${question._id}`)
			.send(questionBody({ content: "Mới", createdBy: otherTeacher._id }));
		assert.equal(res.status, 200);
		assert.equal(res.body.content, "Mới");
		assert.equal(res.body.createdBy, teacher._id);
	});

	test("mã không hợp lệ 400, không tồn tại 404", async () => {
		assert.equal((await teacher.delete("/api/questions/abc")).status, 400);
		assert.equal(
			(await teacher.delete("/api/questions/507f1f77bcf86cd799439011")).status,
			404,
		);
	});

	test("không xóa được câu đang nằm trong đề", async () => {
		const questions = await createQuestions(teacher, 1);
		await createExam(teacher, questions);
		const res = await teacher.delete(`/api/questions/${questions[0]._id}`);
		assert.equal(res.status, 409);
	});
});

describe("Tìm kiếm câu hỏi", () => {
	before(async () => {
		await createQuestions(teacher, 3, { grade: 7, topic: "Tỉ lệ (đặc biệt)", difficulty: "hard" });
		await createQuestions(teacher, 25, { grade: 8, topic: "Nhiều câu" });
	});

	test("lọc theo lớp, độ khó, chủ đề", async () => {
		const res = await teacher.get(
			"/api/questions?grade=7&difficulty=hard&topic=" + encodeURIComponent("Tỉ lệ (đặc"),
		);
		assert.equal(res.status, 200);
		assert.equal(res.body.total, 3);
	});

	test("phân trang và giới hạn limit", async () => {
		const res = await teacher.get("/api/questions?grade=8&limit=10&page=3");
		assert.equal(res.body.questions.length, 5);
		assert.equal(res.body.total, 25);
		assert.equal(res.body.totalPages, 3);

		const big = await teacher.get("/api/questions?limit=100000");
		assert.ok(big.body.questions.length <= 100);
	});

	test("trang âm và sort lạ không gây lỗi", async () => {
		const res = await teacher.get("/api/questions?page=-1&sort=$where&limit=abc");
		assert.equal(res.status, 200);
	});

	test("ký tự đặc biệt trong từ khóa không làm vỡ regex", async () => {
		const res = await teacher.get("/api/questions?search=" + encodeURIComponent("(("));
		assert.equal(res.status, 200);
		assert.equal(res.body.total, 0);
	});

	test("danh sách chuyên đề không trùng lặp", async () => {
		const res = await teacher.get("/api/questions/topics?grade=8");
		assert.deepEqual(res.body, ["Nhiều câu"]);
	});

	test("lấy ngẫu nhiên đúng số lượng, không trùng, loại câu đã chọn", async () => {
		const first = await teacher.get("/api/questions/random?grade=8&count=20");
		assert.equal(first.body.length, 20);
		assert.equal(new Set(first.body.map((q) => q._id)).size, 20);

		const exclude = first.body.map((q) => q._id).join(",");
		const second = await teacher.get(`/api/questions/random?grade=8&count=20&exclude=${exclude}`);
		assert.equal(second.body.length, 5);
		const excluded = new Set(exclude.split(","));
		assert.ok(second.body.every((q) => !excluded.has(q._id)));
	});
});
