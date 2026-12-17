const Tower = require("../models/Tower");
const TowerProgress = require("../models/TowerProgress");
const { HttpError } = require("../utils/http");

const choices = (correct, wrong) => [
	{ label: "A", text: wrong[0] },
	{ label: "B", text: correct },
	{ label: "C", text: wrong[1] },
	{ label: "D", text: wrong[2] },
];

const sampleFloors = [
	{
		title: "Bước khởi hành",
		description: "Làm nóng với một phép tính nhanh.",
		behavior: "quiz",
		quizMode: "questions",
		passingPercent: 70,
		questions: [
			{
				content: "2 + 3 bằng bao nhiêu?",
				options: choices("5", ["4", "6", "7"]),
				correctAnswer: "B",
			},
		],
	},
	{
		title: "Tầng tư duy",
		description: "Một câu hỏi ngắn để giữ nhịp chinh phục.",
		behavior: "quiz",
		quizMode: "questions",
		passingPercent: 70,
		questions: [
			{
				content: "Hình chữ nhật dài 4 cm, rộng 3 cm có diện tích bao nhiêu?",
				options: choices("12 cm²", ["7 cm²", "14 cm²", "24 cm²"]),
				correctAnswer: "B",
			},
		],
	},
	{
		title: "Bậc bứt phá",
		description: "Sẵn sàng cho bước tiếp theo?",
		behavior: "quiz",
		quizMode: "questions",
		passingPercent: 70,
		questions: [
			{
				content: "-2 + 5 bằng bao nhiêu?",
				options: choices("3", ["-7", "-3", "7"]),
				correctAnswer: "B",
			},
		],
	},
	{
		title: "Chạm đỉnh",
		description: "Câu cuối cùng của tháp trải nghiệm.",
		behavior: "quiz",
		quizMode: "questions",
		passingPercent: 70,
		questions: [
			{
				content: "2³ bằng bao nhiêu?",
				options: choices("8", ["6", "9", "12"]),
				correctAnswer: "B",
			},
		],
	},
];

const DEFAULT_TOWERS = [
	{ defaultKey: "grade-7", title: "Chinh phục Toán 7", groupType: "grade", grade: 7, description: "Vững nền tảng, tự tin qua từng nấc thang." },
	{ defaultKey: "grade-8", title: "Bứt phá Toán 8", groupType: "grade", grade: 8, description: "Rèn tư duy và mở khóa những thử thách mới." },
	{ defaultKey: "grade-9", title: "Tăng tốc Toán 9", groupType: "grade", grade: 9, description: "Từng bước tiến gần mục tiêu vào lớp 10." },
	{ defaultKey: "grade-10", title: "Khám phá Toán 10", groupType: "grade", grade: 10, description: "Khám phá kiến thức mới theo lộ trình." },
	{ defaultKey: "grade-12", title: "Về đích Toán 12", groupType: "grade", grade: 12, description: "Ôn luyện tập trung, chinh phục kỳ thi." },
	{ defaultKey: "vsat", title: "Tháp thử thách VSAT", groupType: "vsat", grade: null, description: "Thử sức với các dạng bài tư duy tổng hợp." },
].map((tower) => ({ ...tower, floors: sampleFloors }));

const ensureDefaultTowers = async () => {
	if (await Tower.exists()) return;
	try {
		await Tower.insertMany(DEFAULT_TOWERS, { ordered: false });
	} catch (error) {
		if (error.code !== 11000 && !error.writeErrors?.every((item) => item.code === 11000))
			throw error;
	}
};

const isAdmin = (user) => user?.role === "admin";

const assertTowerAccess = (tower, user) => {
	if (isAdmin(user) || !["student", "vsat"].includes(user?.role)) return;
	if (tower.groupType === "vsat") {
		if (user.role !== "vsat") throw new HttpError(403, "Tháp này dành riêng cho tài khoản VSAT");
		return;
	}
	const scopedGrade = user.role === "vsat" ? 12 : user.grade;
	if (scopedGrade == null)
		throw new HttpError(403, "Tài khoản của bạn chưa được admin gán khối lớp nên chưa thể mở tháp này.");
	if (Number(tower.grade) !== Number(scopedGrade))
		throw new HttpError(403, `Tháp này dành cho lớp ${tower.grade}; tài khoản của bạn thuộc lớp ${scopedGrade}.`);
};

