import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ADMIN_ROLES, VSAT_ROLES } from "../../constants";
import { getParts } from "./vsatSections";
import "./vsatList.css";
import LoadingState from "../../components/LoadingState";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";

const VSATList = () => {
	const { user } = useAuth();
	const canTake = [...VSAT_ROLES, ...ADMIN_ROLES].includes(user?.role);
	const [exams, setExams] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");

	useEffect(() => {
		axiosClient
			.get("/vsat")
			.then(({ data }) => setExams(Array.isArray(data) ? data : []))
			.catch((requestError) =>
				setError(
					getErrorMessage(requestError, "Chưa tải được danh sách đề VSAT"),
				),
			)
			.finally(() => setLoading(false));
	}, []);

	if (loading)
		return (
			<div className="tm-page">
				<LoadingState message="Đang tải đề thi VSAT..." />
			</div>
		);

	return (
		<div className="tm-page vsat-list-page">
			<header className="tm-pagehead vsat-admin-head">
				<div>
					<span className="tower-kicker">LUYỆN THI · MÔN TOÁN</span>
					<h1 className="tm-title">Thi thử V-SAT</h1>
				</div>
				{ADMIN_ROLES.includes(user?.role) && (
					<Link to="/admin/vsat?new=1" className="tm-btn tm-btn--primary">+ Tạo đề V-SAT</Link>
				)}
			</header>
			{error ? <div className="tower-error" role="alert">{error}</div> : exams.length ? (
				<div className="vsat-exam-grid">
					{exams.map((exam, index) => {
						const featured = index === 0;
						const parts = exam.sections ? getParts(exam.sections) : [];
						return (
							<article key={exam._id} className={`vsat-exam-card${featured ? " vsat-featured" : ""}`}>
								<div className="vsat-exam-card__body">
									<div className="vsat-exam-card__meta">
										<span>{featured ? "✦ ĐỀ MỚI NHẤT" : "ĐỀ LUYỆN TẬP"}</span>
										{exam.latestScore != null && <strong>Lần gần nhất {exam.latestScore}/{exam.maxScore}</strong>}
									</div>
									<h2>{exam.title}</h2>
									{exam.description && <p>{exam.description}</p>}
									<div className="vsat-exam-card__stats">
										<span><b>{exam.questionCount}</b> câu</span>
										<span><b>{exam.durationMinutes}</b> phút</span>
										<span><b>{exam.maxScore}</b> điểm</span>
									</div>
									<div className="vsat-part-tags">
										{parts.map((part) => <span key={part.type}>{part.label} · {part.rows.length}</span>)}
									</div>
								</div>
								<div className="vsat-card-action">
									{canTake && exam.latestAttemptId && (
										<Link className="tm-textlink" to={`/vsat/results/${exam.latestAttemptId}`}>Xem bài lần trước</Link>
									)}
									{canTake ? (
										<Link className="tm-btn tm-btn--primary" to={`/vsat/${exam._id}/take`}>
											{exam.latestScore == null ? "Bắt đầu làm đề" : "Làm lại đề"} <span aria-hidden="true">→</span>
										</Link>
									) : <small>Bạn cần được cấp quyền V-SAT để làm bài.</small>}
								</div>
							</article>
						);
					})}
				</div>
			) : (
				<div className="tower-empty">
					<h2>Chưa có đề V-SAT đang mở</h2>
					<p>Bạn có thể quay lại sau khi giáo viên mở đề.</p>
				</div>
			)}
		</div>
	);
};

export default VSATList;
