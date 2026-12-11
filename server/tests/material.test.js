const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const {
	connect,
	disconnect,
	createUser,
	uploads,
	uploadOptions,
	destroyed,
} = require("./helpers");

const Material = require("../models/Material");
const { LOCAL_DIR, LOCAL_PREFIX } = require("../utils/materialStorage");

let teacher;
let otherTeacher;
let student;

const pdf = Buffer.from("%PDF-1.4 test");

const upload = (user, fields = {}, fileName = "tai-lieu.pdf") => {
	const req = user.post("/api/materials/upload").attach("file", pdf, fileName);
	for (const [key, value] of Object.entries(fields)) req.field(key, value);
	return req;
};

const article = (overrides = {}) => ({
	title: "Bài soạn",
	topic: "Đạo hàm",
	grade: 12,
	content: "# Đạo hàm\n\nCông thức $f'(x)$",
	...overrides,
});

before(async () => {
	await connect();
	teacher = await createUser("teacher");
	otherTeacher = await createUser("teacher");
	student = await createUser("student");
});
after(disconnect);

describe("Upload tài liệu", () => {
	test("giáo viên upload được, client không ghi đè được đường dẫn và chủ sở hữu", async () => {
		const res = await upload(teacher, {
			title: "Đề cương",
			topic: "Tích phân",
			grade: "12",
			description: "Mô tả",
			fileUrl: "https://evil.example/x",
			uploadedBy: otherTeacher._id,
		});
		assert.equal(res.status, 201);
		assert.equal(res.body.type, "file");
		assert.match(res.body.fileUrl, /^https:\/\/res\.cloudinary\.com/);
		assert.equal(res.body.uploadedBy, teacher._id);
		assert.equal(res.body.grade, 12);
	});

	test("học sinh và người chưa đăng nhập bị chặn trước khi upload", async () => {
		const before = uploads.length;
		assert.equal((await upload(student, { title: "x" })).status, 403);
		assert.equal(uploads.length, before);
	});

	test("file Word lưu dạng raw và giữ đuôi file, PDF để Cloudinary tự nhận", async () => {
		assert.equal((await upload(teacher, { title: "Word" }, "de.docx")).status, 201);
		const word = uploadOptions.at(-1);
		assert.equal(word.resource_type, "raw");
		assert.match(word.public_id, /\.docx$/);
		assert.equal(word.allowed_formats, undefined);

		assert.equal((await upload(teacher, { title: "PDF" }, "de.pdf")).status, 201);
		assert.equal(uploadOptions.at(-1).resource_type, "auto");
	});

	test("thiếu file trả 400", async () => {
		const res = await teacher.post("/api/materials/upload").field("title", "x");
		assert.equal(res.status, 400);
	});

	test("sai định dạng bị chặn, không gửi lên Cloudinary", async () => {
		const before = uploads.length;
		const res = await upload(teacher, { title: "x" }, "virus.exe");
		assert.equal(res.status, 400);
		assert.equal(uploads.length, before);
	});

	test("thiếu tên tài liệu: trả 400 và dọn file đã tải lên", async () => {
		const res = await upload(teacher, { topic: "Không có tên" });
		assert.equal(res.status, 400);
		assert.ok(destroyed.includes(uploads.at(-1)));
	});

	test("lớp sai trả 400", async () => {
		assert.equal((await upload(teacher, { title: "x", grade: "99" })).status, 400);
	});
});

