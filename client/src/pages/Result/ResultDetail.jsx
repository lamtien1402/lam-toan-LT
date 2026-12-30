import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import MathText from "../../components/MathText";
import { useAuth } from "../../context/AuthContext";
import {
	formatDate,
	formatDuration,
	LEARNER_ROLES,
	MCQ_OPTIONS,
	MIN_SCORE_FOR_ANSWERS,
	STUDENT_ROLES,
} from "../../constants";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";
import ResultOverview from "../../components/ResultOverview";
import EssayReview from "./EssayReview";

const parseShortChars = (str = "") => {
	const cleaned = String(str ?? "").slice(0, 4).split("");
	while (cleaned.length < 4) cleaned.push("");
	return cleaned;
};

const hasSelectedValue = (selectedOption) => {
	if (selectedOption == null) return false;
	if (typeof selectedOption === "string") return selectedOption.trim() !== "";
	if (typeof selectedOption === "object") {
		return Object.values(selectedOption).some(
			(v) => v !== null && v !== undefined && String(v).trim() !== "",
		);
	}
	return Boolean(selectedOption);
};

const countTrueFalse = (item) => {
	const statements = item.subResults || [];
	return { correct: statements.filter((statement) => statement.isCorrect).length, total: statements.length };
};

const needsReview = (item) => !item.isCorrect;

const statusOf = (item) => {
	if (item.type === "tf") {
		const { correct, total } = countTrueFalse(item);
		if (total) {
			if (!item.subResults.some((sub) => hasSelectedValue(sub.selected))) {
				return { key: "blank", label: "Bỏ trống" };
			}
			const key = correct === total ? "right" : correct > 0 ? "partial" : "wrong";
			return { key, label: `Đúng ${correct}/${total} ý` };
		}
	}
	if (!hasSelectedValue(item.selectedOption)) {
		return { key: "blank", label: "Bỏ trống" };
	}
	return item.isCorrect
		? { key: "right", label: "Đúng" }
		: { key: "wrong", label: "Sai" };
};

const bankResultSections = [
	{ type: "mcq", label: "Trắc nghiệm", unit: "câu" },
	{ type: "tf", label: "Đúng / Sai", unit: "ý" },
	{ type: "short", label: "Trả lời ngắn", unit: "câu" },
	{ type: "matching", label: "Nối cột", unit: "câu" },
];

function summarizeBankSections(items) {
	const totals = new Map(bankResultSections.map((section) => [section.type, { ...section, correct: 0, total: 0 }]));
	for (const item of items) {
		const section = totals.get(item.type || "mcq");
		if (!section) continue;
		const count = section.type === "tf" ? countTrueFalse(item) : { correct: Number(Boolean(item.isCorrect)), total: 1 };
		section.correct += count.correct;
		section.total += count.total;
	}
	return [...totals.values()].filter(({ total }) => total > 0);
}

const QuestionSolutionDisclosure = ({ item, questionNumber, onReveal, disabled, id }) => {
	const [solution, setSolution] = useState(null);
	const [loading, setLoading] = useState(false);
	const content = solution || item;
	if (!item?.showExplanation) return null;
	if (onReveal && !solution) return (
		<button id={id} type="button" className="tm-btn tm-result-solution-button" disabled={disabled || loading}
			onClick={async () => {
				setLoading(true);
				try {
					const data = await onReveal(questionNumber);
					if (data) setSolution(data);
				} catch (error) {
					toast.error(getErrorMessage(error, "Không thể mở lời giải"));
				} finally {
					setLoading(false);
				}
			}}>
			{loading ? "Đang mở lời giải..." : "Hiện lời giải"}
		</button>
	);
	if (!content.explanation && !content.explanationImageUrl) return null;
	return (
		<details id={id} className="tm-solution-disclosure tm-result-solution" open={solution ? true : undefined}>
			<summary>
				<span className="tm-solution-disclosure__closed">
					Xem chi tiết lời giải
				</span>
				<span className="tm-solution-disclosure__open">Thu lời giải</span>
			</summary>
			<div className="tm-solution-disclosure__body">
				{item.originalOptionLabels && <p className="tm-meta">
					Ký hiệu từ đề gốc sang bài này: {Object.entries(item.originalOptionLabels)
						.map(([shown, original]) => `${original} → ${shown}`).sort().join(" · ")}.
				</p>}
				{content.explanation && <MathText className="tm-solution-text">{content.explanation}</MathText>}
				{content.explanationImageUrl && (
					<img
						src={content.explanationImageUrl}
						alt={`Hình lời giải câu ${questionNumber}`}
						loading="lazy"
					/>
				)}
			</div>
		</details>
	);
};

