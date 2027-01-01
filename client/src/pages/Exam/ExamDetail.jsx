import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import MathText from "../../components/MathText";
import { useAuth } from "../../context/AuthContext";
import { canManage, DIFFICULTY_LABELS } from "../../constants";
import { confirmDialog } from "../../services/dialogs";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";

const ExamInlineEditor = lazy(() => import("./ExamInlineEditor"));

// Xem toàn bộ đề thi. Tắt đáp án để in đề phát cho học sinh
const ExamDetail = () => {
	const { id } = useParams();
	const [searchParams] = useSearchParams();
	const shouldExportPdf = searchParams.get("exportPdf") === "1";
	const includeAnswers = searchParams.get("includeAnswers") !== "0";
	const navigate = useNavigate();
	const { user } = useAuth();
	const [exam, setExam] = useState(null);
	const [showAnswers, setShowAnswers] = useState(includeAnswers);
	const [resetting, setResetting] = useState(false);
	const [editing, setEditing] = useState(null);

	useEffect(() => setShowAnswers(includeAnswers), [includeAnswers]);

	useEffect(() => {
		axiosClient
			.get(`/exams/${id}/teacher`)
			.then(({ data }) => {
				setEditing(null);
				const solutions = new Map((data.questionSolutions || []).map((solution) => [String(solution.questionId), solution]));
				setExam({
					...data,
					questions: (data.questions || []).map((question) => ({
						...question,
						...(solutions.get(String(question._id)) || {}),
					})),
				});
			})
			.catch((error) => {
				toast.error(getErrorMessage(error, "Không thể tải đề thi"));
				navigate("/exams");
			});
	}, [id, navigate]);

	useEffect(() => {
		if (!exam || !shouldExportPdf || showAnswers !== includeAnswers) return undefined;
		let cancelled = false;
		let printTimer;
		const previousTitle = document.title;
		document.title = String(exam.title || "De-thi").replace(/[\\/:*?"<>|]+/g, "-").trim() || "De-thi";
		const restoreTitle = () => { document.title = previousTitle; };
		window.addEventListener("afterprint", restoreTitle, { once: true });
		Promise.all(Array.from(document.images, (image) =>
			typeof image.decode === "function" ? image.decode().catch(() => {}) : Promise.resolve(),
		)).then(() => {
			if (!cancelled) printTimer = window.setTimeout(() => window.print(), 120);
		});
		return () => {
			cancelled = true;
			window.clearTimeout(printTimer);
			window.removeEventListener("afterprint", restoreTitle);
			restoreTitle();
		};
	}, [exam, shouldExportPdf, includeAnswers, showAnswers]);

	const handleResetExam = async () => {
		if (!exam || resetting) return;

		const ok = await confirmDialog({
			title: "Reset lại đề thi?",
			text: `Toàn bộ bài làm, lượt đang thi và phần Elo từ đề "${exam.title}" của học sinh sẽ bị xóa/hoàn lại. Đề thi vẫn được giữ nguyên.`,
			confirmText: "Reset đề",
			danger: true,
		});
		if (!ok) return;

		setResetting(true);
		try {
			const { data } = await axiosClient.post(`/exams/${id}/reset`);
			toast.success(
				data?.message ||
					`Đã reset ${data?.deletedResultsCount ?? 0} bài làm và cập nhật Elo cho ${data?.eloResetStudents ?? 0} học sinh`,
			);
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể reset đề thi"));
		} finally {
			setResetting(false);
		}
	};

	if (!exam) return <LoadingState message="Đang tải đề thi..." />;

	const isOwner = canManage(user, exam.createdBy?._id);
	const isAdmin = user?.role === "admin";
	const canEditItem = isAdmin && exam.examType !== "pdf" && !shouldExportPdf;
	const handleItemSaved = ({ questionId, question, essayIndex, essayQuestion, updatedAt }) => {
		setExam((current) => ({
			...current,
			updatedAt,
			...(questionId && {
				questions: current.questions.map((item) => item._id === questionId ? { ...item, ...question } : item),
			}),
			...(essayIndex !== undefined && {
				essayQuestions: current.essayQuestions.map((item, index) => index === essayIndex ? essayQuestion : item),
			}),
		}));
		setEditing(null);
	};
	const renderItemEditor = (item, index, essay = false) => {
		if (!canEditItem) return null;
		const key = essay ? `essay-${index}` : item._id;
		if (editing?.key === key) {
			return (
				<Suspense fallback={<LoadingState message="Đang mở khung chỉnh sửa..." />}>
					<ExamInlineEditor key={`${key}-${editing.mode}`} examId={id} updatedAt={exam.updatedAt}
						item={item} index={index} mode={editing.mode} essay={essay}
						points={exam.questionConfigs?.find(({ questionId }) => questionId === key)?.points}
						onSaved={handleItemSaved} onClose={() => setEditing(null)} />
				</Suspense>
			);
		}
		const label = essay ? `câu tự luận ${index + 1}` : `câu ${index + 1}`;
		return (
			<div className="tm-actions tm-no-print">
				<button type="button" className="tm-btn tm-btn--ghost" disabled={Boolean(editing)}
					aria-label={`Sửa ${label}`}
					onClick={() => setEditing({ key, mode: "question" })}>Sửa câu</button>
				<button type="button" className="tm-btn tm-btn--ghost" disabled={Boolean(editing)}
					aria-label={`Sửa lời giải ${label}`}
					onClick={() => setEditing({ key, mode: "solution" })}>Sửa lời giải</button>
			</div>
		);
	};
	const handleExportPdf = () => {
		const originalTitle = document.title;
		document.title = String(exam.title || "De-thi")
			.replace(/[\\/:*?"<>|]+/g, "-")
			.trim() || "De-thi";
		window.print();
		window.setTimeout(() => { document.title = originalTitle; }, 0);
	};

	return (
		<div className={`tm-page tm-exam-print${showAnswers ? "" : " tm-exam-print--questions-only"}`}>
			<div className="tm-exam-print__brand">
				<span aria-hidden="true">🍀</span>
				<h1>{exam.title}</h1>
			</div>
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">{exam.title}</h1>
					<p className="tm-meta">
						<span className="tm-tag">{exam.allGrades ? "Tất cả khối" : `Lớp ${exam.grade}`}</span>
						<span>{exam.duration} phút</span>
						<span>{exam.questions.length + (exam.essayQuestions?.length ?? 0)} câu</span>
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
							<button
								type="button"
								className="tm-btn tm-btn--ghost"
								disabled={resetting}
								onClick={handleResetExam}>
								{resetting ? "Đang reset..." : "Reset đề"}
							</button>
						</>
					)}
					{isAdmin && (
						<button type="button" className="tm-btn tm-btn--primary" onClick={handleExportPdf}>
							Xuất PDF
						</button>
					)}
					{!isAdmin && (
						<button
							type="button"
							className="tm-btn tm-btn--primary"
							onClick={() => window.print()}>
							In đề
						</button>
					)}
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
						{(q.image || q.imageUrl || q.img) && (
							<figure className="tm-exam-detail__question-image">
								<img src={q.image || q.imageUrl || q.img} alt={`Hình minh họa câu ${index + 1}`} />
							</figure>
						)}
						{q.type === "tf" ? (
							<div className="tm-stack">
								{(q.statements || []).map((statement) => (
									<div key={statement.key} className={showAnswers ? "tm-answer tm-answer--correct" : "tm-answer"}>
										<strong>{statement.key}) </strong>
										<MathText>{statement.text}</MathText>
										{showAnswers && <strong> · {statement.answer === "true" ? "Đúng" : "Sai"}</strong>}
									</div>
								))}
							</div>
						) : q.type === "short" ? (
							showAnswers ? (
								<p className="tm-answer tm-answer--correct">
									<strong>Đáp án: </strong><MathText>{q.shortAnswer || ""}</MathText>
								</p>
							) : (
								<p className="tm-answer">
									<strong>Trả lời: </strong><span>________________</span>
								</p>
							)
						) : q.type === "matching" ? (
							<div className="tm-stack">
								{(q.matching?.leftItems || []).map((item) => {
									const pairMap = q.matching?.pairs instanceof Map
										? Object.fromEntries(q.matching.pairs)
										: q.matching?.pairs || {};
									const answerKey = pairMap[item.key];
									const answerText = q.matching?.rightItems?.find((option) => option.key === answerKey)?.text;
									return (
										<div key={item.key} className={showAnswers ? "tm-answer tm-answer--correct" : "tm-answer"}>
											<strong>{item.key}. </strong><MathText>{item.text}</MathText>
											{showAnswers && <span> → {answerKey}{answerText ? ". " : ""}<MathText>{answerText || ""}</MathText></span>}
										</div>
									);
								})}
								{(q.matching?.rightItems || []).map((option) => (
									<div key={option.key} className="tm-answer"><strong>{option.key}. </strong><MathText>{option.text}</MathText></div>
								))}
							</div>
						) : (
							<div className="tm-answers">
								{(q.options || []).map((opt) => (
									<div key={opt.label} className={showAnswers && q.correctAnswer === opt.label ? "tm-answer tm-answer--correct" : "tm-answer"}>
										<span className="tm-bubble">{opt.label}</span>
										<span><MathText>{opt.text}</MathText></span>
									</div>
								))}
							</div>
						)}
						{showAnswers && q.showExplanation !== false && q.explanation && (
							<p className="tm-explain">
								<strong>Lời giải: </strong>
								<MathText className="tm-solution-text">{q.explanation}</MathText>
							</p>
						)}
						{showAnswers && q.showExplanation !== false && q.explanationImageUrl && (
							<figure className="tm-exam-detail__question-image">
								<img src={q.explanationImageUrl} alt={`Hình lời giải câu ${index + 1}`} />
							</figure>
						)}
						<div className="tm-meta tm-no-print">
							{q.chapter && <span className="tm-tag">{q.chapter}</span>}
							<span className={`tm-level tm-level--${q.difficulty}`}>
								{DIFFICULTY_LABELS[q.difficulty]}
							</span>
						</div>
						{renderItemEditor(q, index)}
					</article>
				))}
				{exam.essayQuestions?.map((question, index) => (
					<article key={index} className="tm-q">
						<div className="tm-q__content">
							<strong>Câu tự luận {index + 1}. </strong>
							<MathText className="tm-solution-text">{question.content}</MathText>
						</div>
						{question.image && <figure className="tm-exam-detail__question-image">
							<img src={question.image} alt={`Hình câu tự luận ${index + 1}`} />
						</figure>}
						{showAnswers && <ol className="tm-stack">
							{question.steps.map((step, stepIndex) => (
								<li key={stepIndex}>
									<strong>{step.points} điểm. </strong>
									<MathText className="tm-solution-text">{step.text}</MathText>
								</li>
							))}
						</ol>}
						{renderItemEditor(question, index, true)}
					</article>
				))}
			</section>
		</div>
	);
};

export default ExamDetail;
