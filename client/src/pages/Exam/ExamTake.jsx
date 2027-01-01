import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import MathText from "../../components/MathText";
import ExamSectionLabel from "../../components/ExamSectionLabel";
import QuestionPalette from "../../components/QuestionPalette";
import { confirmDialog } from "../../services/dialogs";
import { getErrorMessage } from "../../services/apiError";
import { createTabSwitchQueue, keepExamScreenAwake, watchConfirmedTabSwitch } from "../../services/examPresence";
import LoadingState from "../../components/LoadingState";
import axiosClient from "../../services/axiosClient";
import { useAuth } from "../../context/AuthContext";
import { MCQ_OPTIONS, TF_OPTIONS, TF_SUB_LABELS } from "../../constants";
import PaperAnswerSheet from "./PaperAnswerSheet";
import PaperQuestionBook from "./PaperQuestionBook";
import PaperExamGuide from "./PaperExamGuide";
import ExamCountdown from "./ExamCountdown";
import paperConfig from "../../../../shared/paperExam.json";

const ExamPdfViewer = lazy(() => import("../../components/ExamPdfViewer"));

const TF_KEYS = ["a", "b", "c", "d"];
const paperSinglePaneQuery = "(max-width: 768px), (hover: none) and (pointer: coarse) and (orientation: landscape) and (max-height: 600px)";
const bubbleOptions = (values) => values.map((value) => ({ value, label: value }));
const bankTfBubbles = [{ value: "true", label: "Đ" }, { value: "false", label: "S" }];
const QUESTION_CARD_ACCENTS = {
	mcq: { border: "#2563eb", background: "#f5f9ff", text: "#1e40af", shadow: "rgba(37, 99, 235, 0.12)" },
	tf: { border: "#7c3aed", background: "#faf7ff", text: "#5b21b6", shadow: "rgba(124, 58, 237, 0.12)" },
	short: { border: "#0f766e", background: "#f2fbf9", text: "#115e59", shadow: "rgba(15, 118, 110, 0.12)" },
	matching: { border: "#c26a1b", background: "#fff9f2", text: "#9a3412", shadow: "rgba(194, 106, 27, 0.12)" },
	essay: { border: "#a23e70", background: "#fff6fb", text: "#802052", shadow: "rgba(162, 62, 112, 0.12)" },
};
const BANK_TYPE_LABELS = {
	mcq: "Trắc nghiệm (chọn 1 phương án đúng trong 4 phương án A, B, C, D)",
	tf: "Đúng sai",
	short: "Trả lời ngắn",
	matching: "Nối cột",
	essay: "Tự luận",
};
const ROMAN_NUMERALS = ["I", "II", "III", "IV", "V"];

const parseShortChars = (str = "") => {
	const cleaned = String(str ?? "")
		.slice(0, 4)
		.toUpperCase()
		.split("");
	while (cleaned.length < 4) cleaned.push("");
	return cleaned;
};

const isBankQuestionAnswered = (q, selectedOption) => {
	const type = q?.type || "mcq";
	if (type === "tf") {
		if (!selectedOption || typeof selectedOption !== "object") return false;
		return TF_KEYS.every(
			(k) => selectedOption[k] === "true" || selectedOption[k] === "false",
		);
	}
	if (type === "short") {
		return String(selectedOption ?? "").trim().length > 0;
	}
	if (type === "matching") {
		const leftItems = q?.matching?.leftItems || [];
		if (
			!selectedOption ||
			typeof selectedOption !== "object" ||
			leftItems.length === 0
		) {
			return false;
		}
		return leftItems.every((l) => Boolean(selectedOption[l.key]));
	}
	return Boolean(selectedOption);
};

const formatBankAnswerBadge = (q, selectedOption) => {
	const type = q?.type || "mcq";
	if (!selectedOption) return "";
	if (type === "essay") return "✓";
	if (type === "tf" && typeof selectedOption === "object") {
		const count = TF_KEYS.filter(
			(k) => selectedOption[k] === "true" || selectedOption[k] === "false",
		).length;
		return `${count}/4 ý`;
	}
	if (type === "short") {
		return String(selectedOption).toUpperCase();
	}
	if (type === "matching" && typeof selectedOption === "object") {
		const leftItems = q?.matching?.leftItems || [];
		const done = leftItems.filter((l) => Boolean(selectedOption[l.key])).length;
		return `${done}/${leftItems.length} cặp`;
	}
	return String(selectedOption);
};

const getBankOptionLayout = (options = [], isMobile = false) => {
	if (isMobile) {
		return {
			mode: "stack",
			gridStyle: {
				display: "grid",
				gridTemplateColumns: "minmax(0, 1fr)",
				gap: "0.65rem",
				width: "100%",
				minWidth: 0,
			},
		};
	}

	const items = Array.isArray(options) ? options : [];
	const texts = items.map((opt) =>
		String(typeof opt === "string" ? opt : opt?.text ?? opt?.label ?? "").trim(),
	);
	const maxLen = texts.reduce((max, t) => Math.max(max, t.length), 0);
	const hasHeavyFormula = texts.some(
		(t) =>
			t.includes("\n") ||
			t.includes("$$") ||
			t.includes("\\frac") ||
			t.includes("\\dfrac") ||
			t.includes("\\begin") ||
			t.includes("\\sqrt"),
	);

	if (!hasHeavyFormula && items.length <= 4 && maxLen <= 14) {
		return {
			mode: "row",
			gridStyle: {
				display: "grid",
				gridTemplateColumns: `repeat(${Math.max(items.length, 1)}, minmax(0, 1fr))`,
				gap: "0.75rem",
				width: "100%",
				minWidth: 0,
			},
		};
	}

	if (!hasHeavyFormula && items.length <= 4 && maxLen <= 42) {
		return {
			mode: "pair",
			gridStyle: {
				display: "grid",
				gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
				gap: "0.85rem",
				width: "100%",
				minWidth: 0,
			},
		};
	}

	return {
		mode: "stack",
		gridStyle: {
			display: "grid",
			gridTemplateColumns: "minmax(0, 1fr)",
			gap: "0.85rem",
			width: "100%",
			minWidth: 0,
		},
	};
};

const ExamCaptureOverlay = ({ label, title }) =>
	createPortal(
		<div
			className="tm-exam-capture-block"
			role="alert"
			aria-live="assertive">
			<div className="tm-exam-capture-block__marks" aria-hidden="true">
				{Array.from({ length: 15 }, (_, index) => (
					<span key={index}>
						{label} · Không chia sẻ · {title}
					</span>
				))}
			</div>
			<div className="tm-exam-capture-block__message">
				<strong>Thao tác này không được phép khi đang thi</strong>
				<span>Em có thể tiếp tục làm bài khi đề hiện lại.</span>
			</div>
		</div>,
		document.body,
	);

const blockExamContentExport = (event) => event.preventDefault();

const TabSwitchWarning = () => (
	<aside className="tm-exam-tab-warning" role="alert">
		<strong>Cảnh báo chuyển tab (1/2).</strong> Em có thể tiếp tục làm bài. Nếu chuyển tab lần nữa, lượt này sẽ bị hủy.
	</aside>
);

const overwriteClipboardWithExamWarning = () => {
	try {
		const clipboard = navigator.clipboard;
		if (typeof clipboard?.writeText !== "function") return;
		clipboard
			.writeText("Không thể sao chép ảnh đề thi trong khi đang làm bài.")
			.catch(() => {});
	} catch {
		// Trình duyệt có thể không cho phép trang ghi vào clipboard hệ thống.
	}
};

const draftPrefix = (examId) => `exam-draft-${examId}-`;
const flagPrefix = (examId) => `exam-flags-${examId}-`;
const paperStorageKey = (draftKey) => `paper-sheet:${draftKey}`;
const loadDraft = (exam) => {
	const key = `${draftPrefix(exam._id)}${exam.startedAt}`;
	try {
		Object.keys(localStorage)
			.filter((k) => k.startsWith(draftPrefix(exam._id)) && k !== key)
			.forEach((k) => localStorage.removeItem(k));
		return { key, answers: JSON.parse(localStorage.getItem(key)) ?? exam.pausedDraft?.answers ?? [] };
	} catch {
		return { key, answers: exam.pausedDraft?.answers ?? [] };
	}
};

const loadFlags = (exam) => {
	const key = `${flagPrefix(exam._id)}${exam.startedAt}`;
	try {
		Object.keys(localStorage)
			.filter((k) => k.startsWith(flagPrefix(exam._id)) && k !== key)
			.forEach((k) => localStorage.removeItem(k));
		const parsed = JSON.parse(localStorage.getItem(key));
		return { key, flags: Array.isArray(parsed) ? parsed : exam.pausedDraft?.flags ?? [] };
	} catch {
		return { key, flags: exam.pausedDraft?.flags ?? [] };
	}
};

const requestExamFullscreen = async () => {
	const el = document.documentElement;
	if (!document.fullscreenElement && el.requestFullscreen) {
		try {
			await el.requestFullscreen();
		} catch (err) {
			console.warn("Trình duyệt chặn tự động toàn màn hình:", err);
		}
	}
};

const exitExamFullscreen = async () => {
	if (document.fullscreenElement && document.exitFullscreen) {
		try {
			await document.exitFullscreen();
		} catch {
			// Bỏ qua nếu đã thoát sẵn
		}
	}
};

