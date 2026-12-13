import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import Pager from "../../components/Pager";
import { confirmDialog } from "../../services/dialogs";
import { useAuth } from "../../context/AuthContext";
import useDebounced from "../../hooks/useDebounced";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";

const PAGE_SIZE = 20;
const EMPTY_PASSWORD_RESET = { newPassword: "", confirmPassword: "" };
const ROLE_LABELS = {
	guest: "Khách vãng lai",
	student: "Học sinh",
	teacher: "Giảng viên",
	admin: "Admin",
};

const AdminUsers = () => {
	const { user: currentUser } = useAuth();
	const [users, setUsers] = useState([]);
	const [total, setTotal] = useState(0);
	const [totalPages, setTotalPages] = useState(1);
	const [page, setPage] = useState(1);
	const [filters, setFilters] = useState({ search: "", role: "", status: "" });
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [savingId, setSavingId] = useState(null);
	const [lookupEmail, setLookupEmail] = useState("");
	const [lookupLoading, setLookupLoading] = useState(false);
	const [lookupError, setLookupError] = useState("");
	const [resetTarget, setResetTarget] = useState(null);
	const [resetPasswords, setResetPasswords] = useState(EMPTY_PASSWORD_RESET);
	const [resetError, setResetError] = useState("");
	const [resetSaving, setResetSaving] = useState(false);
	const appliedFilters = useDebounced(filters);

	const fetchUsers = useCallback(async () => {
		setLoading(true);
		setLoadError("");
		try {
			const params = new URLSearchParams({ ...appliedFilters, page, limit: PAGE_SIZE });
			const { data } = await axiosClient.get(`/admin/users?${params}`);
			if (data.users.length === 0 && page > 1) {
				setPage(page - 1);
				return;
			}
			setUsers(data.users);
			setTotal(data.total);
			setTotalPages(data.totalPages || 1);
		} catch (error) {
			const message = getErrorMessage(error, "Không thể tải danh sách tài khoản");
			setLoadError(message);
			toast.error(message);
		} finally {
			setLoading(false);
		}
	}, [appliedFilters, page]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		fetchUsers();
	}, [fetchUsers]);

	const changeFilter = (key, value) => {
		setFilters((previous) => ({ ...previous, [key]: value }));
		setPage(1);
	};

	const updateUser = async (target, field, value) => {
		const action = field === "role" ? "đổi vai trò" : value ? "mở khóa" : "khóa";
		if (
			field === "isActive" &&
			!value &&
			!(await confirmDialog({
				title: "Khóa tài khoản?",
				text: `Bạn có chắc muốn khóa tài khoản ${target.email}?`,
				confirmText: "Khóa tài khoản",
				danger: true,
			}))
		)
			return;
		setSavingId(target._id);
		try {
			const path = field === "role" ? "role" : "status";
			const body = field === "role" ? { role: value } : { isActive: value };
			await axiosClient.patch(`/admin/users/${target._id}/${path}`, body);
			await fetchUsers();
			toast.success(`Đã ${action} tài khoản ${target.email}`);
		} catch (error) {
			toast.error(getErrorMessage(error, `Không thể ${action} tài khoản`));
			if (field === "role") fetchUsers();
		} finally {
			setSavingId(null);
		}
	};

	const lookupUserForPasswordReset = async (event) => {
		event.preventDefault();
		setLookupLoading(true);
		setLookupError("");
		setResetError("");
		setResetTarget(null);
		setResetPasswords(EMPTY_PASSWORD_RESET);
		try {
			const { data } = await axiosClient.get("/admin/users/lookup", {
				params: { email: lookupEmail.trim() },
			});
			setResetTarget(data.user);
		} catch (error) {
			setLookupError(getErrorMessage(error, "Không thể tra cứu tài khoản"));
		} finally {
			setLookupLoading(false);
		}
	};

	const submitPasswordReset = async (event) => {
		event.preventDefault();
		setResetError("");
		if (resetPasswords.newPassword !== resetPasswords.confirmPassword) {
			setResetError("Mật khẩu nhập lại chưa khớp.");
			return;
		}

		const confirmed = await confirmDialog({
			title: "Đặt lại mật khẩu?",
			text: `Đặt mật khẩu mới cho ${resetTarget.name} (${resetTarget.email})? Các phiên đăng nhập cũ sẽ bị đăng xuất.`,
			confirmText: "Đặt lại mật khẩu",
			danger: true,
		});
		if (!confirmed) return;

		setResetSaving(true);
		try {
			await axiosClient.patch(
				`/admin/users/${resetTarget._id}/password`,
				{ newPassword: resetPasswords.newPassword },
			);
			toast.success(`Đã đặt lại mật khẩu cho ${resetTarget.name} (${resetTarget.email}).`);
			setLookupEmail("");
			setResetTarget(null);
			setResetPasswords(EMPTY_PASSWORD_RESET);
		} catch (error) {
			setResetError(getErrorMessage(error, "Không thể đặt lại mật khẩu"));
		} finally {
			setResetSaving(false);
		}
	};

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">Quản lý tài khoản</h1>
					<p className="tm-subtitle">Tìm kiếm, phân quyền và kiểm soát trạng thái tài khoản.</p>
				</div>
				<span className="tm-tag">{total} tài khoản</span>
			</header>

			<section className="tm-sheet tm-admin-reset" aria-labelledby="admin-reset-title">
				<h2 className="tm-heading" id="admin-reset-title">Đặt lại mật khẩu</h2>
				<p className="tm-subtitle">
					Tra cứu bằng email chính xác để xác nhận đúng tài khoản trước khi đổi mật khẩu.
				</p>
				<form className="tm-admin-reset__lookup" onSubmit={lookupUserForPasswordReset}>
					<label className="tm-field" htmlFor="admin-reset-email">
						<span className="tm-label">Email tài khoản</span>
						<input
							className="tm-input"
							id="admin-reset-email"
							type="email"
							autoComplete="off"
							maxLength={254}
							disabled={lookupLoading}
							required
							value={lookupEmail}
							placeholder="Nhập email người dùng"
							onChange={(event) => {
								setLookupEmail(event.target.value);
								setResetTarget(null);
								setLookupError("");
								setResetError("");
								setResetPasswords(EMPTY_PASSWORD_RESET);
							}}
						/>
					</label>
					<button className="tm-btn tm-btn--primary" type="submit" disabled={lookupLoading || !lookupEmail.trim()}>
						{lookupLoading ? "Đang tra cứu..." : "Tra cứu tài khoản"}
					</button>
				</form>
				{lookupError && <p className="tm-admin-reset__error" role="alert">{lookupError}</p>}

				{resetTarget && (
					<div className="tm-admin-reset__details">
						<div className="tm-admin-reset__target" aria-live="polite">
							<strong>{resetTarget.name}</strong>
							<span>{resetTarget.email}</span>
							<span className="tm-tag">{ROLE_LABELS[resetTarget.role] ?? resetTarget.role}</span>
							{!resetTarget.isActive && (
								<span className="tm-admin-reset__warning">
									Tài khoản đang bị khóa; đặt lại mật khẩu không tự mở khóa tài khoản.
								</span>
							)}
						</div>
						<form className="tm-form" onSubmit={submitPasswordReset}>
							<div className="tm-form__pair">
								<label className="tm-field" htmlFor="admin-new-password">
									<span className="tm-label">Mật khẩu mới</span>
									<input
										className="tm-input"
										id="admin-new-password"
										type="password"
										autoComplete="new-password"
										minLength={6}
										maxLength={72}
										required
										value={resetPasswords.newPassword}
										onChange={(event) => setResetPasswords((previous) => ({ ...previous, newPassword: event.target.value }))}
									/>
								</label>
								<label className="tm-field" htmlFor="admin-confirm-password">
									<span className="tm-label">Nhập lại mật khẩu mới</span>
									<input
										className="tm-input"
										id="admin-confirm-password"
										type="password"
										autoComplete="new-password"
										minLength={6}
										maxLength={72}
										required
										value={resetPasswords.confirmPassword}
										onChange={(event) => setResetPasswords((previous) => ({ ...previous, confirmPassword: event.target.value }))}
									/>
								</label>
							</div>
							<p className="tm-admin-reset__note">
								Mật khẩu phải từ 6 đến 72 ký tự. Đặt lại mật khẩu sẽ đăng xuất các phiên cũ của tài khoản.
							</p>
							{resetError && <p className="tm-admin-reset__error" role="alert">{resetError}</p>}
							<button className="tm-btn tm-btn--primary" type="submit" disabled={resetSaving}>
								{resetSaving ? "Đang đặt lại..." : "Đặt lại mật khẩu"}
							</button>
						</form>
					</div>
				)}
			</section>

			<section className="tm-filters tm-filters--four" aria-label="Lọc tài khoản">
				<label className="tm-field">
					<span className="tm-label">Tìm theo tên hoặc email</span>
					<input className="tm-input" type="search" value={filters.search}
						maxLength={100} placeholder="Nhập từ khóa..."
						onChange={(event) => changeFilter("search", event.target.value)} />
				</label>
				<label className="tm-field">
					<span className="tm-label">Vai trò</span>
					<select className="tm-input" value={filters.role}
						onChange={(event) => changeFilter("role", event.target.value)}>
						<option value="">Tất cả vai trò</option>
						<option value="guest">Khách vãng lai</option>
						<option value="student">Học sinh</option>
						<option value="teacher">Giảng viên</option>
						<option value="admin">Admin</option>
					</select>
				</label>
				<label className="tm-field">
					<span className="tm-label">Trạng thái</span>
					<select className="tm-input" value={filters.status}
						onChange={(event) => changeFilter("status", event.target.value)}>
						<option value="">Tất cả trạng thái</option>
						<option value="active">Đang hoạt động</option>
						<option value="locked">Đã khóa</option>
					</select>
				</label>
			</section>

			{loadError ? (
				<div className="tm-state" role="alert">
					<p>{loadError}</p>
					<button className="tm-btn tm-btn--ghost" type="button" onClick={fetchUsers}>Thử lại</button>
				</div>
			) : loading ? (
				<LoadingState message="Đang tải tài khoản..." />
			) : users.length === 0 ? (
				<div className="tm-state">Không tìm thấy tài khoản phù hợp.</div>
			) : (
				<div className="tm-tablewrap" tabIndex="0" aria-label="Danh sách tài khoản">
					<table className="tm-table">
						<thead>
							<tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th>Ngày tạo</th><th>Thao tác</th></tr>
						</thead>
						<tbody>
							{users.map((item) => {
								const isSelf = item._id === currentUser?._id;
								const busy = savingId === item._id;
								return (
									<tr key={item._id}>
										<td className="tm-table__name">{item.name}{isSelf && <span className="tm-meta"> (bạn)</span>}</td>
										<td>{item.email}</td>
										<td>
											<select className="tm-input" aria-label={`Vai trò của ${item.email}`}
												value={item.role} disabled={busy || isSelf}
												onChange={(event) => updateUser(item, "role", event.target.value)}>
												{Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
												</select>
										</td>
										<td><span className={`tm-badge${item.isActive ? " tm-badge--open" : ""}`}>{item.isActive ? "Hoạt động" : "Đã khóa"}</span></td>
										<td>{item.createdAt ? new Date(item.createdAt).toLocaleDateString("vi-VN") : "—"}</td>
										<td>
											<button type="button" className="tm-btn tm-btn--ghost" disabled={busy || isSelf}
												title={isSelf ? "Không thể khóa chính mình" : undefined}
												onClick={() => updateUser(item, "isActive", !item.isActive)}>
												{busy ? "Đang lưu..." : item.isActive ? "Khóa" : "Mở khóa"}
												</button>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			)}

			<Pager page={page} totalPages={totalPages} onChange={setPage} label="Phân trang tài khoản" />
		</div>
	);
};

export default AdminUsers;
