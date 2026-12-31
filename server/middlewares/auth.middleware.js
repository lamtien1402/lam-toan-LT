const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { ADMIN_ROLES, ADMIN_SESSION_MAX_SECONDS } = require("../constants");

const protect = async (req, res, next) => {
	const header = req.headers.authorization;
	if (!header || !header.startsWith("Bearer "))
		return res.status(401).json({
			message: "Không được phép truy cập, không có token",
		});

	try {
		const decoded = jwt.verify(header.split(" ")[1], process.env.JWT_SECRET, { algorithms: ["HS256"] });
		const user = await User.findOne({ _id: decoded.id, deletedAt: null }).select("-password -lastLoginAt -deletedAt +lastSeenAt");
		// Token còn hạn nhưng tài khoản đã bị xóa
		if (!user)
			return res.status(401).json({
				message: "Không được phép truy cập, tài khoản không tồn tại",
			});
		if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0))
			return res.status(401).json({
				message: "Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại.",
			});
		if (ADMIN_ROLES.includes(user.role) && (!Number.isFinite(decoded.iat) ||
			Math.floor(Date.now() / 1000) - decoded.iat >= ADMIN_SESSION_MAX_SECONDS))
			return res.status(401).json({
				message: "Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.",
			});
		if (user.isActive === false)
			return res.status(403).json({
				code: "ACCOUNT_LOCKED",
				message: "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.",
			});
		const now = new Date();
		const staleBefore = new Date(now.getTime() - 120_000);
		if (!user.lastSeenAt || user.lastSeenAt <= staleBefore) {
			void User.updateOne(
				{
					_id: user._id,
					$or: [{ lastSeenAt: null }, { lastSeenAt: { $lte: staleBefore } }],
				},
				{ $max: { lastSeenAt: now } },
				{ timestamps: false },
			).catch(() => console.warn("Could not record account activity"));
		}
		user.lastSeenAt = undefined;
		req.user = user;
	} catch (error) {
		return res.status(401).json({
			message: "Không được phép truy cập, token hết hạn hoặc không hợp lệ",
		});
	}

	next();
};

const authorize = (...roles) => {
	return (req, res, next) => {
		// Admin có toàn quyền trên mọi chức năng của hệ thống
		if (req.user?.role === "admin") {
			return next();
		}

		if (!roles.includes(req.user.role)) {
			return res.status(403).json({
				message: "Bạn không có quyền thực hiện hành động này",
			});
		}
		next();
	};
};

module.exports = { protect, authorize };
