import { useState, useContext } from "react";
import { useNavigate, Link } from "react-router-dom";
import axiosClient from "../../services/axiosClient";
import { AuthContext } from "../../context/AuthContext";
import { toast } from "react-toastify";
import AuthShell from "../../components/AuthShell";
import FieldError from "../../components/FieldError";
import useFieldErrors from "../../hooks/useFieldErrors";

const Register = () => {
	const [formData, setFormData] = useState({
		name: "",
		email: "",
		password: "",
		role: "student",
	});
	const { login } = useContext(AuthContext);
	const navigate = useNavigate();
	const { errors, setErrors, showErrors, clearOnChange, fieldProps } =
		useFieldErrors();

	const handleRegister = async (e) => {
		e.preventDefault();
		setErrors({});
		try {
			const { data } = await axiosClient.post("/auth/register", formData);
			login(data, data.token);
			toast.success("Đăng ký thành công!");
			navigate("/");
		} catch (error) {
			if (!showErrors(error))
				toast.error(error.response?.data?.message || "Lỗi đăng ký");
		}
	};

	return (
		<AuthShell
			title="Đăng ký tài khoản"
			subtitle="Tạo tài khoản để bắt đầu học và luyện đề."
			footer={
				<>
					Đã có tài khoản?{" "}
					<Link
						to="/login"
						className="tm-textlink">
						Đăng nhập
					</Link>
				</>
			}>
			<form
				onSubmit={handleRegister}
				onChange={clearOnChange}
				className="tm-form">
				<div className="tm-field">
					<label
						htmlFor="register-name"
						className="tm-label">
						Họ và tên
					</label>
					<input
						id="register-name"
						{...fieldProps("name")}
						type="text"
						autoComplete="name"
						placeholder="Họ và tên"
						className="tm-input"
						onChange={(e) =>
							setFormData({ ...formData, name: e.target.value })
						}
						required
					/>
					<FieldError message={errors.name} />
				</div>
				<div className="tm-field">
					<label
						htmlFor="register-email"
						className="tm-label">
						Email
					</label>
					<input
						id="register-email"
						{...fieldProps("email")}
						type="email"
						autoComplete="email"
						placeholder="Email"
						className="tm-input"
						onChange={(e) =>
							setFormData({ ...formData, email: e.target.value })
						}
						required
					/>
					<FieldError message={errors.email} />
				</div>
				<div className="tm-field">
					<label
						htmlFor="register-password"
						className="tm-label">
						Mật khẩu
					</label>
					<input
						id="register-password"
						{...fieldProps("password")}
						type="password"
						autoComplete="new-password"
						placeholder="Ít nhất 6 ký tự"
						className="tm-input"
						onChange={(e) =>
							setFormData({
								...formData,
								password: e.target.value,
							})
						}
						required
					/>
					<FieldError message={errors.password} />
				</div>
				<div className="tm-field">
					<label
						htmlFor="register-role"
						className="tm-label">
						Bạn là
					</label>
					<select
						id="register-role"
						className="tm-input"
						onChange={(e) =>
							setFormData({ ...formData, role: e.target.value })
						}>
						<option value="student">Học sinh</option>
						<option value="teacher">Giáo viên</option>
					</select>
				</div>
				{formData.role === "teacher" && (
					<div className="tm-field">
						<label
							htmlFor="register-invite"
							className="tm-label">
							Mã mời giáo viên
						</label>
						<input
							id="register-invite"
							{...fieldProps("inviteCode")}
							type="text"
							autoComplete="off"
							placeholder="Nhập mã do nhà trường cung cấp"
							className="tm-input"
							onChange={(e) =>
								setFormData({
									...formData,
									inviteCode: e.target.value,
								})
							}
							required
						/>
						<FieldError message={errors.inviteCode} />
					</div>
				)}
				<button
					type="submit"
					className="tm-btn tm-btn--primary tm-btn--block">
					Đăng ký
				</button>
			</form>
		</AuthShell>
	);
};

export default Register;
