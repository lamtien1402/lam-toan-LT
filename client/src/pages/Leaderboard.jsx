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
						Mỗi học sinh bắt đầu với 1.000 Elo. Cách tính điểm và xếp hạng
						được trình bày bên dưới.
					</p>
				</div>
				{user?.role === "student" && (
					<span className="tm-tag">Elo của bạn: {user.elo ?? 1000}</span>
				)}
			</header>

			<section className="tm-sheet tm-elo-rules" aria-labelledby="elo-rules-title">
				<div className="tm-elo-rules__heading">
					<h2 className="tm-heading" id="elo-rules-title">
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
								<td>Từ 10 điểm trở lên</td>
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
							Nếu đạt từ 9 điểm và mở đáp án ở một trong 3 lượt đầu, Elo của đề
							được chốt theo lượt đó. Những lượt sau không làm thay đổi Elo của đề
							này.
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
