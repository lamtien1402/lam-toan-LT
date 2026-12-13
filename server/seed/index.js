// Nạp dữ liệu mẫu: npm run seed | Xóa dữ liệu mẫu: npm run seed:clear
// Chỉ thêm/xóa dữ liệu thuộc các tài khoản @mock.toanmath.vn, không đụng dữ liệu thật
require("dotenv").config({ quiet: true });
const fs = require("fs/promises");
const path = require("path");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const User = require("../models/User");
const Question = require("../models/Question");
const Exam = require("../models/Exam");
const Material = require("../models/Material");
const Result = require("../models/Result");
const ExamAttempt = require("../models/ExamAttempt");
const { LOCAL_DIR, LOCAL_PREFIX } = require("../utils/materialStorage");
const { GRADES } = require("../constants");

require("./questions/grade6-7");
require("./questions/grade8-9");
require("./questions/grade10-12");
const { buildQuestions, makeRng } = require("./dsl");
const theory = require("./theory");
const { writePdf } = require("./pdf");

const MOCK_DOMAIN = "mock.toanmath.vn";
const MOCK_PASSWORD = "Mock@123";
const SERVER_URL = process.env.SERVER_URL?.replace(/\/+$/, "");
const DAY = 24 * 60 * 60 * 1000;
const TEACHER_COUNT = 10;
const STUDENT_COUNT = 150;

const r = makeRng(20261108);
const now = Date.now();
const id = () => new mongoose.Types.ObjectId();
const daysAgo = (min, max) => new Date(now - r.int(min, max) * DAY - r.int(0, DAY - 1));
const stamp = (date) => ({ createdAt: date, updatedAt: date });
const take = (list, count) => r.shuffle(list).slice(0, count);

const LAST_NAMES = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"];
const MIDDLE_NAMES = ["Văn", "Thị", "Hữu", "Đức", "Minh", "Ngọc", "Thanh", "Quang", "Gia", "Khánh", "Anh", "Bảo"];
const FIRST_NAMES = ["An", "Bình", "Chi", "Dũng", "Giang", "Hà", "Hải", "Hiếu", "Hoa", "Huy", "Khang", "Khoa", "Lan", "Linh", "Long", "Mai", "Minh", "Nam", "Ngân", "Nhi", "Phong", "Phúc", "Quân", "Quỳnh", "Sơn", "Tâm", "Thảo", "Trang", "Trung", "Tú", "Tuấn", "Uyên", "Vy", "Yến"];
const randomName = () => `${r.pick(LAST_NAMES)} ${r.pick(MIDDLE_NAMES)} ${r.pick(FIRST_NAMES)}`;

const clearMockData = async () => {
	const mockUsers = await User.find({ email: new RegExp(`@${MOCK_DOMAIN.replace(".", "\\.")}$`) }).select("_id");
	const ids = mockUsers.map((user) => user._id);
	const exams = await Exam.find({ createdBy: { $in: ids } }).select("_id");
	const examIds = exams.map((exam) => exam._id);

	await Promise.all([
		Result.deleteMany({ $or: [{ exam: { $in: examIds } }, { student: { $in: ids } }] }),
		ExamAttempt.deleteMany({ $or: [{ exam: { $in: examIds } }, { student: { $in: ids } }] }),
		Exam.deleteMany({ _id: { $in: examIds } }),
		Question.deleteMany({ createdBy: { $in: ids } }),
		Material.deleteMany({ uploadedBy: { $in: ids } }),
	]);
	await User.deleteMany({ _id: { $in: ids } });
	// Xóa từng file: thư mục có thể đang được mở trong terminal hoặc Explorer
	await fs.mkdir(LOCAL_DIR, { recursive: true });
	for (const file of await fs.readdir(LOCAL_DIR))
		await fs.rm(path.join(LOCAL_DIR, file), { force: true });
	return ids.length;
};

