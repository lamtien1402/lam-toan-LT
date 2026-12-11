const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { app, request } = require("./helpers");

const allowOrigin = async (origin) => {
	const res = await request(app).get("/api/khong-co").set("Origin", origin);
	return res.headers["access-control-allow-origin"];
};

describe("CORS theo CLIENT_URL", () => {
	test("cho phép đúng địa chỉ đã khai báo", async () => {
		assert.equal(await allowOrigin("http://localhost:5173"), "http://localhost:5173");
	});

	test("khai báo có dấu / ở cuối vẫn khớp", async () => {
		assert.equal(await allowOrigin("https://app.example.com"), "https://app.example.com");
	});

	test("dấu * khớp tên miền preview của Vercel", async () => {
		const origin = "https://app-git-main-team.vercel.app";
		assert.equal(await allowOrigin(origin), origin);
	});

	test("chặn địa chỉ không khai báo", async () => {
		assert.equal(await allowOrigin("https://evil.example.com"), undefined);
		assert.equal(await allowOrigin("http://app.example.com"), undefined);
	});

	test("dấu * không vượt qua dấu chấm trong tên miền", async () => {
		assert.equal(await allowOrigin("https://app-x.evil.vercel.app"), undefined);
		assert.equal(await allowOrigin("https://app-x.vercel.app.evil.com"), undefined);
	});

	test("preflight cho phép gửi header Authorization", async () => {
		const res = await request(app)
			.options("/api/exams")
			.set("Origin", "https://app.example.com")
			.set("Access-Control-Request-Method", "GET")
			.set("Access-Control-Request-Headers", "authorization,content-type");
		assert.equal(res.status, 204);
		assert.equal(res.headers["access-control-allow-origin"], "https://app.example.com");
		assert.match(res.headers["access-control-allow-headers"], /authorization/i);
	});

	test("request không có Origin vẫn hoạt động", async () => {
		const res = await request(app).get("/api/auth/me");
		assert.equal(res.status, 401);
	});
});
