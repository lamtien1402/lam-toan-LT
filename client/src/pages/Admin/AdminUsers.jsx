import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import Pager from "../../components/Pager";
import { confirmDialog } from "../../services/dialogs";
import { useAuth } from "../../context/AuthContext";
import useDebounced from "../../hooks/useDebounced";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";
import AdminPasswordReset from "../../components/AdminPasswordReset";
import StudentExamProgress from "../../components/StudentExamProgress";
import AdminTestAccount from "../../components/AdminTestAccount";
import {
	DEFAULT_PAGE_SIZE,
	GRADES,
	ROLE_OPTIONS,
	STUDENT_ROLES,
} from "../../constants";

const formatLastLogin = (value) => {
	if (!value) return "Chưa ghi nhận";
	const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
	return days === 0 ? "Trong 24 giờ qua" : `${days} ngày trước`;
};

const AdminUsers = () => {
	const { user: currentUser } = useAuth();
	const [users, setUsers] = useState([]);
	const [total, setTotal] = useState(0);
	const [onlineCount, setOnlineCount] = useState(null);
	const [totalPages, setTotalPages] = useState(1);
	const [page, setPage] = useState(1);
	const [filters, setFilters] = useState({
		search: "",
		role: "",
		status: "",
		grade: "",
	});
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState("");
	const [savingId, setSavingId] = useState(null);
	const [selectedIds, setSelectedIds] = useState([]);
	const [deleting, setDeleting] = useState(false);
	const [progressStudentId, setProgressStudentId] = useState(null);
	const appliedFilters = useDebounced(filters);
	const deletableUsers = users.filter((item) => STUDENT_ROLES.includes(item.role) && item._id !== currentUser?._id);
	const selectedUsers = deletableUsers.filter((item) => selectedIds.includes(item._id));
	const allSelected = deletableUsers.length > 0 && selectedUsers.length === deletableUsers.length;

	useEffect(() => {
		const controller = new AbortController();
		const refresh = async () => {
			if (document.hidden) return;
			try {
				const { data } = await axiosClient.get("/admin/online-count", { signal: controller.signal });
				if (!controller.signal.aborted) setOnlineCount(data.count);
			} catch {
				if (!controller.signal.aborted) setOnlineCount(null);
			}
		};
		void refresh();
		const timer = window.setInterval(refresh, 30_000);
		return () => {
			controller.abort();
			window.clearInterval(timer);
		};
	}, []);

	const fetchUsers = useCallback(async () => {
		setLoading(true);
		setLoadError("");
		try {
			const params = new URLSearchParams({
				...appliedFilters,
				page,
				limit: DEFAULT_PAGE_SIZE,
			});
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
		setSelectedIds([]);
		setFilters((previous) => {
			const next = { ...previous, [key]: value };
			if (key === "grade" && value === "unassigned") next.role = "student";
			else if (key === "grade" && value) next.role = "";
			if (key === "role" && value && value !== "student") next.grade = "";
			return next;
		});
		setPage(1);
	};

	const deleteUsers = async (targets) => {
		if (!targets.length || deleting || savingId) return;
		const label = targets.length === 1 ? targets[0].email : `${targets.length} tài khoản học sinh`;
		if (!(await confirmDialog({
			title: `Xóa ${label}?`,
			text: "Các tài khoản đã chọn sẽ mất quyền đăng nhập. Lịch sử bài thi đã nộp được lưu để đối chiếu.",
			confirmText: "Xóa tài khoản",
			danger: true,
		}))) return;

		setDeleting(true);
		try {
			const { data } = await axiosClient.post("/admin/users/bulk-delete", { userIds: targets.map((item) => item._id) });
			setSelectedIds([]);
			await fetchUsers();
			toast.success(`Đã xóa ${data.deletedCount} tài khoản`);
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể xóa tài khoản"));
			await fetchUsers();
		} finally {
			setDeleting(false);
		}
	};

	const updateUser = async (target, field, value) => {
		const action =
			field === "role"
				? "đổi vai trò"
				: field === "grade"
					? value === null
						? "xóa khối lớp"
						: `gán lớp ${value}`
					: value
						? "mở khóa"
						: "khóa";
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
			const path = field === "role" ? "role" : field === "grade" ? "grade" : "status";
			const body =
				field === "role"
					? { role: value }
					: field === "grade"
						? { grade: value }
						: { isActive: value };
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

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">Quản lý tài khoản</h1>
					<p className="tm-subtitle">Tìm kiếm, phân quyền, gán khối lớp cho học sinh và kiểm soát trạng thái tài khoản.</p>
				</div>
				<div className="tm-actions">
					<span className="tm-tag">{total} tài khoản</span>
					<span className="tm-tag" title="Số tài khoản có hoạt động trong 5 phút gần đây">
						{onlineCount === null ? "Online · —" : `Online · ${onlineCount}`}
					</span>
				</div>
			</header>

			<AdminPasswordReset />
			<AdminTestAccount onCreated={fetchUsers} />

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
						{ROLE_OPTIONS.map(({ value, label }) => (
							<option key={value} value={value}>{label}</option>
						))}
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
				<label className="tm-field">
					<span className="tm-label">Khối lớp</span>
					<select
						className="tm-input"
						aria-label="Lọc theo khối lớp"
						value={filters.grade}
						onChange={(event) => changeFilter("grade", event.target.value)}>
						<option value="">Tất cả khối lớp</option>
						{GRADES.map((grade) => (
							<option key={grade} value={grade}>Lớp {grade}</option>
						))}
						<option value="unassigned">Học sinh chưa gán lớp</option>
					</select>
				</label>
			</section>

			{selectedUsers.length > 0 && !loading && !loadError && (
				<div className="tm-actions">
					<span>Đã chọn {selectedUsers.length} tài khoản</span>
					<button type="button" className="tm-danger" disabled={deleting || Boolean(savingId)}
						onClick={() => deleteUsers(selectedUsers)}>
						{deleting ? "Đang xóa…" : "Xóa các tài khoản đã chọn"}
					</button>
				</div>
			)}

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
				<div className="tm-tablewrap tm-admin-users-tablewrap" tabIndex="0" aria-label="Danh sách tài khoản">
					<table className="tm-table tm-admin-users-table" role="table">
						<thead role="rowgroup">
							<tr role="row">
								<th scope="col" className="tm-admin-users-select"><label className="tm-admin-select-page"><input type="checkbox" className="tm-admin-user-check" aria-label="Chọn tất cả học sinh trên trang này"
									checked={allSelected} disabled={deleting || !deletableUsers.length}
									ref={(input) => { if (input) input.indeterminate = selectedUsers.length > 0 && !allSelected; }}
									onChange={(event) => setSelectedIds(event.target.checked ? deletableUsers.map((item) => item._id) : [])} />
									<span>Chọn học sinh trên trang này</span></label></th>
								<th scope="col">Tài khoản</th>
								<th scope="col" className="tm-admin-users-role">Vai trò</th>
								<th scope="col" className="tm-admin-users-grade">Khối lớp</th>
								<th scope="col" className="tm-admin-users-exams">Số đề đã thi</th>
								<th scope="col" className="tm-admin-users-status">Trạng thái</th>
								<th scope="col" className="tm-admin-user-login">Đăng nhập gần nhất</th>
								<th scope="col" className="tm-admin-users-actions">Thao tác</th>
							</tr>
						</thead>
						<tbody role="rowgroup">
							{users.map((item) => {
								const isSelf = item._id === currentUser?._id;
								const busy = deleting || savingId === item._id;
								const canDelete = !isSelf && STUDENT_ROLES.includes(item.role);
								return (
									<tr key={item._id} role="row">
										<td role="cell" className="tm-admin-users-select">{canDelete && <input type="checkbox" className="tm-admin-user-check"
											aria-label={`Chọn tài khoản ${item.email}`} checked={selectedIds.includes(item._id)} disabled={busy}
											onChange={(event) => {
												const checked = event.target.checked;
												setSelectedIds((ids) => checked ? [...ids, item._id] : ids.filter((id) => id !== item._id));
											}} />}</td>
										<td role="cell" className="tm-admin-users-identity">
											<strong>{item.name}{isSelf && " (bạn)"}</strong>
											<span className="tm-table__sub">{item.email}</span>
										</td>
										<td role="cell" className="tm-admin-users-role" data-label="Vai trò">
											<select className="tm-input" aria-label={`Vai trò của ${item.email}`}
												value={item.role} disabled={busy || isSelf}
												onChange={(event) => updateUser(item, "role", event.target.value)}>
												{ROLE_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
												</select>
										</td>
										<td role="cell" className="tm-admin-users-grade" data-label="Khối lớp">
											{item.role === "vsat" ? (
												<span>Lớp 12</span>
											) : item.role === "student" ? (
												<select
													className="tm-input"
													aria-label={`Khối lớp của ${item.email}`}
													value={item.grade ?? ""}
													disabled={busy}
													onChange={(event) =>
														updateUser(
															item,
															"grade",
															event.target.value ? Number(event.target.value) : null,
														)
													}>
													<option value="">Chưa gán</option>
													{GRADES.map((grade) => (
														<option key={grade} value={grade}>Lớp {grade}</option>
													))}
												</select>
											) : (
												<span className="tm-meta">—</span>
											)}
										</td>
										<td role="cell" className="tm-admin-users-exams" data-label="Số đề đã thi">
											{["student", "vsat"].includes(item.role) ? <>
												<strong>{(item.examCount ?? 0) + (item.vsatExamCount ?? 0)} đề</strong>{" "}
												<button type="button" className="tm-textlink" aria-label={`Chi tiết đề đã thi của ${item.name}`}
													onClick={() => setProgressStudentId(item._id)}>Chi tiết</button>
											</> : "—"}
										</td>
										<td role="cell" className="tm-admin-users-status" data-label="Trạng thái"><span className={`tm-badge${item.isActive ? " tm-badge--open" : ""}`}>{item.isActive ? "Hoạt động" : "Đã khóa"}</span></td>
										<td role="cell" className="tm-admin-user-login" data-label="Đăng nhập gần nhất">
											{item.lastLoginAt ? <time dateTime={item.lastLoginAt} title={new Date(item.lastLoginAt).toLocaleString("vi-VN")}>
												{formatLastLogin(item.lastLoginAt)}
											</time> : "Chưa ghi nhận"}
											{item.createdAt && <span className="tm-table__sub">Ngày tạo {new Date(item.createdAt).toLocaleDateString("vi-VN")}</span>}
										</td>
										<td role="cell" className="tm-admin-users-actions">
											<button type="button" className="tm-btn tm-btn--ghost" disabled={busy || isSelf}
												title={isSelf ? "Không thể khóa chính mình" : undefined}
												onClick={() => updateUser(item, "isActive", !item.isActive)}>
												{busy ? "Đang lưu..." : item.isActive ? "Khóa" : "Mở khóa"}
												</button>
											{canDelete && <button type="button" className="tm-danger" disabled={deleting || Boolean(savingId)}
												aria-label={`Xóa tài khoản ${item.email}`} onClick={() => deleteUsers([item])}>Xóa</button>}
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			)}

			<Pager page={page} totalPages={totalPages} onChange={(nextPage) => {
				setSelectedIds([]);
				setPage(nextPage);
			}} label="Phân trang tài khoản" />
			{progressStudentId && <StudentExamProgress studentId={progressStudentId} key={progressStudentId}
				onClose={() => setProgressStudentId(null)} />}
		</div>
	);
};

export default AdminUsers;
