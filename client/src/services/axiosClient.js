import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL;
if (!API_URL) throw new Error("Thiếu biến môi trường VITE_API_URL");

const axiosClient = axios.create({
	baseURL: API_URL,
	headers: {
		"Content-Type": "application/json",
	},
});

// Interceptor tự động thêm Token vào header
axiosClient.interceptors.request.use((config) => {
	const token = localStorage.getItem("token");
	if (token) {
		config.headers.Authorization = `Bearer ${token}`;
	}
	return config;
});

// Token hết hạn hoặc tài khoản đã bị xóa thì quay về trang đăng nhập
axiosClient.interceptors.response.use(
	(response) => response,
	(error) => {
		const isLoginRequest = error.config?.url === "/auth/login";
		const isLocked = error.response?.data?.code === "ACCOUNT_LOCKED";
		if (isLocked && localStorage.getItem("token")) {
			localStorage.removeItem("token");
			window.location.assign("/login");
		}
		if (
			error.response?.status === 401 &&
			!isLoginRequest &&
			localStorage.getItem("token")
		) {
			localStorage.removeItem("token");
			window.location.assign("/login");
		}
		return Promise.reject(error);
	},
);

export default axiosClient;
