import { useState, useContext } from "react";
import { useNavigate, Link } from "react-router-dom";
import axiosClient from "../../services/axiosClient";
import { AuthContext } from "../../context/AuthContext";
import { toast } from "react-toastify";
import AuthShell from "../../components/AuthShell";
import FieldError from "../../components/FieldError";
import useFieldErrors from "../../hooks/useFieldErrors";

const Register = () => {
	const [showPassword, setShowPassword] = useState(false);
	const [formData, setFormData] = useState({
		name: "",
		email: "",
		password: "",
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
			subtitle="Tạo tài khoản khách để thi thử và khám phá tài liệu."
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
					<div className="tm-password-input">
						<input
							id="register-password"
							{...fieldProps("password")}
							type={showPassword ? "text" : "password"}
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
						<button
							type="button"
							className="tm-password-toggle"
							aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
							aria-pressed={showPassword}
							aria-controls="register-password"
							onClick={() => setShowPassword((visible) => !visible)}>
							<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
								<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
								<circle cx="12" cy="12" r="3" />
								{!showPassword && <path d="m4 4 16 16" />}
							</svg>
						</button>
					</div>
					<FieldError message={errors.password} />
				</div>
				<p className="tm-meta">
					Sau khi đăng ký, quản trị viên có thể nâng quyền tài khoản thành học sinh hoặc giáo viên.
				</p>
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
