const { body, check, param, query } = require("express-validator");
const {
	GRADES,
	MCQ_OPTIONS,
	MIN_EMAIL_SEARCH_LENGTH,
	MAX_BULK_PASSWORD_RESET,
} = require("../constants");

const gradeOptions = { min: 1, max: 12 };

const normalizeEmail = (value) => String(value).trim().toLowerCase();

const passwordRule = (field, message) =>
	body(field, message).isString().isLength({ min: 6, max: 72 });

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

exports.adminBulkResetPasswordRules = [
	body("userIds", `Chọn từ 1 đến ${MAX_BULK_PASSWORD_RESET} tài khoản`)
		.isArray({ min: 1, max: MAX_BULK_PASSWORD_RESET })
		.bail()
		.custom((ids) => ids.every((id) => typeof id === "string"))
		.withMessage("Danh sách tài khoản không hợp lệ")
		.custom((ids) => new Set(ids).size === ids.length)
		.withMessage("Không thể chọn trùng một tài khoản"),
	body("userIds.*", "Mã tài khoản không hợp lệ").isMongoId(),
	passwordRule("newPassword", "Mật khẩu mới phải từ 6 đến 72 ký tự"),
];

exports.adminGradeRules = [
	body("grade", "Khối lớp phải thuộc lớp 6 đến lớp 12 hoặc để trống")
		.custom((value) => value === null || GRADES.includes(value)),
];

exports.questionRules = [
	body("content", "Nội dung câu hỏi không được để trống")
		.isString()
		.trim()
		.notEmpty(),
	body("image", "Hình ảnh kèm theo không hợp lệ")
		.optional({ nullable: true })
		.custom(isValidQuestionImage),
	body("options", "Phải có đúng 4 đáp án")
		.isArray({ min: 4, max: 4 })
		.bail()
		.custom((options) =>
			options.every((option, i) => option?.label === MCQ_OPTIONS[i]),
		)
		.withMessage("Nhãn đáp án phải lần lượt là A, B, C, D"),
	body("options.*.text", "Nội dung đáp án không được để trống")
		.isString()
		.trim()
		.notEmpty(),
	body("correctAnswer", "Đáp án đúng phải là A, B, C hoặc D").isIn(
		MCQ_OPTIONS,
	),
	body("grade", "Khối lớp phải từ 1 đến 12").isInt(gradeOptions).toInt(),
	body("topic", "Chuyên đề không được để trống").isString().trim().notEmpty(),
	body("difficulty", "Độ khó không hợp lệ").isIn(["easy", "medium", "hard"]),
	body("explanation", "Lời giải phải là văn bản").optional().isString(),
];

const examFieldRules = [
	check("title", "Tên đề thi không được để trống")
		.isString()
		.trim()
		.notEmpty(),
	check("description", "Mô tả phải là văn bản").optional().isString(),
	check("grade", "Khối lớp phải từ 1 đến 12").isInt(gradeOptions).toInt(),
	check("duration", "Thời gian thi phải từ 1 đến 300 phút")
		.isInt({ min: 1, max: 300 })
		.toInt(),
	check("maxAttempts", "Số lượt làm bài phải từ 0 trở lên")
		.optional({ values: "falsy" })
		.isInt({ min: 0, max: 100 })
		.toInt(),
	check("questions.*", "Mã câu hỏi không hợp lệ").optional().isMongoId(),
];

exports.examCreateRules = [
	...examFieldRules,
	check("questions")
		.if((value, { req }) => req.body.examType !== "pdf")
		.isArray({ min: 1 })
		.withMessage("Đề thi phải có ít nhất 1 câu hỏi"),
];

exports.examUpdateRules = [
	...examFieldRules,
	check("questions", "Đề thi phải có ít nhất 1 câu hỏi")
		.optional()
		.isArray({ min: 1 }),
	check("answerKey", "Bảng đáp án không hợp lệ").optional(),
];

exports.submitRules = [
	body("examId", "Mã đề thi không hợp lệ").isMongoId(),
	body("answers", "Dữ liệu bài làm không hợp lệ").isArray(),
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