const { body, check, param, query } = require("express-validator");
const {
	GRADES,
	MCQ_OPTIONS,
	MIN_EMAIL_SEARCH_LENGTH,
	MAX_BULK_PASSWORD_RESET,
} = require("../constants");

const gradeOptions = { min: 1, max: 12 };
const QUESTION_TYPES = ["mcq", "tf", "short", "matching"];
const TF_KEYS = ["a", "b", "c", "d"];

const normalizeEmail = (value) => String(value).trim().toLowerCase();

const passwordRule = (field, message) =>
	body(field, message).isString().isLength({ min: 6, max: 72 });

const isQuestionIdOrManual = (value) => {
	if (typeof value !== "string") return false;
	const trimmed = value.trim();
	return (
		/^[a-f\d]{24}$/i.test(trimmed) || /^(manual|custom)-[\w-]+$/i.test(trimmed)
	);
};

const isValidQuestionImage = (value) => {
	if (value === undefined || value === null || value === "") return true;
	if (typeof value !== "string") return false;
	const trimmed = value.trim();
	if (!trimmed) return true;
	return (
		/^data:image\/(png|jpeg|jpg|gif|webp|bmp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(
			trimmed,
		) || /^https?:\/\/\S+$/i.test(trimmed)
	);
};

const resolveQuestionType = (req) => {
	const raw = req?.body?.type;
	if (!raw) return "mcq";
	return QUESTION_TYPES.includes(raw) ? raw : "mcq";
};

const parseQuestionConfigsValue = (value) => {
	if (value === undefined || value === null || value === "") return [];
	if (Array.isArray(value)) return value;
	if (typeof value === "string") {
		const parsed = JSON.parse(value);
		if (!Array.isArray(parsed)) throw new Error("questionConfigs phải là mảng");
		return parsed;
	}
	throw new Error("questionConfigs không hợp lệ");
};

const validateQuestionConfigs = (value) => {
	const configs = parseQuestionConfigsValue(value);
	const seen = new Set();
	for (const cfg of configs) {
		if (!cfg || typeof cfg !== "object") return false;
		const qId = String(cfg.questionId || "").trim();
		if (!isQuestionIdOrManual(qId)) return false;
		if (seen.has(qId)) return false;
		seen.add(qId);
		const pts = Number(cfg.points);
		if (!Number.isFinite(pts) || pts < 0 || pts > 100) return false;
	}
	return true;
};

exports.idParam = (name = "id") => [
	param(name, "Mã định danh không hợp lệ").isMongoId(),
];

exports.authRules = [
	body("name", "Tên không được để trống")
		.isString()
		.trim()
		.isLength({ min: 1, max: 100 }),
	body("email", "Email không hợp lệ")
		.isEmail()
		.bail()
		.customSanitizer(normalizeEmail),
	passwordRule("password", "Mật khẩu phải từ 6 đến 72 ký tự"),
];

exports.loginRules = [
	body("email", "Email không hợp lệ")
		.isEmail()
		.bail()
		.customSanitizer(normalizeEmail),
	body("password", "Vui lòng nhập mật khẩu").isString().notEmpty(),
];

exports.profileRules = [
	body("name", "Tên không được để trống")
		.isString()
		.trim()
		.isLength({ min: 1, max: 100 }),
];

exports.passwordRules = [
	body("currentPassword", "Vui lòng nhập mật khẩu hiện tại")
		.isString()
		.notEmpty(),
	passwordRule("newPassword", "Mật khẩu mới phải từ 6 đến 72 ký tự"),
];

exports.adminEmailSuggestionsRules = [
	query("search", `Nhập ít nhất ${MIN_EMAIL_SEARCH_LENGTH} ký tự để tìm email`)
		.isString()
		.trim()
		.isLength({ min: MIN_EMAIL_SEARCH_LENGTH, max: 254 }),
];

exports.adminUserIdsRules = [
	body("userIds", `Chọn từ 1 đến ${MAX_BULK_PASSWORD_RESET} tài khoản`)
		.isArray({ min: 1, max: MAX_BULK_PASSWORD_RESET })
		.bail()
		.custom((ids) => ids.every((id) => typeof id === "string"))
		.withMessage("Danh sách tài khoản không hợp lệ")
		.custom((ids) => new Set(ids).size === ids.length)
		.withMessage("Không thể chọn trùng một tài khoản"),
	body("userIds.*", "Mã tài khoản không hợp lệ").isMongoId(),
];

exports.adminBulkResetPasswordRules = [
	...exports.adminUserIdsRules,
	passwordRule("newPassword", "Mật khẩu mới phải từ 6 đến 72 ký tự"),
];

exports.adminGradeRules = [
	body("grade", "Khối lớp phải thuộc lớp 6 đến lớp 12 hoặc để trống")
		.custom((value) => value === null || GRADES.includes(value)),
];

exports.questionRules = [
	body("type", "Dạng câu hỏi không hợp lệ")
		.optional({ values: "falsy" })
		.isIn(QUESTION_TYPES),
	body("content", "Nội dung câu hỏi không được để trống")
		.isString()
		.trim()
		.notEmpty(),
	body("image", "Hình ảnh kèm theo không hợp lệ")
		.optional({ nullable: true })
		.custom(isValidQuestionImage),

	// --- Trắc nghiệm 4 đáp án (mcq) ---
	body("options", "Phải có đúng 4 đáp án")
		.if((_, { req }) => resolveQuestionType(req) === "mcq")
		.isArray({ min: 4, max: 4 })
		.bail()
		.custom((options) =>
			options.every((option, i) => option?.label === MCQ_OPTIONS[i]),
		)
		.withMessage("Nhãn đáp án phải lần lượt là A, B, C, D"),
	body("options.*.text", "Nội dung đáp án không được để trống")
		.if((_, { req }) => resolveQuestionType(req) === "mcq")
		.isString()
		.trim()
		.notEmpty(),
	body("correctAnswer", "Đáp án đúng phải là A, B, C hoặc D")
		.if((_, { req }) => resolveQuestionType(req) === "mcq")
		.isIn(MCQ_OPTIONS),

	// --- Đúng / Sai 4 ý a, b, c, d (tf) ---
	body("statements", "Câu Đúng / Sai phải có đủ 4 ý a, b, c, d")
		.if((_, { req }) => resolveQuestionType(req) === "tf")
		.isArray({ min: 4, max: 4 })
		.bail()
		.custom((statements) =>
			statements.every((stmt, i) => stmt?.key === TF_KEYS[i]),
		)
		.withMessage("Nhãn ý Đúng / Sai phải lần lượt là a, b, c, d"),
	body("statements.*.text", "Nội dung từng ý Đúng / Sai không được để trống")
		.if((_, { req }) => resolveQuestionType(req) === "tf")
		.isString()
		.trim()
		.notEmpty(),
	body("statements.*.answer", "Đáp án từng ý chỉ được là Đúng hoặc Sai")
		.if((_, { req }) => resolveQuestionType(req) === "tf")
		.custom((val) => ["true", "false", true, false].includes(val)),

	// --- Trả lời ngắn 4 ô ký tự (short) ---
	body("shortAnswer", "Đáp án trả lời ngắn cần từ 1 đến 4 ký tự")
		.if((_, { req }) => resolveQuestionType(req) === "short")
		.custom((val) => {
			const raw = Array.isArray(val) ? val.join("") : String(val ?? "");
			const cleaned = raw.replace(/\s+/g, "");
			return cleaned.length >= 1 && cleaned.length <= 4;
		}),

	// --- Ghép cột VSAT (matching) ---
	body("matching.leftItems", "Cột 1 (số) cần ít nhất 2 dòng")
		.if((_, { req }) => resolveQuestionType(req) === "matching")
		.isArray({ min: 2 }),
	body("matching.leftItems.*.text", "Nội dung cột 1 không được để trống")
		.if((_, { req }) => resolveQuestionType(req) === "matching")
		.isString()
		.trim()
		.notEmpty(),
	body("matching.rightItems", "Cột 2 (chữ) cần ít nhất 2 dòng")
		.if((_, { req }) => resolveQuestionType(req) === "matching")
		.isArray({ min: 2 }),
	body("matching.rightItems.*.text", "Nội dung cột 2 không được để trống")
		.if((_, { req }) => resolveQuestionType(req) === "matching")
		.isString()
		.trim()
		.notEmpty(),
	body("matching.pairs", "Cần ghép đủ đáp án chữ cái cho từng dòng cột số")
		.if((_, { req }) => resolveQuestionType(req) === "matching")
		.custom((pairs, { req }) => {
			if (!pairs || typeof pairs !== "object" || Array.isArray(pairs)) {
				return false;
			}
			const leftItems = req.body.matching?.leftItems || [];
			const rightKeys = new Set(
				(req.body.matching?.rightItems || []).map((r) =>
					String(r?.key ?? "").trim().toUpperCase(),
				),
			);
			return leftItems.every((left) => {
				const chosen = String(pairs[left.key] ?? "")
					.trim()
					.toUpperCase();
				return chosen !== "" && rightKeys.has(chosen);
			});
		}),

	body("grade", "Khối lớp phải từ 1 đến 12").isInt(gradeOptions).toInt(),
	body("topic", "Chuyên đề phải là văn bản").optional().isString().trim(),
	body("chapter", "Chương phải là văn bản tối đa 120 ký tự").optional().isString().trim().isLength({ max: 120 }),
	body("difficulty", "Độ khó không hợp lệ").optional().isIn(["easy", "medium", "hard"]),
	body("explanation", "Lời giải phải là văn bản").optional().isString(),
];

const examFieldRules = [
	body("examCode", "Mã đề phải là văn bản tối đa 16 ký tự")
		.optional().isString().bail().trim().isLength({ max: 16 }),
	check("title", "Tên đề thi không được để trống")
		.isString()
		.trim()
		.notEmpty(),
	check("description", "Mô tả phải là văn bản").optional().isString(),
	check("grade", "Khối lớp phải từ 1 đến 12").isInt(gradeOptions).toInt(),
	check("category", "Thể loại đề không hợp lệ").optional().isIn(["", "gk1", "ck1", "gk2", "ck2", "chapter", "topic", "vsat"]),
	check("duration", "Thời gian thi phải từ 1 đến 300 phút")
		.isInt({ min: 1, max: 300 })
		.toInt(),
	check("maxAttempts", "Số lượt làm bài phải từ 0 trở lên")
		.optional({ values: "falsy" })
		.isInt({ min: 0, max: 100 })
		.toInt(),
	check("questions.*", "Mã câu hỏi không hợp lệ")
		.optional()
		.custom(isQuestionIdOrManual),
	check("questionConfigs", "Cấu hình điểm từng câu không hợp lệ")
		.optional({ nullable: true })
		.custom(validateQuestionConfigs),
];

exports.examCreateRules = [
	...examFieldRules,
	check("questions")
		.if((value, { req }) => req.body.examType !== "pdf")
		.isArray()
		.withMessage("Danh sách câu hỏi không hợp lệ"),
];

exports.examUpdateRules = [
	...examFieldRules,
	check("questions", "Danh sách câu hỏi không hợp lệ")
		.optional()
		.isArray(),
	check("answerKey", "Bảng đáp án không hợp lệ").optional(),
];

exports.submitRules = [
	body("examId", "Mã đề thi không hợp lệ").isMongoId(),
	body("attemptId", "Mã lượt thi không hợp lệ").optional().isMongoId(),
	body("startedAt", "Thời điểm bắt đầu không hợp lệ").optional().isISO8601(),
	body("answers", "Dữ liệu bài làm không hợp lệ").isArray(),
];

exports.examTabSwitchRules = [
	body("attemptId", "Mã lượt thi không hợp lệ").isMongoId(),
	body("startedAt", "Thời điểm bắt đầu không hợp lệ").isISO8601(),
	body("eventId", "Mã sự kiện chuyển tab không hợp lệ").isString().matches(/^[a-zA-Z0-9-]{1,80}$/),
];

exports.examPauseRules = [
	body("attemptId", "Mã lượt thi không hợp lệ").isMongoId(),
	body("startedAt", "Thời điểm bắt đầu không hợp lệ").isISO8601(),
	body("answers", "Dữ liệu bài làm không hợp lệ").isArray(),
	body("flags", "Danh sách câu đánh dấu không hợp lệ").isArray(),
	body("questionIndex", "Vị trí câu hỏi không hợp lệ").isInt({ min: 0 }).toInt(),
	body("paperSheet", "Dữ liệu phiếu không hợp lệ").optional().isObject(),
];

const materialFieldRules = [
	check("title", "Tên tài liệu không được để trống")
		.isString()
		.trim()
		.notEmpty(),
	check("description", "Mô tả phải là văn bản").optional().isString(),
	check("topic", "Chuyên đề phải là văn bản").optional().isString().trim(),
	check("semester", "Học kỳ không hợp lệ")
		.optional({ values: "falsy" })
		.isIn(["1", "2"]),
	check("chapter", "Chương phải là văn bản")
		.optional({ values: "falsy" })
		.isString()
		.trim()
		.isLength({ max: 100 }),
	check("grade", "Khối lớp phải từ 1 đến 12")
		.optional({ values: "falsy" })
		.isInt(gradeOptions)
		.toInt(),
];

exports.materialUpdateRules = [
	...materialFieldRules,
	body("content", "Nội dung tài liệu phải là văn bản").optional().isString(),
];

exports.materialUploadRules = materialFieldRules;

exports.articleRules = [
	...materialFieldRules,
	body("content", "Nội dung tài liệu không được để trống")
		.isString()
		.trim()
		.notEmpty(),
];