const createUsers = async () => {
	const password = await bcrypt.hash(MOCK_PASSWORD, 10);
	const base = (name, email, role, extra = {}) => ({
		_id: id(),
		name,
		email: `${email}@${MOCK_DOMAIN}`,
		password,
		role,
		...stamp(daysAgo(200, 300)),
		...extra,
	});

	const admin = base("Quản trị viên", "admin", "admin");
	const teachers = Array.from({ length: TEACHER_COUNT }, (_, i) =>
		base(`${r.pick(["Thầy", "Cô"])} ${randomName()}`, `giaovien${i + 1}`, "teacher"),
	);
	const students = Array.from({ length: STUDENT_COUNT }, (_, i) =>
		base(randomName(), `hocsinh${i + 1}`, "student"),
	);

	await User.insertMany([admin, ...teachers, ...students], { timestamps: false });
	// Lớp và năng lực chỉ dùng để mô phỏng kết quả, không lưu vào database
	const profiles = students.map((student, i) => ({
		_id: student._id,
		grade: GRADES[i % GRADES.length],
		ability: Math.min(0.97, Math.max(0.25, 0.3 + r.next() * 0.45 + r.next() * 0.2)),
	}));
	return { admin, teachers, profiles };
};

const createQuestions = async (teachers) => {
	const docs = buildQuestions().map((question) => ({
		_id: id(),
		...question,
		createdBy: r.pick(teachers)._id,
		...stamp(daysAgo(120, 200)),
	}));
	await Question.insertMany(docs, { timestamps: false });
	return docs;
};

const groupBy = (list, keyOf) => {
	const map = new Map();
	for (const item of list) {
		const key = keyOf(item);
		if (!map.has(key)) map.set(key, []);
		map.get(key).push(item);
	}
	return map;
};

const questionLines = (questions) =>
	questions.map(
		(q, i) =>
			`Câu ${i + 1}. ${q.content}  ${q.options.map((o) => `${o.label}. ${o.text}`).join("   ")}`,
	);

const answerLine = (questions) =>
	questions.map((q, i) => `${i + 1}.${q.correctAnswer}`).join("   ");

const exercisesSection = (questions) => [
	{ heading: "Bài tập trắc nghiệm", lines: questionLines(questions) },
	{ heading: "Đáp án", lines: [answerLine(questions)] },
];

const theoryToLines = (text) => text.split("\n").filter((line) => !line.startsWith("##") && line.trim()).map((line) => line.replace(/^- /, "• "));

const worked = (questions) =>
	questions
		.map((q, i) => {
			const answer = q.options.find((o) => o.label === q.correctAnswer).text;
			return `## Ví dụ ${i + 1}\n\n${q.content}\n\n- Đáp án: ${answer}\n- Lời giải: ${q.explanation}`;
		})
		.join("\n\n");

