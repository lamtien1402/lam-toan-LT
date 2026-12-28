import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { MIN_SCORE_FOR_ANSWERS, STUDENT_ROLES } from "../constants";
import LoadingState from "../components/LoadingState";
import StudentExamProgress from "../components/StudentExamProgress";
import { getErrorMessage } from "../services/apiError";
import axiosClient from "../services/axiosClient";
import { toast } from "react-toastify";

const TOP_THREE_STYLES = {
	1: {
		badge: "🥇",
		label: "Hạng 1",
		rowStyle: {
			background:
				"linear-gradient(90deg, rgba(254, 249, 195, 0.72) 0%, rgba(254, 240, 138, 0.36) 100%)",
			boxShadow: "inset 4px 0 0 #eab308",
			fontWeight: 700,
		},
		pillStyle: {
			background: "#fef08a",
			color: "#854d0e",
			border: "1px solid #facc15",
		},
	},
	2: {
		badge: "🥈",
		label: "Hạng 2",
		rowStyle: {
			background:
				"linear-gradient(90deg, rgba(241, 245, 249, 0.92) 0%, rgba(226, 232, 240, 0.45) 100%)",
			boxShadow: "inset 4px 0 0 #94a3b8",
			fontWeight: 600,
		},
		pillStyle: {
			background: "#e2e8f0",
			color: "#334155",
			border: "1px solid #cbd5e1",
		},
	},
	3: {
		badge: "🥉",
		label: "Hạng 3",
		rowStyle: {
			background:
				"linear-gradient(90deg, rgba(255, 237, 213, 0.78) 0%, rgba(254, 215, 170, 0.35) 100%)",
			boxShadow: "inset 4px 0 0 #d97706",
			fontWeight: 600,
		},
		pillStyle: {
			background: "#fed7aa",
			color: "#9a3412",
			border: "1px solid #fdba74",
		},
	},
};

