import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import MathText from "../../components/MathText";
import { useAuth } from "../../context/AuthContext";
import { canManage, DIFFICULTY_LABELS } from "../../constants";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";

// Xem toàn bộ đề thi. Tắt đáp án để in đề phát cho học sinh
const ExamDetail = () => {
	const { id } = useParams();
	const navigate = useNavigate();
	const { user } = useAuth();
	const [exam, setExam] = useState(null);
	const [showAnswers, setShowAnswers] = useState(true);

	useEffect(() => {
		axiosClient
			.get(`/exams/${id}/teacher`)
			.then(({ data }) => setExam(data))
			.catch((error) => {
				toast.error(getErrorMessage(error, "Không thể tải đề thi"));
				navigate("/exams");
			});
	}, [id, navigate]);

	if (!exam) return <LoadingState message="Đang tải đề thi..." />;

	const isOwner = canManage(user, exam.createdBy?._id);

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">{exam.title}</h1>
					<p className="tm-meta">
						<span className="tm-tag">Lớp {exam.grade}</span>
						<span>{exam.duration} phút</span>
						<span>{exam.questions.length} câu</span>
						{exam.maxAttempts > 0 && (
							<span className="tm-no-print">
								Tối đa {exam.maxAttempts} lượt
							</span>
						)}
						{exam.createdBy?.name && <span>{exam.createdBy.name}</span>}
						<span
							className={
								exam.isActive
									? "tm-badge tm-badge--open tm-no-print"
									: "tm-badge tm-no-print"
							}>
							{exam.isActive ? "Đang mở" : "Đã đóng"}
						</span>
					</p>
				</div>
				<div className="tm-actions tm-no-print">
					<Link
						to="/exams"
						className="tm-btn tm-btn--ghost">
						Về danh sách
					</Link>
					{isOwner && (
						<>
							<Link
								to={`/exams/${id}/results`}
								className="tm-btn tm-btn--ghost">
								Bảng điểm
							</Link>
							<Link
								to={`/exams/${id}/edit`}
								className="tm-btn tm-btn--ghost">
								Sửa
							</Link>
						</>
					)}
					<button
						type="button"
						className="tm-btn tm-btn--primary"
						onClick={() => window.print()}>
						In đề
					</button>
				</div>
			</header>

			{exam.description && <p className="tm-subtitle">{exam.description}</p>}

			<label className="tm-check tm-no-print">
				<input
					type="checkbox"
					checked={showAnswers}
					onChange={(e) => setShowAnswers(e.target.checked)}
				/>
				Hiện đáp án và lời giải
			</label>

			<section className="tm-stack">
				{exam.questions.map((q, index) => (
					<article
						key={q._id}
						className="tm-q">
						<div className="tm-q__content">
							<strong>Câu {index + 1}. </strong>
							<MathText>{q.content}</MathText>
						</div>
						<div className="tm-answers">
							{q.options.map((opt) => (
								<div
									key={opt.label}
									className={
										showAnswers && q.correctAnswer === opt.label
											? "tm-answer tm-answer--correct"
											: "tm-answer"
									}>
									<span className="tm-bubble">{opt.label}</span>
									<span>
										<MathText>{opt.text}</MathText>
									</span>
								</div>
							))}
						</div>
						{showAnswers && q.explanation && (
							<p className="tm-explain">
								<strong>Lời giải: </strong>
								<MathText>{q.explanation}</MathText>
							</p>
						)}
						<div className="tm-meta tm-no-print">
							<span className="tm-tag">{q.topic}</span>
							<span className={`tm-level tm-level--${q.difficulty}`}>
								{DIFFICULTY_LABELS[q.difficulty]}
							</span>
						</div>
					</article>
				))}
			</section>
		</div>
	);
};

export default ExamDetail;
