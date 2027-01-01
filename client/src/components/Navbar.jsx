import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import Icon from "./Icon";
import Logo from "./Logo";
import { ROLE_LABELS, EXAM_HISTORY_ROLES, TEACHER_ROLES } from "../constants";

// Tên tiếng Việt: lấy chữ cái đầu của tên riêng (từ cuối cùng)
const getInitial = (name) =>
	name?.trim().split(/\s+/).pop()?.charAt(0).toLocaleUpperCase("vi") || "?";

const Navbar = ({ user, onLogout }) => {
	const [open, setOpen] = useState(false);
	const accountRef = useRef(null);
	const accountButtonRef = useRef(null);
	const close = () => setOpen(false);
	const canTeach = TEACHER_ROLES.includes(user?.role);
	const isAdmin = user?.role === "admin";
	const hasExamHistory = EXAM_HISTORY_ROLES.includes(user?.role);

	useEffect(() => {
		if (!open) return undefined;
		const dismiss = (event) => {
			if (!accountRef.current?.contains(event.target)) setOpen(false);
		};
		document.addEventListener("pointerdown", dismiss);
		return () => document.removeEventListener("pointerdown", dismiss);
	}, [open]);

	const mainLink = (to, label, variant) => (
		<NavLink to={to} onClick={close}
			className={`tm-topbar__link${variant ? ` tm-topbar__link--${variant}` : ""}`}>
			{label}
		</NavLink>
	);

	const accountLink = (to, icon, label) => (
		<NavLink to={to} end onClick={close} className="tm-account__item">
			<Icon name={icon} />
			{label}
		</NavLink>
	);

	return (
		<header className="tm-topbar">
			<div className="tm-topbar__inner">
				<Logo onClick={close} />
				<nav className="tm-topbar__nav" aria-label="Điều hướng chính">
					<div className="tm-topbar__nav-start">
						{isAdmin && mainLink("/admin/exam-history", "Lịch sử làm bài gần đây")}
						{mainLink("/materials", "Tài liệu")}
						{mainLink("/enrollment", "Đăng ký học", "enrollment")}
						{hasExamHistory && mainLink("/my-results", "Lịch sử bài làm")}
					</div>
					{mainLink("/exams", "PHÒNG THI THỬ", "featured")}
					<div className="tm-topbar__nav-end">
						{mainLink("/vsat", "Phòng Thi Thử VSAT", "vsat")}
						{mainLink("/leaderboard", "Xếp hạng")}
					</div>
				</nav>

				{user ? <div ref={accountRef} className="tm-account"
					onBlur={(event) => {
						if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
					}}
					onKeyDown={(event) => {
						if (event.key !== "Escape" || !open) return;
						event.stopPropagation();
						close();
						accountButtonRef.current?.focus();
					}}>
					<button ref={accountButtonRef} type="button" className="tm-account__toggle"
						aria-label={user?.name ? `Tài khoản của ${user.name}` : "Tài khoản"}
						aria-expanded={open} aria-controls="tm-account-panel" onClick={() => setOpen(!open)}>
						<span className="tm-account__avatar" aria-hidden="true">{getInitial(user?.name)}</span>
						<span className="tm-account__name" title={user?.name}>{user?.name}</span>
						<span className="tm-account__caret" aria-hidden="true" />
					</button>

					<div className="tm-account__panel" id="tm-account-panel" hidden={!open}>
						<p className="tm-account__role">{ROLE_LABELS[user?.role] ?? "Thành viên"}</p>
						{accountLink("/profile", "profile", "Hồ sơ cá nhân")}
						{canTeach && (
							<>
								<p className="tm-account__group">Giảng dạy</p>
								{accountLink("/questions", "questions", "Ngân hàng câu hỏi")}
								{accountLink("/exams/create", "create", "Tạo đề thi")}
							</>
						)}
						{isAdmin && (
							<>
								<p className="tm-account__group">Quản trị</p>
								{accountLink("/admin/users", "profile", "Quản lý tài khoản")}
								{accountLink("/admin/audit", "exams", "Nhật ký quản trị")}
								{accountLink("/admin/vsat", "exams", "Quản lý đề VSAT")}
								{accountLink("/towers", "tower", "Tháp lộ trình")}
								{accountLink("/admin/towers", "tower", "Quản lý tháp")}
							</>
						)}
						<button type="button" className="tm-account__item tm-account__logout" onClick={onLogout}>
							<Icon name="logout" />
							Đăng xuất
						</button>
					</div>
				</div> : <div className="tm-account">{mainLink("/login", "Đăng nhập", "enrollment")}</div>}
			</div>
		</header>
	);
};

export default Navbar;