const Leaderboard = () => {
	const { user } = useAuth();
	const [students, setStudents] = useState([]);
	const [loading, setLoading] = useState(true);
	const [showEloRules, setShowEloRules] = useState(false);
	const [progressStudentId, setProgressStudentId] = useState(null);
	const isAdmin = user?.role === "admin";

	useEffect(() => {
		const fetchLeaderboard = async () => {
			try {
				const { data } = await axiosClient.get("/results/leaderboard");
				setStudents(Array.isArray(data) ? data : []);
			} catch (error) {
				toast.error(getErrorMessage(error, "Không thể tải bảng xếp hạng"));
			} finally {
				setLoading(false);
			}
		};
		fetchLeaderboard();
	}, []);

	const currentStudent = user?._id
		? students.find((student) => String(student._id) === String(user._id))
		: null;

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">Bảng xếp hạng học sinh</h1>
					<p className="tm-subtitle">
						Mỗi học sinh bắt đầu với 1.000 Elo. Bảng xếp hạng cập nhật theo Elo
						và thành tích làm bài.
					</p>
				</div>
				{STUDENT_ROLES.includes(user?.role) && (
					<span className="tm-tag">Elo của bạn: {user.elo ?? 1000}</span>
				)}
			</header>

			{!loading && user && (
				<section
					aria-live="polite"
					style={{
						marginBottom: "0.75rem",
						padding: "1.2rem 1.5rem",
						borderRadius: "16px",
						background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)",
						border: "2px solid #4ade80",
						boxShadow: "0 12px 26px -10px rgba(20, 83, 45, 0.24)",
						textAlign: "center",
					}}>
					<p
						style={{
							margin: 0,
							fontSize: "clamp(1.3rem, 2.6vw, 1.9rem)",
							fontWeight: 800,
							lineHeight: 1.35,
							color: "#14532d",
						}}>
						{currentStudent ? (
							<>
								Xếp hạng của bạn hiện tại là{" "}
								<span
									style={{
										fontSize: "1.2em",
										color: "#15803d",
										textDecoration: "underline",
										textUnderlineOffset: "4px",
									}}>
									#{currentStudent.rank}
								</span>{" "}
								({currentStudent.elo} Elo) — Cố gắng thêm nhé!
							</>
						) : (
							<>
								Xếp hạng của bạn hiện tại:{" "}
								<span style={{ color: "#15803d" }}>Chưa có thứ hạng</span> — Cố
								gắng thêm nhé!
							</>
						)}
					</p>
				</section>
			)}

			<div
				style={{
					display: "flex",
					justifyContent: "center",
					marginBottom: "1.25rem",
				}}>
				<button
					type="button"
					className="tm-btn tm-btn--ghost"
					aria-expanded={showEloRules}
					aria-controls="elo-rules-content"
					onClick={() => setShowEloRules((prev) => !prev)}>
					{showEloRules ? "Ẩn quy luật tính Elo" : "Xem quy luật tính Elo"}
				</button>
			</div>

			{showEloRules && (
				<section
					id="elo-rules-content"
					className="tm-sheet tm-elo-rules"
					aria-labelledby="elo-rules-title"
					style={{ marginBottom: "1.25rem" }}>
					<div className="tm-elo-rules__heading">
						<h2 className="tm-heading" id="elo-rules-title" style={{ margin: 0 }}>
							Quy luật tính Elo
						</h2>
						<span className="tm-tag">Khởi đầu: 1.000 Elo</span>
					</div>
					<div className="tm-elo-rules__tablewrap">
						<table className="tm-table tm-elo-rules__table">
							<caption className="tm-elo-rules__caption">
								Điểm bài thi quy đổi thành Elo cho mỗi đề
							</caption>
							<thead>
								<tr>
									<th scope="col">Điểm bài thi</th>
									<th scope="col">Elo của đề</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<td>Đạt 10 điểm</td>
									<td className="tm-elo-rules__points">+20 Elo</td>
								</tr>
								<tr>
									<td>Từ 9,5 đến dưới 10 điểm</td>
									<td className="tm-elo-rules__points">+15 Elo</td>
								</tr>
								<tr>
									<td>Từ 9 đến dưới 9,5 điểm</td>
									<td className="tm-elo-rules__points">+12 Elo</td>
								</tr>
								<tr>
									<td>Từ 8 đến dưới 9 điểm</td>
									<td className="tm-elo-rules__points">+10 Elo</td>
								</tr>
								<tr>
									<td>Từ 7 đến dưới 8 điểm</td>
									<td className="tm-elo-rules__points">+5 Elo</td>
								</tr>
								<tr>
									<td>Dưới 7 điểm</td>
									<td className="tm-elo-rules__points">+0 Elo</td>
								</tr>
							</tbody>
						</table>
					</div>
					<div className="tm-elo-rules__notes">
						<div className="tm-elo-rules__note">
							<strong>Giới hạn mỗi đề</strong>
							<p>
								Chỉ tính 3 lượt nộp bài hợp lệ đầu tiên và lấy mức Elo cao nhất.
								Nếu lượt sau đạt mức cao hơn, chỉ cộng phần chênh lệch; không cộng
								dồn cả 3 lượt.
							</p>
						</div>
						<div className="tm-elo-rules__note">
							<strong>Chốt Elo khi mở đáp án</strong>
							<p>
								Nếu em mở lời giải hoặc toàn bộ đáp án ở một trong 3 lượt đầu, Elo của đề được chốt theo lượt đó.
								Toàn bộ đáp án mặc định mở từ {MIN_SCORE_FOR_ANSWERS} điểm. Admin có thể đặt ngưỡng riêng cho từng đề.
							</p>
						</div>
						<div className="tm-elo-rules__note">
							<strong>Lượt không tính Elo</strong>
							<p>
								Bài thi thử của khách và lượt làm ở chế độ luyện tập không được tính
								Elo.
							</p>
						</div>
						<div className="tm-elo-rules__note">
							<strong>Khi bằng Elo</strong>
							<p>
								Ưu tiên điểm tốt nhất trung bình mỗi đề, rồi số đề đã hoàn thành.
								Nếu vẫn bằng nhau, ưu tiên tài khoản đăng ký sớm hơn; nếu vẫn bằng,
								xếp theo tên theo thứ tự tiếng Việt.
							</p>
						</div>
					</div>
				</section>
			)}

			{loading ? (
				<LoadingState message="Đang tải bảng xếp hạng..." />
			) : students.length === 0 ? (
				<div className="tm-state">Chưa có học sinh trong bảng xếp hạng.</div>
			) : (
				<div className="tm-tablewrap" role="region" aria-label="Bảng xếp hạng Elo">
					<table className="tm-table">
						<thead>
							<tr>
								<th>Hạng</th>
								<th>Học sinh</th>
								<th>Elo</th>
								<th>{isAdmin ? "Điểm TB đề thường tốt nhất" : "Điểm TB tốt nhất"}</th>
								<th>Số đề đã làm</th>
							</tr>
						</thead>
						<tbody>
							{students.map((student) => {
								const isMe = String(student._id) === String(user?._id);
								const topStyle = TOP_THREE_STYLES[student.rank];

								const rowStyle = topStyle
									? {
											...topStyle.rowStyle,
											...(isMe
												? { outline: "2px solid #22c55e", outlineOffset: "-2px" }
												: {}),
										}
									: isMe
										? { background: "#f0fdf4", fontWeight: 600 }
										: undefined;

								return (
									<tr key={student._id} style={rowStyle}>
										<td>
											{topStyle ? (
												<span
													title={topStyle.label}
													style={{
														display: "inline-flex",
														alignItems: "center",
														gap: "0.35rem",
														padding: "0.2rem 0.55rem",
														borderRadius: "999px",
														fontSize: "0.9em",
														fontWeight: 700,
														...topStyle.pillStyle,
													}}>
													<span>{topStyle.badge}</span>
													<span>#{student.rank}</span>
												</span>
											) : (
												<strong>#{student.rank}</strong>
											)}
										</td>
										<td className="tm-table__name">
											{student.name}
											{isMe && <span className="tm-meta"> (bạn)</span>}
										</td>
										<td>
											<span
												className="tm-score"
												style={
													topStyle
														? { fontSize: "1.05em", fontWeight: 800 }
														: undefined
												}>
												{student.elo}
											</span>
										</td>
										<td>
											{student.examsAttempted
												? student.averageBestScore.toFixed(2)
												: "—"}
										</td>
										<td>
											{student.examsAttempted + (isAdmin ? (student.vsatExamCount ?? 0) : 0)}
											{isAdmin && <> đề{" "}<button type="button" className="tm-textlink" aria-label={`Chi tiết đề đã thi của ${student.name}`}
												onClick={() => setProgressStudentId(student._id)}>Chi tiết</button></>}
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			)}
			{isAdmin && progressStudentId && <StudentExamProgress studentId={progressStudentId} key={progressStudentId}
				onClose={() => setProgressStudentId(null)} />}
		</div>
	);
};

export default Leaderboard;
