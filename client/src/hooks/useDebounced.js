import { useEffect, useState } from "react";

// Chờ người dùng ngừng gõ rồi mới cập nhật, tránh gọi API theo từng ký tự
const useDebounced = (value, delay = 300) => {
	const [debounced, setDebounced] = useState(value);

	useEffect(() => {
		const timer = setTimeout(() => setDebounced(value), delay);
		return () => clearTimeout(timer);
	}, [value, delay]);

	return debounced;
};

export default useDebounced;
