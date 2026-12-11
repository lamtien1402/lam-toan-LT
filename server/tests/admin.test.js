const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const {
	app,
	request,
	connect,
	disconnect,
	createUser,
	withToken,
} = require("./helpers");
const User = require("../models/User");

before(connect);
after(disconnect);

let userCount = 0;
const createAdmin = async () => {
	userCount += 1;
	const user = await User.create({
		name: `Admin ${userCount}`,
		email: `admin${userCount}@example.com`,
		password: "secret123",
		role: "admin",
	});
	const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "60d" });
	return withToken({ ...user.toObject(), password: "secret123", token }, token);
};

const patchAs = (user, path, body) =>
	request(app)
		.patch(path)
		.set("Authorization", `Bearer ${user.token}`)
		.send(body);

describe("Admin user management", () => {
	test("only admins can list accounts, and password hashes are never returned", async () => {
		const admin = await createAdmin();
		const student = await createUser();
		assert.equal((await request(app).get("/api/admin/users")).status, 401);
		assert.equal((await student.get("/api/admin/users")).status, 403);

		const res = await admin.get("/api/admin/users");
		assert.equal(res.status, 200);
		assert.equal(res.body.total, 2);
		assert.equal(res.body.currentPage, 1);
		assert.equal(res.body.users[0].password, undefined);
		assert.equal(res.body.users.some((item) => item.email === student.email), true);
	});

	test("supports escaped search, filters, and capped pagination", async () => {
		const admin = await createAdmin();
		const matching = await createUser("teacher", { name: "Math Admin Search" });
		const student = await createUser("student", { name: "Another" });
		await User.findById(student._id).then((doc) => { doc.isActive = false; return doc.save(); });

		const found = await admin.get("/api/admin/users?search=Math%20Admin&role=teacher&status=active&limit=200");
		assert.equal(found.status, 200);
		assert.equal(found.body.total, 1);
		assert.equal(found.body.users[0].email, matching.email);
		assert.equal(found.body.users[0].isActive, true);
		assert.equal(found.body.users[0].password, undefined);

		const locked = await admin.get("/api/admin/users?status=locked");
		assert.equal(locked.body.total, 1);
		assert.equal(locked.body.users[0].email, student.email);
		assert.equal((await admin.get("/api/admin/users?role=owner")).status, 400);
		assert.equal((await admin.get("/api/admin/users?status=all")).status, 400);
	});

	test("changes roles and prevents self-demotion", async () => {
		const admin = await createAdmin();
		const student = await createUser();
		const changed = await patchAs(admin, `/api/admin/users/${student._id}/role`, { role: "teacher" });
		assert.equal(changed.status, 200);
		assert.equal(changed.body.user.role, "teacher");
		assert.equal(changed.body.user.password, undefined);
		assert.equal((await patchAs(admin, `/api/admin/users/${student._id}/role`, { role: "owner" })).status, 400);
		assert.equal((await patchAs(admin, `/api/admin/users/${admin._id}/role`, { role: "student" })).status, 409);
		assert.equal((await patchAs(admin, `/api/admin/users/${admin._id}/role`, { role: "admin" })).status, 200);
		assert.equal((await student.get("/api/admin/users")).status, 403);
	});

	test("locks accounts, rejects old tokens, blocks login, then permits reactivation", async () => {
		const admin = await createAdmin();
		const student = await createUser();
		const locked = await patchAs(admin, `/api/admin/users/${student._id}/status`, { isActive: false });
		assert.equal(locked.status, 200);
		assert.equal(locked.body.user.isActive, false);
		assert.equal((await student.get("/api/auth/me")).status, 403);
		const login = await request(app).post("/api/auth/login").send({ email: student.email, password: student.password });
		assert.equal(login.status, 403);
		assert.equal(login.body.code, "ACCOUNT_LOCKED");
		assert.equal((await patchAs(admin, `/api/admin/users/${student._id}/status`, { isActive: "true" })).status, 400);

		const reopened = await patchAs(admin, `/api/admin/users/${student._id}/status`, { isActive: true });
		assert.equal(reopened.status, 200);
		assert.equal(reopened.body.user.isActive, true);
		assert.equal((await student.get("/api/auth/me")).status, 200);
		assert.equal((await request(app).post("/api/auth/login").send({ email: student.email, password: student.password })).status, 200);
	});

	test("an admin cannot lock their own account", async () => {
		const admin = await createAdmin();
		const res = await patchAs(admin, `/api/admin/users/${admin._id}/status`, { isActive: false });
		assert.equal(res.status, 409);
		assert.equal((await admin.get("/api/auth/me")).status, 200);
	});
});
