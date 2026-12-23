import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import LoadingState from "../../components/LoadingState";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import { getParts } from "./vsatSections";
import VSATRoom from "./VSATRoom";

export default function VSATTake() {
	const { id } = useParams();
	return <ExamEntry key={id} id={id} />;
}

function ExamEntry({ id }) {
	const navigate = useNavigate();
	const [data, setData] = useState(null);
	const [error, setError] = useState("");
	const [starting, setStarting] = useState(false);

	useEffect(() => {
		let current = true;
		axiosClient.get(`/vsat/${id}/take`)
			.then(({ data: response }) => {
				if (!current) return;
				if (response.expiredAttemptId) navigate(`/vsat/results/${response.expiredAttemptId}`, { replace: true });
				else setData(response);
			})
			.catch((err) => { if (current) setError(getErrorMessage(err, "Chưa tải được đề thi V-SAT")); });
		return () => { current = false; };
	}, [id, navigate]);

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

	if (error) return <div className="tm-state"><p>{error}</p><Link to="/vsat" className="tm-btn tm-btn--primary">Về danh sách đề</Link></div>;
	if (!data) return <LoadingState message="Đang mở phòng thi V-SAT..." />;
	const { exam, activeAttempt, latestResult } = data;
	if (activeAttempt) return <VSATRoom exam={exam} attempt={activeAttempt} />;
	const parts = getParts(exam.sections);

	return (
		<div className="tm-page vsat-take-page">
			<div className="vsat-exam-entry">
				<div className="vsat-exam-entry__icon">V</div>
				<span className="tower-kicker">ĐỀ THI THỬ V-SAT · MÔN TOÁN</span>
				<h1>{exam.title}</h1>
				{exam.description && <p>{exam.description}</p>}
				<div className="vsat-exam-rules">
					<div><strong>{exam.questionCount} câu hỏi</strong><span>{parts.length} phần thi</span></div>
					<div><strong>{exam.durationMinutes} phút</strong><span>Thời gian làm bài</span></div>
					<div><strong>{exam.maxScore} điểm</strong><span>Điểm tối đa</span></div>
				</div>
				<ul className="vsat-exam-entry__notes">
					<li>{parts.map((part) => part.label + " (" + part.rows.length + " câu)").join(" · ")}</li>
					<li>Đáp án được tự động lưu. Đồng hồ tiếp tục chạy khi bạn rời trang.</li>
					<li>Sau khi nộp, bạn có thể xem lại điểm và đối chiếu từng câu.</li>
				</ul>
				{latestResult && <p><Link className="tm-textlink" to={`/vsat/results/${latestResult._id}`}>
					Xem bài lần trước · {latestResult.rawScore}/{latestResult.maxScore} điểm
				</Link></p>}
				<button type="button" className="tm-btn tm-btn--primary" disabled={starting} onClick={startAttempt}>
					{starting ? "Đang mở đề..." : latestResult ? "Làm lại đề" : "Bắt đầu làm bài"} <span aria-hidden="true">→</span>
				</button>
				<Link to="/vsat" className="vsat-exam-entry__back">← Danh sách đề</Link>
			</div>
		</div>
	);
}
