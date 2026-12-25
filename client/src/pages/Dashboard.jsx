import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import axiosClient from "../services/axiosClient";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../services/apiError";
import Icon from "../components/Icon";
import LoadingState from "../components/LoadingState";
import { ADMIN_ROLES, EXAM_HISTORY_ROLES, STUDENT_ROLES, TEACHER_ROLES } from "../constants";

const toArray = (payload, key) => {
	if (Array.isArray(payload)) return payload;
	if (key && Array.isArray(payload?.[key])) return payload[key];
	return [];
};

const Dashboard = () => {
	const { user } = useAuth();
	const [stats, setStats] = useState(null);
	const [loading, setLoading] = useState(true);

	const [announcements, setAnnouncements] = useState([]);
	const [noticeForm, setNoticeForm] = useState({ title: "", content: "" });
	const [savingNotice, setSavingNotice] = useState(false);

	const role = user?.role;
	const isAdmin = ADMIN_ROLES.includes(role);

	const loadAnnouncements = useCallback(async () => {
		if (!role) return;
		try {
			if (isAdmin) {
				const listRes = await axiosClient.get("/announcements");
				setAnnouncements(toArray(listRes.data, "announcements"));
				return;
			}

			try {
				const feedRes = await axiosClient.get("/announcements/feed");
				setAnnouncements(toArray(feedRes.data, "announcements"));
			} catch {
				const latestRes = await axiosClient.get("/announcements/latest");
				const latest = latestRes.data?.announcement ?? latestRes.data ?? null;
				const validLatest =
					latest && (latest._id || latest.content) ? [latest] : [];
				setAnnouncements(validLatest);
			}
		} catch (error) {
			console.warn("Không tải được thông báo:", error?.message || error);
		}
	}, [role, isAdmin]);

	useEffect(() => {
		if (!role) {
			setStats(null);
			setLoading(false);
			return;
		}

		let cancelled = false;

		const fetchDashboardData = async () => {
			setLoading(true);
			try {
				if (role === "guest" || role === "test") {
					const examsRes = await axiosClient.get("/exams");
					if (cancelled) return;
					const exams = toArray(examsRes.data, "exams");
					setStats({ availableExams: exams.length });
				} else if (STUDENT_ROLES.includes(role)) {
					const examsRes = await axiosClient.get("/exams");
					if (cancelled) return;

					const exams = toArray(examsRes.data, "exams");
					const bestScores = exams
						.filter(({ attemptCount, bestScore }) => attemptCount > 0 && Number.isFinite(bestScore))
						.map(({ bestScore }) => bestScore);
					const avgScore = bestScores.length
						? (bestScores.reduce((sum, score) => sum + score, 0) / bestScores.length).toFixed(2)
						: 0;

					setStats({
						availableExams: exams.length,
						examsTaken: bestScores.length,
						averageScore: avgScore,
					});
				} else {
					const [examsRes, questionsRes, materialsRes] =
						await Promise.all([
							axiosClient.get("/exams"),
							axiosClient.get("/questions?limit=1"),
							axiosClient.get("/materials?limit=1"),
						]);
					if (cancelled) return;

					const exams = toArray(examsRes.data, "exams");
					setStats({
						totalExams: exams.length,
						totalQuestions: questionsRes.data?.total ?? 0,
						totalMaterials: materialsRes.data?.total ?? 0,
					});
				}
			} catch (error) {
				if (!cancelled) {
					console.error("Lỗi khi tải dữ liệu Dashboard", error);
				}
			} finally {
				if (!cancelled) setLoading(false);
			}
		};

		fetchDashboardData();
		loadAnnouncements();

		return () => {
			cancelled = true;
		};
	}, [role, loadAnnouncements]);

	const handleCreateAnnouncement = async (e) => {
		e.preventDefault();
		const content = noticeForm.content.trim();
		const title = noticeForm.title.trim();
		if (!content) {
			toast.warning("Vui lòng nhập nội dung thông báo.");
			return;
		}

		setSavingNotice(true);
		try {
			await axiosClient.post("/announcements", {
				title: title || "Thông báo từ Admin",
				content,
				isActive: true,
			});
			setNoticeForm({ title: "", content: "" });
			toast.success("Đã đăng thông báo mới cho học sinh.");
			await loadAnnouncements();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể đăng thông báo"));
		} finally {
			setSavingNotice(false);
		}
	};

	const handleDeleteAnnouncement = async (id) => {
		try {
			await axiosClient.delete(`/announcements/${id}`);
			toast.success("Đã xóa thông báo.");
			await loadAnnouncements();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể xóa thông báo"));
		}
	};

	if (!user || loading) {
		return <LoadingState message="Đang tải dữ liệu tổng quan..." />;
	}

	return (
		<div className="tm-page">
			{/* Bảng thông báo cho học sinh / người mới đăng nhập: mới nhất ở trên, cũ bị đẩy xuống */}
			{!isAdmin && announcements.length > 0 && (
				<section
					role="region"
					aria-label="Thông báo từ Admin"
					className="tm-sheet"
					style={{
						marginBottom: "1rem",
						borderLeft: "4px solid #047857",
						background: "#ecfdf5",
					}}>
					<h2 className="tm-heading" style={{ marginTop: 0 }}>
						Thông báo từ Admin
					</h2>
					<ul className="tm-rows" style={{ marginTop: "0.5rem" }}>
						{announcements.map((item, idx) => (
							<li key={item._id || idx} className="tm-row">
								<div className="tm-row__main">
									<div
										style={{
											display: "flex",
											alignItems: "center",
											gap: "0.5rem",
										}}>
										{idx === 0 && <span className="tm-tag">Mới nhất</span>}
										<strong>{item.title || "Thông báo từ Admin"}</strong>
									</div>
									<p style={{ margin: "0.25rem 0 0", whiteSpace: "pre-line" }}>
										{item.content}
									</p>
									{item.createdAt && (
										<small className="tm-meta">
											Đăng lúc{" "}
											{new Date(item.createdAt).toLocaleString("vi-VN")}
										</small>
									)}
								</div>
							</li>
						))}
					</ul>
				</section>
			)}

			<section className="tm-hero">
				<h1 className="tm-hero__title">
					Chào mừng trở lại, {user.name || "bạn"}!
				</h1>
				<p className="tm-hero__text">
					{role === "guest"
						? "Tài khoản khách được thi thử một lần trong mỗi 7 ngày và có thể xem danh sách tài liệu."
						: role === "test" ? "Tài khoản Test có thể thi thử đề đang mở ở mọi khối lớp."
						: STUDENT_ROLES.includes(role)
							? "Cùng tiếp tục rèn luyện và chinh phục các bài toán khó hôm nay nhé."
							: "Chúc thầy/cô một ngày giảng dạy và làm việc hiệu quả."}
				</p>

				{role === "test" ? (
					<dl className="tm-hero__stats">
						<StatCard title="Đề thi đang mở" value={stats?.availableExams} />
					</dl>
				) : role === "guest" ? (
					<dl className="tm-hero__stats">
						<StatCard title="Đề thi đang mở" value={stats?.availableExams} />
						<StatCard title="Lượt thi thử" value="1 lần / 7 ngày" />
						<StatCard title="Quyền tài liệu" value="Chỉ xem danh sách" />
					</dl>
				) : STUDENT_ROLES.includes(role) ? (
					<dl className="tm-hero__stats">
						<StatCard title="Đề thi đang mở" value={stats?.availableExams} />
						<StatCard
							title="Đã hoàn thành"
							value={stats?.examsTaken}
							suffix="bài thi"
						/>
						<StatCard title="Điểm trung bình" value={stats?.averageScore} />
						<StatCard title="Elo hiện tại" value={user.elo ?? 1000} />
					</dl>
				) : (
					<dl className="tm-hero__stats">
						<StatCard title="Tổng số đề thi" value={stats?.totalExams} />
						<StatCard
							title="Ngân hàng câu hỏi"
							value={stats?.totalQuestions}
							suffix="câu"
						/>
						<StatCard
							title="Tài liệu tải lên"
							value={stats?.totalMaterials}
							suffix="file"
						/>
					</dl>
				)}
			</section>

			{/* Khung ghi & quản lý thông báo dành riêng cho Admin */}
			{isAdmin && (
				<section className="tm-sheet" style={{ marginBottom: "1rem" }}>
					<h2 className="tm-heading">Ghi thông báo cho học sinh</h2>
					<form onSubmit={handleCreateAnnouncement} className="tm-form">
						<div className="tm-field">
							<label className="tm-label" htmlFor="notice-title">
								Tiêu đề (không bắt buộc)
							</label>
							<input
								id="notice-title"
								className="tm-input"
								maxLength={140}
								placeholder="Ví dụ: Lịch thi thử V-SAT tuần này"
								value={noticeForm.title}
								onChange={(e) =>
									setNoticeForm((prev) => ({ ...prev, title: e.target.value }))
								}
							/>
						</div>
						<div className="tm-field">
							<label className="tm-label" htmlFor="notice-content">
								Nội dung thông báo
							</label>
							<textarea
								id="notice-content"
								className="tm-input"
								rows={3}
								maxLength={2000}
								required
								placeholder="Nhập nội dung sẽ hiển thị cho học sinh mới đăng nhập..."
								value={noticeForm.content}
								onChange={(e) =>
									setNoticeForm((prev) => ({ ...prev, content: e.target.value }))
								}
							/>
						</div>
						<button
							type="submit"
							className="tm-btn tm-btn--primary"
							disabled={savingNotice}>
							{savingNotice ? "Đang đăng..." : "Đăng thông báo"}
						</button>
					</form>

					{announcements.length > 0 && (
						<ul className="tm-rows" style={{ marginTop: "1rem" }}>
							{announcements.map((item, idx) => (
								<li key={item._id || idx} className="tm-row">
									<div className="tm-row__main">
										<div
											style={{
												display: "flex",
												alignItems: "center",
												gap: "0.5rem",
											}}>
											{idx === 0 && <span className="tm-tag">Mới nhất</span>}
											<strong>{item.title || "Thông báo từ Admin"}</strong>
										</div>
										<p style={{ margin: "0.25rem 0 0", whiteSpace: "pre-line" }}>
											{item.content}
										</p>
									</div>
									<button
										type="button"
										className="tm-danger"
										onClick={() => handleDeleteAnnouncement(item._id)}>
										Xóa
									</button>
								</li>
							))}
						</ul>
					)}
				</section>
			)}

			<section>
				<div className="tm-quick">
					<QuickLink to="/exams" icon="exams" label="Danh sách đề thi" />
					<QuickLink to="/vsat" icon="exams" label="Luyện thi V-SAT" />
					<QuickLink to="/materials" icon="materials" label="Tài liệu môn Toán" />
					{EXAM_HISTORY_ROLES.includes(role) && (
						<QuickLink to="/my-results" icon="results" label="Bảng điểm cá nhân" />
					)}
					<QuickLink to="/leaderboard" icon="leaderboard" label="Bảng xếp hạng Elo" />
					{TEACHER_ROLES.includes(role) && (
						<QuickLink to="/questions" icon="create" label="Soạn câu hỏi mới" />
					)}
				</div>
			</section>
		</div>
	);
};

const StatCard = ({ title, value, suffix = "" }) => (
	<div className="tm-stat">
		<dt className="tm-stat__title">{title}</dt>
		<dd className="tm-stat__value">
			<span className="tm-stat__number">{value ?? "–"}</span>
			{suffix && <span className="tm-stat__suffix">{suffix}</span>}
		</dd>
	</div>
);

const QuickLink = ({ to, icon, label }) => (
	<Link to={to} className="tm-quick__link">
		<Icon name={icon} />
		{label}
	</Link>
);

export default Dashboard;
