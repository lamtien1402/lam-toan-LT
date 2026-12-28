import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import LoadingState from "../../components/LoadingState";
import { ADMIN_ROLES, formatDate, VSAT_ROLES } from "../../constants";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import { topicCompletionPercent } from "./vsatProgress";
import VSATTopicGradeLabel from "./VSATTopicGradeLabel";
import "./vsatTopics.css";

const scoreFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

export default function VSATMyProgress() {
	const { user } = useAuth();
	const canReview = [...VSAT_ROLES, ...ADMIN_ROLES].includes(user?.role);
	const [data, setData] = useState(null);
	const [error, setError] = useState("");

	useEffect(() => {
		let current = true;
		axiosClient.get("/vsat/my-progress")
			.then((response) => { if (current) setData(response.data); })
			.catch((requestError) => {
				if (current) setError(getErrorMessage(requestError, "Chưa tải được tiến độ V-SAT"));
			});
		return () => { current = false; };
	}, []);

	return (
		<div className="tm-page vsat-my-progress">
			<header className="tm-pagehead">
				<div>
					<Link className="tm-textlink" to="/vsat">← Phòng thi thử V-SAT</Link>
					<h1 className="tm-title">Tiến độ của tôi</h1>
				</div>
				<Link to="/vsat/topics/general" className="tm-btn vsat-general-link">
					Đề thi thử tổng hợp <span aria-hidden="true">→</span>
				</Link>
			</header>
			{error ? <p className="tm-state" role="alert">{error}</p> : !data ? (
				<LoadingState message="Đang tải tiến độ V-SAT..." />
			) : <>
				<section className="tm-stack" aria-labelledby="vsat-progress-topics">
					<h2 className="tm-heading" id="vsat-progress-topics">Tiến độ theo chủ đề</h2>
					{data.topics.length ? (
						<ul className="vsat-progress-grid">
							{data.topics.map(({ _id, title, grades, completedCount, examCount }) => {
								const percent = topicCompletionPercent(completedCount, examCount);
								return (
									<li className="tm-sheet vsat-progress-card" key={_id}>
										<div>
											<Link className="tm-row__link" to={`/vsat/topics/${_id}`}>{title}</Link>
											{" "}<VSATTopicGradeLabel grades={grades} />
											<span className="tm-meta">{examCount ? `Đã nộp ${completedCount}/${examCount} đề đang mở` : "Chưa có đề đang mở"}</span>
										</div>
										<strong className="vsat-progress-percent">{percent}%</strong>
										<div className="vsat-progress-track" aria-hidden="true">
											<span style={{ width: `${percent}%` }} />
										</div>
									</li>
								);
							})}
						</ul>
					) : <p className="tm-state">Chưa có chủ đề luyện thi.</p>}
				</section>

				<section className="tm-stack" aria-labelledby="vsat-progress-scores">
					<div className="tm-pagehead">
						<h2 className="tm-heading" id="vsat-progress-scores">Điểm thi thử tổng hợp</h2>
						<span className="tm-meta">Đã nộp {data.general.completedCount}/{data.general.examCount} đề đang mở</span>
					</div>
					{data.general.scores.length ? (
						<div className="tm-tablewrap" role="region" aria-label="Điểm thi thử V-SAT tổng hợp" tabIndex={0}>
							<table className="tm-table vsat-progress-score-table" role="table">
								<thead role="rowgroup"><tr role="row">
									<th scope="col">Tên đề</th>
									<th scope="col">Điểm gần nhất</th>
									<th scope="col">Số lần nộp</th>
									<th scope="col">Ngày nộp gần nhất</th>
								</tr></thead>
								<tbody role="rowgroup">{data.general.scores.map((score) => (
									<tr key={score._id} role="row">
										<td role="cell">{canReview
											? <Link className="tm-textlink" to={`/vsat/results/${score.latestAttemptId}?topic=general`}>{score.title}</Link>
											: score.title}</td>
										<td role="cell"><span className="vsat-score-mobile-label" aria-hidden="true">Điểm gần nhất</span>
											<strong className="vsat-progress-percent">{score.rawScore == null ? "—" : scoreFormat.format(score.rawScore)}
											{score.maxScore != null && ` / ${scoreFormat.format(score.maxScore)}`}</strong></td>
										<td role="cell"><span className="vsat-score-mobile-label" aria-hidden="true">Số lần nộp</span>{score.attemptCount}</td>
										<td role="cell"><span className="vsat-score-mobile-label" aria-hidden="true">Ngày nộp gần nhất</span>{formatDate(score.submittedAt)}</td>
									</tr>
								))}</tbody>
							</table>
						</div>
					) : <p className="tm-state">Bạn chưa nộp bài nào trong mục đề thi thử tổng hợp.</p>}
				</section>
			</>}
		</div>
	);
}
