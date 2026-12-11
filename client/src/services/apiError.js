// Lấy thông báo lỗi cụ thể từ server để hiện cho người dùng
export const getErrorMessage = (error, fallback) =>
	error.response?.data?.errors?.[0]?.msg ||
	error.response?.data?.message ||
	fallback;
