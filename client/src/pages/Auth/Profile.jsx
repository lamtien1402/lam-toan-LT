import { useState } from "react";
import { toast } from "react-toastify";
import FieldError from "../../components/FieldError";
import PasswordInput from "../../components/PasswordInput";
import { useAuth } from "../../context/AuthContext";
import useFieldErrors from "../../hooks/useFieldErrors";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import { ROLE_LABELS } from "../../constants";

const EMPTY_PASSWORDS = { currentPassword: "", newPassword: "", confirm: "" };

const Profile = () => {
	const { user, setUser, login } = useAuth();
	const [name, setName] = useState(user.name);
	const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
	const { errors, setErrors, showErrors, clearOnChange, fieldProps } =
		useFieldErrors();

	const saveProfile = async (e) => {
		e.preventDefault();
		setErrors({});
		try {
			const { data } = await axiosClient.put("/auth/profile", { name });
			setUser(data);
			toast.success("Đã cập nhật hồ sơ");
		} catch (error) {
			if (!showErrors(error))
				toast.error(getErrorMessage(error, "Không thể cập nhật hồ sơ"));
		}
	};

	const changePassword = async (e) => {
		e.preventDefault();
		if (passwords.newPassword !== passwords.confirm)
			return setErrors({ confirm: "Mật khẩu nhập lại không khớp" });
		setErrors({});
		try {
			const { data } = await axiosClient.put("/auth/password", {
				currentPassword: passwords.currentPassword,
				newPassword: passwords.newPassword,
			});
			if (data.token && data.user) login(data.user, data.token);
			setPasswords(EMPTY_PASSWORDS);
			toast.success("Đổi mật khẩu thành công. Các phiên đăng nhập cũ đã hết hiệu lực.");
		} catch (error) {
			if (!showErrors(error))
				toast.error(getErrorMessage(error, "Không thể đổi mật khẩu"));
		}
	};

	const passwordField = (id, key, label, autoComplete) => (
		<div className="tm-field">
			<label
				htmlFor={id}
				className="tm-label">
				{label}
			</label>
			<PasswordInput
				id={id}
				{...fieldProps(key)}
				required
				autoComplete={autoComplete}
				className="tm-input"
				value={passwords[key]}
				onChange={(e) =>
					setPasswords({ ...passwords, [key]: e.target.value })
				}
			/>
			<FieldError message={errors[key]} />
		</div>
	);

	return (
		<div className="tm-page tm-page--narrow">
			<header className="tm-pagehead">
				<h1 className="tm-title">Hồ sơ cá nhân</h1>
			</header>

			<form
				onSubmit={saveProfile}
				onChange={clearOnChange}
				className="tm-sheet tm-form">
				<h2 className="tm-heading">Thông tin tài khoản</h2>
				<p className="tm-meta">
					<span>{user.email}</span>
					<span className="tm-tag">{ROLE_LABELS[user.role]}</span>
				</p>
				<div className="tm-field">
					<label
						htmlFor="profile-name"
						className="tm-label">
						Họ và tên
					</label>
					<input
						id="profile-name"
						{...fieldProps("name")}
						type="text"
						required
						className="tm-input"
						value={name}
						onChange={(e) => setName(e.target.value)}
					/>
					<FieldError message={errors.name} />
				</div>
				<button
					type="submit"
					className="tm-btn tm-btn--primary">
					Lưu thay đổi
				</button>
			</form>

			<form
				onSubmit={changePassword}
				onChange={clearOnChange}
				className="tm-sheet tm-form">
				<h2 className="tm-heading">Đổi mật khẩu</h2>
				{passwordField("current-password", "currentPassword", "Mật khẩu hiện tại", "current-password")}
				{passwordField("new-password", "newPassword", "Mật khẩu mới", "new-password")}
				{passwordField("confirm-password", "confirm", "Nhập lại mật khẩu mới", "new-password")}
				<button
					type="submit"
					className="tm-btn tm-btn--primary">
					Đổi mật khẩu
				</button>
			</form>
		</div>
	);
};

export default Profile;
