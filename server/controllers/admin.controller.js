const User = require("../models/User");
const { HttpError, parsePagination } = require("../utils/http");
const escapeRegex = require("../utils/escapeRegex");

const ROLES = ["guest", "student", "teacher", "admin"];

const toSafeUser = (user) => ({
	_id: user._id,
	name: user.name,
	email: user.email,
	role: user.role,
	elo: user.elo ?? 1000,
	isActive: user.isActive !== false,
	createdAt: user.createdAt,
});

const findActiveAdmins = (exceptId) =>
	User.countDocuments({
		role: "admin",
		isActive: { $ne: false },
		_id: { $ne: exceptId },
	});

exports.listUsers = async (req, res) => {
	const { search = "", role = "", status = "" } = req.query;
	if (typeof search !== "string" || search.length > 100)
		throw new HttpError(400, "Từ khóa tìm kiếm không hợp lệ");
	if (role && !ROLES.includes(role))
		throw new HttpError(400, "Vai trò không hợp lệ");
	if (status && !["active", "locked"].includes(status))
		throw new HttpError(400, "Trạng thái không hợp lệ");

	const { page, limit, skip } = parsePagination(req.query, {
		defaultLimit: 20,
		maxLimit: 100,
	});
	const filter = {};
	if (role) filter.role = role;
	if (status === "active") filter.isActive = { $ne: false };
	if (status === "locked") filter.isActive = false;
	if (search.trim()) {
		const pattern = new RegExp(escapeRegex(search.trim()), "i");
		filter.$or = [{ name: pattern }, { email: pattern }];
	}

	const [users, total] = await Promise.all([
		User.find(filter)
			.select("name email role elo isActive createdAt")
			.sort({ createdAt: -1, _id: -1 })
			.skip(skip)
			.limit(limit),
		User.countDocuments(filter),
	]);
	const totalPages = Math.ceil(total / limit);
	res.json({
		users: users.map(toSafeUser),
		total,
		totalPages,
		currentPage: page,
	});
};

exports.lookupUserByEmail = async (req, res) => {
	const email = String(req.query.email).trim().toLowerCase();
	const user = await User.findOne({ email });
	if (!user) throw new HttpError(404, "Không tìm thấy tài khoản với email này");
	res.json({ user: toSafeUser(user) });
};

exports.resetUserPassword = async (req, res) => {
	const { newPassword } = req.body ?? {};
	const user = await User.findById(req.params.id);
	if (!user) throw new HttpError(404, "Không tìm thấy tài khoản");

	user.password = newPassword;
	user.tokenVersion = (user.tokenVersion ?? 0) + 1;
	await user.save();

	res.json({
		message: "Đặt lại mật khẩu thành công. Các phiên đăng nhập cũ đã bị thu hồi.",
		user: toSafeUser(user),
	});
};

exports.updateRole = async (req, res) => {
	const { role } = req.body ?? {};
	if (!ROLES.includes(role)) throw new HttpError(400, "Vai trò không hợp lệ");

	const user = await User.findById(req.params.id);
	if (!user) throw new HttpError(404, "Không tìm thấy tài khoản");
	if (String(user._id) === String(req.user._id) && role !== "admin")
		throw new HttpError(409, "Không thể hạ quyền tài khoản admin đang đăng nhập");
	if (user.role === "admin" && role !== "admin" && user.isActive !== false) {
		if ((await findActiveAdmins(user._id)) === 0)
			throw new HttpError(409, "Hệ thống phải có ít nhất một admin đang hoạt động");
	}
	user.role = role;
	if (role === "student" && user.elo == null) user.elo = 1000;
	await user.save();
	res.json({ user: toSafeUser(user) });
};

exports.updateStatus = async (req, res) => {
	const { isActive } = req.body ?? {};
	if (typeof isActive !== "boolean")
		throw new HttpError(400, "Trạng thái tài khoản phải là true hoặc false");

	const user = await User.findById(req.params.id);
	if (!user) throw new HttpError(404, "Không tìm thấy tài khoản");
	if (String(user._id) === String(req.user._id) && !isActive)
		throw new HttpError(409, "Không thể khóa tài khoản admin đang đăng nhập");
	if (user.role === "admin" && !isActive && user.isActive !== false) {
		if ((await findActiveAdmins(user._id)) === 0)
			throw new HttpError(409, "Hệ thống phải có ít nhất một admin đang hoạt động");
	}
	user.isActive = isActive;
	await user.save();
	res.json({ user: toSafeUser(user) });
};
