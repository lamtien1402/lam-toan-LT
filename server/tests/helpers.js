// Bộ test chạy trên database riêng và giả lập Cloudinary
process.env.JWT_SECRET = "test-secret";
process.env.TEACHER_INVITE_CODE = "test-invite";
process.env.CLOUDINARY_FOLDER = "test";
process.env.CLIENT_URL =
	"http://localhost:5173, https://app.example.com/, https://app-*.vercel.app";
process.env.MONGO_URI =
	process.env.TEST_MONGO_URI || "mongodb://localhost:27017/math-platform-test";

const { Writable } = require("stream");
const cloudinary = require("cloudinary").v2;
const mongoose = require("mongoose");
const request = require("supertest");

const uploads = [];
const uploadOptions = [];
const destroyed = [];

cloudinary.uploader.upload_stream = (options, callback) =>
	new Writable({
		write(chunk, encoding, done) {
			done();
		},
		final(done) {
			const public_id = `test/${uploads.length + 1}`;
			uploads.push(public_id);
			uploadOptions.push(options);
			callback(undefined, {
				public_id,
				bytes: 10,
				secure_url: `https://res.cloudinary.com/demo/image/upload/${public_id}.pdf`,
			});
			done();
		},
	});
cloudinary.uploader.destroy = async (id) => {
	destroyed.push(id);
	return { result: "ok" };
};

const app = require("../app");

const connect = async () => {
	await mongoose.connect(process.env.MONGO_URI, {
		serverSelectionTimeoutMS: 5000,
	});
	if (!mongoose.connection.db.databaseName.endsWith("-test"))
		throw new Error("Chỉ được chạy test trên database có đuôi -test");
	await mongoose.connection.dropDatabase();
	await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
	await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
};

const disconnect = async () => {
	await mongoose.connection.dropDatabase();
	await mongoose.disconnect();
};

let userCount = 0;

// Tạo tài khoản qua API thật, trả về token và hàm gọi API kèm token
const createUser = async (role = "student", overrides = {}) => {
	userCount += 1;
	const body = {
		name: `Người dùng ${userCount}`,
		email: `user${userCount}@example.com`,
		password: "secret123",
		role,
		...(role === "teacher" ? { inviteCode: "test-invite" } : {}),
		...overrides,
	};
	const res = await request(app).post("/api/auth/register").send(body);
	if (res.status !== 201) throw new Error(JSON.stringify(res.body));
	return withToken({ ...res.body, password: body.password }, res.body.token);
};

const withToken = (user, token) => {
	const call = (method, url) =>
		request(app)[method](url).set("Authorization", `Bearer ${token}`);
	return {
		...user,
		get: (url) => call("get", url),
		post: (url) => call("post", url),
		put: (url) => call("put", url),
		delete: (url) => call("delete", url),
	};
};

const questionBody = (overrides = {}) => ({
	content: "Tính $1 + 1$",
	options: ["A", "B", "C", "D"].map((label, i) => ({
		label,
		text: String(i + 1),
	})),
	correctAnswer: "B",
	explanation: "Vì $1 + 1 = 2$",
	topic: "Số học",
	grade: 10,
	difficulty: "easy",
	...overrides,
});

const createQuestions = async (teacher, count, overrides = {}) => {
	const created = [];
	for (let i = 0; i < count; i++) {
		const res = await teacher
			.post("/api/questions")
			.send(questionBody({ content: `Câu ${i + 1}: $x+${i}$`, ...overrides }));
		if (res.status !== 201) throw new Error(JSON.stringify(res.body));
		created.push(res.body);
	}
	return created;
};

const createExam = async (teacher, questions, overrides = {}) => {
	const res = await teacher.post("/api/exams").send({
		title: "Đề kiểm tra",
		description: "Mô tả",
		grade: 10,
		duration: 45,
		questions: questions.map((q) => q._id),
		...overrides,
	});
	if (res.status !== 201) throw new Error(JSON.stringify(res.body));
	return res.body;
};

module.exports = {
	app,
	request,
	connect,
	disconnect,
	createUser,
	withToken,
	questionBody,
	createQuestions,
	createExam,
	uploads,
	uploadOptions,
	destroyed,
};
