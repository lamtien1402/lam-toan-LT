const { validationResult } = require("express-validator");

const validate = (req, res, next) => {
	const errors = validationResult(req);
	if (!errors.isEmpty()) {
		// Trả về mảng các lỗi chi tiết
		return res
			.status(400)
			.json({
				message: "Dữ liệu đầu vào không hợp lệ",
				errors: errors.array(),
			});
	}
	next();
};

module.exports = validate;
