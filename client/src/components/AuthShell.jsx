import Logo from "./Logo";

// Khung chung của trang Đăng nhập và Đăng ký
const AuthShell = ({ title, subtitle, footer, children }) => (
	<div className="tm-auth">
		<aside className="tm-auth__board">
			<Logo />
			<div
				className="tm-auth__formula"
				aria-hidden="true">
				x = (−b ± √(b² − 4ac)) / 2a
			</div>
			{/* <p className="tm-auth__tagline">
				Tài liệu, đề thi và bảng điểm môn Toán trong một lớp học trực
				tuyến.
			</p> */}
		</aside>

		<main className="tm-auth__paper">
			<div className="tm-auth__panel">
				<h1 className="tm-title">{title}</h1>
				<p className="tm-subtitle">{subtitle}</p>
				{children}
				<p className="tm-auth__footer">{footer}</p>
			</div>
		</main>
	</div>
);

export default AuthShell;
