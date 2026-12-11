import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { formatDate, formatDuration } from "../../constants";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";

const MyResults = () => {
	const [results, setResults] = useState([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const fetchResults = async () => {
			try {
				const { data } = await axiosClient.get("/results/my-results");
				setResults(data);
			} catch (error) {
				toast.error(getErrorMessage(error, "Lỗi tải lịch sử làm bài"));
			} finally {
				setLoading(false);
			}
		};
		fetchResults();
	}, []);

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<h1 className="tm-title">Lịch sử làm bài của bạn</h1>
			</header>

			{loading ? (
				<LoadingState message="Đang tải lịch sử làm bài..." />
			) : results.length === 0 ? (
				<div className="tm-state">
					<p>Bạn chưa hoàn thành bài thi nào.</p>
					<Link
						to="/exams"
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
							{results.map((r) => (
								<tr key={r._id}>
									<td className="tm-table__name">{r.exam?.title}</td>
									<td>
										<span className="tm-score">{r.score}</span>
									</td>
									<td>
										{r.correctCount} / {r.totalQuestions}
									</td>
									<td>{formatDuration(r.timeTaken)}</td>
									<td>{formatDate(r.createdAt)}</td>
									<td>
										<Link
											to={`/results/${r._id}`}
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
