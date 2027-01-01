import { useState, useContext } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import axiosClient from "../../services/axiosClient";
import { AuthContext } from "../../context/AuthContext";
import { toast } from "react-toastify";
import AuthShell from "../../components/AuthShell";
import FieldError from "../../components/FieldError";
import PasswordInput from "../../components/PasswordInput";
import useFieldErrors from "../../hooks/useFieldErrors";
import { authDestination } from "../../services/authDestination";

const Register = () => {
	const [formData, setFormData] = useState({
		name: "",
		email: "",
		password: "",
	});
	const { login } = useContext(AuthContext);
	const navigate = useNavigate();
	const { state } = useLocation();
	const { errors, setErrors, showErrors, clearOnChange, fieldProps } =
		useFieldErrors();

	const handleRegister = async (e) => {
		e.preventDefault();
		setErrors({});
		try {
			const { data } = await axiosClient.post("/auth/register", formData);
			login(data, data.token);
			toast.success("Đăng ký thành công!");
			navigate(authDestination(state?.from), { replace: true });
		} catch (error) {
			if (!showErrors(error))
				toast.error(error.response?.data?.message || "Lỗi đăng ký");
		}
	};

	return (
		<AuthShell
			title="Đăng ký tài khoản"
			subtitle="Đăng ký miễn phí để làm các đề thi thử công khai."
			footer={
				<>
					Đã có tài khoản?{" "}
					<Link
						to="/login" state={{ from: state?.from, registerFrom: state?.from }}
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
					<PasswordInput
						id="register-password"
						{...fieldProps("password")}
						autoComplete="new-password"
						placeholder="Ít nhất 6 ký tự"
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