const createMaterials = async (teachers, questions) => {
	await fs.mkdir(LOCAL_DIR, { recursive: true });
	const byTopic = groupBy(questions, (q) => `${q.grade}|${q.topic}`);
	const docs = [];
	let fileIndex = 0;

	const fileMaterial = async (meta, pdf) => {
		fileIndex += 1;
		const fileName = `tai-lieu-${String(fileIndex).padStart(4, "0")}.pdf`;
		await writePdf(path.join(LOCAL_DIR, fileName), pdf);
		docs.push({
			...meta,
			type: "file",
			fileUrl: `${SERVER_URL}/uploads/mock-materials/${fileName}`,
			cloudinaryId: `${LOCAL_PREFIX}${fileName}`,
		});
	};

	const common = (grade, topic) => ({
		_id: id(),
		grade,
		topic,
		uploadedBy: r.pick(teachers)._id,
		...stamp(daysAgo(1, 180)),
	});

	for (const [key, list] of byTopic) {
		const [gradeText, topic] = key.split("|");
		const grade = Number(gradeText);
		const notes = theory[key];
		if (!notes) throw new Error(`Thiếu lý thuyết cho chuyên đề ${key}`);
		const subtitle = `Toán lớp ${grade} • Chuyên đề ${topic}`;

		const basic = take(list.filter((q) => q.difficulty !== "hard"), 12);
		const advanced = take(list.filter((q) => q.difficulty !== "easy"), 12);
		const examples = take(list.filter((q) => q.explanation), 5);

		docs.push({
			...common(grade, topic),
			type: "article",
			title: `Tóm tắt lý thuyết: ${topic} (Lớp ${grade})`,
			description: `Hệ thống kiến thức trọng tâm chuyên đề ${topic}.`,
			content: `# ${topic}\n\n${notes}`,
		});
		docs.push({
			...common(grade, topic),
			type: "article",
			title: `Ví dụ có lời giải: ${topic} (Lớp ${grade})`,
			description: `${examples.length} ví dụ minh họa có lời giải chi tiết.`,
			content: `# Ví dụ minh họa: ${topic}\n\n${worked(examples)}`,
		});
		await fileMaterial(
			{
				...common(grade, topic),
				title: `Công thức cần nhớ: ${topic} (Lớp ${grade})`,
				description: "Bản PDF một trang để in và ôn tập nhanh.",
			},
			{
				title: `Công thức cần nhớ: ${topic}`,
				subtitle,
				sections: [{ heading: "Kiến thức trọng tâm", lines: theoryToLines(notes) }],
			},
		);
		await fileMaterial(
			{
				...common(grade, topic),
				title: `Phiếu bài tập cơ bản: ${topic} (Lớp ${grade})`,
				description: `${basic.length} câu trắc nghiệm mức nhận biết, thông hiểu kèm đáp án.`,
			},
			{ title: `Phiếu bài tập cơ bản: ${topic}`, subtitle, sections: exercisesSection(basic) },
		);
		await fileMaterial(
			{
				...common(grade, topic),
				title: `Phiếu bài tập nâng cao: ${topic} (Lớp ${grade})`,
				description: `${advanced.length} câu trắc nghiệm mức thông hiểu, vận dụng kèm đáp án.`,
			},
			{ title: `Phiếu bài tập nâng cao: ${topic}`, subtitle, sections: exercisesSection(advanced) },
		);
	}

	const byGrade = groupBy(questions, (q) => q.grade);
	for (const [grade, list] of byGrade) {
		const topics = [...new Set(list.map((q) => q.topic))];
		const half = Math.ceil(topics.length / 2);
		const periods = [
			["Đề cương ôn tập giữa học kỳ I", topics.slice(0, Math.ceil(half / 2))],
			["Đề cương ôn tập cuối học kỳ I", topics.slice(0, half)],
			["Đề cương ôn tập giữa học kỳ II", topics.slice(half, half + Math.ceil(half / 2))],
			["Đề cương ôn tập cuối học kỳ II", topics.slice(half)],
		];
		for (const [title, scope] of periods) {
			const scoped = take(list.filter((q) => scope.includes(q.topic)), 30);
			await fileMaterial(
				{
					...common(grade, "Ôn tập tổng hợp"),
					title: `${title} - Toán ${grade}`,
					description: `Phạm vi: ${scope.join(", ")}.`,
				},
				{
					title: `${title} - Toán ${grade}`,
					subtitle: `Phạm vi: ${scope.join(", ")}`,
					sections: [
						...scope.map((topic) => ({
							heading: topic,
							lines: theoryToLines(theory[`${grade}|${topic}`]),
						})),
						...exercisesSection(scoped),
					],
				},
			);
		}
	}

	await Material.insertMany(docs, { timestamps: false });
	return docs;
};

const makeExam = (teachers, { title, description, grade, duration, questions }) => ({
	_id: id(),
	title,
	description,
	grade,
	duration,
	questions: questions.map((q) => q._id),
	maxAttempts: r.pick([0, 0, 0, 0, 1, 2, 3]),
	isActive: r.next() > 0.12,
	createdBy: r.pick(teachers)._id,
	...stamp(daysAgo(30, 120)),
});

const createExams = async (teachers, questions) => {
	const docs = [];
	const add = (config) => docs.push(makeExam(teachers, config));

	for (const [grade, list] of groupBy(questions, (q) => q.grade)) {
		const byTopic = groupBy(list, (q) => q.topic);
		const topics = [...byTopic.keys()];
		const half = Math.ceil(topics.length / 2);
		const first = list.filter((q) => topics.slice(0, half).includes(q.topic));
		const second = list.filter((q) => topics.slice(half).includes(q.topic));
		const hard = list.filter((q) => q.difficulty === "hard");
		const easy = list.filter((q) => q.difficulty === "easy");

		for (const [topic, items] of byTopic)
			add({
				title: `Kiểm tra 15 phút: ${topic} (Lớp ${grade})`,
				description: `Đánh giá nhanh chuyên đề ${topic}.`,
				grade,
				duration: 15,
				questions: take(items, 10),
			});

		[["I", first], ["II", second]].forEach(([term, pool]) => {
			add({ title: `Kiểm tra 45 phút học kỳ ${term} - Toán ${grade}`, description: "Đề kiểm tra một tiết.", grade, duration: 45, questions: take(pool, 25) });
			add({ title: `Đề thi giữa học kỳ ${term} - Toán ${grade}`, description: "Bám sát cấu trúc đề giữa kỳ.", grade, duration: 60, questions: take(pool, 30) });
			add({ title: `Đề thi cuối học kỳ ${term} - Toán ${grade}`, description: "Bám sát cấu trúc đề cuối kỳ.", grade, duration: 90, questions: take(pool, 40) });
		});
		add({ title: `Ôn luyện nhanh - Toán ${grade}`, description: "Các câu nhận biết để khởi động.", grade, duration: 10, questions: take(easy, 10) });
		add({ title: `Đề nâng cao - Toán ${grade}`, description: "Dành cho học sinh khá giỏi.", grade, duration: 60, questions: take(hard, 20) });
	}

	await Exam.insertMany(docs, { timestamps: false });
	return docs;
};

