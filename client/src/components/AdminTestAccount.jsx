import { useState } from "react";
import { toast } from "react-toastify";
import axiosClient from "../services/axiosClient";
import { getErrorMessage } from "../services/apiError";

export default function AdminTestAccount({ onCreated }) {
	const [saving, setSaving] = useState(false);
	const createAccount = async (event) => {
		event.preventDefault();
		if (saving) return;
		const form = event.currentTarget;
		const fields = new FormData(form);
		setSaving(true);
		try {
			await axiosClient.post("/admin/users/test", {
				name: fields.get("name"), email: fields.get("email"), password: fields.get("password"),
			});
			form.reset();
			toast.success("Đã tạo tài khoản Test");
			onCreated();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể tạo tài khoản Test"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<details className="tm-sheet">
			<summary className="tm-textlink">Tạo tài khoản Test</summary>
			<form className="tm-form" onSubmit={createAccount}>
				<label className="tm-field">
					<span className="tm-label">Tên hiển thị</span>
					<input className="tm-input" name="name" defaultValue="Kiểm thử" maxLength={100} required />
				</label>
				<label className="tm-field">
					<span className="tm-label">Email đăng nhập</span>
					<input className="tm-input" type="email" name="email" autoComplete="off" required />
				</label>
				<label className="tm-field">
					<span className="tm-label">Mật khẩu</span>
					<input className="tm-input" type="password" name="password" autoComplete="new-password"
						minLength={6} maxLength={72} required />
				</label>
				<div><button className="tm-btn tm-btn--primary" type="submit" disabled={saving}>
					{saving ? "Đang tạo…" : "Tạo tài khoản Test"}
				</button></div>
			</form>
		</details>
	);
}
