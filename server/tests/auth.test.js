const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const { app, request, connect, disconnect, createUser } = require("./helpers");

const User = require("../models/User");

before(connect);
after(disconnect);

describe("Đăng ký", () => {
	test("học sinh đăng ký thành công, mật khẩu được băm", async () => {
		const res = await request(app).post("/api/auth/register").send({
			name: "An",
			email: "AN@Example.com",
			password: "secret123",
		});
		assert.equal(res.status, 201);
		assert.equal(res.body.role, "student");
		assert.equal(res.body.email, "an@example.com");
		assert.ok(res.body.token);
		assert.equal(res.body.password, undefined);

		const stored = await User.findOne({ email: "an@example.com" });
		assert.notEqual(stored.password, "secret123");
	});

	test("trùng email (khác hoa thường) bị từ chối", async () => {
		const res = await request(app).post("/api/auth/register").send({
			name: "An 2",
			email: "an@EXAMPLE.com",
			password: "secret123",
		});
		assert.equal(res.status, 400);
	});

	test("giáo viên cần đúng mã mời", async () => {
		const body = { name: "GV", email: "gv@example.com", password: "secret123", role: "teacher" };
		assert.equal((await request(app).post("/api/auth/register").send(body)).status, 403);
		assert.equal(
			(await request(app).post("/api/auth/register").send({ ...body, inviteCode: "sai" })).status,
			403,
		);
		const ok = await request(app)
			.post("/api/auth/register")
			.send({ ...body, inviteCode: "test-invite" });
		assert.equal(ok.status, 201);
		assert.equal(ok.body.role, "teacher");
	});

	test("không thể tự đăng ký admin", async () => {
		const res = await request(app).post("/api/auth/register").send({
			name: "Hacker",
			email: "hacker@example.com",
			password: "secret123",
			role: "admin",
		});
		assert.equal(res.status, 403);
	});

	test("dữ liệu sai trả về 400 kèm danh sách lỗi", async () => {
		const res = await request(app)
			.post("/api/auth/register")
			.send({ name: "", email: "khong-phai-email", password: "123" });
		assert.equal(res.status, 400);
		assert.equal(res.body.errors.length, 3);
		assert.deepEqual(res.body.errors.map((e) => e.path).sort(), [
			"email",
			"name",
			"password",
		]);
	});

	test("trùng email và sai mã mời chỉ rõ ô bị lỗi", async () => {
		const taken = await createUser();
		const duplicate = await request(app).post("/api/auth/register").send({
			name: "Trùng",
			email: taken.email,
			password: "secret123",
		});
		assert.equal(duplicate.body.errors[0].path, "email");

		const invite = await request(app).post("/api/auth/register").send({
			name: "GV",
			email: "gv-sai-ma@example.com",
			password: "secret123",
			role: "teacher",
			inviteCode: "sai",
		});
		assert.equal(invite.body.errors[0].path, "inviteCode");
	});

	test("không có body vẫn trả 400 chứ không lỗi máy chủ", async () => {
		const res = await request(app).post("/api/auth/register");
		assert.equal(res.status, 400);
	});
});

describe("Đăng nhập", () => {
	test("đúng mật khẩu nhận token, sai mật khẩu 401", async () => {
		const user = await createUser();
		const ok = await request(app)
			.post("/api/auth/login")
			.send({ email: user.email, password: user.password });
		assert.equal(ok.status, 200);
		assert.ok(ok.body.token);

		const wrong = await request(app)
			.post("/api/auth/login")
			.send({ email: user.email, password: "sai-mat-khau" });
		assert.equal(wrong.status, 401);
	});

	test("chặn NoSQL injection trong email và mật khẩu", async () => {
		const res = await request(app)
			.post("/api/auth/login")
			.send({ email: { $ne: null }, password: { $ne: null } });
		assert.equal(res.status, 400);
	});

	test("JSON sai cú pháp trả 400", async () => {
		const res = await request(app)
			.post("/api/auth/login")
			.set("Content-Type", "application/json")
			.send("{sai");
		assert.equal(res.status, 400);
	});
});

describe("Token và hồ sơ", () => {
	test("thiếu hoặc sai token bị 401", async () => {
		assert.equal((await request(app).get("/api/auth/me")).status, 401);
		const res = await request(app)
			.get("/api/auth/me")
			.set("Authorization", "Bearer sai");
		assert.equal(res.status, 401);
	});

	test("/me không lộ mật khẩu", async () => {
		const user = await createUser();
		const res = await user.get("/api/auth/me");
		assert.equal(res.status, 200);
		assert.equal(res.body.email, user.email);
		assert.equal(res.body.password, undefined);
	});

	test("token của tài khoản đã xóa bị 401", async () => {
		const user = await createUser();
		await User.findByIdAndDelete(user._id);
		assert.equal((await user.get("/api/auth/me")).status, 401);
	});

	test("cập nhật họ tên, không đổi được vai trò", async () => {
		const user = await createUser();
		const res = await user
			.put("/api/auth/profile")
			.send({ name: "Tên mới", role: "admin" });
		assert.equal(res.status, 200);
		assert.equal(res.body.name, "Tên mới");
		assert.equal(res.body.role, "student");
		assert.equal(res.body.password, undefined);
	});

	test("đổi mật khẩu: sai mật khẩu cũ bị từ chối, mật khẩu mới dùng được", async () => {
		const user = await createUser();
		const wrong = await user
			.put("/api/auth/password")
			.send({ currentPassword: "sai", newPassword: "newpass123" });
		assert.equal(wrong.status, 400);

		const ok = await user
			.put("/api/auth/password")
			.send({ currentPassword: user.password, newPassword: "newpass123" });
		assert.equal(ok.status, 200);

		const login = await request(app)
			.post("/api/auth/login")
			.send({ email: user.email, password: "newpass123" });
		assert.equal(login.status, 200);
	});

	test("đường dẫn không tồn tại trả JSON 404", async () => {
		const res = await request(app).get("/api/khong-co");
		assert.equal(res.status, 404);
		assert.ok(res.body.message);
	});
});
