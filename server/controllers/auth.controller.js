const User = require("../models/User");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const generateToken = (id) => {
	return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "60d" });
};

// So sánh mã mời giáo viên với giá trị trong .env (TEACHER_INVITE_CODE)
// Nếu chưa cấu hình biến này thì không ai đăng ký được vai trò giáo viên
const isValidInviteCode = (code) => {
	const expected = process.env.TEACHER_INVITE_CODE;
	if (!expected || typeof code !== "string") return false;
	const hash = (value) => crypto.createHash("sha256").update(value).digest();
	return crypto.timingSafeEqual(hash(code), hash(expected));
};

const toAuthResponse = (user) => ({
	_id: user._id,
	name: user.name,
	email: user.email,
	role: user.role,
	token: generateToken(user._id),
});

// Cùng định dạng với lỗi của express-validator để client hiện đúng dưới ô nhập
const sendFieldError = (res, status, path, msg) =>
	res.status(status).json({ message: msg, errors: [{ path, msg }] });

exports.register = async (req, res) => {
	const { name, email, password, role = "student", inviteCode } = req.body;

	// Không tin vai trò do client gửi lên: admin không đăng ký công khai được
	if (role !== "student" && role !== "teacher")
		return res.status(403).json({ message: "Vai trò không được phép đăng ký" });
	if (role === "teacher" && !isValidInviteCode(inviteCode))
		return sendFieldError(res, 403, "inviteCode", "Mã mời giáo viên không đúng");

	const userExists = await User.findOne({ email });
	if (userExists) return sendFieldError(res, 400, "email", "Email đã tồn tại");

	const user = await User.create({ name, email, password, role });
	res.status(201).json(toAuthResponse(user));
};

exports.login = async (req, res) => {
	const { email, password } = req.body;
	const user = await User.findOne({ email });
	if (!user || !(await user.matchPassword(password)))
		return res.status(401).json({ message: "Email hoặc mật khẩu không đúng" });
	if (user.isActive === false)
		return res.status(403).json({
			code: "ACCOUNT_LOCKED",
			message: "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.",
		});
	res.json(toAuthResponse(user));
};

exports.getMe = async (req, res) => {
	// req.user đã được gán từ auth.middleware
	res.json(req.user);
};

exports.updateProfile = async (req, res) => {
	req.user.name = req.body.name;
	await req.user.save();
	res.json(req.user);
};

exports.changePassword = async (req, res) => {
	const { currentPassword, newPassword } = req.body;
	const user = await User.findById(req.user._id);
	if (!(await user.matchPassword(currentPassword)))
		return sendFieldError(res, 400, "currentPassword", "Mật khẩu hiện tại không đúng");

	user.password = newPassword;
	await user.save();
	res.json({ message: "Đổi mật khẩu thành công" });
};