const publicFloor = (floor, index, stats = []) => {
	const stat = stats.find((item) => item.floorIndex === index);
	const safe = floor.toObject ? floor.toObject() : { ...floor };
	if (safe.questions) {
		safe.questions = safe.questions.map(({ correctAnswer, explanation, ...question }) => question);
	}
	if (safe.answerKey) safe.answerKey = safe.answerKey.map(({ number }) => ({ number }));
	safe.questionCount = safe.quizMode === "pdf" ? safe.answerKey?.length ?? 0 : safe.questions?.length ?? 0;
	safe.progress = stat
		? { attempts: stat.attempts, bestScore: stat.bestScore, passed: stat.passed }
		: { attempts: 0, bestScore: 0, passed: false };
	return safe;
};

const assertCanOpenFloor = (tower, progress, floorIndex) => {
	if (!Number.isInteger(floorIndex) || floorIndex < 0 || floorIndex >= tower.floors.length)
		throw new HttpError(404, "Không tìm thấy tầng trong tháp");
	const stats = progress?.floorStats || [];
	const nextFloor = stats.filter((item) => item.passed).length;
	if (floorIndex > nextFloor)
		throw new HttpError(403, "Hãy hoàn thành tầng trước để mở khóa tầng này");
	return floorIndex < nextFloor;
};

const getProgress = (towerId, userId) =>
	TowerProgress.findOne({ tower: towerId, student: userId });

exports.getTowers = async (req, res) => {
	await ensureDefaultTowers();
	const filter = {};
	if (req.user.role === "vsat") {
		filter.$or = [{ groupType: "grade", grade: 12 }, { groupType: "vsat" }];
	} else if (req.user.role === "student") {
		filter.groupType = "grade";
		filter.grade = req.user.grade ?? -1;
	} else if (req.query.group === "vsat") filter.groupType = "vsat";
	else if (req.query.group === "grade") filter.groupType = "grade";
	if (!["student", "vsat"].includes(req.user.role) && req.query.grade && req.query.grade !== "all") {
		filter.groupType = "grade";
		filter.grade = Number(req.query.grade);
	}
	const towers = await Tower.find(filter).sort({ groupType: 1, grade: 1, createdAt: 1 }).lean();
	const rows = await TowerProgress.find({ student: req.user._id, tower: { $in: towers.map((tower) => tower._id) } }).lean();
	const progressByTower = new Map(rows.map((row) => [String(row.tower), row]));
	res.json(towers.map((tower) => {
		const progress = progressByTower.get(String(tower._id));
		const passedFloors = progress?.floorStats.filter((item) => item.passed).length || 0;
		return {
			_id: tower._id,
			title: tower.title,
			description: tower.description,
			groupType: tower.groupType,
			grade: tower.grade,
			floorCount: tower.floors.length,
			passedFloors,
			progressPercent: tower.floors.length ? Math.round((passedFloors / tower.floors.length) * 100) : 0,
		};
	}));
};

exports.getManageTowers = async (_req, res) => {
	await ensureDefaultTowers();
	const towers = await Tower.find().sort({ groupType: 1, grade: 1, createdAt: 1 }).lean();
	res.json(towers);
};

exports.getTowerById = async (req, res) => {
	const tower = await Tower.findById(req.params.id);
	if (!tower) throw new HttpError(404, "Không tìm thấy tháp lộ trình");
	if (isAdmin(req.user)) return res.json(tower);
	assertTowerAccess(tower, req.user);
	const progress = await getProgress(tower._id, req.user._id);
	const passedFloors = progress?.floorStats.filter((item) => item.passed).length || 0;
	res.json({
		_id: tower._id,
		title: tower.title,
		description: tower.description,
		groupType: tower.groupType,
		grade: tower.grade,
		floors: tower.floors.map((floor, index) => publicFloor(floor, index, progress?.floorStats)),
		passedFloors,
		progressPercent: tower.floors.length ? Math.round((passedFloors / tower.floors.length) * 100) : 0,
	});
};

