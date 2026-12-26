import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { formatDate, formatDuration, VSAT_ROLES } from "../../constants";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";

const MyResults = () => {
	const { user } = useAuth();
	const canTakeVSAT = VSAT_ROLES.includes(user?.role);
	const [results, setResults] = useState([]);
	const [loading, setLoading] = useState(true);
	const [filter, setFilter] = useState("all");

	useEffect(() => {
		let current = true;
		const fetchResults = async () => {
			const load = async (url, message) => {
				try { return (await axiosClient.get(url)).data; }
				catch (error) {
					if (current) toast.error(getErrorMessage(error, message));
					return [];
				}
			};
			const [normal, vsat] = await Promise.all([
				load("/results/my-results", "Lỗi tải lịch sử làm bài"),
				canTakeVSAT ? load("/vsat/my-results", "Chưa tải được lịch sử V-SAT") : [],
			]);
			if (!current) return;
			const attempts = vsat.map((r) => ({
				...r, vsat: true, createdAt: r.submittedAt, score: `${r.rawScore}/${r.maxScore}`,
			}));
			setResults([...normal, ...attempts].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
			setLoading(false);
		};
		fetchResults();
		return () => { current = false; };
	}, [canTakeVSAT]);
	const visible = results.filter((r) => filter === "all" || (filter === "vsat" ? r.vsat : !r.vsat));

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<h1 className="tm-title">Lịch sử làm bài của bạn</h1>
				{canTakeVSAT && <select className="tm-input" style={{ width: "auto" }} value={filter}
					aria-label="Loại đề thi" onChange={(e) => setFilter(e.target.value)}>
					<option value="all">Tất cả đề</option>
					<option value="vsat">V-SAT</option>
					<option value="normal">Đề thường</option>
				</select>}
			</header>

			{loading ? (
				<LoadingState message="Đang tải lịch sử làm bài..." />
			) : visible.length === 0 ? (
				<div className="tm-state">
					<p>Bạn chưa hoàn thành bài thi nào.</p>
					<Link
						to={filter === "vsat" ? "/vsat" : "/exams"}
						className="tm-btn tm-btn--primary">
						Xem danh sách đề thi
					</Link>
				</div>
			) : (
				<div
					className="tm-tablewrap"
					tabIndex={0}
					role="region"
					aria-label="Bảng lịch sử làm bài">
					<table className="tm-table">
						<thead>
							<tr>
								<th>Tên đề thi</th>
								<th>Điểm</th>
								<th>Số câu đúng</th>
								<th>Thời gian làm</th>
								<th>Ngày nộp</th>
								<th aria-label="Xem lại" />
							</tr>
						</thead>
						<tbody>
							{visible.map((r) => (
								<tr key={`${r.vsat ? "vsat" : "exam"}-${r._id}`}>
									<td className="tm-table__name">{r.vsat ? <><span className="tm-tag">V-SAT</span> {r.title}</> : r.exam?.title}</td>
									<td>
										<span className="tm-score">{r.score}</span>
										{r.essayMaxScore > 0 && r.essayScore == null && <small className="tm-table__sub">Chờ tự chấm</small>}
									</td>
									<td>
										{r.correctCount} / {r.totalQuestions}
									</td>
									<td>{formatDuration(r.timeTaken)}</td>
									<td>{formatDate(r.createdAt)} {r.vsat && new Date(r.createdAt).toLocaleTimeString("vi-VN")}</td>
									<td>
										<Link
											to={`${r.vsat ? "/vsat" : ""}/results/${r._id}`}
											className="tm-textlink">
											Xem lại
										</Link>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
};

export default MyResults;