// Modal gửi báo cáo góp ý sai đáp án / đề lỗi
const ReportIssueModal = ({ examId, resultId, initialQuestionNumber, onClose }) => {
	const [questionNumber, setQuestionNumber] = useState(
		initialQuestionNumber ?? "",
	);
	const [issueType, setIssueType] = useState("wrong_answer");
	const [description, setDescription] = useState("");
	const [sending, setSending] = useState(false);

	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!description.trim()) {
			toast.warning("Em hãy nhập nội dung mô tả lỗi hoặc góp ý nhé!");
			return;
		}
		setSending(true);
		try {
			await axiosClient.post("/reports", {
				examId,
				resultId,
				questionNumber: questionNumber === "" ? null : Number(questionNumber),
				issueType,
				description,
			});
			toast.success("Cảm ơn em! Góp ý đã được gửi tới giáo viên.");
			onClose();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể gửi báo cáo"));
		} finally {
			setSending(false);
		}
	};

	return (
		<div
			onClick={onClose}
			style={{
				position: "fixed",
				inset: 0,
				zIndex: 9999,
				background: "rgba(15, 23, 42, 0.55)",
				backdropFilter: "blur(4px)",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				padding: "1rem",
			}}>
			<form
				onClick={(e) => e.stopPropagation()}
				onSubmit={handleSubmit}
				className="tm-sheet"
				style={{
					width: "100%",
					maxWidth: "460px",
					padding: "1.5rem",
					borderRadius: "16px",
					position: "relative",
				}}>
				<button
					type="button"
					onClick={onClose}
					aria-label="Đóng"
					style={{
						position: "absolute",
						top: "12px",
						right: "12px",
						width: "32px",
						height: "32px",
						borderRadius: "50%",
						border: "1px solid #cbd5e1",
						background: "#fff",
						cursor: "pointer",
						fontWeight: 700,
					}}>
					✕
				</button>

				<h2
					className="tm-heading"
					style={{ marginTop: 0, marginBottom: "0.35rem" }}>
					🚩 Báo cáo góp ý đề thi / đáp án
				</h2>
				<p className="tm-meta" style={{ marginBottom: "1rem" }}>
					Góp ý của em giúp giáo viên rà soát và cập nhật lại đáp án chính xác hơn.
				</p>

				<div
					style={{
						display: "grid",
						gridTemplateColumns: "1fr 1.4fr",
						gap: "0.75rem",
						marginBottom: "0.85rem",
					}}>
					<label className="tm-field" style={{ margin: 0 }}>
						<span className="tm-label">Câu số (nếu có)</span>
						<input
							type="number"
							min="1"
							placeholder="VD: 12"
							value={questionNumber}
							onChange={(e) => setQuestionNumber(e.target.value)}
							className="tm-input"
						/>
					</label>

					<label className="tm-field" style={{ margin: 0 }}>
						<span className="tm-label">Loại vấn đề</span>
						<select
							value={issueType}
							onChange={(e) => setIssueType(e.target.value)}
							className="tm-input">
							<option value="wrong_answer">Đáp án bị sai</option>
							<option value="typo_error">Đề mờ / Lỗi công thức</option>
							<option value="other">Góp ý khác</option>
						</select>
					</label>
				</div>

				<label className="tm-field" style={{ marginBottom: "1rem" }}>
					<span className="tm-label">Chi tiết góp ý *</span>
					<textarea
						rows={4}
						required
						placeholder="Ví dụ: Câu 12 em giải ra đáp án B nhưng hệ thống chấm đáp án C..."
						value={description}
						onChange={(e) => setDescription(e.target.value)}
						className="tm-input"
						style={{ resize: "vertical" }}
					/>
				</label>

				<div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
					<button type="button" onClick={onClose} className="tm-btn tm-btn--ghost">
						Hủy
					</button>
					<button
						type="submit"
						disabled={sending}
						className="tm-btn tm-btn--primary">
						{sending ? "Đang gửi..." : "Gửi góp ý"}
					</button>
				</div>
			</form>
		</div>
	);
};

function PaperMarkNotice({ questions, wrongCode }) {
	if (wrongCode) return <p className="tm-sheet" role="status"><strong>0 điểm do tô sai hoặc thiếu mã đề.</strong> Mã tô trên phiếu không khớp với mã đã cấp cho lượt thi.</p>;
	if (!questions?.length) return null;
	return (
		<p className="tm-sheet" role="status">
			<strong>Phiếu tô sai ở Phần III:</strong>{" "}
			{questions.map((number) => `Câu ${number}`).join(", ")}. Các câu này không được tính điểm vì phần viết và phần tô không khớp theo từng cột hoặc ô tô không hợp lệ.
		</p>
	);
}

