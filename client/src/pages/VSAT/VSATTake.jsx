import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import LoadingState from "../../components/LoadingState";
import { useAuth } from "../../context/AuthContext";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import { getParts } from "./vsatSections";
import VSATRoom from "./VSATRoom";
import { vsatTopicLocation } from "./vsatTopicLocation";

export default function VSATTake() {
	const { id } = useParams();
	return <ExamEntry key={id} id={id} />;
}

function ExamEntry({ id }) {
	const { user } = useAuth();
	const navigate = useNavigate();
	const { search } = useLocation();
	const { listPath, topicQuery } = vsatTopicLocation(search);
	const [data, setData] = useState(null);
	const [error, setError] = useState("");
	const [starting, setStarting] = useState(false);

	useEffect(() => {
		let current = true;
		axiosClient.get(`/vsat/${id}/take`)
			.then(({ data: response }) => {
				if (!current) return;
				if (response.expiredAttemptId) navigate(`/vsat/results/${response.expiredAttemptId}${topicQuery}`, { replace: true });
				else setData(response);
			})
			.catch((err) => { if (current) setError(getErrorMessage(err, "Chưa tải được đề thi V-SAT")); });
		return () => { current = false; };
	}, [id, navigate, topicQuery]);

	async function startAttempt() {
		try {
			setStarting(true);
			const { data: attempt } = await axiosClient.post(`/vsat/${id}/start`);
			setData((current) => ({ ...current, activeAttempt: attempt }));
		} catch (err) {
			toast.error(getErrorMessage(err, "Chưa bắt đầu được bài thi"));
			setStarting(false);
		}
	}

	if (error) return <div className="tm-state"><p>{error}</p><Link to={listPath} className="tm-btn tm-btn--primary">Về danh sách đề</Link></div>;
	if (!data) return <LoadingState message="Đang mở phòng thi V-SAT..." />;
	const { exam, activeAttempt, latestResult } = data;
	if (activeAttempt) return <VSATRoom exam={exam} attempt={activeAttempt} listPath={listPath} topicQuery={topicQuery}
		isTest={user?.role === "test"} />;
	const parts = getParts(exam.sections);

	return (
		<div className="tm-page vsat-take-page">
			<section className="tm-sheet tm-stack vsat-exam-entry">
				<header>
					<span className="tm-tag">V-SAT · Toán</span>
					<h1 className="tm-title">{exam.title}</h1>
				</header>
				{exam.description && <p>{exam.description}</p>}
				<div className="tm-result-stats">
					<div className="tm-tile"><span className="tm-tile__label">{parts.length} phần thi</span><strong>{exam.questionCount} câu</strong></div>
					<div className="tm-tile"><span className="tm-tile__label">Thời gian làm bài</span><strong>{exam.durationMinutes} phút</strong></div>
					<div className="tm-tile"><span className="tm-tile__label">Điểm tối đa</span><strong>{exam.maxScore} điểm</strong></div>
				</div>
				<div className="tm-meta">
					{parts.map(({ type, label, rows }) => <span className="tm-tag" key={type}>{label} · {rows.length} câu</span>)}
				</div>
				<p className="tm-meta">Đáp án được tự động lưu. Đồng hồ tiếp tục chạy khi em rời trang.</p>
				<div className="tm-actions">
					<button type="button" className="tm-btn tm-btn--primary" disabled={starting} onClick={startAttempt}>
						{starting ? "Đang mở đề..." : latestResult ? "Làm lại đề" : "Bắt đầu làm bài"}
					</button>
					{latestResult && <Link className="tm-btn tm-btn--ghost" to={`/vsat/results/${latestResult._id}${topicQuery}`}>
						Xem bài lần trước · {latestResult.rawScore}/{latestResult.maxScore} điểm
					</Link>}
					<Link to={listPath} className="tm-btn tm-btn--ghost">Về danh sách đề</Link>
				</div>
			</section>
		</div>
	);
}
