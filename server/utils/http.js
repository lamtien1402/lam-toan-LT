// Lỗi có mã HTTP rõ ràng, được error.middleware trả nguyên thông báo cho client
class HttpError extends Error {
	constructor(status, message) {
		super(message);
		this.status = status;
		this.expose = true;
	}
}

// Giáo viên chỉ được sửa/xóa nội dung của mình, admin được thao tác trên tất cả
const assertOwner = (ownerId, user) => {
	if (user.role === "admin") return;
	if (!ownerId || String(ownerId) !== String(user._id))
		throw new HttpError(403, "Bạn chỉ được thao tác trên nội dung do mình tạo");
};

const parsePagination = (query, { defaultLimit = 10, maxLimit = 100 } = {}) => {
	const page = Math.max(parseInt(query.page, 10) || 1, 1);
	const limit = Math.min(
		Math.max(parseInt(query.limit, 10) || defaultLimit, 1),
		maxLimit,
	);
	return { page, limit, skip: (page - 1) * limit };
};

// Chỉ cho sắp xếp theo các trường đã khai báo
const safeSort = (value, allowed, fallback = "-createdAt") =>
	allowed.includes(value) ? value : fallback;

// Trường không gửi lên thì giữ nguyên giá trị cũ khi cập nhật
const definedOnly = (fields) =>
	Object.fromEntries(
		Object.entries(fields).filter(([, value]) => value !== undefined),
	);

module.exports = {
	HttpError,
	assertOwner,
	parsePagination,
	safeSort,
	definedOnly,
};
