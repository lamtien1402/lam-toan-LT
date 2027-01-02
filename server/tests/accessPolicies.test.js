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
const VSATExam = require("../models/VSATExam");
const VSATAttempt = require("../models/VSATAttempt");
const AdminAuditEvent = require("../models/AdminAuditEvent");
const EnrollmentSettings = require("../models/EnrollmentSettings");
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

test("the enrollment page is public but only admins can edit its settings", async ({ mock }) => {
	const inPerson = { benefits: ["Học trực tiếp"], contactUrl: "https://example.com" };
	const fullMaterials = { benefits: [], contactUrl: "" };
	mock.method(EnrollmentSettings, "findById", () => ({
		select: () => ({ lean: async () => ({ inPerson, fullMaterials }) }),
	}));
	await request(app).get("/api/enrollment").expect(200, { inPerson, fullMaterials });
	await request(app).put("/api/enrollment").send({ inPerson, fullMaterials }).expect(401);
	mockUser(mock, "guest");
	await request(app).put("/api/enrollment").auth(token(), { type: "bearer" }).send({ inPerson, fullMaterials }).expect(403);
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

test("anonymous visitors can browse catalog metadata but cannot open or submit an exam", async ({ mock }) => {
	const catalogEntry = { _id: examId, title: "Đề đang mở", questionCount: 5, hasDetailedSolutions: true };
	mock.method(Exam, "aggregate", async (pipeline) => {
		assert.deepEqual(pipeline[0].$match, { isActive: true });
		const projection = pipeline.at(-1).$project;
		assert.equal(projection.hasDetailedSolutions, 1);
		for (const field of ["questions", "answerKey", "questionSolutions", "essayQuestions", "pdfUrl", "createdBy"])
			assert.equal(projection[field], undefined);
		return [catalogEntry];
	});
	await request(app).get("/api/exams/catalog").expect(200, [catalogEntry]);
	await request(app).get("/api/exams").expect(401);
	await request(app).get(`/api/exams/${examId}/take`).expect(401);
	await request(app).post("/api/exams/submit").send({ examId, answers: [] }).expect(401);
	await request(app).get(`/api/results/${resultId}`).expect(401);
});

test("anonymous visitors cannot enter VSAT modes or start a VSAT exam", async ({ mock }) => {
	mock.method(VSATExam, "aggregate", async (pipeline) => {
		assert.equal(pipeline[0].$match.isActive, true);
		const projection = pipeline.at(-1).$project;
		assert.equal(projection["sections.mcqGroups.questions.points"], 1);
		assert.equal(projection["sections.mcqGroups.questions.correctAnswer"], undefined);
		assert.ok(projection.hasDetailedSolutions.$anyElementTrue);
		return [{ _id: examId, title: "VSAT", questionCount: 4, maxScore: 24, hasDetailedSolutions: true }];
	});
	const findAttempts = mock.method(VSATAttempt, "find", () => { throw new Error("Unexpected access to attempts"); });
	const response = await request(app).get("/api/vsat/catalog").expect(200);
	assert.equal(response.body[0].questionCount, 4);
	assert.equal(response.body[0].hasDetailedSolutions, true);
	assert.equal(findAttempts.mock.callCount(), 0);
	await request(app).get("/api/vsat/topics").expect(401);
	await request(app).get("/api/vsat/topics/general").expect(401);
	await request(app).get(`/api/vsat/topics/${examId}`).expect(401);
	await request(app).get(`/api/vsat/${examId}/take`).expect(401);
	await request(app).post(`/api/vsat/${examId}/start`).expect(401);
});

test("admins see a VSAT scoreboard scoped to the selected exam and cannot start a student attempt", async ({ mock }) => {
	mockUser(mock, "admin");
	mock.method(User, "distinct", async () => [userId]);
	mock.method(User, "find", () => ({ select: () => ({ lean: async () => [{ _id: otherStudent, name: "Học sinh" }] }) }));
	mock.method(VSATExam, "findById", () => ({
		select: () => ({ lean: async () => ({ _id: examId, title: "Đề VSAT mẫu" }) }),
	}));
	mock.method(VSATAttempt, "aggregate", async (pipeline) => {
		assert.equal(String(pipeline[0].$match.exam), examId);
		assert.deepEqual(pipeline[0].$match.isTrial, { $ne: true });
		assert.equal(pipeline[2].$group._id, "$student");
		assert.equal(pipeline[1].$sort.rawScore, -1);
		return [{ rows: [{ _id: otherStudent, bestAttempt: resultId, rawScore: 20, maxScore: 24, attemptCount: 2 }], total: [{ students: 1 }] }];
	});
	const response = await request(app).get(`/api/vsat/manage/results?exam=${examId}`).auth(token(), { type: "bearer" }).expect(200);
	assert.deepEqual(response.body.attempts[0], {
		_id: resultId, studentName: "Học sinh", rawScore: 20, maxScore: 24, attemptCount: 2,
	});
	await request(app).post(`/api/vsat/${examId}/start`).auth(token(), { type: "bearer" }).expect(403);
	await request(app).get(`/api/vsat/${examId}/take`).auth(token(), { type: "bearer" }).expect(403);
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