const LuckyStartModal = ({ onStart, onWait, isTest, paperAllowed }) => {
	const [closing, setClosing] = useState(false);
	const [mode, setMode] = useState(paperAllowed ? "" : "computer");
	const [showPaperGuide, setShowPaperGuide] = useState(false);
	const starting = useRef(false);

	const enterExam = async () => {
		if (!mode || starting.current) return;
		starting.current = true;
		await requestExamFullscreen();
		onStart(mode);
	};

	const handleConfident = () => {
		if (!mode) return;
		if (mode === "paper") setShowPaperGuide(true);
		else void enterExam();
	};

	const handleExit = (e) => {
		e.stopPropagation();
		if (starting.current) return;
		setClosing(true);
		onWait();
	};

	if (showPaperGuide) {
		return <div className="tm-paper-guide-overlay" data-closing={closing}>
			<PaperExamGuide onBack={() => setShowPaperGuide(false)} onStart={enterExam} closing={closing} isTest={isTest} />
		</div>;
	}

	return (
		<div
			className="tm-exam-start-overlay"
			style={{
				position: "fixed",
				inset: 0,
				zIndex: 9999,
				background: "rgba(15, 23, 42, 0.58)",
				backdropFilter: "blur(6px)",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				padding: "1rem",
				opacity: closing ? 0 : 1,
				transition: "opacity 0.28s ease",
			}}>
			<style>{`
				@keyframes cloverPopIn {
					0% { opacity: 0; transform: scale(0.75) translateY(20px); }
					70% { opacity: 1; transform: scale(1.03) translateY(-4px); }
					100% { opacity: 1; transform: scale(1) translateY(0); }
				}
				@keyframes cloverFloat {
					0%, 100% { transform: translateY(0) rotate(-6deg) scale(1); }
					50% { transform: translateY(-10px) rotate(6deg) scale(1.08); }
				}
				@keyframes leafDrift {
					0% { transform: translateY(-15px) rotate(0deg); opacity: 0; }
					20% { opacity: 0.85; }
					80% { opacity: 0.85; }
					100% { transform: translateY(280px) rotate(360deg); opacity: 0; }
				}
				@keyframes pulseGlow {
					0%, 100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.35); }
					50% { box-shadow: 0 0 0 14px rgba(22, 163, 74, 0); }
				}
			`}</style>

			<div
				className="tm-exam-start-dialog"
				role="dialog"
				aria-modal="true"
				aria-label="Chuẩn bị làm bài"
				style={{
					position: "relative",
					overflowY: "auto",
					maxHeight: "calc(100dvh - 2rem)",
					background: "linear-gradient(160deg, #ffffff 0%, #f0fdf4 100%)",
					border: "2px solid #86efac",
					borderRadius: "24px",
					maxWidth: "470px",
					width: "100%",
					padding: "2rem 1.75rem",
					textAlign: "center",
					boxShadow: "0 24px 50px -12px rgba(20, 83, 45, 0.28)",
					animation:
						"cloverPopIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards",
				}}>
				<button
					type="button"
					onClick={handleExit}
					aria-label="Đóng và thoát phòng thi"
					title="Thoát nếu chưa muốn thi"
					style={{
						position: "absolute",
						top: "14px",
						right: "14px",
						zIndex: 50,
						width: "34px",
						height: "34px",
						borderRadius: "50%",
						border: "1px solid #cbd5e1",
						background: "#ffffff",
						color: "#475569",
						fontSize: "1.05rem",
						fontWeight: 700,
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						cursor: "pointer",
						boxShadow: "0 2px 6px rgba(15, 23, 42, 0.08)",
					}}>
					✕
				</button>

				{[
					{ left: "10%", delay: "0s", dur: "4.2s", size: "16px" },
					{ left: "28%", delay: "1.1s", dur: "5s", size: "13px" },
					{ left: "72%", delay: "0.5s", dur: "4.6s", size: "15px" },
					{ left: "88%", delay: "1.6s", dur: "4.8s", size: "14px" },
				].map((leaf, idx) => (
					<span
						key={idx}
						className="tm-exam-start-leaf"
						aria-hidden="true"
						style={{
							position: "absolute",
							top: 0,
							left: leaf.left,
							fontSize: leaf.size,
							pointerEvents: "none",
							animation: `leafDrift ${leaf.dur} linear ${leaf.delay} infinite`,
						}}>
						🍀
					</span>
				))}

				<div
					className="tm-exam-start-clover"
					style={{
						width: "92px",
						height: "92px",
						margin: "0 auto 1.15rem",
						borderRadius: "50%",
						background: "linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)",
						border: "3px solid #4ade80",
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						animation: "pulseGlow 2.2s infinite",
					}}>
					<span
						role="img"
						aria-label="Cỏ 4 lá may mắn"
						style={{
							fontSize: "3.2rem",
							lineHeight: 1,
							display: "inline-block",
							animation: "cloverFloat 2.6s ease-in-out infinite",
						}}>
						🍀
					</span>
				</div>

				<h2
					style={{
						margin: "0 0 1rem",
						fontSize: "1.35rem",
						fontWeight: 800,
						color: "#14532d",
					}}>
					Sẵn sàng bước vào phòng thi!
				</h2>

				<div
					style={{
						background: "#ffffff",
						border: "1px dashed #4ade80",
						borderRadius: "14px",
						padding: "1rem 1.15rem",
						marginBottom: "1.35rem",
						textAlign: "left",
						display: "flex",
						flexDirection: "column",
						gap: "0.65rem",
						fontSize: "1.02rem",
						color: "#1e293b",
					}}>
					<div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
						<span style={{ fontSize: "1.2rem" }}>📝</span>
						<span>
							<strong>Em chuẩn bị nháp đầy đủ chưa!</strong>
						</span>
					</div>
					<div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
						<span style={{ fontSize: "1.2rem" }}>🧘</span>
						<span>
							<strong>Ngồi thẳng lưng lên!</strong>
						</span>
					</div>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: "0.6rem",
							color: "#b45309",
							fontWeight: 600,
							fontSize: "0.92rem",
						}}>
						<span style={{ fontSize: "1.15rem" }}>⚠️</span>
						<span>
							Phòng thi sẽ mở <strong>toàn màn hình</strong> nếu trình duyệt hỗ trợ.
							Lần đầu chuyển tab sẽ được cảnh báo. Lần thứ hai sẽ hủy lượt thi và em phải làm lại.
						</span>
					</div>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: "0.6rem",
							color: "#15803d",
							fontWeight: 700,
							paddingTop: "0.25rem",
							borderTop: "1px solid #f0fdf4",
						}}>
						<span style={{ fontSize: "1.2rem" }}>✨</span>
						<span>Chúc em may mắn!</span>
					</div>
				</div>

				{paperAllowed && <fieldset className="tm-paper-start-modes" disabled={closing}>
					<legend>Chọn cách làm bài</legend>
					<label><input type="radio" name="exam-display-mode" value="computer"
						checked={mode === "computer"} onChange={() => setMode("computer")} /> Trên máy tính</label>
					<label><input type="radio" name="exam-display-mode" value="paper"
						checked={mode === "paper"} onChange={() => setMode("paper")} /> Giả lập trên giấy</label>
				</fieldset>}

				<div
					className="tm-exam-start-actions"
					style={{
						display: "grid",
						gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
						gap: "0.75rem",
					}}>
					<button
						type="button"
						onClick={handleExit}
						className="tm-btn tm-btn--ghost"
						style={{
							padding: "0.75rem 1rem",
							fontSize: "0.98rem",
							fontWeight: 700,
							borderRadius: "12px",
							border: "1.5px solid #86efac",
							background: "#ffffff",
							color: "#166534",
							cursor: "pointer",
						}}>
						⏳ Đợi em xíu
					</button>
					<button
						type="button"
						onClick={handleConfident}
						disabled={!mode || closing}
						className="tm-btn tm-btn--primary"
						style={{
							background: "linear-gradient(135deg, #166534 0%, #15803d 100%)",
							border: "none",
							padding: "0.75rem 1rem",
							fontSize: "0.98rem",
							fontWeight: 700,
							borderRadius: "12px",
							color: "#ffffff",
							cursor: mode ? "pointer" : "not-allowed",
							opacity: mode ? 1 : 0.5,
						}}>
						{mode === "paper" ? "Xem hướng dẫn tô phiếu" : "Em sẵn sàng"}
					</button>
				</div>
			</div>
		</div>
	);
};

