export const GRADES = [12, 11, 10, 9, 8, 7, 6];

export const DIFFICULTY_LABELS = {
	easy: "Dễ",
	medium: "Vừa",
	hard: "Khó",
};

export const DIFFICULTY_OPTIONS = [
	{ value: "easy", label: "Dễ (Nhận biết)" },
	{ value: "medium", label: "Vừa (Thông hiểu)" },
	{ value: "hard", label: "Khó (Vận dụng)" },
];

export const formatDuration = (seconds = 0) =>
	`${Math.floor(seconds / 60)} phút ${seconds % 60} giây`;

export const formatDate = (value) =>
	new Date(value).toLocaleDateString("vi-VN");

// Giáo viên chỉ quản lý nội dung của mình, admin quản lý tất cả
export const canManage = (user, ownerId) =>
	user?.role === "admin" || (Boolean(ownerId) && ownerId === user?._id);
