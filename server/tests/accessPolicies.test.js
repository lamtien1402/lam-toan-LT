const { test } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const request = require("supertest");

process.env.CLIENT_URL = "http://localhost:5173";
process.env.JWT_SECRET = "local-access-policy-test-secret";

const app = require("../app");
const User = require("../models/User");
const Exam = require("../models/Exam");
const ExamAttempt = require("../models/ExamAttempt");
const Question = require("../models/Question");
const Result = require("../models/Result");
const AdminAuditEvent = require("../models/AdminAuditEvent");
const recordAdminAction = require("../utils/adminAudit");

const userId = "000000000000000000000001";
const examId = "000000000000000000000002";
const resultId = "000000000000000000000003";
const otherStudent = "000000000000000000000004";

function mockUser(mock, role, tokenVersion = 0) {
	mock.method(User, "findOne", () => ({
		select: async () => ({ _id: userId, role, grade: 12, tokenVersion, lastSeenAt: new Date() }),
	}));
}

function token(ageSeconds = 0, tokenVersion = 0) {
	return jwt.sign(
		{ id: userId, tokenVersion, iat: Math.floor(Date.now() / 1000) - ageSeconds },
		process.env.JWT_SECRET,
		{ expiresIn: "60d" },
	);
}

test("audit API is limited to admins", async ({ mock }) => {
	mockUser(mock, "student");
	await request(app).get("/api/admin/audit-events").auth(token(), { type: "bearer" }).expect(403);
});

test("admin sessions use the standard expiration and respect account revocation", async ({ mock }) => {
	mockUser(mock, "admin", 1);
	await request(app).get("/api/auth/me").auth(token(9 * 60 * 60, 1), { type: "bearer" }).expect(200);
	await request(app).get("/api/auth/me").auth(token(61 * 24 * 60 * 60, 1), { type: "bearer" }).expect(401);
	await request(app).get("/api/auth/me").auth(token(0, 0), { type: "bearer" }).expect(401);
	await request(app).get("/api/auth/me").auth(token(0, 1), { type: "bearer" }).expect(200);
});

test("guests can open public exam options, but private exams and VSAT attempts are blocked", async ({ mock }) => {
	mockUser(mock, "guest");
	let isPublic = false;
	mock.method(Exam, "findById", () => ({
		select: () => ({ lean: async () => ({ _id: examId, isPublic, grade: 12, isActive: true }) }),
	}));
	mock.method(ExamAttempt, "findOne", () => ({ select: () => ({ lean: async () => null }) }));
	await request(app).get(`/api/exams/${examId}/take-options`).auth(token(), { type: "bearer" }).expect(403);
	await request(app).post(`/api/vsat/${examId}/start`).auth(token(), { type: "bearer" }).expect(403);
	isPublic = true;
	await request(app).get(`/api/exams/${examId}/take-options`).auth(token(), { type: "bearer" }).expect(200);
});

test("all-grade regular exams can be opened across grades while grade-specific exams stay restricted", async ({ mock }) => {
	mockUser(mock, "student");
	let allGrades = false;
	mock.method(Exam, "findById", () => ({
		select: () => ({ lean: async () => ({ _id: examId, allGrades, grade: 10, isActive: true }) }),
	}));
	mock.method(ExamAttempt, "findOne", () => ({ select: () => ({ lean: async () => null }) }));
	const endpoint = `/api/exams/${examId}/take-options`;
	await request(app).get(endpoint).auth(token(), { type: "bearer" }).expect(403);
	allGrades = true;
	await request(app).get(endpoint).auth(token(), { type: "bearer" }).expect(200, {
		paperAllowed: false, pausedMode: null,
	});
});

test("only admins can create an all-grade exam and the setting excludes VSAT", async ({ mock }) => {
	mockUser(mock, "teacher");
	const payload = { title: "Đề dùng chung", grade: 10, duration: 45, questions: [otherStudent], allGrades: true };
	await request(app).post("/api/exams").auth(token(), { type: "bearer" }).send(payload).expect(403);
	mock.restoreAll();
	mockUser(mock, "admin");
	await request(app).post("/api/exams").auth(token(), { type: "bearer" })
		.send({ ...payload, category: "vsat" }).expect(400);
	mock.method(Question, "find", () => ({ select: async () => [{ _id: otherStudent, type: "mcq" }] }));
	const save = mock.method(Exam.prototype, "save", async function () { return this; });
	const response = await request(app).post("/api/exams").auth(token(), { type: "bearer" }).send(payload).expect(201);
	assert.equal(response.body.allGrades, true);
	assert.equal(response.body.grade, 10);
	assert.equal(save.mock.callCount(), 1);
});

test("students cannot read another student's result or unlock answers below the configured score", async ({ mock }) => {
	mockUser(mock, "student");
	const result = { student: { _id: otherStudent }, score: 4, exam: examId };
	mock.method(Result, "findById", () => ({
		select: () => ({ populate: () => ({ populate: async () => result }) }),
	}));
	await request(app).get(`/api/results/${resultId}`).auth(token(), { type: "bearer" }).expect(403);
	mock.restoreAll();
	mockUser(mock, "student");
	mock.method(Result, "findById", () => ({ select: async () => ({ ...result, student: userId }) }));
	mock.method(Exam, "findById", () => ({ select: () => ({ lean: async () => ({ answerMinScore: 7 }) }) }));
	await request(app).post(`/api/results/${resultId}/reveal-answers`).auth(token(), { type: "bearer" }).expect(403);
});

test("audit records only the intended actor, target and action metadata", async ({ mock }) => {
	const create = mock.method(AdminAuditEvent, "create", async () => {});
	await recordAdminAction({ _id: userId, role: "admin", email: "unneeded@example.com" },
		"users.password_reset", [otherStudent], { count: 1, newPassword: "not-for-audit" });
	assert.equal(create.mock.callCount(), 1);
	const [entry] = create.mock.calls[0].arguments;
	assert.deepEqual(
		Object.fromEntries(Object.entries(entry).filter(([, value]) => value !== undefined)),
		{ actor: userId, action: "users.password_reset", targetIds: [otherStudent], count: 1 },
	);
});
