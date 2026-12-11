import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../services/axiosClient";
import { useAuth } from "../context/AuthContext";
import Icon from "../components/Icon";
import LoadingState from "../components/LoadingState";

const Dashboard = () => {
	const { user } = useAuth();
	const [stats, setStats] = useState(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const fetchDashboardData = async () => {
			try {
				if (user.role === "guest") {
					const examsRes = await axiosClient.get("/exams");
					setStats({ availableExams: examsRes.data.length });
				} else if (user.role === "student") {
					// Lấy dữ liệu cho Học sinh
					const [examsRes, resultsRes] = await Promise.all([
						axiosClient.get("/exams"),
						axiosClient.get("/results/my-results"),
					]);

					const results = resultsRes.data;
					const avgScore =
						results.length > 0
							? (
									results.reduce(
										(sum, r) => sum + r.score,
										0,
									) / results.length
								).toFixed(2)
							: 0;

					setStats({
						availableExams: examsRes.data.length,
						examsTaken: results.length,
						averageScore: avgScore,
					});
				} else {
					// Lấy dữ liệu cho Giáo viên / Admin
					const [examsRes, questionsRes, materialsRes] =
						await Promise.all([
							axiosClient.get("/exams"),
							axiosClient.get("/questions?limit=1"),
							axiosClient.get("/materials?limit=1"),
						]);

					setStats({
						totalExams: examsRes.data.length,
						totalQuestions: questionsRes.data.total ?? 0,
						totalMaterials: materialsRes.data.total ?? 0,
					});
				}
			} catch (error) {
				console.error("Lỗi khi tải dữ liệu Dashboard", error);
			} finally {
				setLoading(false);
			}
		};

		fetchDashboardData();
	}, [user.role]);

	if (loading) {
		return <LoadingState message="Đang tải dữ liệu tổng quan..." />;
	}

	return (
		<div className="tm-page">
			{/* Lời chào và số liệu viết trên bảng */}
			<section className="tm-hero">
				{/* <svg
					className="tm-hero__chalk"
					viewBox="0 0 240 160"
					fill="none"
					aria-hidden="true">
					<path
						d="M12 134.5C80 135.6 160 133.8 232 134.8M120.5 154C119.6 104 121.4 56 120 6"
						stroke="currentColor"
						strokeWidth="1.5"
						strokeLinecap="round"
					/>
					<path
						d="M58 14C76 92 100 133 121 134.5 142 133 166 92 184 14"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
					/>
				</svg> */}
				<h1 className="tm-hero__title">
					Chào mừng trở lại, {user.name}!
				</h1>
				<p className="tm-hero__text">
					{user.role === "guest"
						? "Tài khoản khách được thi thử một lần trong mỗi 7 ngày và có thể xem danh sách tài liệu."
						: user.role === "student"
						? "Cùng tiếp tục rèn luyện và chinh phục các bài toán khó hôm nay nhé."
						: "Chúc thầy/cô một ngày giảng dạy và làm việc hiệu quả."}
				</p>

				{user.role === "guest" ? (
					<dl className="tm-hero__stats">
						<StatCard
							title="Đề thi đang mở"
							value={stats?.availableExams}
						/>
						<StatCard title="Lượt thi thử" value="1 lần / 7 ngày" />
						<StatCard title="Quyền tài liệu" value="Chỉ xem danh sách" />
					</dl>
				) : user.role === "student" ? (
					<dl className="tm-hero__stats">
						<StatCard
							title="Đề thi đang mở"
							value={stats?.availableExams}
						/>
						<StatCard
							title="Đã hoàn thành"
							value={stats?.examsTaken}
							suffix="bài thi"
						/>
						<StatCard
							title="Điểm trung bình"
							value={stats?.averageScore}
						/>
						<StatCard title="Elo hiện tại" value={user.elo ?? 1000} />
					</dl>
				) : (
					<dl className="tm-hero__stats">
						<StatCard
							title="Tổng số đề thi"
							value={stats?.totalExams}
						/>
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

			{/* Quick Actions */}
			<section>
				{/* <h2 className="tm-heading">Truy cập nhanh</h2> */}
				<div className="tm-quick">
					<QuickLink
						to="/exams"
						// icon="exams"
						label="Danh sách đề thi"
					/>
					<QuickLink
						to="/materials"
						// icon="materials"
						label="Tài liệu môn Toán"
					/>
					{user.role === "student" && (
						<QuickLink
							to="/my-results"
							// icon="results"
							label="Bảng điểm cá nhân"
						/>
					)}
					<QuickLink to="/leaderboard" icon="leaderboard" label="Bảng xếp hạng Elo" />
					{["teacher", "admin"].includes(user.role) && (
						<QuickLink
							to="/questions"
							icon="create"
							label="Soạn câu hỏi mới"
						/>
					)}
					{/* {user.role !== "student" && (
						<QuickLink
							to="/materials/new"
							icon="edit"
							label="Soạn tài liệu mới"
						/>
					)} */}
				</div>
			</section>
		</div>
	);
};

// Một số liệu trên bảng (nếu tải dữ liệu lỗi thì hiện dấu gạch ngang)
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
	<Link
		to={to}
		className="tm-quick__link">
		<Icon name={icon} />
		{label}
	</Link>
);

export default Dashboard;