const LEVEL_FACTOR = { easy: 1.15, medium: 0.95, hard: 0.7 };

const simulateAttempt = (profile, exam, questionById) => {
	const answers = [];
	let correctCount = 0;
	for (const questionId of exam.questions) {
		if (r.next() < 0.05) continue; // Bỏ trống
		const question = questionById.get(String(questionId));
		const correct = r.next() < Math.min(0.98, profile.ability * LEVEL_FACTOR[question.difficulty]);
		const selectedOption = correct
			? question.correctAnswer
			: r.pick(["A", "B", "C", "D"].filter((l) => l !== question.correctAnswer));
		if (correct) correctCount += 1;
		answers.push({ questionId, selectedOption });
	}
	const elapsedDays = Math.max(1, Math.floor((now - exam.createdAt.getTime()) / DAY));
	const date = new Date(exam.createdAt.getTime() + r.next() * (elapsedDays - 0.5) * DAY);
	return {
		_id: id(),
		student: profile._id,
		exam: exam._id,
		answers,
		score: parseFloat(((correctCount / exam.questions.length) * 10).toFixed(2)),
		correctCount,
		totalQuestions: exam.questions.length,
		timeTaken: r.int(Math.floor(exam.duration * 24), exam.duration * 60),
		...stamp(date),
	};
};

const createResults = async (profiles, exams, questions) => {
	const questionById = new Map(questions.map((q) => [String(q._id), q]));
	const examsByGrade = groupBy(exams, (exam) => exam.grade);
	const docs = [];

	for (const profile of profiles) {
		for (const exam of take(examsByGrade.get(profile.grade), r.int(8, 20))) {
			const limit = exam.maxAttempts || 3;
			const attempts = Math.min(limit, r.chance(0.25) ? 2 : 1);
			for (let i = 0; i < attempts; i++) docs.push(simulateAttempt(profile, exam, questionById));
		}
	}

	for (let i = 0; i < docs.length; i += 1000)
		await Result.insertMany(docs.slice(i, i + 1000), { timestamps: false });
	return docs;
};

const main = async () => {
	if (process.env.NODE_ENV === "production")
		throw new Error("Không chạy seed trên môi trường production");
	if (!SERVER_URL) throw new Error("Thiếu biến môi trường SERVER_URL");

	await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
	console.log(`Database: ${mongoose.connection.db.databaseName}`);

	const removed = await clearMockData();
	console.log(`Đã xóa dữ liệu mẫu cũ (${removed} tài khoản mẫu)`);
	if (process.argv.includes("--clear")) return;

	const { teachers, profiles } = await createUsers();
	const questions = await createQuestions(teachers);
	console.log(`Câu hỏi: ${questions.length}`);
	const materials = await createMaterials(teachers, questions);
	console.log(`Tài liệu: ${materials.length} (${materials.filter((m) => m.type === "file").length} PDF)`);
	const exams = await createExams(teachers, questions);
	console.log(`Đề thi: ${exams.length}`);
	const results = await createResults(profiles, exams, questions);
	console.log(`Kết quả bài làm: ${results.length}`);

	console.log(`\nTài khoản mẫu (mật khẩu ${MOCK_PASSWORD}):`);
	console.log(`  Admin:     admin@${MOCK_DOMAIN}`);
	console.log(`  Giáo viên: giaovien1..${TEACHER_COUNT}@${MOCK_DOMAIN}`);
	console.log(`  Học sinh:  hocsinh1..${STUDENT_COUNT}@${MOCK_DOMAIN}`);
};

main()
	.catch((error) => {
		console.error(error);
		process.exitCode = 1;
	})
	.finally(() => mongoose.disconnect());