describe("Soạn tài liệu trên web", () => {
	test("giáo viên tạo và mọi người đọc được", async () => {
		const res = await teacher.post("/api/materials/article").send(article());
		assert.equal(res.status, 201);
		assert.equal(res.body.type, "article");

		const detail = await student.get(`/api/materials/${res.body._id}`);
		assert.equal(detail.status, 200);
		assert.equal(detail.body.content, article().content);
		assert.equal(detail.body.uploadedBy.name, teacher.name);
	});

	test("học sinh không soạn được, nội dung rỗng bị từ chối", async () => {
		assert.equal((await student.post("/api/materials/article").send(article())).status, 403);
		assert.equal(
			(await teacher.post("/api/materials/article").send(article({ content: "  " }))).status,
			400,
		);
	});

	test("cập nhật nội dung bài soạn, không cho để rỗng", async () => {
		const { body } = await teacher.post("/api/materials/article").send(article());
		const url = `/api/materials/${body._id}`;
		const ok = await teacher.put(url).send(article({ content: "Nội dung mới" }));
		assert.equal(ok.status, 200);
		assert.equal(ok.body.content, "Nội dung mới");
		assert.equal((await teacher.put(url).send(article({ content: " " }))).status, 400);
	});
});

describe("Danh sách và quyền sửa/xóa", () => {
	before(async () => {
		for (let i = 0; i < 15; i++)
			await teacher
				.post("/api/materials/article")
				.send(article({ title: `Phân trang ${i}`, grade: 9, topic: "Căn thức" }));
	});

	test("học sinh xem được danh sách, không kèm nội dung bài soạn", async () => {
		const res = await student.get("/api/materials?grade=9&limit=10&page=2");
		assert.equal(res.status, 200);
		assert.equal(res.body.materials.length, 5);
		assert.equal(res.body.total, 15);
		assert.equal(res.body.materials[0].content, undefined);
	});

	test("lọc theo loại, từ khóa, chủ đề", async () => {
		const res = await student.get(
			`/api/materials?type=article&search=${encodeURIComponent("Phân trang 1")}`,
		);
		assert.ok(res.body.materials.length >= 1);
		assert.ok(res.body.materials.every((m) => m.type === "article"));

		const topics = await student.get("/api/materials/topics?grade=9");
		assert.deepEqual(topics.body, ["Căn thức"]);
	});

	test("chỉ chủ tài liệu được sửa/xóa", async () => {
		const { body } = await teacher.post("/api/materials/article").send(article());
		const url = `/api/materials/${body._id}`;
		assert.equal((await student.delete(url)).status, 403);
		assert.equal((await otherTeacher.delete(url)).status, 403);
		assert.equal((await otherTeacher.put(url).send(article())).status, 403);
		assert.equal((await teacher.delete(url)).status, 200);
		assert.equal((await student.get(url)).status, 404);
	});

	test("xóa file Cloudinary gọi đúng public_id", async () => {
		const { body } = await upload(teacher, { title: "Xóa" });
		const res = await teacher.delete(`/api/materials/${body._id}`);
		assert.equal(res.status, 200);
		assert.ok(destroyed.includes(body.cloudinaryId));
	});

	test("xóa tài liệu mẫu chỉ xóa file trong thư mục mẫu", async () => {
		fs.mkdirSync(LOCAL_DIR, { recursive: true });
		const file = path.join(LOCAL_DIR, "__test.pdf");
		const outside = path.join(LOCAL_DIR, "..", "__outside.pdf");
		fs.writeFileSync(file, pdf);
		fs.writeFileSync(outside, pdf);
		try {
			const create = (cloudinaryId) =>
				Material.create({
					title: "Mẫu",
					type: "file",
					fileUrl: "http://localhost/x.pdf",
					cloudinaryId,
					uploadedBy: teacher._id,
				});

			const local = await create(`${LOCAL_PREFIX}__test.pdf`);
			await teacher.delete(`/api/materials/${local._id}`);
			assert.equal(fs.existsSync(file), false);

			const traversal = await create(`${LOCAL_PREFIX}../__outside.pdf`);
			await teacher.delete(`/api/materials/${traversal._id}`);
			assert.equal(fs.existsSync(outside), true);
		} finally {
			fs.rmSync(outside, { force: true });
			fs.rmSync(file, { force: true });
		}
	});

	test("mã sai 400", async () => {
		assert.equal((await student.get("/api/materials/abc")).status, 400);
	});
});
