import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import LoadingState from "../components/LoadingState";
import { getErrorMessage } from "../services/apiError";
import axiosClient from "../services/axiosClient";
import { toast } from "react-toastify";

const Leaderboard = () => {
	const { user } = useAuth();
	const [students, setStudents] = useState([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const fetchLeaderboard = async () => {
			try {
				const { data } = await axiosClient.get("/results/leaderboard");
				setStudents(data);
			} catch (error) {
				toast.error(getErrorMessage(error, "Không thể tải bảng xếp hạng"));
			} finally {
				setLoading(false);
			}
		};
		fetchLeaderboard();
	}, []);

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">Bảng xếp hạng học sinh</h1>
					<p className="tm-subtitle">
						Xếp theo Elo; nếu bằng Elo, ưu tiên điểm tốt nhất trung bình mỗi đề,
						rồi đến số đề đã hoàn thành. Nếu vẫn bằng nhau, ưu tiên tài khoản đăng ký sớm hơn.
					</p>
				</div>
				{user?.role === "student" && (
					<span className="tm-tag">Elo của bạn: {user.elo ?? 1000}</span>
				)}
			</header>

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
								<th>Điểm TB tốt nhất</th>
								<th>Số đề đã làm</th>
							</tr>
						</thead>
						<tbody>
							{students.map((student) => (
								<tr key={student._id}>
									<td><strong>{student.rank}</strong></td>
									<td className="tm-table__name">
										{student.name}
										{student._id === user?._id && <span className="tm-meta"> (bạn)</span>}
									</td>
									<td><span className="tm-score">{student.elo}</span></td>
									<td>
										{student.examsAttempted
											? student.averageBestScore.toFixed(2)
											: "—"}
									</td>
									<td>{student.examsAttempted}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
};

export default Leaderboard;
