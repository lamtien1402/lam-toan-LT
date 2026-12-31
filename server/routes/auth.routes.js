const express = require("express");
const {
	register,
	login,
	getMe,
	updateProfile,
	changePassword,
} = require("../controllers/auth.controller");
const { protect } = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validator.middleware");
const authThrottle = require("../middlewares/authThrottle.middleware");
const {
	authRules,
	loginRules,
	profileRules,
	passwordRules,
} = require("../validations/rules");

const router = express.Router();

// [POST] /api/auth/register - Đăng ký tài khoản học sinh vãng lai
router.post("/register", authThrottle(40), authRules, validate, register);

// [POST] /api/auth/login - Đăng nhập hệ thống (Trả về JWT Token)
router.post("/login", authThrottle(120), loginRules, validate, login);

// [GET] /api/auth/me - Lấy thông tin của user đang đăng nhập (Yêu cầu có token)
router.get("/me", protect, getMe);

// [PUT] /api/auth/profile - Cập nhật họ tên
router.put("/profile", protect, profileRules, validate, updateProfile);

// [PUT] /api/auth/password - Đổi mật khẩu
router.put("/password", protect, passwordRules, validate, changePassword);

module.exports = router;
