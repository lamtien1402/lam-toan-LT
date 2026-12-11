import { useState } from "react";

// Quản lý lỗi theo từng ô nhập. Tên ô (name) trùng với trường server trả về
const useFieldErrors = () => {
	const [errors, setErrors] = useState({});

	const clearError = (name) =>
		setErrors((prev) => {
			if (!prev[name]) return prev;
			const next = { ...prev };
			delete next[name];
			return next;
		});

	// Trả về true nếu lỗi đã được hiện trên ô nhập, không cần thông báo chung
	const showErrors = (error) => {
		const fields = {};
		for (const { path, msg } of error.response?.data?.errors ?? []) {
			if (path && !fields[path]) fields[path] = msg;
		}
		setErrors(fields);
		return Object.keys(fields).length > 0;
	};

	return {
		errors,
		setErrors,
		showErrors,
		clearError,
		// Gắn vào onChange của form: sửa ô nào thì ô đó hết báo lỗi
		clearOnChange: (e) => clearError(e.target.name),
		fieldProps: (name) => ({ name, "aria-invalid": Boolean(errors[name]) }),
	};
};

export default useFieldErrors;
