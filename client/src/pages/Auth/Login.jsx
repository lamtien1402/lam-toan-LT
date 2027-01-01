import { useState, useContext } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import axiosClient from "../../services/axiosClient";
import { AuthContext } from "../../context/AuthContext";
import { toast } from "react-toastify";
import AuthShell from "../../components/AuthShell";
import FieldError from "../../components/FieldError";
import PasswordInput from "../../components/PasswordInput";
import useFieldErrors from "../../hooks/useFieldErrors";
import { getRememberedEmail, saveRememberedEmail } from "../../services/authStorage";
import { authDestination } from "../../services/authDestination";

const Login = () => {
	const [email, setEmail] = useState(getRememberedEmail);
	const [remember, setRemember] = useState(() => Boolean(getRememberedEmail()));
	const [password, setPassword] = useState("");
	const { login } = useContext(AuthContext);
	const navigate = useNavigate();
	const { state } = useLocation();
	const { errors, setErrors, showErrors, clearOnChange, fieldProps } =
		useFieldErrors();

	const handleLogin = async (e) => {
		e.preventDefault();
		setErrors({});
		try {
			const { data } = await axiosClient.post("/auth/login", {
				email,
				password,
			});
			login(data, data.token, remember);
			saveRememberedEmail(data.email ?? email.trim(), remember);
			// toast.success("Đăng nhập thành công!");
			navigate(authDestination(state?.from), { replace: true });
		} catch (error) {
			if (!showErrors(error))
				toast.error(error.response?.data?.message || "Lỗi đăng nhập");
		}
	};

	return (
		<AuthShell
			title="Đăng nhập"
			subtitle="Nhập email và mật khẩu để vào lớp học."
			footer={
				<>
					Chưa có tài khoản?{" "}
					<Link
						to="/register" state={{ from: state?.registerFrom }}
						className="tm-textlink">
						Đăng ký
					</Link>
				</>
			}>
			<form
				onSubmit={handleLogin}
				onChange={clearOnChange}
				className="tm-form">
				<div className="tm-field">
					<label
						htmlFor="login-email"
						className="tm-label">
						Email
					</label>
					<input
						id="login-email"
						{...fieldProps("email")}
						type="email"
						autoComplete="email"
						placeholder="Email"
						className="tm-input"
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						required
					/>
					<FieldError message={errors.email} />
				</div>
				<div className="tm-field">
					<label
						htmlFor="login-password"
						className="tm-label">
						Mật khẩu
					</label>
					<PasswordInput
						id="login-password"
						{...fieldProps("password")}
						autoComplete="current-password"
						placeholder="Mật khẩu"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						required
					/>
					<FieldError message={errors.password} />
				</div>
				<label className="tm-check">
					<input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
					<span>Ghi nhớ đăng nhập trên thiết bị này</span>
				</label>
				<button
					type="submit"
					className="tm-btn tm-btn--primary tm-btn--block">
					Đăng nhập
				</button>
			</form>
		</AuthShell>
	);
};

export default Login;