const ExamTake = () => {
	const { user, setUser } = useAuth();
	const { id } = useParams();
	const navigate = useNavigate();
	const [exam, setExam] = useState(null);
	const [answers, setAnswers] = useState([]);
	const [flaggedIds, setFlaggedIds] = useState([]);
	const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
	const [autoAdvance, setAutoAdvance] = useState(true);
	const [isMobile, setIsMobile] = useState(() =>
		typeof window !== "undefined"
			? window.matchMedia("(max-width: 768px)").matches
			: false,
	);
	const [paperSinglePane, setPaperSinglePane] = useState(() => window.matchMedia(paperSinglePaneQuery).matches);
	const [examLoadError, setExamLoadError] = useState("");
	const [examRetryKey, setExamRetryKey] = useState(0);
	const [loadedExamRequest, setLoadedExamRequest] = useState(null);
	const examRequestKey = `${id}:${examRetryKey}`;
	const [takeOptions, setTakeOptions] = useState(null);
	const currentTakeOptions = takeOptions?.key === examRequestKey ? takeOptions : null;
	const isExamRequestLoaded = loadedExamRequest === examRequestKey;
	const [startRequest, setStartRequest] = useState(null);
	const requestedMode = startRequest?.key === examRequestKey ? startRequest.mode : null;
	const resumeRequested = startRequest?.key === examRequestKey && startRequest.resume;
	const [submitting, setSubmitting] = useState(false);
	const [pausing, setPausing] = useState(false);
	const [showAnswerSheet, setShowAnswerSheet] = useState(true);
	const [paperSheetOpened, setPaperSheetOpened] = useState(false);
	const paperMode = (isExamRequestLoaded ? exam?.displayMode : requestedMode) === "paper";
	const [paperSheet, setPaperSheet] = useState({});
	const paperSheetRef = useRef({});
	const [isExamActive, setIsExamActive] = useState(false);
	const [tabSwitchWarned, setTabSwitchWarned] = useState(false);
	const [captureAttemptDetected, setCaptureAttemptDetected] = useState(false);

	const submittingRef = useRef(false);
	const kickedRef = useRef(false);
	const tabSwitchQueueRef = useRef(null);
	const draftKeyRef = useRef(null);
	const flagKeyRef = useRef(null);
	const submitRef = useRef(null);
	const onTimeExpired = useCallback(() => submitRef.current?.(), []);
	const answersRef = useRef(answers);
	const shortInputRefs = useRef({});
	const bankMainRef = useRef(null);
	const mobileNavRefs = useRef({});
	const autoAdvanceTimerRef = useRef(null);

	useEffect(() => {
		answersRef.current = answers;
	}, [answers]);

	useEffect(() => {
		return () => {
			if (autoAdvanceTimerRef.current) {
				clearTimeout(autoAdvanceTimerRef.current);
			}
		};
	}, []);

	useEffect(() => {
		if (typeof window === "undefined") return undefined;
		const mediaQuery = window.matchMedia("(max-width: 768px)");
		const paperQuery = window.matchMedia(paperSinglePaneQuery);
		const syncViewport = () => {
			setIsMobile(mediaQuery.matches);
			setPaperSinglePane(paperQuery.matches);
		};
		syncViewport();
		mediaQuery.addEventListener("change", syncViewport);
		paperQuery.addEventListener("change", syncViewport);
		return () => {
			mediaQuery.removeEventListener("change", syncViewport);
			paperQuery.removeEventListener("change", syncViewport);
		};
	}, []);

	useEffect(() => {
		if (!isExamRequestLoaded || !isExamActive) return undefined;
		const blockShortcuts = (e) => {
			if (user?.role === "test") return;
			if (
				(e.ctrlKey || e.metaKey) &&
				["s", "S", "p", "P", "w", "W", "t", "T", "n", "N"].includes(e.key)
			) {
				e.preventDefault();
			}
			if (e.key === "F12") {
				e.preventDefault();
			}
		};
		window.addEventListener("keydown", blockShortcuts);
		return () => window.removeEventListener("keydown", blockShortcuts);
	}, [isExamRequestLoaded, isExamActive, user?.role]);

	useEffect(() => {
		const request = new AbortController();
		axiosClient.get(`/exams/${id}/take-options`, { signal: request.signal }).then(({ data }) => {
			if (!request.signal.aborted) setTakeOptions({
				key: examRequestKey, paperAllowed: data.paperAllowed === true, pausedMode: data.pausedMode,
			});
		}).catch((error) => {
			if (!request.signal.aborted) setTakeOptions({ key: examRequestKey, error: getErrorMessage(error, "Không thể mở thông báo chuẩn bị") });
		});
		return () => request.abort();
	}, [id, examRequestKey]);

	useEffect(() => {
		if (!requestedMode) return undefined;
		const request = new AbortController();

		const fetchExamDetails = async () => {
			try {
				const { data } = await axiosClient.get(`/exams/${id}/take`, {
					signal: request.signal, params: { displayMode: requestedMode, ...(resumeRequested && { resume: "1" }) },
				});
				if (request.signal.aborted) return;
				if (data.essayQuestions?.length) {
					data.questions = [...(data.questions || []), ...data.essayQuestions.map((question, index) => ({
						...question, _id: `essay-${index + 1}`, type: "essay",
					}))];
				}
				const draft = loadDraft(data);
				const flagDraft = loadFlags(data);
				draftKeyRef.current = draft.key;
				flagKeyRef.current = flagDraft.key;
				let savedPaper = data.pausedDraft?.paperSheet ?? {};
				if (data.displayMode === "paper") {
					try { savedPaper = JSON.parse(sessionStorage.getItem(paperStorageKey(draft.key))) ?? savedPaper; } catch { /* Dùng phiếu đã lưu trên máy chủ. */ }
				}
				paperSheetRef.current = savedPaper;
				setPaperSheet(savedPaper);
				if (data.displayMode && data.displayMode !== requestedMode)
					toast.info("Đã mở lượt thi đang dở bằng chế độ em chọn khi bắt đầu lượt đó.");
				kickedRef.current = false;
				submittingRef.current = false;
				setAnswers(draft.answers);
				setFlaggedIds(flagDraft.flags);
				setCurrentQuestionIndex(Math.min(data.pausedDraft?.questionIndex ?? 0, Math.max(0, (data.questions?.length ?? 1) - 1)));
				setAutoAdvance(true);
				setExam({ ...data, deadline: Date.now() + data.remainingSeconds * 1000 });
				setTabSwitchWarned(data.tabSwitchWarned === true);
				setExamLoadError("");
				setIsExamActive(true);
				setSubmitting(false);
				const showSheet = data.displayMode !== "paper" || !window.matchMedia(paperSinglePaneQuery).matches;
				setShowAnswerSheet(showSheet);
				setPaperSheetOpened(data.displayMode === "paper" && showSheet);
				setLoadedExamRequest(examRequestKey);
			} catch (error) {
				if (!request.signal.aborted) {
					setExam(null);
					setIsExamActive(false);
					setExamLoadError(
						getErrorMessage(error, "Không thể tải thông tin đề thi"),
					);
					setLoadedExamRequest(examRequestKey);
					void exitExamFullscreen();
				}
			}
		};
		fetchExamDetails();
		return () => request.abort();
	}, [id, examRequestKey, requestedMode, resumeRequested]);

	useEffect(() => {
		if (!isMobile) return;
		bankMainRef.current?.scrollTo({ top: 0, behavior: "auto" });
		mobileNavRefs.current[currentQuestionIndex]?.scrollIntoView({
			behavior: "instant",
			inline: "center",
			block: "nearest",
		});
	}, [currentQuestionIndex, isMobile]);

	useEffect(() => {
		if (!isExamRequestLoaded || isMobile || !exam?.pausedDraft || exam.examType === "pdf") return undefined;
		const frame = requestAnimationFrame(() => {
			const number = Math.min(exam.pausedDraft.questionIndex + 1, exam.questions.length);
			document.getElementById(`question-${number}`)?.scrollIntoView({ block: "start" });
		});
		return () => cancelAnimationFrame(frame);
	}, [exam, isExamRequestLoaded, isMobile]);

	const retryExamLoad = () => {
		setExamLoadError("");
		setExamRetryKey((key) => key + 1);
	};

	const clearDraft = useCallback(() => {
		if (draftKeyRef.current) {
			localStorage.removeItem(draftKeyRef.current);
			try { sessionStorage.removeItem(paperStorageKey(draftKeyRef.current)); } catch { /* Bộ nhớ phiên không khả dụng. */ }
		}
		if (flagKeyRef.current) localStorage.removeItem(flagKeyRef.current);
	}, []);

	const handleWaitExit = () => {
		toast.info(
			"Chuẩn bị nháp và ngồi thẳng lưng nhé, sẵn sàng thì vào thi lại!",
		);
		navigate("/exams");
	};

	const pauseExam = async () => {
		if (!exam || submittingRef.current || kickedRef.current) return;
		submittingRef.current = true;
		setPausing(true);
		setSubmitting(true);
		let paused = false;
		try {
			const queue = tabSwitchQueueRef.current;
			if (queue && !(await queue.flush())) return;
			const top = bankMainRef.current?.getBoundingClientRect().top;
			const visibleQuestion = !isMobile && top !== undefined
				? [...bankMainRef.current.querySelectorAll('[id^="question-"]')]
					.find((question) => question.getBoundingClientRect().bottom > top)
				: null;
			await axiosClient.post(`/exams/${exam._id}/attempt/pause`, {
				attemptId: exam.attemptId,
				startedAt: exam.startedAt,
				answers: answersRef.current,
				flags: flaggedIds,
				questionIndex: visibleQuestion ? Number(visibleQuestion.id.slice("question-".length)) - 1 : currentQuestionIndex,
				...(paperMode && { paperSheet: paperSheetRef.current }),
			});
			paused = true;
			setIsExamActive(false);
			clearTimeout(autoAdvanceTimerRef.current);
			toast.success("Đã tạm dừng và lưu bài đang làm.");
			navigate("/exams", { replace: true });
			void exitExamFullscreen();
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa lưu được bài tạm dừng. Hãy thử lại trước khi rời trang."));
		} finally {
			if (!paused && !kickedRef.current) {
				submittingRef.current = false;
				setSubmitting(false);
				setPausing(false);
				if (Date.now() >= exam.deadline) void submitRef.current?.();
			}
		}
	};

	const submit = async () => {
		if (submittingRef.current || kickedRef.current || !exam) return;
		const needsVerifiedSheet = paperMode && user?.role !== "test";
		const verifiedSheet = needsVerifiedSheet ? checkPaperBeforeSubmit() : null;
		if (needsVerifiedSheet && !verifiedSheet) return;
		if (autoAdvanceTimerRef.current) {
			clearTimeout(autoAdvanceTimerRef.current);
			autoAdvanceTimerRef.current = null;
		}
		submittingRef.current = true;
		setSubmitting(true);

		try {
			const queue = tabSwitchQueueRef.current;
			if (queue && !(await queue.flush())) {
				if (!kickedRef.current) {
					submittingRef.current = false;
					setSubmitting(false);
				}
				return;
			}
			setIsExamActive(false);
			const { data } = await axiosClient.post("/exams/submit", {
				examId: exam._id,
				attemptId: exam.attemptId,
				startedAt: exam.startedAt,
				answers: answersRef.current,
				...(verifiedSheet && { paperSheet: verifiedSheet }),
			});
			clearDraft();
			await exitExamFullscreen();
			if (data.eloAward) {
				setUser((currentUser) =>
					currentUser
						? {
								...currentUser,
								elo: (currentUser.elo ?? 1000) + data.eloAward,
							}
						: currentUser,
				);
			}

			const eloMessage = data.eloAward
				? ` Elo được điều chỉnh ${data.eloAward > 0 ? "+" : ""}${data.eloAward}.`
				: "";
			const scoreMessage = exam.essayQuestions?.length
				? `Điểm chấm tự động: ${data.score}. Hãy mở lời giải và nhập điểm tự luận.`
				: `Bạn được ${data.score} điểm.`;
			if (data.paperWrongExamCode) toast.warning("Bài thi được 0 điểm do tô sai hoặc thiếu mã đề.");
			else toast.success(`Nộp bài thành công! ${scoreMessage}${eloMessage}`);
			navigate(`/results/${data.resultId}`, { replace: true });
		} catch (error) {
			await exitExamFullscreen();
			toast.error(getErrorMessage(error, "Lỗi khi nộp bài"));
			if (error.response?.status === 409) {
				clearDraft();
				navigate("/exams");
				return;
			}
			submittingRef.current = false;
			setSubmitting(false);
			setIsExamActive(true);
		}
	};

	useEffect(() => {
		submitRef.current = submit;
	});

	useEffect(() => {
		if (!isExamRequestLoaded || !isExamActive) return undefined;
		return keepExamScreenAwake();
	}, [isExamRequestLoaded, isExamActive]);

	useEffect(() => {
		if (!isExamRequestLoaded || !exam?.attemptId || user?.role === "test") return undefined;
		let disposed = false;
		const queue = createTabSwitchQueue(exam.attemptId, exam.startedAt, {
			send: async (eventId) => {
				const { data } = await axiosClient.post(`/exams/${exam._id}/attempt/tab-switch`, {
					attemptId: exam.attemptId,
					startedAt: exam.startedAt,
					eventId,
				}, { timeout: 10000 });
				return data.action;
			},
			onAction: (action) => {
				if (disposed || kickedRef.current) return;
				if (action === "warned") {
					setTabSwitchWarned(true);
					return;
				}
				if (action !== "cancelled" && action !== "missing") return;
				kickedRef.current = true;
				clearTimeout(autoAdvanceTimerRef.current);
				autoAdvanceTimerRef.current = null;
				setIsExamActive(false);
				setSubmitting(true);
				clearDraft();
				void exitExamFullscreen();
				toast.info(action === "cancelled"
					? "Đã hủy lượt thi vì em chuyển tab lần thứ hai. Em cần vào làm lại."
					: "Lượt thi này đã kết thúc. Em có thể mở lại đề.");
				navigate("/exams", { replace: true });
			},
			onError: () => {
				if (!disposed && !document.hidden) toast.warning(
					"Chưa ghi nhận được cảnh báo chuyển tab. Hệ thống sẽ thử lại khi có kết nối.",
					{ toastId: `tab-check-${exam.attemptId}` },
				);
			},
		});
		tabSwitchQueueRef.current = queue;
		const syncWhenVisible = () => { if (!document.hidden) void queue.flush(); };
		document.addEventListener("visibilitychange", syncWhenVisible);
		window.addEventListener("online", syncWhenVisible);
		syncWhenVisible();
		return () => {
			disposed = true;
			if (tabSwitchQueueRef.current === queue) tabSwitchQueueRef.current = null;
			document.removeEventListener("visibilitychange", syncWhenVisible);
			window.removeEventListener("online", syncWhenVisible);
		};
	}, [isExamRequestLoaded, exam, navigate, clearDraft, user?.role]);

	useEffect(() => {
		if (!isExamRequestLoaded || !isExamActive || !exam || user?.role === "test") return undefined;

		let captureTimer;
		let clipboardTimer;
		const stopWatchingTabs = watchConfirmedTabSwitch((eventId) => {
			if (kickedRef.current || submittingRef.current) return;
			setTabSwitchWarned(true);
			void tabSwitchQueueRef.current?.record(eventId);
		});

		const handleScreenshotShortcut = (event) => {
			const key = String(event.key || "").toLowerCase();
			const hasSystemModifier =
				event.metaKey ||
				event.getModifierState?.("Meta") ||
				event.getModifierState?.("OS");
			const isScreenshotShortcut =
				event.key === "PrintScreen" ||
				event.key === "Snapshot" ||
				event.code === "PrintScreen" ||
				event.keyCode === 44 ||
				((hasSystemModifier || event.ctrlKey) &&
					event.shiftKey &&
					(key === "s" ||
						["3", "4", "5"].includes(key) ||
						["Digit3", "Digit4", "Digit5"].includes(event.code)));
			const isDevToolsShortcut =
				event.key === "F12" ||
				((event.metaKey || event.ctrlKey) &&
					event.shiftKey &&
					["i", "j", "c"].includes(key)) ||
				(event.metaKey && event.altKey && key === "i");
			const isPrintOrSaveShortcut =
				(event.metaKey || event.ctrlKey) && ["p", "s"].includes(key);
			if (!isScreenshotShortcut && !isDevToolsShortcut && !isPrintOrSaveShortcut)
				return;

			event.preventDefault();
			event.stopPropagation();
			if (isScreenshotShortcut) {
				overwriteClipboardWithExamWarning();
				window.clearTimeout(clipboardTimer);
				clipboardTimer = window.setTimeout(overwriteClipboardWithExamWarning, 100);
			}
			flushSync(() => setCaptureAttemptDetected(true));
			window.clearTimeout(captureTimer);
			captureTimer = window.setTimeout(() => setCaptureAttemptDetected(false), 1000);
		};

		const handleBeforeUnload = (e) => {
			if (!submittingRef.current && !kickedRef.current) {
				e.preventDefault();
				e.returnValue = "";
			}
		};

		const handleBeforePrint = () => {
			document.documentElement.classList.add("tm-exam-print-blocked");
		};
		const handleAfterPrint = () => document.documentElement.classList.remove("tm-exam-print-blocked");

		window.addEventListener("keydown", handleScreenshotShortcut, true);
		window.addEventListener("keyup", handleScreenshotShortcut, true);
		window.addEventListener("beforeunload", handleBeforeUnload);
		window.addEventListener("beforeprint", handleBeforePrint);
		window.addEventListener("afterprint", handleAfterPrint);

		return () => {
			stopWatchingTabs();
			window.clearTimeout(captureTimer);
			window.clearTimeout(clipboardTimer);
			handleAfterPrint();
			window.removeEventListener("keydown", handleScreenshotShortcut, true);
			window.removeEventListener("keyup", handleScreenshotShortcut, true);
			window.removeEventListener("beforeunload", handleBeforeUnload);
			window.removeEventListener("beforeprint", handleBeforePrint);
			window.removeEventListener("afterprint", handleAfterPrint);
		};
	}, [isExamRequestLoaded, isExamActive, exam, user?.role]);

	const saveAnswers = (next) => {
		if (submittingRef.current || kickedRef.current) return;
		answersRef.current = next;
		setAnswers(next);
		try {
			if (draftKeyRef.current) {
				localStorage.setItem(draftKeyRef.current, JSON.stringify(next));
			}
		} catch {
			// Bỏ qua lỗi bộ nhớ trình duyệt
		}
	};

	const toggleFlagQuestion = (questionKey) => {
		if (submittingRef.current || kickedRef.current) return;
		const idStr = String(questionKey);
		const next = flaggedIds.includes(idStr)
			? flaggedIds.filter((item) => item !== idStr)
			: [...flaggedIds, idStr];
		setFlaggedIds(next);
		try {
			if (flagKeyRef.current) {
				localStorage.setItem(flagKeyRef.current, JSON.stringify(next));
			}
		} catch {
			// Bỏ qua lỗi bộ nhớ trình duyệt
		}
	};

	const toggleAutoAdvance = () => {
		setAutoAdvance((prev) => {
			const next = !prev;
			if (!next && autoAdvanceTimerRef.current) {
				clearTimeout(autoAdvanceTimerRef.current);
				autoAdvanceTimerRef.current = null;
			}
			return next;
		});
	};

	const scheduleBankAdvance = (questionIndex) => {
		const total = exam?.questions?.length ?? 0;
		if (!autoAdvance || questionIndex >= total - 1) return;
		if (autoAdvanceTimerRef.current) {
			clearTimeout(autoAdvanceTimerRef.current);
		}
		const targetIndex = questionIndex + 1;
		autoAdvanceTimerRef.current = setTimeout(() => {
			setCurrentQuestionIndex(targetIndex);
			if (!isMobile) {
				const el = document.getElementById(`question-${targetIndex + 1}`);
				el?.scrollIntoView({ behavior: "smooth", block: "center" });
			}
		}, 260);
	};

	const handleSubmitClick = async () => {
		if (user?.role === "test") return submit();
		if (paperMode && !checkPaperBeforeSubmit()) return;
		const isPdf = exam.examType === "pdf";
		const bankQuestions = exam.questions || [];
		const totalCount = isPdf
			? (exam.answerSheet?.length ?? 0)
			: bankQuestions.length;
		const completedCount = isPdf
			? (exam.answerSheet || []).filter((q) => {
					const val =
						answers.find((a) => a.questionNumber === q.number)
							?.selectedOption || "";
					if (!val.trim()) return false;
					if (q.type === "tf") {
						return val.split(",").every((p) => p === "Đ" || p === "S");
					}
					return true;
				}).length
			: bankQuestions.filter((q, index) => {
					const qId = q._id || index;
					const entry = answers.find((a) => a.questionId === qId);
					return isBankQuestionAnswered(q, entry?.selectedOption);
				}).length;

		const missing = totalCount - completedCount;
		if (
			missing > 0 &&
			!(await confirmDialog({
				title: "Bạn chưa hoàn thành bài làm",
				text: `Còn ${missing} câu chưa hoàn thành. Bạn vẫn muốn nộp bài?`,
				confirmText: "Vẫn nộp bài",
				icon: "question",
			}))
		) {
			await requestExamFullscreen();
			return;
		}
		submit();
	};

	const handleSelect = (questionId, label, questionIndex = 0) => {
		const current = answersRef.current.find(
			(answer) => answer.questionId === questionId,
		);
		if (current?.selectedOption === label) {
			saveAnswers(
				answersRef.current.filter((answer) => answer.questionId !== questionId),
			);
			return;
		}
		const next = [
			...answersRef.current.filter((a) => a.questionId !== questionId),
			{ questionId, selectedOption: label },
		];
		saveAnswers(next);
		scheduleBankAdvance(questionIndex);
	};

	const handleSelectBankTf = (qId, subKey, value, questionIndex = 0) => {
		const existing = answersRef.current.find((a) => a.questionId === qId);
		const currentMap =
			existing?.selectedOption && typeof existing.selectedOption === "object"
				? { ...existing.selectedOption }
				: {};

		currentMap[subKey] = currentMap[subKey] === value ? "" : value;
		const hasAny = TF_KEYS.some(
			(k) => currentMap[k] === "true" || currentMap[k] === "false",
		);

		const next = hasAny
			? [
					...answersRef.current.filter((a) => a.questionId !== qId),
					{ questionId: qId, selectedOption: currentMap },
				]
			: answersRef.current.filter((a) => a.questionId !== qId);

		saveAnswers(next);

		const allDone = TF_KEYS.every(
			(k) => currentMap[k] === "true" || currentMap[k] === "false",
		);
		if (allDone) {
			scheduleBankAdvance(questionIndex);
		}
	};

	const handleBankShortChange = (qId, boxIndex, rawVal) => {
		const ch = String(rawVal || "")
			.replace(/\s+/g, "")
			.slice(-1)
			.toUpperCase();
		const existing = answersRef.current.find((a) => a.questionId === qId);
		const chars = parseShortChars(existing?.selectedOption);
		chars[boxIndex] = ch;
		const joined = chars.join("");

		const next = joined.trim()
			? [
					...answersRef.current.filter((a) => a.questionId !== qId),
					{ questionId: qId, selectedOption: joined },
				]
			: answersRef.current.filter((a) => a.questionId !== qId);

		saveAnswers(next);

		if (ch && boxIndex < 3) {
			shortInputRefs.current[`bank-${qId}-${boxIndex + 1}`]?.focus();
		}
	};

	const handleBankShortKeyDown = (qId, boxIndex, e) => {
		if (e.key === "Backspace" && !e.currentTarget.value && boxIndex > 0) {
			shortInputRefs.current[`bank-${qId}-${boxIndex - 1}`]?.focus();
		} else if (e.key === "ArrowLeft" && boxIndex > 0) {
			shortInputRefs.current[`bank-${qId}-${boxIndex - 1}`]?.focus();
		} else if (e.key === "ArrowRight" && boxIndex < 3) {
			shortInputRefs.current[`bank-${qId}-${boxIndex + 1}`]?.focus();
		}
	};

	const handleBankShortPaste = (qId, e) => {
		e.preventDefault();
		const pasted = (e.clipboardData.getData("text") || "")
			.replace(/\s+/g, "")
			.toUpperCase()
			.slice(0, 4);
		if (!pasted) return;
		const next = [
			...answersRef.current.filter((a) => a.questionId !== qId),
			{ questionId: qId, selectedOption: pasted },
		];
		saveAnswers(next);
		const targetIdx = Math.min(3, pasted.length - 1);
		shortInputRefs.current[`bank-${qId}-${targetIdx}`]?.focus();
	};

	const handleSelectBankMatching = (qId, leftKey, rightLetter) => {
		const existing = answersRef.current.find((a) => a.questionId === qId);
		const currentMap =
			existing?.selectedOption && typeof existing.selectedOption === "object"
				? { ...existing.selectedOption }
				: {};

		if (rightLetter) currentMap[leftKey] = rightLetter;
		else delete currentMap[leftKey];

		const next =
			Object.keys(currentMap).length > 0
				? [
						...answersRef.current.filter((a) => a.questionId !== qId),
						{ questionId: qId, selectedOption: currentMap },
					]
				: answersRef.current.filter((a) => a.questionId !== qId);

		saveAnswers(next);
	};

	const handleSelectPdfMcq = (questionNumber, label) => {
		const current = answersRef.current.find(
			(answer) => answer.questionNumber === questionNumber,
		);
		if (current?.selectedOption === label) {
			saveAnswers(
				answersRef.current.filter(
					(answer) => answer.questionNumber !== questionNumber,
				),
			);
			return;
		}
		const next = [
			...answersRef.current.filter((a) => a.questionNumber !== questionNumber),
			{ questionNumber, selectedOption: label },
		];
		saveAnswers(next);
	};

	const handleSelectPdfTf = (questionNumber, subIndex, choice) => {
		const existing = answersRef.current.find(
			(a) => a.questionNumber === questionNumber,
		);
		const parts = existing?.selectedOption
			? existing.selectedOption.split(",")
			: ["", "", "", ""];
		parts[subIndex] = parts[subIndex] === choice ? "" : choice;
		const selectedOption = parts.join(",");
		const next = [
			...answersRef.current.filter((a) => a.questionNumber !== questionNumber),
			...(parts.some(Boolean) ? [{ questionNumber, selectedOption }] : []),
		];
		saveAnswers(next);
	};

	const handleShortCharChange = (questionNumber, boxIndex, rawVal) => {
		const char = rawVal.slice(-1);
		const existing =
			answersRef.current.find((a) => a.questionNumber === questionNumber)
				?.selectedOption || "";
		const chars = parseShortChars(existing);
		chars[boxIndex] = char;
		const joined = chars.join("");

		const next = joined.trim()
			? [
					...answersRef.current.filter((a) => a.questionNumber !== questionNumber),
					{ questionNumber, selectedOption: joined },
				]
			: answersRef.current.filter((a) => a.questionNumber !== questionNumber);

		saveAnswers(next);

		if (char && boxIndex < 3) {
			shortInputRefs.current[`${questionNumber}-${boxIndex + 1}`]?.focus();
		}
	};

	const handleShortKeyDown = (questionNumber, boxIndex, e) => {
		if (e.key === "Backspace" && !e.currentTarget.value && boxIndex > 0) {
			shortInputRefs.current[`${questionNumber}-${boxIndex - 1}`]?.focus();
		} else if (e.key === "ArrowLeft" && boxIndex > 0) {
			shortInputRefs.current[`${questionNumber}-${boxIndex - 1}`]?.focus();
		} else if (e.key === "ArrowRight" && boxIndex < 3) {
			shortInputRefs.current[`${questionNumber}-${boxIndex + 1}`]?.focus();
		}
	};

	const handleStartExam = (mode, resume = false) => {
		if (mode === "paper" && !currentTakeOptions?.paperAllowed) return;
		setStartRequest({ key: examRequestKey, mode, resume });
	};

	const pauseButton = (
		<button type="button" className="tm-btn tm-btn--ghost tm-exam-pause" onClick={pauseExam} disabled={submitting}>
			{pausing ? "Đang lưu…" : "Tạm dừng"}
		</button>
	);

	const answerSheetToggle = (
		<button
			type="button"
			className="tm-btn tm-btn--ghost tm-exam__toggle"
			aria-expanded={showAnswerSheet}
			aria-controls="exam-answer-sheet"
			onClick={() => {
				if (!showAnswerSheet && paperMode) setPaperSheetOpened(true);
				setShowAnswerSheet(!showAnswerSheet);
			}}>
			{showAnswerSheet ? (paperMode && paperSinglePane ? "Về đề" : "Ẩn phiếu") : "Hiện phiếu"}
		</button>
	);
	const watermarkLabel =
		user?.fullName ||
		user?.name ||
		user?.username ||
		(user?._id ? `ID ${String(user._id).slice(-6)}` : "Học sinh");

	function updatePaperSheet(update) {
		if (submittingRef.current || kickedRef.current) return;
		const next = update(paperSheetRef.current);
		paperSheetRef.current = next;
		setPaperSheet(next);
		try {
			if (draftKeyRef.current) sessionStorage.setItem(paperStorageKey(draftKeyRef.current), JSON.stringify(next));
		} catch { /* Vẫn giữ phiếu trong tab hiện tại. */ }
	}

	function checkPaperBeforeSubmit() {
		const current = paperSheetRef.current;
		const details = { session: exam.title, subject: "Toán", name: watermarkLabel, ...current.details };
		const missing = Object.entries(paperConfig.candidateFields)
			.filter(([key]) => !details[key]?.trim()).map(([, label]) => label);
		for (const [field, label] of [
			["writtenNumber", "Ghi đủ số báo danh"],
			["markedNumber", "Tô đúng số báo danh"],
		]) {
			const digits = current[field] || [];
			if (digits.length !== paperConfig.candidateNumberLength ||
				Array.from({ length: paperConfig.candidateNumberLength }, (_, index) => digits[index] || "x").join("") !== exam.candidateNumber)
				missing.push(label);
		}
		if (!missing.length) return { ...current, details };
		setPaperSheetOpened(true);
		setShowAnswerSheet(true);
		requestAnimationFrame(() => document.getElementById("exam-answer-sheet")?.scrollTo({ top: 0 }));
		toast.warning(`Chưa thể nộp bài. Kiểm tra phiếu: ${missing.join(", ")}.`, { toastId: "paper-required-fields" });
		return null;
	}

	function changePaperShort(row, field, cells) {
		if (Date.now() >= exam.deadline || submittingRef.current || kickedRef.current) return;
		updatePaperSheet((previous) => ({
			...previous,
			short: { ...previous.short, [row.key]: { ...previous.short?.[row.key], [field]: cells } },
		}));
		if (field === "marked") changePaperAnswer(row, cells.join(""));
	}

	const openingError = currentTakeOptions?.error || (isExamRequestLoaded ? examLoadError : "");
	if (openingError)
		return (
			<div className="tm-state" role="alert">
				<p>{openingError}</p>
				<div className="tm-actions">
					<button
						type="button"
						className="tm-btn tm-btn--primary"
						onClick={retryExamLoad}>
						Thử tải lại đề
					</button>
					<button
						type="button"
						className="tm-btn tm-btn--ghost"
						onClick={() => navigate("/exams")}>
						Về danh sách đề
					</button>
				</div>
			</div>
		);

	if (!currentTakeOptions) return <LoadingState message="Đang mở thông báo chuẩn bị..." />;
	if (!requestedMode && currentTakeOptions.pausedMode) return (
		<div className="tm-state">
			<p>Đề này đang tạm dừng. Đáp án và thời gian còn lại đã được lưu.</p>
			<button type="button" className="tm-btn tm-btn--primary" onClick={() => {
				void requestExamFullscreen();
				handleStartExam(currentTakeOptions.paperAllowed ? currentTakeOptions.pausedMode : "computer", true);
			}}>Thi tiếp</button>
			<Link className="tm-btn tm-btn--ghost" to="/exams">Về danh sách đề</Link>
		</div>
	);
	if (!requestedMode) return <LuckyStartModal key={examRequestKey} onStart={handleStartExam} onWait={handleWaitExit}
		isTest={user?.role === "test"} paperAllowed={currentTakeOptions.paperAllowed} />;

	if (!isExamRequestLoaded || !exam)
		return <LoadingState message="Đang tải đề thi..." />;

	function changePaperAnswer(row, value, groupKey) {
		if (Date.now() >= exam.deadline || submittingRef.current || kickedRef.current) return;
		const idField = exam.examType === "pdf" ? "questionNumber" : "questionId";
		const previous = answersRef.current.find((answer) => answer[idField] === row.key)?.selectedOption;
		let next = value;
		let hasAnswer = Boolean(next);
		if (row.type === "tf" && idField === "questionNumber") {
			const parts = TF_KEYS.map((_, index) => String(previous || "").split(",")[index] || "");
			parts[groupKey] = value;
			next = parts.join(",");
			hasAnswer = parts.some(Boolean);
		} else if (row.type === "tf" || row.type === "matching") {
			next = previous && typeof previous === "object" ? { ...previous } : {};
			if (value) next[groupKey] = value;
			else delete next[groupKey];
			hasAnswer = Object.keys(next).length > 0;
		}
		saveAnswers([
			...answersRef.current.filter((answer) => answer[idField] !== row.key),
			...(hasAnswer ? [{ [idField]: row.key, selectedOption: next }] : []),
		]);
	}

	if (exam.examType === "pdf") {
		const sheet = exam.answerSheet || [];
		const selectedPdfOf = (num) =>
			answers.find((a) => a.questionNumber === num)?.selectedOption || "";

		const mcqSheet = sheet.filter((q) => q.type === "mcq");
		const tfSheet = sheet.filter((q) => q.type === "tf");
		const shortSheet = sheet.filter((q) => q.type === "short");
		const paperRows = paperMode && paperSheetOpened ? sheet.map(({ number, type }) => {
			const value = selectedPdfOf(number);
			const parts = type === "tf" ? value.split(",") : [];
			return {
				key: number, number, type, value,
				groups: type === "tf" ? TF_KEYS.map((label, key) => ({
					key, label, value: parts[key], options: bubbleOptions(TF_OPTIONS),
				})) : [{ key: "answer", value, options: bubbleOptions(MCQ_OPTIONS) }],
			};
		}) : [];

		const doneCount = sheet.filter((q) => {
			const val = selectedPdfOf(q.number);
			if (!val.trim()) return false;
			if (q.type === "tf") {
				return val.split(",").every((p) => p === "Đ" || p === "S");
			}
			return true;
		}).length;

		return (
			<div
				className="tm-exam-pdf__shell"
				onContextMenu={(e) => e.preventDefault()}
				onCopy={blockExamContentExport}
				onCut={blockExamContentExport}
				onDragStart={blockExamContentExport}
				style={{
					position: "fixed",
					inset: 0,
					zIndex: 1000,
					background: "#f1f5f9",
					display: "flex",
					flexDirection: "column",
					userSelect: "none",
				}}>
				{captureAttemptDetected && (
					<ExamCaptureOverlay label={watermarkLabel} title={exam.title} />
				)}

				<header
					className="tm-exam-pdf__header"
					style={{
						height: "48px",
						minHeight: "48px",
						background: "#ffffff",
						borderBottom: "1px solid #e2e8f0",
						padding: "0 1rem",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: "1rem",
					}}>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: "0.75rem",
							overflow: "hidden",
						}}>
						<h1
							style={{
								fontSize: "1rem",
								fontWeight: 700,
								color: "#0f172a",
								margin: 0,
								whiteSpace: "nowrap",
								overflow: "hidden",
								textOverflow: "ellipsis",
							}}>
							{exam.title}
						</h1>
						<span
							style={{
								fontSize: "0.85rem",
								color: "#475569",
								background: "#f1f5f9",
								padding: "0.15rem 0.55rem",
								borderRadius: "999px",
								whiteSpace: "nowrap",
							}}>
							Đã làm:{" "}
							<strong>
								{doneCount}/{sheet.length}
							</strong>
						</span>
					</div>

					<div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
						<ExamCountdown key={examRequestKey} deadline={exam.deadline} onExpire={onTimeExpired}
							style={{ margin: 0, padding: "0.2rem 0.65rem", fontSize: "0.95rem" }} />
						{answerSheetToggle}
						{pauseButton}
						<button
							onClick={handleSubmitClick}
							disabled={submitting}
							className="tm-btn tm-btn--primary"
							style={{ padding: "0.35rem 1rem", fontSize: "0.9rem" }}>
							{submitting && !pausing ? "Đang nộp..." : "Nộp bài"}
						</button>
					</div>
				</header>
				{paperMode && <div className="tm-paper-pdf-identity">
					<span>Họ, tên thí sinh: {watermarkLabel}</span>
					<strong className="tm-paper-candidate-number">Số báo danh: {exam.candidateNumber}</strong>
					<strong className="tm-paper-candidate-number">Mã đề: {exam.paperExamCode || exam.examCode}</strong>
				</div>}
				{tabSwitchWarned && user?.role !== "test" && <TabSwitchWarning />}

				<div
					className={`tm-exam-pdf__layout${paperMode ? " tm-paper-layout--pdf" : ""}${showAnswerSheet ? "" : " tm-exam-pdf__layout--answer-hidden"}`}
					style={{
						flex: 1,
						minHeight: 0,
						display: "grid",
						gap: "6px",
						padding: "6px",
					}}>
					<div
						onContextMenu={(e) => e.preventDefault()}
						className="tm-exam-pdf__document-frame"
						style={{
							background: "#ffffff",
							borderRadius: "8px",
							overflow: "hidden",
							display: "flex",
							minHeight: 0,
							boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
						}}>
						<Suspense fallback={<LoadingState message="Đang mở đề thi..." />}>
							<ExamPdfViewer
								key={exam._id}
								examId={exam._id}
								title={exam.title}
							/>
						</Suspense>
					</div>

					{paperMode ? paperSheetOpened && (
						<PaperAnswerSheet rows={paperRows} student={watermarkLabel} title={exam.title}
							hidden={!showAnswerSheet} disabled={submitting} onChange={changePaperAnswer}
							sheet={paperSheet} onSheetChange={updatePaperSheet} onShortChange={changePaperShort} />
					) : showAnswerSheet && (
						<aside
							id="exam-answer-sheet"
							style={{
								background: "#ffffff",
								borderRadius: "8px",
								overflowY: "auto",
								padding: "0.75rem",
								boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
							}}>
							<h2
								style={{
									fontSize: "1rem",
									fontWeight: 700,
									margin: "0 0 0.65rem",
									color: "#0f172a",
								}}>
								Phiếu trả lời
							</h2>

							{mcqSheet.length > 0 && (
								<div style={{ marginBottom: "1rem" }}>
									<ExamSectionLabel as="h3" type="mcq" part="Phần I" title="Trắc nghiệm 4 lựa chọn" compact />
									<div
										className="tm-exam-pdf__answer-grid"
										style={{
											"--tm-exam-pdf-answer-rows": Math.ceil(
												mcqSheet.length / 2,
											),
										}}>
										{mcqSheet.map((item) => {
											const chosen = selectedPdfOf(item.number);
											return (
												<div
													key={item.number}
													className="tm-exam-pdf__answer-item"
													style={{
														border: chosen
															? "1px solid #164e3f"
															: "1px solid #e2e8f0",
														background: chosen ? "#f0fdf4" : "#fff",
													}}>
													<strong>Câu {item.number}:</strong>
													<div className="tm-exam-pdf__answer-choices">
														{MCQ_OPTIONS.map((opt) => {
															const active = chosen === opt;
															return (
																<button
																	key={opt}
																	type="button"
																	className="tm-exam-pdf__answer-choice"
																	aria-pressed={active}
																	onClick={() =>
																		handleSelectPdfMcq(item.number, opt)
																	}
																	style={{
																		border: active
																			? "1px solid #164e3f"
																			: "1px solid #cbd5e1",
																		background: active ? "#164e3f" : "#fff",
																		color: active ? "#fff" : "#1e293b",
																	}}>
																	{opt}
																</button>
															);
														})}
													</div>
												</div>
											);
										})}
									</div>
								</div>
							)}

							{tfSheet.length > 0 && (
								<div style={{ marginBottom: "1rem" }}>
									<ExamSectionLabel as="h3" type="tf" part="Phần II" title="Câu hỏi Đúng / Sai" compact />
									<div
										style={{
											display: "flex",
											flexDirection: "column",
											gap: "0.5rem",
										}}>
										{tfSheet.map((item) => {
											const parts = selectedPdfOf(item.number).split(",");
											return (
												<div
													key={item.number}
													style={{
														padding: "0.5rem 0.65rem",
														border: "1px solid #e2e8f0",
														borderRadius: "8px",
														background: "#fff",
														fontSize: "0.88rem",
													}}>
													<div
														style={{
															fontWeight: 700,
															marginBottom: "0.3rem",
														}}>
														Câu {item.number}
													</div>
													{TF_SUB_LABELS.map((sub, idx) => (
														<div
															key={sub}
															className="tm-exam-pdf__tf-row"
															style={{
																display: "flex",
																alignItems: "center",
																justifyContent: "space-between",
																padding: "0.18rem 0",
															}}>
															<span>Ý {sub})</span>
															<div style={{ display: "flex", gap: "0.3rem" }}>
																{TF_OPTIONS.map((choice) => {
																	const active = parts[idx] === choice;
																	return (
																		<button
																			key={choice}
																			type="button"
																			className="tm-exam-pdf__tf-choice"
																			aria-pressed={active}
																			data-tf-value={choice === "S" ? "false" : "true"}
																			onClick={() =>
																				handleSelectPdfTf(
																					item.number,
																					idx,
																					choice,
																				)
																			}
																			style={{
																				padding: "0.12rem 0.5rem",
																				borderRadius: "5px",
																				border: active
																					? "1px solid var(--tm-tf-choice-active, #164e3f)"
																					: "1px solid #cbd5e1",
																				background: active ? "var(--tm-tf-choice-active, #164e3f)" : "#fff",
																				color: active ? "#fff" : "#1e293b",
																				fontSize: "0.78rem",
																				fontWeight: 600,
																				cursor: "pointer",
																			}}>
																			{choice}
																		</button>
																	);
																})}
															</div>
														</div>
													))}
												</div>
											);
										})}
									</div>
								</div>
							)}

							{shortSheet.length > 0 && (
								<div>
									<ExamSectionLabel as="h3" type="short" part="Phần III" title="Trả lời ngắn" compact />
									<div
										style={{
											display: "flex",
											flexDirection: "column",
											gap: "0.5rem",
										}}>
										{shortSheet.map((item) => {
											const chars = parseShortChars(selectedPdfOf(item.number));
											return (
												<div
													key={item.number}
													className="tm-exam-pdf__short-item"
													style={{
														padding: "0.45rem 0.6rem",
														border: "1px solid #e2e8f0",
														borderRadius: "8px",
														background: "#fff",
														display: "flex",
														alignItems: "center",
														justifyContent: "space-between",
														gap: "0.5rem",
														fontSize: "0.86rem",
													}}>
													<strong>Câu {item.number}:</strong>
													<div style={{ display: "flex", gap: "0.25rem" }}>
														{chars.map((ch, idx) => (
															<input
																key={idx}
																className="tm-exam-pdf__short-input"
																ref={(el) => {
																	shortInputRefs.current[
																		`${item.number}-${idx}`
																	] = el;
																}}
																type="text"
																maxLength={1}
																value={ch}
																onChange={(e) =>
																	handleShortCharChange(
																		item.number,
																		idx,
																		e.target.value,
																	)
																}
																onKeyDown={(e) =>
																	handleShortKeyDown(item.number, idx, e)
																}
																style={{
																	width: "28px",
																	height: "30px",
																	textAlign: "center",
																	fontWeight: 700,
																	border: "1px solid #cbd5e1",
																	borderRadius: "5px",
																}}
															/>
														))}
													</div>
												</div>
											);
										})}
									</div>
								</div>
							)}
						</aside>
					)}
				</div>
			</div>
		);
	}

	const bankQuestions = exam.questions || [];
	const safeIndex = Math.min(
		Math.max(currentQuestionIndex, 0),
		Math.max(bankQuestions.length - 1, 0),
	);
	const selectedAnswerOf = (qId) =>
		answers.find((a) => a.questionId === qId)?.selectedOption ?? "";
	const completedBankCount = bankQuestions.filter((q, index) => {
		const qId = q._id || index;
		return isBankQuestionAnswered(q, selectedAnswerOf(qId));
	}).length;
	const flaggedIndices = bankQuestions
		.map((q, index) => ({
			index,
			flagged: flaggedIds.includes(String(q._id || index)),
		}))
		.filter((item) => item.flagged)
		.map((item) => item.index);
	const flaggedBankCount = flaggedIndices.length;

	const goToQuestion = (index) => {
		if (autoAdvanceTimerRef.current) {
			clearTimeout(autoAdvanceTimerRef.current);
			autoAdvanceTimerRef.current = null;
		}
		const clamped = Math.min(
			Math.max(index, 0),
			Math.max(bankQuestions.length - 1, 0),
		);
		setCurrentQuestionIndex(clamped);
		if (paperMode && paperSinglePane && showAnswerSheet) {
			flushSync(() => setShowAnswerSheet(false));
		}
		if (!isMobile || paperMode) {
			const el = document.getElementById(`question-${clamped + 1}`);
			el?.scrollIntoView({ behavior: "smooth", block: "center" });
		}
	};

	const renderBankArticle = (q, index, mobileSingle = false) => {
		const qId = q._id || index;
		const qType = q.type || "mcq";
		const chosen = selectedAnswerOf(qId);
		const isDone = isBankQuestionAnswered(q, chosen);
		const badgeText = formatBankAnswerBadge(q, chosen);
		const isFlagged = flaggedIds.includes(String(qId));
		const accent = QUESTION_CARD_ACCENTS[q.type || "mcq"] || QUESTION_CARD_ACCENTS.mcq;
		const presentTypes = [...new Set(bankQuestions.map((item) => item.type || "mcq"))];
		const typePosition = presentTypes.indexOf(qType);
		const sectionPart = presentTypes.length === 1
			? "Dạng I"
			: `Phần ${ROMAN_NUMERALS[typePosition] || typePosition + 1}`;
		const questionImage = q.image || q.imageUrl || q.img;
		const optionLayout = getBankOptionLayout(q.options, mobileSingle);
		const isStacked = optionLayout.mode === "stack";

		const cardBackground =
			isFlagged && !isDone ? "#fffbeb" : isDone ? "#f8fefb" : accent.background;
		const cardBorder = isFlagged
			? "2px solid #d97706"
			: isDone
				? "2px solid #166534"
				: `2px solid ${accent.border}`;
		const cardShadow = isFlagged
			? "0 6px 18px rgba(217, 119, 6, 0.14)"
			: isDone
				? "0 6px 18px rgba(22, 101, 52, 0.08)"
				: `inset 4px 0 ${accent.border}, 0 5px 16px ${accent.shadow}`;

		const tfMap =
			chosen && typeof chosen === "object" && !Array.isArray(chosen)
				? chosen
				: {};
		const matchingMap =
			chosen && typeof chosen === "object" && !Array.isArray(chosen)
				? chosen
				: {};
		const matchingLeft = q.matching?.leftItems || [];
		const matchingRight = q.matching?.rightItems || [];

		return (
			<article
				key={qId}
				id={`question-${index + 1}`}
				style={{
					background: cardBackground,
					border: cardBorder,
					borderRadius: mobileSingle ? "14px" : "16px",
					padding: mobileSingle ? "1rem" : "1.35rem 1.5rem",
					boxShadow: cardShadow,
					width: "100%",
					minWidth: 0,
					maxWidth: "100%",
					boxSizing: "border-box",
					overflow: "visible",
					display: "flex",
					flexDirection: "column",
					flexShrink: 0,
				}}>
				<ExamSectionLabel type={qType} part={sectionPart} title={BANK_TYPE_LABELS[qType] || "Câu hỏi"} compact />
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: "0.5rem",
						marginBottom: "0.75rem",
						paddingBottom: "0.55rem",
						flexWrap: "wrap",
						borderBottom: isFlagged
							? "1px solid #fde68a"
							: isDone
								? "1px solid #bbf7d0"
								: `1px solid ${accent.border}55`,
					}}>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: "0.45rem",
							flexWrap: "wrap",
						}}>
						<span
							style={{
								fontSize: mobileSingle ? "1rem" : "1.08rem",
								fontWeight: 800,
								color: isFlagged ? "#92400e" : "#14532d",
							}}>
							Câu {index + 1}/{bankQuestions.length}
						</span>
						{isFlagged && (
							<span
								style={{
									fontSize: "0.74rem",
									fontWeight: 800,
									padding: "0.14rem 0.5rem",
									borderRadius: "999px",
									background: "#fef3c7",
									color: "#92400e",
									border: "1px solid #f59e0b",
								}}>
								Làm sau
							</span>
						)}
					</div>

					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: "0.4rem",
							flexWrap: "wrap",
						}}>
						<button
							type="button"
							onClick={() => toggleFlagQuestion(qId)}
							aria-pressed={isFlagged}
							style={{
								fontSize: "0.78rem",
								fontWeight: 700,
								padding: "0.22rem 0.65rem",
								borderRadius: "999px",
								cursor: "pointer",
								border: isFlagged
									? "1.5px solid #d97706"
									: "1px solid #cbd5e1",
								background: isFlagged ? "#d97706" : "#ffffff",
								color: isFlagged ? "#ffffff" : "#92400e",
							}}>
							{isFlagged ? "Đã đánh dấu" : "Đánh dấu làm sau"}
						</button>
						<span
							style={{
								fontSize: "0.78rem",
								fontWeight: 700,
								padding: "0.22rem 0.6rem",
								borderRadius: "999px",
								background: isDone ? "#166534" : "#f1f5f9",
								color: isDone ? "#ffffff" : "#64748b",
							}}>
							{badgeText ? `Đã làm (${badgeText})` : "Chưa làm"}
						</span>
					</div>
				</div>

				<div
					className="tm-math-scroll"
					style={{
						fontSize: mobileSingle ? "1.08rem" : "1.25rem",
						lineHeight: 1.68,
						color: "#0f172a",
						marginBottom: "1rem",
						minWidth: 0,
						maxWidth: "100%",
						overflowWrap: "anywhere",
						wordBreak: "break-word",
					}}>
					<MathText>{q.content}</MathText>
					{questionImage && (
						<div style={{ marginTop: "0.85rem" }}>
							<img
								src={questionImage}
								alt={`Hình minh họa câu ${index + 1}`}
								loading={mobileSingle || index === 0 ? "eager" : "lazy"}
								decoding="async"
								draggable={false}
								style={{
									display: "block",
									marginInline: "auto",
									minWidth: mobileSingle ? undefined : "min(100%, 24rem)",
									maxWidth: "100%",
									maxHeight: mobileSingle ? "240px" : "520px",
									objectFit: "contain",
									borderRadius: "12px",
									border: "1px solid #e2e8f0",
									background: "#f8fafc",
									padding: "0.35rem",
								}}
							/>
						</div>
					)}
				</div>

				{qType === "essay" && (
					<div className="tm-stack">
						<p className="tm-meta">
							Tối đa {q.maxPoints} điểm. Làm trên giấy, rồi đối chiếu lời giải và tự chấm sau khi nộp bài.
						</p>
						<div className="tm-actions">
							<button type="button" className="tm-btn tm-btn--ghost" aria-pressed={isDone}
								onClick={() => handleSelect(qId, "done", index)}>
								{isDone ? "Đã làm trên giấy ✓" : "Đánh dấu đã làm trên giấy"}
							</button>
						</div>
					</div>
				)}

				{/* DẠNG 1: ĐÚNG / SAI 4 Ý */}
				{qType === "tf" && (
					<div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
						{(q.statements || []).map((stmt) => {
							const currentVal = tfMap[stmt.key] || "";
							return (
								<div
									key={stmt.key}
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										gap: "0.75rem",
										flexWrap: "wrap",
										padding: "0.7rem 0.9rem",
										borderRadius: "12px",
										border: "1px solid #cbd5e1",
										background: "#f8fafc",
									}}>
									<div className={`tm-math-scroll tm-bank-tf-text${mobileSingle ? " tm-bank-tf-text--mobile" : ""}`}>
										<strong>{stmt.key})</strong>{" "}
										<MathText>{stmt.text}</MathText>
									</div>
									<div className="tm-bank-tf-actions">
										{[
											{ label: "Đúng", value: "true" },
											{ label: "Sai", value: "false" },
										].map((opt, optIdx) => {
											const active = currentVal === opt.value;
											return (
												<button
													key={opt.value}
													type="button"
													data-tf-key={
														optIdx === 0 ? `${qId}-${stmt.key}` : undefined
													}
													aria-pressed={active}
													data-selected={active}
													data-tf-value={opt.value}
													onClick={() =>
														handleSelectBankTf(qId, stmt.key, opt.value, index)
													}
													style={{
														padding: "0.35rem 0.85rem",
														borderRadius: "8px",
														border: active
															? "2px solid var(--tm-tf-choice-active, #166534)"
															: "1px solid #cbd5e1",
														background: active ? "var(--tm-tf-choice-active, #166534)" : "#ffffff",
														color: active ? "#ffffff" : "#0f172a",
														fontWeight: 700,
														cursor: "pointer",
													}}>
													{opt.label}
												</button>
											);
										})}
									</div>
								</div>
							);
						})}
					</div>
				)}

				{/* DẠNG 2: TRẢ LỜI NGẮN 4 Ô KÝ TỰ */}
				{qType === "short" && (
					<div>
						<div
							style={{
								fontSize: "0.9rem",
								fontWeight: 700,
								color: "#334155",
								marginBottom: "0.45rem",
							}}>
							Nhập đáp án (4 ô ký tự - không cần điền đủ 4 ô):
						</div>
						<div
							onPaste={(e) => handleBankShortPaste(qId, e)}
							style={{ display: "flex", gap: "0.5rem" }}>
							{parseShortChars(chosen).map((ch, boxIdx) => (
								<input
									key={boxIdx}
									ref={(el) => {
										shortInputRefs.current[`bank-${qId}-${boxIdx}`] = el;
									}}
									type="text"
									maxLength={1}
									value={ch}
									aria-label={`Câu ${index + 1} ô ${boxIdx + 1}`}
									onChange={(e) =>
										handleBankShortChange(qId, boxIdx, e.target.value)
									}
									onKeyDown={(e) => handleBankShortKeyDown(qId, boxIdx, e)}
									style={{
										width: "48px",
										height: "52px",
										textAlign: "center",
										fontSize: "1.2rem",
										fontWeight: 800,
										textTransform: "uppercase",
										borderRadius: "10px",
										border: ch ? "2px solid #166534" : "1.5px solid #94a3b8",
										background: ch ? "#f0fdf4" : "#ffffff",
										color: "#0f172a",
									}}
								/>
							))}
						</div>
					</div>
				)}

				{/* DẠNG 3: GHÉP CỘT VSAT */}
				{qType === "matching" && (
					<div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
						<div
							style={{
								display: "grid",
								gridTemplateColumns: mobileSingle
									? "minmax(0, 1fr)"
									: "repeat(2, minmax(0, 1fr))",
								gap: "0.75rem",
							}}>
							<div
								style={{
									padding: "0.75rem 0.9rem",
									borderRadius: "12px",
									border: "1px solid #cbd5e1",
									background: "#f8fafc",
								}}>
								<div style={{ fontWeight: 800, marginBottom: "0.4rem" }}>
									Cột 1 (Số)
								</div>
								{matchingLeft.map((item) => (
									<div key={item.key} className="tm-math-scroll" style={{ padding: "0.2rem 0" }}>
										<strong>{item.key}.</strong> <MathText>{item.text}</MathText>
									</div>
								))}
							</div>
							<div
								style={{
									padding: "0.75rem 0.9rem",
									borderRadius: "12px",
									border: "1px solid #cbd5e1",
									background: "#f8fafc",
								}}>
								<div style={{ fontWeight: 800, marginBottom: "0.4rem" }}>
									Cột 2 (Chữ)
								</div>
								{matchingRight.map((item) => (
									<div key={item.key} className="tm-math-scroll" style={{ padding: "0.2rem 0" }}>
										<strong>{item.key}.</strong> <MathText>{item.text}</MathText>
									</div>
								))}
							</div>
						</div>

						<div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem" }}>
							{matchingLeft.map((left) => (
								<div
									key={left.key}
									style={{
										display: "inline-flex",
										alignItems: "center",
										gap: "0.4rem",
										padding: "0.4rem 0.65rem",
										borderRadius: "10px",
										border: "1.5px solid #cbd5e1",
										background: "#ffffff",
									}}>
									<strong style={{ minWidth: "20px", textAlign: "center" }}>
										{left.key}
									</strong>
									<select
										aria-label={`Ghép đáp án cho ${left.key}`}
										data-selected={Boolean(matchingMap[left.key])}
										value={matchingMap[left.key] || ""}
										onChange={(e) =>
											handleSelectBankMatching(qId, left.key, e.target.value)
										}
										style={{
											minWidth: "64px",
											padding: "0.3rem 0.45rem",
											borderRadius: "8px",
											border: "1px solid #94a3b8",
											fontWeight: 700,
										}}>
										<option value="">--</option>
										{matchingRight.map((r) => (
											<option key={r.key} value={r.key}>
												{r.key}
											</option>
										))}
									</select>
								</div>
							))}
						</div>
					</div>
				)}

				{/* DẠNG 0: TRẮC NGHIỆM MCQ */}
				{qType === "mcq" && (
					<div style={optionLayout.gridStyle}>
						{(q.options || []).map((opt) => {
							const isSelected = chosen === opt.label;
							return (
								<button
									key={opt.label}
									type="button"
									onClick={() => handleSelect(qId, opt.label, index)}
									aria-pressed={isSelected}
									data-selected={isSelected}
									style={{
										display: "flex",
										alignItems: "flex-start",
										gap: mobileSingle ? "0.65rem" : "0.8rem",
										textAlign: "left",
										width: "100%",
										minWidth: 0,
										maxWidth: "100%",
										boxSizing: "border-box",
										overflow: "hidden",
										padding: mobileSingle
											? "0.8rem 0.9rem"
											: isStacked
												? "0.9rem 1.1rem"
												: "0.82rem 0.95rem",
										borderRadius: isStacked ? "14px" : "999px",
										cursor: "pointer",
										fontSize: mobileSingle ? "1rem" : "1.05rem",
										lineHeight: 1.45,
										border: isSelected
											? "2px solid #166534"
											: "1.5px solid #cbd5e1",
										background: isSelected
											? "linear-gradient(135deg, #166534 0%, #15803d 100%)"
											: "#f8fafc",
										color: isSelected ? "#ffffff" : "#0f172a",
										fontWeight: isSelected ? 700 : 500,
										boxShadow: isSelected
											? "0 6px 16px rgba(21, 128, 61, 0.24)"
											: "none",
										transition: "all 0.16s ease",
									}}>
									<span
										style={{
											width: mobileSingle ? "30px" : "34px",
											height: mobileSingle ? "30px" : "34px",
											minWidth: mobileSingle ? "30px" : "34px",
											borderRadius: "999px",
											display: "inline-flex",
											alignItems: "center",
											justifyContent: "center",
											fontWeight: 800,
											fontSize: mobileSingle ? "0.88rem" : "0.95rem",
											background: isSelected ? "#ffffff" : "#e2e8f0",
											color: isSelected ? "#14532d" : "#0f172a",
											marginTop: "0.05rem",
										}}>
										{opt.label}
									</span>
									<span
										className="tm-math-scroll"
										style={{
											flex: 1,
											minWidth: 0,
											maxWidth: "100%",
											overflowWrap: "anywhere",
											wordBreak: "break-word",
										}}>
										<MathText>{opt.text}</MathText>
									</span>
								</button>
							);
						})}
					</div>
				)}
			</article>
		);
	};

	const activeMobileQuestion = bankQuestions[safeIndex];
	const paperRows = paperMode && paperSheetOpened ? bankQuestions.map((question, index) => {
		const key = question._id || index;
		const type = question.type || "mcq";
		const value = selectedAnswerOf(key);
		let groups = [];
		if (type === "mcq") {
			groups = [{ key: "answer", value, options: bubbleOptions((question.options || []).map((option) => option.label)) }];
		} else if (type === "tf") {
			groups = (question.statements || []).map(({ key }) => ({
				key, label: key, value: value?.[key], options: bankTfBubbles,
			}));
		} else if (type === "matching") {
			const options = bubbleOptions((question.matching?.rightItems || []).map(({ key }) => key));
			groups = (question.matching?.leftItems || []).map(({ key }) => ({
				key, label: key, value: value?.[key], options,
			}));
		}
		return { key, index, number: index + 1, type, value, groups };
	}) : [];

	return (
		<div
			className="tm-exam-pdf__shell tm-exam-bank__shell"
			onContextMenu={(e) => e.preventDefault()}
			onCopy={blockExamContentExport}
			onCut={blockExamContentExport}
			onDragStart={blockExamContentExport}
			style={{
				position: "fixed",
				inset: 0,
				zIndex: 1000,
				background: "#eef2f6",
				display: "flex",
				flexDirection: "column",
				overflow: "hidden",
				userSelect: "none",
			}}>
			{captureAttemptDetected && (
				<ExamCaptureOverlay label={watermarkLabel} title={exam.title} />
			)}

			<header
				className="tm-exam-pdf__header"
				style={{
					height: "48px",
					minHeight: "48px",
					flexShrink: 0,
					background: "#ffffff",
					borderBottom: "1px solid #cbd5e1",
					padding: isMobile ? "0 0.65rem" : "0 1rem",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					gap: isMobile ? "0.45rem" : "1rem",
				}}>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: isMobile ? "0.45rem" : "0.75rem",
						overflow: "hidden",
						minWidth: 0,
					}}>
					<h1
						style={{
							fontSize: isMobile ? "0.92rem" : "1.02rem",
							fontWeight: 700,
							color: "#0f172a",
							margin: 0,
							whiteSpace: isMobile ? "normal" : "nowrap",
							overflowWrap: "anywhere",
							overflow: "hidden",
							textOverflow: "ellipsis",
						}}>
						{exam.title}
					</h1>
					{!isMobile && (
						<>
							<span
								style={{
									fontSize: "0.84rem",
									color: "#334155",
									background: "#f1f5f9",
									padding: "0.18rem 0.6rem",
									borderRadius: "999px",
									whiteSpace: "nowrap",
									fontWeight: 600,
								}}>
								{exam.allGrades ? "Tất cả khối" : `Lớp ${exam.grade}`} · {exam.duration} phút
							</span>
							<span
								style={{
									fontSize: "0.85rem",
									color: "#14532d",
									background: "#dcfce7",
									padding: "0.18rem 0.65rem",
									borderRadius: "999px",
									whiteSpace: "nowrap",
									fontWeight: 700,
								}}>
								Đã làm: {completedBankCount}/{bankQuestions.length}
							</span>
							{flaggedBankCount > 0 && (
								<span
									style={{
										fontSize: "0.84rem",
										color: "#92400e",
										background: "#fef3c7",
										padding: "0.18rem 0.65rem",
										borderRadius: "999px",
										whiteSpace: "nowrap",
										fontWeight: 700,
									}}>
									Làm sau: {flaggedBankCount}
								</span>
							)}
						</>
					)}
				</div>

				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: isMobile ? "0.35rem" : "0.75rem",
						flexShrink: 0,
					}}>
					{!paperMode && <button
						type="button"
						onClick={toggleAutoAdvance}
						aria-pressed={autoAdvance}
						title="Tự động chuyển sang câu kế sau khi chọn đáp án (không tự nộp ở câu cuối)"
						style={{
							padding: isMobile ? "0.24rem 0.5rem" : "0.3rem 0.7rem",
							fontSize: isMobile ? "0.76rem" : "0.84rem",
							fontWeight: 700,
							borderRadius: "999px",
							border: autoAdvance
								? "1.5px solid #166534"
								: "1px solid #cbd5e1",
							background: autoAdvance ? "#dcfce7" : "#f8fafc",
							color: autoAdvance ? "#14532d" : "#475569",
							whiteSpace: "nowrap",
							cursor: "pointer",
						}}>
						{autoAdvance ? "Tự qua câu: Bật" : "Tự qua câu"}
					</button>}
					<ExamCountdown key={examRequestKey} deadline={exam.deadline} onExpire={onTimeExpired}
						style={{
							margin: 0,
							padding: isMobile ? "0.15rem 0.45rem" : "0.2rem 0.7rem",
							fontSize: isMobile ? "0.84rem" : "0.98rem",
						}} />
					{paperMode && answerSheetToggle}
					{pauseButton}
					{!isMobile && !paperMode && (
						<button
							type="button"
							className="tm-btn tm-btn--ghost tm-exam__toggle"
							aria-expanded={showAnswerSheet}
							aria-controls="exam-bank-tracker"
							onClick={() => setShowAnswerSheet((visible) => !visible)}>
							{showAnswerSheet ? "Ẩn danh sách" : "Hiện danh sách"}
						</button>
					)}
					<button
						type="button"
						onClick={handleSubmitClick}
						disabled={submitting}
						className="tm-btn tm-btn--primary"
						style={{
							padding: isMobile ? "0.3rem 0.65rem" : "0.38rem 1.1rem",
							fontSize: isMobile ? "0.82rem" : "0.92rem",
						}}>
						{submitting && !pausing ? "Đang nộp..." : "Nộp bài"}
					</button>
				</div>
			</header>
			{tabSwitchWarned && user?.role !== "test" && <TabSwitchWarning />}

			{paperMode ? (
				<div className={`tm-paper-layout${showAnswerSheet ? "" : " tm-paper-layout--answer-hidden"}`}>
					<PaperQuestionBook questions={bankQuestions} title={exam.title} duration={exam.duration} examCode={exam.paperExamCode || exam.examCode}
						student={watermarkLabel} candidateNumber={exam.candidateNumber} />
					{paperSheetOpened && <PaperAnswerSheet rows={paperRows} student={watermarkLabel} title={exam.title} onJump={goToQuestion}
						hidden={!showAnswerSheet} disabled={submitting} onChange={changePaperAnswer}
						sheet={paperSheet} onSheetChange={updatePaperSheet} onShortChange={changePaperShort} />}
				</div>
			) : isMobile ? (
				<>
					<main
						ref={bankMainRef}
						style={{
							flex: "1 1 0",
							minHeight: 0,
							overflowY: "auto",
							overflowX: "hidden",
							WebkitOverflowScrolling: "touch",
							padding: "0.65rem",
							display: "flex",
							flexDirection: "column",
							width: "100%",
							minWidth: 0,
							boxSizing: "border-box",
						}}>
						{activeMobileQuestion &&
							renderBankArticle(activeMobileQuestion, safeIndex, true)}
					</main>

					<div
						style={{
							flexShrink: 0,
							background: "#ffffff",
							borderTop: "1px solid #cbd5e1",
							padding:
								"0.5rem 0.65rem calc(0.55rem + env(safe-area-inset-bottom, 0px))",
							display: "flex",
							flexDirection: "column",
							gap: "0.45rem",
							boxShadow: "0 -4px 14px rgba(15, 23, 42, 0.08)",
						}}>
						<div
							style={{
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								gap: "0.4rem",
								fontSize: "0.78rem",
								fontWeight: 700,
							}}>
							<span style={{ color: "#14532d" }}>
								Đã làm: {completedBankCount}/{bankQuestions.length}
							</span>
							{flaggedIndices.length > 0 ? (
								<button
									type="button"
									onClick={() => goToQuestion(flaggedIndices[0])}
									style={{
										color: "#92400e",
										background: "#fef3c7",
										border: "1px solid #f59e0b",
										padding: "0.16rem 0.55rem",
										borderRadius: "999px",
										fontWeight: 800,
										fontSize: "0.76rem",
										cursor: "pointer",
									}}>
									Làm sau: C{flaggedIndices[0] + 1} ({flaggedIndices.length})
								</button>
							) : (
								<span style={{ color: "#64748b", fontWeight: 600 }}>
									Chưa có câu làm sau
								</span>
							)}
						</div>

						<div
							style={{
								display: "flex",
								gap: "0.35rem",
								overflowX: "auto",
								WebkitOverflowScrolling: "touch",
								paddingBottom: "0.1rem",
							}}>
							{bankQuestions.map((q, index) => {
								const qId = q._id || index;
								const chosen = selectedAnswerOf(qId);
								const isDone = isBankQuestionAnswered(q, chosen);
								const badgeText = formatBankAnswerBadge(q, chosen);
								const isFlagged = flaggedIds.includes(String(qId));
								const isCurrent = index === safeIndex;
								const accent = QUESTION_CARD_ACCENTS[q.type || "mcq"] || QUESTION_CARD_ACCENTS.mcq;
								const navBorder = isCurrent
									? "2px solid #0f172a"
									: isFlagged
										? "1.5px solid #d97706"
										: isDone
											? "1.5px solid #14532d"
											: `1.5px solid ${accent.border}`;
								const navBackground = isDone ? "#166534" : isFlagged ? "#fef3c7" : accent.background;
								const navColor = isDone ? "#ffffff" : isFlagged ? "#92400e" : accent.text;

								return (
									<button
										key={qId}
										ref={(el) => {
											mobileNavRefs.current[index] = el;
										}}
										type="button"
										aria-label={`Câu ${index + 1}`}
										aria-current={isCurrent ? "step" : undefined}
										onClick={() => goToQuestion(index)}
										style={{
											minWidth: "46px",
											height: "44px",
											borderRadius: "10px",
											border: navBorder,
											background: navBackground,
											color: navColor,
											fontWeight: 800,
											fontSize: "0.82rem",
											display: "inline-flex",
											flexDirection: "column",
											alignItems: "center",
											justifyContent: "center",
											lineHeight: 1.05,
											cursor: "pointer",
											flexShrink: 0,
											transform: isCurrent ? "translateY(-1px)" : "none",
										}}>
										<span>{index + 1}</span>
										<span style={{ fontSize: "0.62rem", opacity: 0.9 }}>
											{isFlagged ? "★" : isDone ? badgeText : "·"}
										</span>
									</button>
								);
							})}
						</div>

						<div
							style={{
								display: "grid",
								gridTemplateColumns: "1fr 1fr",
								gap: "0.5rem",
							}}>
							<button
								type="button"
								disabled={safeIndex === 0}
								onClick={() => goToQuestion(safeIndex - 1)}
								className="tm-btn tm-btn--ghost"
								style={{
									padding: "0.62rem 0.75rem",
									fontSize: "0.92rem",
									fontWeight: 700,
									borderRadius: "10px",
								}}>
								← Câu trước
							</button>
							{safeIndex < bankQuestions.length - 1 ? (
								<button
									type="button"
									onClick={() => goToQuestion(safeIndex + 1)}
									className="tm-btn tm-btn--primary"
									style={{
										padding: "0.62rem 0.75rem",
										fontSize: "0.92rem",
										fontWeight: 700,
										borderRadius: "10px",
									}}>
									Câu kế →
								</button>
							) : (
								<button
									type="button"
									onClick={handleSubmitClick}
									disabled={submitting}
									className="tm-btn tm-btn--primary"
									style={{
										padding: "0.62rem 0.75rem",
										fontSize: "0.92rem",
										fontWeight: 700,
										borderRadius: "10px",
									}}>
									{submitting ? "Đang nộp..." : "Nộp bài"}
								</button>
							)}
						</div>
					</div>
				</>
			) : (
				<div
					style={{
						flex: 1,
						minHeight: 0,
						display: "grid",
						gridTemplateColumns: showAnswerSheet
							? "minmax(0, 1fr) 300px"
							: "minmax(0, 1fr)",
						gap: "10px",
						padding: "10px",
					}}>
					<main
						ref={bankMainRef}
						style={{
							minHeight: 0,
							overflowY: "auto",
							overflowX: "hidden",
							background: "#ffffff",
							borderRadius: "14px",
							border: "1px solid #cbd5e1",
							padding: "1.1rem clamp(0.75rem, 1.2vw, 1.25rem) 2.5rem",
							boxShadow: "0 2px 8px rgba(15, 23, 42, 0.05)",
							minWidth: 0,
							boxSizing: "border-box",
						}}>
						<div
							style={{
								width: "100%",
								minWidth: 0,
								display: "flex",
								flexDirection: "column",
								gap: "1.35rem",
							}}>
							{bankQuestions.map((q, index) =>
								renderBankArticle(q, index, false),
							)}
						</div>
					</main>

					{showAnswerSheet && (
						<QuestionPalette
							questions={bankQuestions}
							answers={answers}
							flaggedIds={flaggedIds}
							currentIndex={safeIndex}
							completedCount={completedBankCount}
							flaggedCount={flaggedBankCount}
							onSelectQuestion={(index, subKey) => {
								goToQuestion(index);
								if (subKey) {
									const q = bankQuestions[index];
									const qId = q?._id || index;
									document
										.getElementById(`question-${index + 1}`)
										?.scrollIntoView({ behavior: "smooth", block: "center" });
									const tfBtn = document.querySelector(
										`[data-tf-key="${qId}-${subKey}"]`,
									);
									tfBtn?.focus?.();
								}
							}}
						/>
					)}
				</div>
			)}
		</div>
	);
};

export default ExamTake;