const normalizeFloor = (floor) => {
	if (!floor || !["theory", "quiz"].includes(floor.behavior))
		throw new HttpError(400, "Mỗi tầng cần có hành vi hợp lệ");
	const result = {
		title: String(floor.title || "").trim(),
		description: String(floor.description || "").trim(),
		behavior: floor.behavior,
	};
	if (!result.title) throw new HttpError(400, "Vui lòng đặt tên cho từng tầng");
	if (floor.behavior === "theory") {
		if (!floor.theoryPdfUrl) throw new HttpError(400, `Tầng “${result.title}” cần có file PDF lý thuyết`);
		result.theoryPdfUrl = String(floor.theoryPdfUrl);
		result.theoryPdfId = String(floor.theoryPdfId || "");
		return result;
	}
	result.quizMode = floor.quizMode === "pdf" ? "pdf" : "questions";
	const passingPercent = Number(floor.passingPercent ?? 70);
	if (!Number.isFinite(passingPercent) || passingPercent < 0 || passingPercent > 100)
		throw new HttpError(400, "Điểm tối thiểu phải nằm trong khoảng 0–100%");
	result.passingPercent = passingPercent;
	if (result.quizMode === "pdf") {
		if (!floor.quizPdfUrl) throw new HttpError(400, `Tầng “${result.title}” cần có file đề PDF`);
		const answerKey = Array.isArray(floor.answerKey) ? floor.answerKey : [];
		const numbers = answerKey.map((item) => Number(item?.number));
		if (!answerKey.length || answerKey.some((item, index) => !item || !Number.isInteger(numbers[index]) || numbers[index] < 1 || !["A", "B", "C", "D"].includes(item.correctAnswer)) || new Set(numbers).size !== numbers.length)
			throw new HttpError(400, `Vui lòng nhập đáp án A–D cho từng câu ở tầng “${result.title}”`);
		result.quizPdfUrl = String(floor.quizPdfUrl);
		result.quizPdfId = String(floor.quizPdfId || "");
		result.answerKey = answerKey.map((item) => ({ number: Number(item.number), correctAnswer: item.correctAnswer }));
	} else {
		const questions = Array.isArray(floor.questions) ? floor.questions : [];
		if (!questions.length) throw new HttpError(400, `Tầng “${result.title}” cần ít nhất một câu hỏi`);
		result.questions = questions.map((question) => {
			const options = Array.isArray(question?.options) ? question.options : [];
			if (typeof question?.content !== "string" || !question.content.trim() || options.length !== 4 || options.some((option) => !option || typeof option.text !== "string" || !option.text.trim()) || !["A", "B", "C", "D"].includes(question.correctAnswer))
				throw new HttpError(400, `Hãy hoàn thiện nội dung, bốn lựa chọn và đáp án của câu hỏi ở tầng “${result.title}”`);
			return {
				content: question.content.trim(),
				options: ["A", "B", "C", "D"].map((label) => ({ label, text: options.find((option) => option.label === label)?.text?.trim() || "" })),
				correctAnswer: question.correctAnswer,
				explanation: String(question.explanation || ""),
			};
		});
	}
	return result;
};

const normalizeTower = (data) => {
	const groupType = data.groupType === "vsat" ? "vsat" : "grade";
	const title = String(data.title || "").trim();
	const floors = Array.isArray(data.floors) ? data.floors.map(normalizeFloor) : [];
	if (!title) throw new HttpError(400, "Vui lòng nhập tên tháp");
	if (!floors.length) throw new HttpError(400, "Tháp cần có ít nhất một tầng");
	const grade = groupType === "grade" ? Number(data.grade) : null;
	if (groupType === "grade" && (!Number.isInteger(grade) || grade < 6 || grade > 12))
		throw new HttpError(400, "Vui lòng chọn khối lớp từ 6 đến 12");
	return { title, description: String(data.description || "").trim(), groupType, grade, floors };
};

exports.createTower = async (req, res) => {
	const tower = await Tower.create({ ...normalizeTower(req.body), createdBy: req.user._id });
	res.status(201).json(tower);
};

exports.updateTower = async (req, res) => {
	const tower = await Tower.findById(req.params.id);
	if (!tower) throw new HttpError(404, "Không tìm thấy tháp lộ trình");
	const normalized = normalizeTower(req.body);
	const describeFloor = (floor) => ({
		behavior: floor.behavior,
		theoryPdfUrl: floor.theoryPdfUrl,
		quizMode: floor.quizMode,
		quizPdfUrl: floor.quizPdfUrl,
		passingPercent: floor.passingPercent,
		questions: floor.questions?.map(({ content, options, correctAnswer, explanation }) => ({ content, options: options?.map(({ label, text }) => ({ label, text })), correctAnswer, explanation })),
		answerKey: floor.answerKey?.map(({ number, correctAnswer }) => ({ number, correctAnswer })),
	});
	const previousFloors = JSON.stringify(tower.floors.map((floor) => describeFloor(floor.toObject())));
	const nextFloors = JSON.stringify(normalized.floors.map(describeFloor));
	tower.set(normalized);
	await tower.save();
	if (previousFloors !== nextFloors) await TowerProgress.deleteMany({ tower: tower._id });
	res.json(tower);
};

exports.deleteTower = async (req, res) => {
	const tower = await Tower.findByIdAndDelete(req.params.id);
	if (!tower) throw new HttpError(404, "Không tìm thấy tháp lộ trình");
	await TowerProgress.deleteMany({ tower: tower._id });
	res.json({ message: "Đã xóa tháp lộ trình" });
};

