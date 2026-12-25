const User = require("../models/User");
const jwt = require("jsonwebtoken");

const generateToken = (user) => {
	return jwt.sign(
		{ id: user._id, tokenVersion: user.tokenVersion ?? 0 },
		process.env.JWT_SECRET,
		{ expiresIn: "60d" },
	);
};

const toAuthResponse = (user) => ({
	_id: user._id,
	name: user.name,
	email: user.email,
	role: user.role,
	grade: user.grade ?? null,
	elo: user.elo ?? 1000,
	guestTrialAt: user.guestTrialAt ?? null,
	token: generateToken(user),
});

// Cùng định dạng với lỗi của express-validator để client hiện đúng dưới ô nhập
const sendFieldError = (res, status, path, msg) =>
	res.status(status).json({ message: msg, errors: [{ path, msg }] });

exports.register = async (req, res) => {
	const { name, email, password } = req.body;

	const userExists = await User.findOne({ email });
	if (userExists) return sendFieldError(res, 400, "email", "Email đã tồn tại");

	const user = await User.create({ name, email, password, role: "guest", lastLoginAt: new Date() });
	res.status(201).json(toAuthResponse(user));
};

exports.login = async (req, res) => {
	const { email, password } = req.body;
	const user = await User.findOne({ email, deletedAt: null });
	if (!user || !(await user.matchPassword(password)))
		return res.status(401).json({ message: "Email hoặc mật khẩu không đúng" });
	if (user.isActive === false)
		return res.status(403).json({
			code: "ACCOUNT_LOCKED",
			message: "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.",
		});
	const login = await User.updateOne(
		{ _id: user._id, deletedAt: null, isActive: { $ne: false }, password: user.password },
		{ $max: { lastLoginAt: new Date() } },
	);
	if (!login.matchedCount) return res.status(401).json({ message: "Thông tin tài khoản đã thay đổi. Vui lòng đăng nhập lại." });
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