const ResultDetail = () => {
	const { id } = useParams();
	const navigate = useNavigate();
	const { user, setUser } = useAuth();
	const [result, setResult] = useState(null);
	const [revealingAnswers, setRevealingAnswers] = useState(false);
	const [solutionResultId, setSolutionResultId] = useState(null);
	const [reviewMode, setReviewMode] = useState(() =>
		LEARNER_ROLES.includes(user?.role) ? null : "all",
	);
	const [hideAnswers, setHideAnswers] = useState(
		[...STUDENT_ROLES, "guest"].includes(user?.role),
	);
	const [reportModal, setReportModal] = useState({
		open: false,
		questionNumber: null,
	});

	useEffect(() => {
		axiosClient
			.get(`/results/${id}`)
			.then(({ data }) => setResult(data))
			.catch((error) => {
				toast.error(getErrorMessage(error, "Không thể tải bài làm"));
				navigate("/");
			});
	}, [id, navigate]);

	if (!result) return <LoadingState message="Đang tải bài làm..." />;

	const isStudent = STUDENT_ROLES.includes(user.role);
	const isGuest = user.role === "guest";
	const isTester = user.role === "test";
	const isLearner = LEARNER_ROLES.includes(user.role);
	const score = Number(result.score ?? 0);
	const automaticScore = result.essay?.automaticScore ?? score;
	const answerMinScore = result.answerMinScore ?? MIN_SCORE_FOR_ANSWERS;
	const canRevealAnswers = !isLearner || (result.canRevealAnswers ?? (answerMinScore === 0 || automaticScore >= answerMinScore));
	// effectiveHideAnswers === true nghĩa là đang ẩn đáp án và KHÔNG tô đỏ/xanh đúng sai
	const effectiveHideAnswers = !canRevealAnswers ? true : hideAnswers;

	const examId =
		typeof result.exam === "string" ? result.exam : result.exam?._id;
	const retakePath = examId ? `/exams/${examId}/take` : "/exams";

	const backLink = isStudent || isTester
		? { to: "/my-results", label: "Về lịch sử làm bài" }
		: isGuest
			? { to: "/exams", label: "Về danh sách thi thử" }
			: { to: `/exams/${examId}/results`, label: "Về bảng điểm" };

	const applyEloChange = (data) => {
		if (data.eloAdjustment) {
			setUser((current) => current ? { ...current, elo: (current.elo ?? 1000) + data.eloAdjustment } : current);
		}
		if (data.lockedResultId && data.lockedResultId !== result._id) {
			const attempt = data.lockedAttemptNumber ? `lần làm thứ ${data.lockedAttemptNumber}` : "một lần làm khác";
			toast.info(`Elo của đề đã được chốt theo ${attempt}.`);
		} else if (data.newlyLocked) {
			const adjustment = Number(data.eloAdjustment) || 0;
			const message = adjustment ? ` Elo được điều chỉnh ${adjustment > 0 ? "+" : ""}${adjustment}.` : "";
			toast.info(`Đã chốt Elo của đề theo lần làm thứ ${data.lockedAttemptNumber}.${message}`);
		}
	};

	const revealSolution = async (number) => {
		if (revealingAnswers) return null;
		if (isStudent && solutionResultId !== id && !window.confirm("Mở lời giải có thể chốt Elo của đề theo lần làm này. Em muốn tiếp tục?")) return null;
		setRevealingAnswers(true);
		try {
			const { data } = await axiosClient.post(`/results/${id}/solutions/${number}`);
			applyEloChange(data);
			setSolutionResultId(id);
			return data;
		} finally {
			setRevealingAnswers(false);
		}
	};

	const openAnswerReview = async (mode) => {
		if (!canRevealAnswers) {
			toast.info(`Em đạt ${automaticScore} điểm. Cần đạt từ ${answerMinScore} điểm trở lên mới được xem đáp án nhé!`);
			return;
		}
		if (isStudent) {
			const { isConfirmed, isDenied } = await Swal.fire({
				icon: "warning",
				title: "Xem đáp án có thể chốt Elo",
				text: "Elo có thể được chốt theo lượt làm này khi em xem đáp án. Nếu muốn thử cải thiện điểm, em nên làm lại đề trước khi xem.",
				showDenyButton: true,
				showCancelButton: true,
				confirmButtonText: "Làm lại đề",
				denyButtonText: "Vẫn xem đáp án",
				cancelButtonText: "Quay lại",
				focusCancel: true,
				buttonsStyling: false,
				customClass: {
					popup: "tm-swal-popup",
					title: "tm-swal-title",
					confirmButton: "tm-swal-confirm",
					denyButton: "tm-swal-cancel",
					cancelButton: "tm-swal-cancel",
				},
			});

			if (isConfirmed) {
				navigate(retakePath);
				return;
			}
			if (!isDenied) return;

			setRevealingAnswers(true);
			try {
				const { data } = await axiosClient.post(`/results/${id}/reveal-answers`);
				applyEloChange(data);
				setSolutionResultId(id);
			} catch (error) {
				toast.error(getErrorMessage(error, "Không thể mở phần đáp án"));
				return;
			} finally {
				setRevealingAnswers(false);
			}
		}

		setHideAnswers(false);
		setReviewMode(mode);
	};

	const renderAnswerReviewActions = () => (
		<div className="tm-result-review-actions">
			<button type="button" className={`tm-btn tm-btn--${reviewMode === "all" ? "ghost" : "primary"}`} aria-pressed={reviewMode === "wrong"} disabled={!canRevealAnswers || revealingAnswers} onClick={() => openAnswerReview("wrong")}>
				{revealingAnswers ? "Đang chốt Elo..." : "XEM CÁC CÂU SAI"}
			</button>
			<button type="button" className={`tm-btn tm-btn--${reviewMode === "all" ? "primary" : "ghost"}`} aria-pressed={reviewMode === "all"} disabled={!canRevealAnswers || revealingAnswers} onClick={() => openAnswerReview("all")}>
				XEM TẤT CẢ
			</button>
		</div>
	);

	const handleToggleAnswers = async () => {
		if (!canRevealAnswers) {
			toast.info(
				`Em đạt ${automaticScore} điểm. Cần đạt từ ${answerMinScore} điểm trở lên mới được mở xem đáp án nhé!`,
			);
			return;
		}
		if (hideAnswers && isStudent) {
			setRevealingAnswers(true);
			try {
				const { data } = await axiosClient.post(
					`/results/${id}/reveal-answers`,
				);
				applyEloChange(data);
				setHideAnswers(false);
			} catch (error) {
				toast.error(getErrorMessage(error, "Không thể mở đáp án"));
			} finally {
				setRevealingAnswers(false);
			}
			return;
		}
		setHideAnswers((prev) => !prev);
	};

	const optionClass = (item, label) => {
		const choice = label === item.selectedOption ? " tm-answer--selected" : "";
		if (effectiveHideAnswers) return "tm-answer" + choice;
		if (label === item.correctAnswer) return "tm-answer tm-answer--correct" + choice;
		if (label === item.selectedOption && !item.isCorrect) {
			return "tm-answer tm-answer--wrong" + choice;
		}
		return "tm-answer";
	};

	const renderToolbar = () => (
		<div className="tm-result-toolbar">
			{examId && (
				<Link to={retakePath} className="tm-btn tm-btn--primary">
					🔁 Làm đề thi lại
				</Link>
			)}

			<button
				type="button"
				disabled={!canRevealAnswers || revealingAnswers}
				onClick={handleToggleAnswers}
				title={
					canRevealAnswers
						? "Bật hoặc tắt hiển thị đáp án đúng và các câu sai"
						: `Cần đạt từ ${answerMinScore} điểm trở lên mới được hiện đáp án`
				}
				className="tm-btn tm-btn--ghost"
				style={{
					borderColor: !canRevealAnswers
						? "#cbd5e1"
						: effectiveHideAnswers
							? "#166534"
							: undefined,
					background: !canRevealAnswers
						? "#f1f5f9"
						: effectiveHideAnswers
							? "#f0fdf4"
							: undefined,
					color: !canRevealAnswers
						? "#64748b"
						: effectiveHideAnswers
							? "#166534"
							: undefined,
					fontWeight: 600,
					cursor:
						canRevealAnswers && !revealingAnswers ? "pointer" : "not-allowed",
					opacity: canRevealAnswers && !revealingAnswers ? 1 : 0.78,
				}}>
				{revealingAnswers
					? "Đang chốt Elo..."
					: !canRevealAnswers
						? `🔒 Hiện đáp án (cần ≥ ${answerMinScore}đ)`
						: effectiveHideAnswers
							? "👁️ Hiện đáp án đúng"
							: "🙈 Ẩn đáp án đúng"}
			</button>

			{isStudent && (
				<button
					type="button"
					onClick={() => setReportModal({ open: true, questionNumber: null })}
					className="tm-btn tm-btn--ghost"
					style={{ color: "#b45309", borderColor: "#fcd34d" }}>
					🚩 Báo cáo góp ý
				</button>
			)}

			<Link to={backLink.to} className="tm-btn tm-btn--ghost">
				{backLink.label}
			</Link>
		</div>
	);

	const renderAnswerNotice = () => {
		if (!canRevealAnswers) {
			return (
				<div
					style={{
						padding: "0.7rem 1rem",
						borderRadius: "10px",
						background: "#fff7ed",
						border: "1px solid #fdba74",
						color: "#9a3412",
						fontSize: "0.92rem",
					}}>
					🔒 Cần đạt từ <strong>{answerMinScore} điểm</strong> để xem đáp án.
					Em vẫn có thể mở lời giải ở từng câu nếu có.
				</div>
			);
		}

		return null;
	};

	const renderOverview = (stats, scoreLabel = "ĐIỂM") => (
		<ResultOverview title={result.exam.title} stats={stats} actions={renderToolbar()}
			score={result.score} scoreLabel={scoreLabel}
			metadata={<>
				{!isLearner && <span>{result.student?.name}</span>}
				<span>Nộp ngày {formatDate(result.createdAt)}</span>
				<span>Thời gian làm: {formatDuration(result.timeTaken)}</span>
			</>} />
	);

	const renderWrongQuestionLinks = (items, targetPrefix) => (
		items.length > 0 ? (
			<nav className="tm-result-wrong-links" aria-label="Các câu sai hoặc bỏ trống">
				{items.map((item, index) => {
					const number = item.number ?? index + 1;
					const isBlank = statusOf(item).key === "blank";
					return (
						<a key={item._id || number} className={`tm-result-jump${isBlank ? " tm-result-jump--blank" : ""}`} href={`#${targetPrefix}${number}`}>
							Câu {number}
							{isBlank && <span className="tm-verdict tm-verdict--blank">Bỏ trống</span>}
						</a>
					);
				})}
			</nav>
		) : <p className="tm-result-review-empty">Không có câu sai hoặc bỏ trống.</p>
	);

	const isPdf = result.exam.examType === "pdf";

	// =========================================================
	// GIAO DIỆN KẾT QUẢ ĐỀ PDF
	// =========================================================
	if (isPdf) {
		const wrongItems = result.review.filter(needsReview);
		const mcqItems = result.review.filter((r) => r.type === "mcq");
		const tfItems = result.review.filter((r) => r.type === "tf");
		const shortItems = result.review.filter((r) => r.type === "short");

		const mcqStats = result.stats?.mcq || {
			correct: mcqItems.filter((i) => i.isCorrect).length,
			total: mcqItems.length,
			earnedPoints: 0,
			maxPoints: 0,
		};
		const tfStats = result.stats?.tf || {
			correctSub: 0,
			totalSub: tfItems.length * 4,
			correctQuestions: tfItems.filter((i) => i.isCorrect).length,
			totalQuestions: tfItems.length,
			earnedPoints: 0,
			maxPoints: 0,
		};
		const shortStats = result.stats?.short || {
			correct: shortItems.filter((i) => i.isCorrect).length,
			total: shortItems.length,
			earnedPoints: 0,
			maxPoints: 0,
		};

		const activeSectionCount =
			(mcqItems.length > 0 ? 1 : 0) +
			(tfItems.length > 0 ? 1 : 0) +
			(shortItems.length > 0 ? 1 : 0);
		const visibleMcqItems = reviewMode === "wrong" ? mcqItems.filter(needsReview) : mcqItems;
		const visibleTfItems = reviewMode === "wrong" ? tfItems.filter(needsReview) : tfItems;
		const visibleShortItems = reviewMode === "wrong" ? shortItems.filter(needsReview) : shortItems;
		const visibleSolutionItems = reviewMode ? result.review.filter((item) =>
			item.showExplanation && (item.explanation || item.explanationImageUrl) &&
			(reviewMode !== "wrong" || needsReview(item))) : [];

		return (
			<div className="tm-page tm-result-detail">
				{reportModal.open && (
					<ReportIssueModal
						examId={examId}
						resultId={result._id}
						initialQuestionNumber={reportModal.questionNumber}
						onClose={() => setReportModal({ open: false, questionNumber: null })}
					/>
				)}

				<PaperMarkNotice questions={result.paperInvalidShort} wrongCode={result.paperWrongExamCode} />
				{renderOverview(<>
					{mcqStats.total > 0 && (
						<div className="tm-tile">
							<span className="tm-tile__label">Trắc nghiệm (A/B/C/D)</span>
							<span className="tm-tile__value">
								{mcqStats.correct}/{mcqStats.total} câu
							</span>
							<span className="tm-meta" style={{ marginTop: "0.25rem" }}>
								Đạt {mcqStats.earnedPoints}/{mcqStats.maxPoints} điểm
							</span>
						</div>
					)}

					{tfStats.totalQuestions > 0 && (
						<div className="tm-tile">
							<span className="tm-tile__label">Đúng / Sai (từng ý)</span>
							<span className="tm-tile__value">
								{tfStats.correctSub}/{tfStats.totalSub} ý
							</span>
							<span className="tm-meta" style={{ marginTop: "0.25rem" }}>
								Đạt {tfStats.earnedPoints}/{tfStats.maxPoints} điểm
							</span>
						</div>
					)}

					{shortStats.total > 0 && (
						<div className="tm-tile">
							<span className="tm-tile__label">Trả lời ngắn (4 ô)</span>
							<span className="tm-tile__value">
								{shortStats.correct}/{shortStats.total} câu
							</span>
							<span className="tm-meta" style={{ marginTop: "0.25rem" }}>
								Đạt {shortStats.earnedPoints}/{shortStats.maxPoints} điểm
							</span>
						</div>
					)}
				</>)}
				{renderAnswerNotice()}

				<div className="tm-sheet tm-result-review-bar">
					{renderAnswerReviewActions()}
					{reviewMode === "wrong" && renderWrongQuestionLinks(wrongItems, "result-q-summary-")}
				</div>
				{reviewMode && (reviewMode === "all" || wrongItems.length > 0) && (
					<div
					style={{
						display: "grid",
						gridTemplateColumns:
							activeSectionCount > 1
								? "repeat(auto-fit, minmax(min(100%, 360px), 1fr))"
								: "1fr",
						gap: "1.25rem",
						alignItems: "start",
					}}>
					{visibleMcqItems.length > 0 && (
						<section className="tm-sheet tm-stack">
							<div
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									borderBottom: "1px solid #e2e8f0",
									paddingBottom: "0.6rem",
								}}>
								<h2 className="tm-heading" style={{ margin: 0 }}>
									Phần I. Trắc nghiệm 4 lựa chọn
								</h2>
								<strong>
									Đúng {mcqStats.correct}/{mcqStats.total} câu
								</strong>
							</div>

							<div
								style={{
									display: "grid",
									gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))",
									gap: "0.65rem",
								}}>
								{visibleMcqItems.map((item, index) => {
									const status = statusOf(item);
									const showWrong = !effectiveHideAnswers && !item.isCorrect;
									return (
										<div
											key={item._id}
											id={`result-q-summary-${item.number ?? index + 1}`}
											tabIndex={-1}
											style={{
												padding: "0.6rem 0.75rem",
												border: "1px solid #d7e3dc",
												borderRadius: "8px",
												background: "#fff",
											}}>
											<div
												style={{
													display: "flex",
													justifyContent: "space-between",
													alignItems: "center",
													marginBottom: "0.45rem",
													gap: "0.35rem",
												}}>
												<strong>Câu {item.number}</strong>
												<div
													style={{
														display: "flex",
														alignItems: "center",
														gap: "0.35rem",
													}}>
													{!effectiveHideAnswers && (
														<span
															className={`tm-verdict tm-verdict--${status.key}`}>
															{status.label} (+{item.earnedPoints}đ)
														</span>
													)}
													{isStudent && (
														<button
															type="button"
															title={`Báo lỗi Câu ${item.number}`}
															onClick={() =>
																setReportModal({
																	open: true,
																	questionNumber: item.number,
																})
															}
															style={{
																border: "none",
																background: "transparent",
																cursor: "pointer",
																fontSize: "0.85rem",
																padding: "0 2px",
															}}>
															🚩
														</button>
													)}
												</div>
											</div>

											<div style={{ display: "flex", gap: "0.3rem" }}>
												{MCQ_OPTIONS.map((opt) => {
													const isRightOpt =
														!effectiveHideAnswers && opt === item.correctAnswer;
													const isWrongChosen =
														showWrong && opt === item.selectedOption;
													const isChosenNeutral =
														effectiveHideAnswers && opt === item.selectedOption;

													let bg = "#f8fafc";
													let color = "#334155";
													let border = "1px solid #cbd5e1";

													if (isRightOpt) {
														bg = "#166534";
														color = "#fff";
														border = "1px solid #166534";
													} else if (isWrongChosen) {
														bg = "#b91c1c";
														color = "#fff";
														border = "1px solid #b91c1c";
													} else if (isChosenNeutral) {
														bg = "#255d4c";
														color = "#fff";
														border = "1px solid #255d4c";
													}

													return (
														<span
															key={opt}
															className={opt === item.selectedOption ? "tm-result-pdf-choice--selected" : undefined}
															style={{
																width: "28px",
																height: "28px",
																borderRadius: "50%",
																display: "inline-flex",
																alignItems: "center",
																justifyContent: "center",
																fontWeight: opt === item.selectedOption ? 800 : 600,
																fontSize: "0.82rem",
																background: bg,
																color,
																border,
															}}>
															{opt}
														</span>
													);
												})}
											</div>

											<div
												className="tm-meta"
												style={{ marginTop: "0.4rem", fontSize: "0.82rem" }}>
												Chọn: <strong>{item.selectedOption || "Trống"}</strong>
												{!effectiveHideAnswers && (
													<>
														{" "}
														- Đáp án: <strong>{item.correctAnswer}</strong>
													</>
												)}
											</div>
										</div>
									);
								})}
							</div>
						</section>
					)}

					{visibleTfItems.length > 0 && (
						<section className="tm-sheet tm-stack">
							<div
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									borderBottom: "1px solid #e2e8f0",
									paddingBottom: "0.6rem",
								}}>
								<h2 className="tm-heading" style={{ margin: 0 }}>
									Phần II. Trắc nghiệm Đúng / Sai
								</h2>
								<strong>
									Đúng {tfStats.correctSub}/{tfStats.totalSub} ý
								</strong>
							</div>

							<div
								style={{
									display: "grid",
									gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 260px), 1fr))",
									gap: "0.75rem",
								}}>
								{visibleTfItems.map((item, index) => {
									const status = statusOf(item);
									return (
										<div
											key={item._id}
											id={`result-q-summary-${item.number ?? index + 1}`}
											tabIndex={-1}
											style={{
												padding: "0.7rem 0.85rem",
												border: "1px solid #d7e3dc",
												borderRadius: "8px",
												background: "#fff",
											}}>
											<div
												style={{
													display: "flex",
													justifyContent: "space-between",
													alignItems: "center",
													marginBottom: "0.5rem",
												}}>
												<strong>Câu {item.number}</strong>
												<div
													style={{
														display: "flex",
														alignItems: "center",
														gap: "0.35rem",
													}}>
													<span className={`tm-verdict tm-verdict--${status.key}`}>{status.label}</span>
													{isStudent && (
														<button
															type="button"
															title={`Báo lỗi Câu ${item.number}`}
															onClick={() =>
																setReportModal({
																	open: true,
																	questionNumber: item.number,
																})
															}
															style={{
																border: "none",
																background: "transparent",
																cursor: "pointer",
																fontSize: "0.85rem",
																padding: "0 2px",
															}}>
															🚩
														</button>
													)}
												</div>
											</div>

											{(item.subResults || []).map((sub) => {
												const rowBg = effectiveHideAnswers
													? "#f8fafc"
													: sub.isCorrect
														? "#dcfce7"
														: "#fee2e2";

												return (
													<div
														key={sub.label}
														style={{
															display: "flex",
															alignItems: "center",
															justifyContent: "space-between",
															padding: "0.28rem 0.45rem",
															marginBottom: "0.25rem",
															borderRadius: "6px",
															background: rowBg,
															border: effectiveHideAnswers
																? "1px solid #e2e8f0"
																: "none",
															fontSize: "0.88rem",
														}}>
														<span>
															<strong>Ý {sub.label})</strong> Chọn:{" "}
															<strong>
																{sub.selected === "Đ"
																	? "Đúng"
																	: sub.selected === "S"
																		? "Sai"
																		: "Trống"}
															</strong>
														</span>
														{!effectiveHideAnswers && (
															<span>
																Đ/A:{" "}
																<strong>
																	{sub.correct === "Đ" ? "Đúng" : "Sai"}
																</strong>{" "}
																{sub.isCorrect ? "✓" : "✗"}
															</span>
														)}
													</div>
												);
											})}
										</div>
									);
								})}
							</div>
						</section>
					)}

					{visibleShortItems.length > 0 && (
						<section className="tm-sheet tm-stack">
							<div
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									borderBottom: "1px solid #e2e8f0",
									paddingBottom: "0.6rem",
								}}>
								<h2 className="tm-heading" style={{ margin: 0 }}>
									Phần III. Câu trả lời ngắn
								</h2>
								<strong>
									Đúng {shortStats.correct}/{shortStats.total} câu
								</strong>
							</div>

							<div
								style={{
									display: "grid",
									gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 260px), 1fr))",
									gap: "0.75rem",
								}}>
								{visibleShortItems.map((item, index) => {
									const status = statusOf(item);
									const userChars = parseShortChars(item.selectedOption || "");
									const correctChars = parseShortChars(item.correctAnswer || "");

									let userBoxBg = "#f8fafc";
									let userBoxColor = "#334155";
									let userBoxBorder = "1px solid #cbd5e1";

									if (!effectiveHideAnswers && item.selectedOption) {
										if (item.isCorrect) {
											userBoxBg = "#dcfce7";
											userBoxColor = "#14532d";
											userBoxBorder = "1.5px solid #166534";
										} else {
											userBoxBg = "#fee2e2";
											userBoxColor = "#991b1b";
											userBoxBorder = "1.5px solid #b91c1c";
										}
									}

									return (
										<div
											key={item._id}
											id={`result-q-summary-${item.number ?? index + 1}`}
											tabIndex={-1}
											style={{
												padding: "0.7rem 0.85rem",
												border: "1px solid #d7e3dc",
												borderRadius: "8px",
												background: "#fff",
											}}>
											<div
												style={{
													display: "flex",
													justifyContent: "space-between",
													alignItems: "center",
													marginBottom: "0.55rem",
													gap: "0.35rem",
												}}>
												<strong>Câu {item.number}</strong>
												<div
													style={{
														display: "flex",
														alignItems: "center",
														gap: "0.35rem",
													}}>
													{!effectiveHideAnswers && (
														<span
															className={`tm-verdict tm-verdict--${status.key}`}>
															{status.label} (+{item.earnedPoints}đ)
														</span>
													)}
													{isStudent && (
														<button
															type="button"
															title={`Báo lỗi Câu ${item.number}`}
															onClick={() =>
																setReportModal({
																	open: true,
																	questionNumber: item.number,
																})
															}
															style={{
																border: "none",
																background: "transparent",
																cursor: "pointer",
																fontSize: "0.85rem",
																padding: "0 2px",
															}}>
															🚩
														</button>
													)}
												</div>
											</div>

											<div
												style={{
													display: "flex",
													alignItems: "center",
													justifyContent: "space-between",
													marginBottom: effectiveHideAnswers ? 0 : "0.45rem",
													fontSize: "0.84rem",
												}}>
												<span style={{ color: "#475569" }}>Bài làm:</span>
												<div style={{ display: "flex", gap: "0.25rem" }}>
													{userChars.map((ch, idx) => (
														<span
															key={idx}
															style={{
																width: "28px",
																height: "30px",
																borderRadius: "6px",
																display: "inline-flex",
																alignItems: "center",
																justifyContent: "center",
																fontWeight: 700,
																fontSize: "0.92rem",
																border: userBoxBorder,
																background: userBoxBg,
																color: userBoxColor,
															}}>
															{ch || ""}
														</span>
													))}
												</div>
											</div>

											{!effectiveHideAnswers && (
												<div
													style={{
														display: "flex",
														alignItems: "center",
														justifyContent: "space-between",
														fontSize: "0.84rem",
													}}>
													<span style={{ color: "#475569" }}>Đáp án:</span>
													<div style={{ display: "flex", gap: "0.25rem" }}>
														{correctChars.map((ch, idx) => (
															<span
																key={idx}
																style={{
																	width: "28px",
																	height: "30px",
																	borderRadius: "6px",
																	display: "inline-flex",
																	alignItems: "center",
																	justifyContent: "center",
																	fontWeight: 700,
																	fontSize: "0.92rem",
																	border: "1.5px solid #166534",
																	background: "#166534",
																	color: "#ffffff",
																}}>
																{ch || ""}
															</span>
														))}
													</div>
												</div>
											)}
										</div>
									);
								})}
							</div>
						</section>
					)}

					</div>
				)}
				{visibleSolutionItems.length > 0 && (
					<section className="tm-sheet tm-stack tm-solution-section">
						<div>
							<h2 className="tm-heading">Lời giải chi tiết</h2>
							<p className="tm-meta">
								Mở từng câu để xem nội dung và hình ảnh lời giải.
							</p>
						</div>
						{visibleSolutionItems.map((item, index) => (
								<QuestionSolutionDisclosure
									key={item._id}
									item={item}
									questionNumber={item.number}
									id={`result-q-${item.number ?? index + 1}`}
								/>
							))}
					</section>
				)}
			</div>
		);
	}

	// =========================================================
	// GIAO DIỆN KẾT QUẢ ĐỀ NGÂN HÀNG CÂU HỎI (4 DẠNG + ĐIỂM CẤU HÌNH)
	// =========================================================
	const bankReview = result.review || [];
	const visibleBankReview = reviewMode
		? reviewMode === "wrong" ? bankReview.filter(needsReview) : bankReview
		: [];
	const sectionStats = summarizeBankSections(bankReview);

	const renderBankPointsBadge = (item) => {
		if (effectiveHideAnswers) return null;
		const hasEarned =
			item.earnedPoints !== undefined && item.earnedPoints !== null;
		const hasMax = item.maxPoints !== undefined && item.maxPoints !== null;
		if (!hasEarned && !hasMax) return null;
		const earned = Number(item.earnedPoints ?? 0);
		const max = hasMax ? Number(item.maxPoints) : null;
		return (
			<span className="tm-tag" style={{ fontWeight: 600 }}>
				{max != null ? `${earned}/${max}đ` : `+${earned}đ`}
			</span>
		);
	};

	const renderBankQuestionBody = (item) => {
		const qType = item.type || "mcq";

		if (qType === "tf") {
			const statements = Array.isArray(item.statements) ? item.statements : [];
			const chosenMap =
				item.selectedOption &&
				typeof item.selectedOption === "object" &&
				!Array.isArray(item.selectedOption)
					? item.selectedOption
					: {};
			return (
				<div
					className="tm-stack"
					style={{ gap: "0.35rem", marginTop: "0.5rem" }}>
					{statements.map((stmt) => {
						const key = stmt.key;
						const chosenVal = chosenMap[key];
						const isRight =
							!effectiveHideAnswers &&
							chosenVal !== undefined &&
							chosenVal === stmt.answer;
						const hasChosen = chosenVal === "true" || chosenVal === "false";
						const bg = effectiveHideAnswers
							? "#f8fafc"
							: !hasChosen
								? "#f8fafc"
								: isRight
									? "#dcfce7"
									: "#fee2e2";
						return (
							<div
								key={key}
								className="tm-result-statement"
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									gap: "0.5rem",
									padding: "0.4rem 0.6rem",
									borderRadius: "6px",
									background: bg,
									border: "1px solid #e2e8f0",
									fontSize: "0.9rem",
								}}>
								<span className="tm-math-scroll tm-result-statement__text">
									<strong>Ý {key})</strong> <MathText>{stmt.text}</MathText>
								</span>
								<span className="tm-result-statement__answer">
									Chọn:{" "}
									<strong>
										{chosenVal === "true"
											? "Đúng"
											: chosenVal === "false"
												? "Sai"
												: "Trống"}
									</strong>
									{!effectiveHideAnswers && (
										<>
											{" "}
											· Đ/A:{" "}
											<strong>
												{stmt.answer === "true" ? "Đúng" : "Sai"}
											</strong>{" "}
											{isRight ? "✓" : "✗"}
										</>
									)}
								</span>
							</div>
						);
					})}
				</div>
			);
		}

		if (qType === "short") {
			const userChars = parseShortChars(item.selectedOption || "");
			const correctChars = parseShortChars(
				item.correctAnswer || item.shortAnswer || "",
			);
			return (
				<div
					style={{
						display: "flex",
						flexWrap: "wrap",
						gap: "1rem",
						alignItems: "center",
						marginTop: "0.55rem",
					}}>
					<div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
						<span style={{ fontSize: "0.86rem", color: "#475569" }}>
							Bài làm:
						</span>
						{userChars.map((ch, idx) => (
							<span
								key={idx}
								style={{
									width: "30px",
									height: "32px",
									borderRadius: "6px",
									display: "inline-flex",
									alignItems: "center",
									justifyContent: "center",
									fontWeight: 700,
									border: "1px solid #cbd5e1",
									background: "#f8fafc",
								}}>
								{ch}
							</span>
						))}
					</div>
					{!effectiveHideAnswers && (
						<div
							style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
							<span style={{ fontSize: "0.86rem", color: "#475569" }}>
								Đáp án:
							</span>
							{correctChars.map((ch, idx) => (
								<span
									key={idx}
									style={{
										width: "30px",
										height: "32px",
										borderRadius: "6px",
										display: "inline-flex",
										alignItems: "center",
										justifyContent: "center",
										fontWeight: 700,
										border: "1.5px solid #166534",
										background: "#166534",
										color: "#fff",
									}}>
									{ch}
								</span>
							))}
						</div>
					)}
				</div>
			);
		}

		if (qType === "matching") {
			const leftItems = item.matching?.leftItems || [];
			const chosenPairs =
				item.selectedOption && typeof item.selectedOption === "object"
					? item.selectedOption
					: {};
			const expectedPairs =
				item.matching?.pairs && typeof item.matching.pairs === "object"
					? item.matching.pairs
					: {};
			return (
				<div
					className="tm-stack"
					style={{ gap: "0.35rem", marginTop: "0.5rem" }}>
					{leftItems.map((left) => {
						const k = String(left.key);
						const chosen = chosenPairs[k] || "Trống";
						const expected = expectedPairs[k];
						const isRight =
							!effectiveHideAnswers &&
							expected &&
							String(chosen).trim().toUpperCase() ===
								String(expected).trim().toUpperCase();
						return (
							<div
								key={k}
								className="tm-result-statement"
								style={{
									display: "flex",
									justifyContent: "space-between",
									alignItems: "center",
									gap: "0.5rem",
									padding: "0.4rem 0.6rem",
									borderRadius: "6px",
									border: "1px solid #e2e8f0",
									background: effectiveHideAnswers
										? "#f8fafc"
										: isRight
											? "#dcfce7"
											: "#fee2e2",
									fontSize: "0.9rem",
								}}>
								<span className="tm-math-scroll tm-result-statement__text">
									<strong>{k}.</strong> <MathText>{left.text}</MathText>
								</span>
								<span className="tm-result-statement__answer">
									Chọn: <strong>{chosen}</strong>
									{!effectiveHideAnswers && expected && (
										<>
											{" "}
											· Đ/A: <strong>{expected}</strong>
										</>
									)}
								</span>
							</div>
						);
					})}
				</div>
			);
		}

		return (
			<div className="tm-answers">
				{(item.options || []).map((opt) => (
					<div key={opt.label} className={optionClass(item, opt.label)}>
						<span className="tm-bubble">{opt.label}</span>
						<span className="tm-math-scroll">
							<MathText>{opt.text}</MathText>
						</span>
					</div>
				))}
			</div>
		);
	};

	return (
		<div className="tm-page tm-result-detail">
			{reportModal.open && (
				<ReportIssueModal
					examId={examId}
					resultId={result._id}
					initialQuestionNumber={reportModal.questionNumber}
					onClose={() => setReportModal({ open: false, questionNumber: null })}
				/>
			)}

			<PaperMarkNotice questions={result.paperInvalidShort} wrongCode={result.paperWrongExamCode} />
			{renderOverview(
					sectionStats.map(({ type, label, correct, total, unit }) => (
						<div className="tm-tile" key={type}>
							<span className="tm-tile__label">{label}</span>
							<span className="tm-tile__value">{correct}/{total} {unit} đúng</span>
						</div>
					)),
					result.essay && result.essay.score == null ? "Điểm tạm tính" : "ĐIỂM",
			)}
			{bankReview.length > 0 && renderAnswerNotice()}

			{result.essay && (
				<EssayReview key={result._id} resultId={result._id} essay={result.essay} canGrade={isLearner}
					onSaved={({ score: finalScore, essayScore, automaticScore }) => setResult((current) => ({
						...current, score: finalScore, essay: { ...current.essay, score: essayScore, automaticScore },
					}))} />
			)}

			{bankReview.length > 0 && (
				<section className="tm-sheet tm-result-review-bar">
					{renderAnswerReviewActions()}
					{reviewMode === "wrong" && renderWrongQuestionLinks(visibleBankReview, "result-q-")}
				</section>
			)}

			{reviewMode === "all" && bankReview.length > 0 && (
				<div
					className="tm-sheet tm-result-answer-grid"
					style={{
						display: "grid",
						gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))",
						gap: "0.65rem",
					}}>
					{visibleBankReview.map((item, index) => {
						const questionNum = item.number ?? index + 1;
						const qType = item.type || "mcq";
						const status = statusOf(item);
						const showWrong = !effectiveHideAnswers && !item.isCorrect;

						return (
							<a
								key={item._id || questionNum}
								href={`#result-q-${questionNum}`}
								className="tm-result-question-link"
								style={{
									textDecoration: "none",
									color: "inherit",
									padding: "0.6rem 0.75rem",
									border: "1px solid #d7e3dc",
									borderRadius: "8px",
									background: "#fff",
									display: "block",
								}}>
								<div
									style={{
										display: "flex",
										justifyContent: "space-between",
										alignItems: "center",
										marginBottom: "0.45rem",
										gap: "0.35rem",
									}}>
									<strong>Câu {questionNum}</strong>
									<div
										style={{
											display: "flex",
											alignItems: "center",
											gap: "0.35rem",
										}}>
										{(!effectiveHideAnswers || qType === "tf") && (
											<span className={`tm-verdict tm-verdict--${status.key}`}>
												{status.label}
											</span>
										)}
										{renderBankPointsBadge(item)}
									</div>
								</div>

								{qType === "mcq" ? (
									<div style={{ display: "flex", gap: "0.3rem" }}>
										{MCQ_OPTIONS.map((opt) => {
											const isRightOpt =
												!effectiveHideAnswers && opt === item.correctAnswer;
											const isWrongChosen =
												showWrong && opt === item.selectedOption;
											const isChosenNeutral =
												effectiveHideAnswers && opt === item.selectedOption;

											let bg = "#f8fafc";
											let color = "#334155";
											let border = "1px solid #cbd5e1";

											if (isRightOpt) {
												bg = "#166534";
												color = "#fff";
												border = "1px solid #166534";
											} else if (isWrongChosen) {
												bg = "#b91c1c";
												color = "#fff";
												border = "1px solid #b91c1c";
											} else if (isChosenNeutral) {
												bg = "#e2e8f0";
												color = "#0f172a";
												border = "1px solid #94a3b8";
											}

											return (
												<span
													key={opt}
													style={{
														width: "28px",
														height: "28px",
														borderRadius: "50%",
														display: "inline-flex",
														alignItems: "center",
														justifyContent: "center",
														fontWeight: 600,
														fontSize: "0.82rem",
														background: bg,
														color,
														border,
													}}>
													{opt}
												</span>
											);
										})}
									</div>
								) : (
									<div
										className="tm-meta"
										style={{ margin: 0, fontSize: "0.84rem" }}>
										Dạng:{" "}
										<strong>
											{qType === "tf"
												? "Đúng / Sai"
												: qType === "short"
													? "Trả lời ngắn"
													: "Ghép cột"}
										</strong>
										{qType === "short" &&
											hasSelectedValue(item.selectedOption) && (
												<>
													{" "}
													· Chọn:{" "}
													<strong>{String(item.selectedOption)}</strong>
												</>
											)}
									</div>
								)}
							</a>
						);
					})}
				</div>
			)}

			{reviewMode && <section className="tm-stack">
				{visibleBankReview.map((item, index) => {
					const questionNum = item.number ?? index + 1;
					const status = statusOf(item);
					const questionImage = item.image || item.imageUrl || item.img;

					return (
						<article
							key={item._id || questionNum}
							id={`result-q-${questionNum}`}
							tabIndex={-1}
							className="tm-q">
							<div className="tm-q__head">
								<div className="tm-q__content tm-math-scroll">
									<strong>Câu {questionNum}. </strong>
									<MathText>{item.content}</MathText>
									{questionImage && (
										<div
											className="tm-q__media"
											style={{ marginTop: "0.65rem" }}>
											<img
												src={questionImage}
												alt={`Hình minh họa câu ${questionNum}`}
												className="tm-q__image"
												style={{
													maxWidth: "100%",
													maxHeight: "340px",
													objectFit: "contain",
													borderRadius: "8px",
												}}
											/>
										</div>
									)}
								</div>
								<div
									className="tm-result-question-actions"
									style={{
										display: "flex",
										alignItems: "center",
										gap: "0.4rem",
									}}>
									{(!effectiveHideAnswers || item.type === "tf") && (
										<span className={`tm-verdict tm-verdict--${status.key}`}>
											{status.label}
										</span>
									)}
									{renderBankPointsBadge(item)}
									{isStudent && (
										<button
											type="button"
											title={`Báo lỗi Câu ${questionNum}`}
											onClick={() =>
												setReportModal({
													open: true,
													questionNumber: questionNum,
												})
											}
											className="tm-btn tm-btn--ghost"
											style={{ padding: "0.2rem 0.5rem", fontSize: "0.82rem" }}>
											🚩 Báo lỗi
										</button>
									)}
								</div>
							</div>
							{renderBankQuestionBody(item)}
							<QuestionSolutionDisclosure
								key={`${id}-${questionNum}`}
								item={item}
								questionNumber={questionNum}
								onReveal={isLearner ? revealSolution : undefined}
								disabled={revealingAnswers}
							/>
						</article>
					);
				})}
			</section>}
		</div>
	);
};

export default ResultDetail;
