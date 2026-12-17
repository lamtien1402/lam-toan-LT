import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import Icon from "./Icon";
import Logo from "./Logo";
import { ROLE_LABELS, STUDENT_ROLES, TEACHER_ROLES } from "../constants";

// Tên tiếng Việt: lấy chữ cái đầu của tên riêng (từ cuối cùng)
const getInitial = (name) =>
	name?.trim().split(/\s+/).pop()?.charAt(0).toLocaleUpperCase("vi") || "?";

const Navbar = ({ user, onLogout }) => {
	const [open, setOpen] = useState(false);
	const menuButtonRef = useRef(null);
	const closeButtonRef = useRef(null);

	const close = () => setOpen(false);

	// Menu trên điện thoại: khóa cuộn trang, nhấn Esc để đóng, trả focus khi đóng
	useEffect(() => {
		if (!open) return undefined;

		const menuButton = menuButtonRef.current;
		const handleKeyDown = (event) => {
			if (event.key === "Escape") setOpen(false);
		};

		document.body.classList.add("tm-lock");
		document.addEventListener("keydown", handleKeyDown);
		closeButtonRef.current?.focus();

		return () => {
			document.body.classList.remove("tm-lock");
			document.removeEventListener("keydown", handleKeyDown);
			menuButton?.focus();
		};
	}, [open]);

	const renderLink = (to, icon, label, end = false) => (
		<li>
			<NavLink
				to={to}
				end={end}
				onClick={close}
				className={({ isActive }) =>
					isActive ? "tm-link tm-link--active" : "tm-link"
				}>
				<Icon name={icon} />
				<span className="tm-link__label">{label}</span>
			</NavLink>
		</li>
	);

	const canTeach = TEACHER_ROLES.includes(user?.role);

	return (
		<>
			{/* Thanh trên cùng, chỉ hiện trên điện thoại và máy tính bảng */}
			<header className="tm-topbar">
				<Logo />
				<button
					ref={menuButtonRef}
					type="button"
					className="tm-iconbtn"
					aria-label="Mở menu"
					aria-expanded={open}
					aria-controls="tm-board"
					onClick={() => setOpen(true)}>
					<Icon name="menu" />
				</button>
			</header>

			<div
				className={open ? "tm-scrim tm-scrim--open" : "tm-scrim"}
				onClick={close}
				aria-hidden="true"
			/>

			<aside
				id="tm-board"
				className={open ? "tm-board tm-board--open" : "tm-board"}>
				<div className="tm-board__head">
					<Logo onClick={close} />
					<button
						ref={closeButtonRef}
						type="button"
						className="tm-iconbtn tm-board__close"
						aria-label="Đóng menu"
						onClick={close}>
						<Icon name="close" />
					</button>
				</div>

				<nav
					className="tm-nav"
					aria-label="Điều hướng chính">
					<ul className="tm-nav__list">
						{renderLink("/", "home", "Trang chủ", true)}
						{renderLink("/materials", "materials", "Tài liệu", true)}
						{user?.role !== "teacher" && renderLink("/towers", "tower", "Tháp lộ trình", true)}
						{["vsat", "admin"].includes(user?.role) && renderLink("/vsat", "exams", "Thi thử VSAT", true)}
						{renderLink("/exams", "exams", "Thi thử", true)}
						{renderLink("/leaderboard", "leaderboard", "Xếp hạng", true)}
						{renderLink("/chemistry", "chemistry", "Hóa", true)}
						{renderLink("/physics", "physics", "Lý", true)}
						{STUDENT_ROLES.includes(user?.role) &&
							renderLink("/my-results", "results", "Lịch sử điểm")}
						{renderLink("/profile", "profile", "Hồ sơ cá nhân")}
					</ul>

					{canTeach && (
						<>
							<p className="tm-nav__group">Giảng dạy</p>
							<ul className="tm-nav__list">
								{renderLink("/questions", "questions", "Ngân hàng câu hỏi")}
								{renderLink("/exams/create", "create", "Tạo đề thi")}
							</ul>
						</>
					)}
					{user?.role === "admin" && (
						<>
							<p className="tm-nav__group">Quản trị</p>
							<ul className="tm-nav__list">
								{renderLink("/admin/users", "profile", "Quản lý tài khoản")}
								{renderLink("/admin/towers", "tower", "Quản lý tháp")}
								{renderLink("/admin/vsat", "exams", "Quản lý đề VSAT")}
							</ul>
						</>
					)}
				</nav>

				{/* Hình vẽ phấn trang trí trên bảng */}
				<svg
					className="tm-chalk"
					viewBox="0 0 200 128"
					fill="none"
					aria-hidden="true">
					<path
						d="M42 16.5C41.4 42 42.6 67 41.5 96.5 76 95.4 118 97 165 95.8 123 71 83 43 42 16.5Z"
						stroke="currentColor"
						strokeWidth="1.8"
						strokeLinejoin="round"
					/>
					<path
						d="M42 83.5H54.5V96"
						stroke="currentColor"
						strokeWidth="1.4"
					/>
					<text x="25" y="62">a</text>
					<text x="99" y="116">b</text>
					<text x="108" y="48">c</text>
				</svg>

				<div className="tm-user">
					<span
						className="tm-user__avatar"
						aria-hidden="true">
						{getInitial(user?.name)}
					</span>
					<span className="tm-user__info">
						<span
							className="tm-user__name"
							title={user?.name}>
							{user?.name}
						</span>
						<span className="tm-user__role">
							{ROLE_LABELS[user?.role] ?? "Thành viên"}
						</span>
					</span>
					<button
						type="button"
						onClick={onLogout}
						className="tm-iconbtn tm-user__logout"
						aria-label="Đăng xuất"
						title="Đăng xuất">
						<Icon name="logout" />
					</button>
				</div>
			</aside>
		</>
	);
};

export default Navbar;