exports.markTheoryPassed = async (req, res) => {
	const floorIndex = Number(req.params.floorIndex);
	const tower = await Tower.findById(req.params.id);
	if (!tower) throw new HttpError(404, "Không tìm thấy tháp lộ trình");
	assertTowerAccess(tower, req.user);
	const progress = await getProgress(tower._id, req.user._id);
	const alreadyPassed = assertCanOpenFloor(tower, progress, floorIndex);
	if (alreadyPassed) return res.json({ passed: true, passedFloors: progress.floorStats.filter((item) => item.passed).length });
	if (tower.floors[floorIndex].behavior !== "theory") throw new HttpError(400, "Tầng này yêu cầu hoàn thành bài trắc nghiệm");
	const saved = progress || new TowerProgress({ tower: tower._id, student: req.user._id });
	let stat = saved.floorStats.find((item) => item.floorIndex === floorIndex);
	if (!stat) { saved.floorStats.push({ floorIndex, attempts: 0, bestScore: 100, passed: true, passedAt: new Date() }); }
	else { stat.passed = true; stat.bestScore = 100; stat.passedAt = new Date(); }
	await saved.save();
	res.json({ passed: true, passedFloors: saved.floorStats.filter((item) => item.passed).length });
};

exports.submitTowerQuiz = async (req, res) => {
	const floorIndex = Number(req.params.floorIndex);
	const tower = await Tower.findById(req.params.id);
	if (!tower) throw new HttpError(404, "Không tìm thấy tháp lộ trình");
	assertTowerAccess(tower, req.user);
	const progress = await getProgress(tower._id, req.user._id);
	const alreadyPassed = assertCanOpenFloor(tower, progress, floorIndex);
	if (alreadyPassed) throw new HttpError(409, "Bạn đã vượt qua tầng này rồi");
	const floor = tower.floors[floorIndex];
	if (floor.behavior !== "quiz") throw new HttpError(400, "Tầng này không có bài kiểm tra");
	const submittedAnswers = Array.isArray(req.body.answers) ? req.body.answers : [];
	const answerMap = new Map(submittedAnswers.filter(Boolean).map((item) => [String(item.number ?? item.questionId), String(item.answer || "").toUpperCase()]));
	let total;
	let correct;
	if (floor.quizMode === "pdf") {
		total = floor.answerKey.length;
		if (floor.answerKey.some((item) => !["A", "B", "C", "D"].includes(answerMap.get(String(item.number)))))
			throw new HttpError(400, "Vui lòng trả lời tất cả câu hỏi trước khi nộp");
		correct = floor.answerKey.filter((item) => answerMap.get(String(item.number)) === item.correctAnswer).length;
	} else {
		total = floor.questions.length;
		if (floor.questions.some((item) => !["A", "B", "C", "D"].includes(answerMap.get(String(item._id)))))
			throw new HttpError(400, "Vui lòng trả lời tất cả câu hỏi trước khi nộp");
		correct = floor.questions.filter((item) => answerMap.get(String(item._id)) === item.correctAnswer).length;
	}
	if (!total) throw new HttpError(400, "Bài kiểm tra chưa có câu hỏi");
	const rawScore = (correct / total) * 100;
	const score = Math.round(rawScore);
	const passed = rawScore >= floor.passingPercent;
	const saved = progress || new TowerProgress({ tower: tower._id, student: req.user._id });
	let stat = saved.floorStats.find((item) => item.floorIndex === floorIndex);
	if (!stat) {
		saved.floorStats.push({ floorIndex, attempts: 1, bestScore: score, passed, passedAt: passed ? new Date() : null });
	} else {
		stat.attempts += 1;
		stat.bestScore = Math.max(stat.bestScore, score);
		if (passed) { stat.passed = true; stat.passedAt = stat.passedAt || new Date(); }
	}
	await saved.save();
	res.json({ score, correct, total, passingPercent: floor.passingPercent, passed, passedFloors: saved.floorStats.filter((item) => item.passed).length });
};

exports.uploadTowerPdf = async (req, res) => {
	if (!req.file) throw new HttpError(400, "Vui lòng chọn file PDF");
	res.status(201).json({ fileUrl: req.file.path, fileId: req.file.filename });
};

exports.discardInvalidTowerPdf = async (req, res, next) => {
	if (!req.file) return next();
	const name = String(req.file.originalname || "").toLowerCase();
	if (name.endsWith(".pdf")) return next();
	const { removeStoredFile } = require("../utils/materialStorage");
	await removeStoredFile({ cloudinaryId: req.file.filename, fileUrl: req.file.path });
	next(new HttpError(400, "Chỉ chấp nhận file PDF"));
};
