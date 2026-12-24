const User = require("../models/User");
const bcrypt = require("bcryptjs");
const { HttpError, parsePagination } = require("../utils/http");
const escapeRegex = require("../utils/escapeRegex");
const { DEFAULT_PAGE_SIZE, GRADES, ROLES, STUDENT_ROLES } = require("../constants");
const { countRegularExams, countVSATExams, getStudentExamProgress } = require("../utils/studentExamProgress");

const toSafeUser = (user) => ({
	_id: user._id,
	name: user.name,
	email: user.email,
	role: user.role,
	grade: user.role === "vsat" ? 12 : (user.grade ?? null),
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
	const { search = "", role = "", status = "", grade = "" } = req.query;
	if (typeof search !== "string" || search.length > 100)
		throw new HttpError(400, "Từ khóa tìm kiếm không hợp lệ");
	if (role && !ROLES.includes(role))
		throw new HttpError(400, "Vai trò không hợp lệ");
	if (status && !["active", "locked"].includes(status))
		throw new HttpError(400, "Trạng thái không hợp lệ");
	if (grade === "unassigned") {
		if (role && role !== "student")
			throw new HttpError(400, "Bộ lọc chưa gán lớp chỉ áp dụng cho học sinh");
	} else if (grade && !GRADES.includes(Number(grade))) {
		throw new HttpError(400, "Khối lớp không hợp lệ");
	}
	if (grade && grade !== "unassigned" && role && !["student", "vsat"].includes(role))
		throw new HttpError(400, "Bộ lọc khối lớp chỉ áp dụng cho học sinh và tài khoản VSAT");

	const { page, limit, skip } = parsePagination(req.query, {
		defaultLimit: DEFAULT_PAGE_SIZE,
		maxLimit: 100,
	});
	const filter = {};
	if (role) filter.role = role;
	if (grade === "unassigned") {
		filter.role = "student";
		filter.grade = null;
	} else if (grade === "12" && !role) {
		filter.$or = [{ role: "student", grade: 12 }, { role: "vsat" }];
	} else if (grade) {
		filter.grade = Number(grade);
	}
	if (status === "active") filter.isActive = { $ne: false };
	if (status === "locked") filter.isActive = false;
	if (search.trim()) {
		const pattern = new RegExp(escapeRegex(search.trim()), "i");
		filter.$and = [...(filter.$and || []), { $or: [{ name: pattern }, { email: pattern }] }];
	}

	const [users, total] = await Promise.all([
		User.find(filter)
			.select("name email role grade elo isActive createdAt")
			.sort({ createdAt: -1, _id: -1 })
			.skip(skip)
			.limit(limit),
		User.countDocuments(filter),
	]);
	const totalPages = Math.ceil(total / limit);
	const studentIds = users.filter((user) => STUDENT_ROLES.includes(user.role)).map((user) => user._id);
	const [regularCounts, vsatCounts] = await Promise.all([
		countRegularExams(studentIds),
		countVSATExams(studentIds),
	]);
	res.json({
		users: users.map((user) => ({
			...toSafeUser(user),
			...(STUDENT_ROLES.includes(user.role) && {
				examCount: regularCounts.get(String(user._id)) ?? 0,
				vsatExamCount: vsatCounts.get(String(user._id)) ?? 0,
			}),
		})),
		total,
		totalPages,
		currentPage: page,
	});
};

exports.getUserExamProgress = async (req, res) => {
	const user = await User.findOne({ _id: req.params.id, role: { $in: STUDENT_ROLES } }).select("name grade role").lean();
	if (!user) throw new HttpError(404, "Không tìm thấy học sinh");
	res.json({
		student: { _id: user._id, name: user.name, grade: user.role === "vsat" ? 12 : user.grade },
		...await getStudentExamProgress(user._id),
	});
};

exports.suggestUsersByEmail = async (req, res) => {
	const pattern = new RegExp(escapeRegex(String(req.query.search).trim()), "i");
	const users = await User.find({ email: pattern })
		.select("name email role elo isActive createdAt")
		.sort({ email: 1 })
		.limit(10);
	res.json({ users: users.map(toSafeUser) });
};

exports.resetUsersPasswords = async (req, res) => {
	const { userIds, newPassword } = req.body ?? {};
	const uniqueIds = [...new Set(userIds.map(String))];
	const users = await User.find({ _id: { $in: uniqueIds } })
		.select("name email role elo isActive createdAt");
	if (users.length !== uniqueIds.length)
		throw new HttpError(404, "Không tìm thấy một hoặc nhiều tài khoản đã chọn");

	const hashedPassword = await bcrypt.hash(newPassword, 10);
	const result = await User.updateMany(
		{ _id: { $in: uniqueIds } },
		{ $set: { password: hashedPassword }, $inc: { tokenVersion: 1 } },
	);
	res.json({
		message: "Đặt lại mật khẩu thành công. Các phiên đăng nhập cũ đã bị thu hồi.",
		updatedCount: result.modifiedCount,
		users: users.map(toSafeUser),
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
	if (role === "vsat") user.grade = 12;
	if (["student", "vsat"].includes(role) && user.elo == null) user.elo = 1000;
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

exports.updateGrade = async (req, res) => {
	const { grade } = req.body ?? {};
	if (grade !== null && !GRADES.includes(grade))
		throw new HttpError(400, "Khối lớp phải từ lớp 6 đến lớp 12");

	const user = await User.findById(req.params.id);
	if (!user) throw new HttpError(404, "Không tìm thấy tài khoản");
	if (user.role !== "student")
		throw new HttpError(409, "Chỉ có thể gán khối lớp cho tài khoản học sinh");

	user.grade = grade;
	await user.save();
	res.json({ user: toSafeUser(user) });
};
