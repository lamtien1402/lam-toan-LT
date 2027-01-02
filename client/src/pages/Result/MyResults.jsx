import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { formatDate, formatDuration, VSAT_ROLES } from "../../constants";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";
import CompletedExamMark from "../../components/CompletedExamMark";

const MyResults = () => {
	const { user } = useAuth();
	const [params] = useSearchParams();
	const examFilterId = params.get("exam") || "";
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
			const attemptCounts = new Map();
			const attempts = [...normal, ...vsat.map((r) => ({
				...r, vsat: true, createdAt: r.submittedAt, score: r.rawScore,
			}))]
				.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
				.map((r) => {
					const key = `${r.vsat ? "vsat" : "exam"}:${r.examId || r.exam?._id || r.exam || r._id}`;
					const previous = attemptCounts.get(key) || 0;
					const attemptNumber = Number.isInteger(r.attemptNumber) && r.attemptNumber > 0
						? r.attemptNumber
						: previous + 1;
					attemptCounts.set(key, Math.max(previous, attemptNumber));
					return { ...r, attemptNumber };
				});
			setResults(attempts.reverse());
			setLoading(false);
		};
		fetchResults();
		return () => { current = false; };
	}, [canTakeVSAT]);
	const visible = results.filter((r) =>
		(!examFilterId || (!r.vsat && String(r.exam?._id || r.exam) === examFilterId)) &&
		(examFilterId || filter === "all" || (filter === "vsat" ? r.vsat : !r.vsat))
	);
	const examTitle = examFilterId
		? results.find((r) => !r.vsat && String(r.exam?._id || r.exam) === examFilterId)?.exam?.title
		: null;

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<h1 className="tm-title">{examFilterId ? `Lịch sử điểm${examTitle ? `: ${examTitle}` : " của đề thi"}` : "Lịch sử làm bài của bạn"}</h1>
				{examFilterId
					? <Link to="/exams" className="tm-btn tm-btn--ghost">Về phòng thi thử</Link>
					: canTakeVSAT && <select className="tm-input" style={{ width: "auto" }} value={filter}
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
				<p>{examFilterId ? "Bạn chưa có lượt làm nào cho đề này." : "Bạn chưa hoàn thành bài thi nào."}</p>
					<Link
						to={!examFilterId && filter === "vsat" ? "/vsat" : "/exams"}
						className="tm-btn tm-btn--primary">
						Xem danh sách đề thi
					</Link>
				</div>
			) : (
				<ul className="tm-exam-grid" aria-label="Các lượt làm bài">
					{visible.map((r) => {
						const title = (r.vsat ? r.title : r.exam?.title) || "Đề thi";
						return (
							<li className="tm-exam-card tm-exam-card--completed" key={`${r.vsat ? "vsat" : "exam"}-${r._id}`}>
								<h2 className="tm-exam-card__title">
									<span className="tm-exam-card__clover" aria-hidden="true">🍀</span>{title}
								</h2>
								<div className="tm-exam-card__info">
									<div className="tm-meta tm-exam-card__meta">
										{r.vsat && <span className="tm-tag">VSAT</span>}
										<span className="tm-tag">Lần {r.attemptNumber}</span>
										<span>{r.correctCount}/{r.totalQuestions} câu đúng</span>
										<span>{formatDuration(r.timeTaken)}</span>
										<time dateTime={r.createdAt}>Nộp {formatDate(r.createdAt)}{r.vsat && ` · ${new Date(r.createdAt).toLocaleTimeString("vi-VN")}`}</time>
									</div>
									<CompletedExamMark score={r.score} scale={r.vsat ? r.maxScore : undefined} scoreLabel="Điểm lần này" />
									{r.essayMaxScore > 0 && r.essayScore == null && <span className="tm-meta">Chờ tự chấm</span>}
								</div>
								<div className="tm-exam-card__actions">
									<Link to={`${r.vsat ? "/vsat" : ""}/results/${r._id}`}
										className="tm-btn tm-exam-card__history-link" aria-label={`Xem lại ${title}, lần ${r.attemptNumber}`}>
										Xem lại
									</Link>
								</div>
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
};

export default MyResults;
