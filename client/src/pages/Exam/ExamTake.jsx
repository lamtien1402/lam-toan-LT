import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import MathText from "../../components/MathText";
import { confirmDialog } from "../../services/dialogs";
import { getErrorMessage } from "../../services/apiError";
import LoadingState from "../../components/LoadingState";
import axiosClient from "../../services/axiosClient";
import { useAuth } from "../../context/AuthContext";
import { MCQ_OPTIONS, TF_OPTIONS, TF_SUB_LABELS } from "../../constants";

const ExamPdfViewer = lazy(() => import("../../components/ExamPdfViewer"));

const parseShortChars = (str = "") => {
	const cleaned = String(str).slice(0, 4).split("");
	while (cleaned.length < 4) cleaned.push("");
	return cleaned;
};

const ExamCaptureOverlay = ({ label, title }) =>
	createPortal(
		<div className="tm-exam-capture-block" role="alert" aria-live="assertive">
			<div className="tm-exam-capture-block__marks" aria-hidden="true">
				{Array.from({ length: 15 }, (_, index) => (
					<span key={index}>
						{label} · Không chia sẻ · {title}
					</span>
				))}
			</div>
			<div className="tm-exam-capture-block__message">
				<strong>Thao tác này không được phép khi đang thi</strong>
				<span>Đề đã bị che; bài thi đang được tự động nộp.</span>
			</div>
		</div>,
		document.body,
	);

const blockExamContentExport = (event) => event.preventDefault();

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

const loadDraft = (exam) => {
	const key = `${draftPrefix(exam._id)}${exam.startedAt}`;
	try {
		Object.keys(localStorage)
			.filter((k) => k.startsWith(draftPrefix(exam._id)) && k !== key)
			.forEach((k) => localStorage.removeItem(k));
		return { key, answers: JSON.parse(localStorage.getItem(key)) ?? [] };
	} catch {
		return { key, answers: [] };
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

const LuckyStartModal = ({ onStart, onWait }) => {
	const [closing, setClosing] = useState(false);

	const handleConfident = async () => {
		// Bật toàn màn hình ngay trong sự kiện click của người dùng
		await requestExamFullscreen();
		setClosing(true);
		setTimeout(() => {
			onStart();
		}, 280);
	};

	const handleExit = (e) => {
		e.stopPropagation();
		setClosing(true);
		onWait();
	};

	return (
		<div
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
				style={{
					position: "relative",
					overflow: "hidden",
					background: "linear-gradient(160deg, #ffffff 0%, #f0fdf4 100%)",
					border: "2px solid #86efac",
					borderRadius: "24px",
					maxWidth: "470px",
					width: "100%",
					padding: "2rem 1.75rem",
					textAlign: "center",
					boxShadow: "0 24px 50px -12px rgba(20, 83, 45, 0.28)",
					animation: "cloverPopIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards",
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
							Phòng thi sẽ mở <strong>toàn màn hình</strong>. Nếu thoát toàn
							màn hình hoặc chuyển tab sẽ bị <strong>thu bài ngay</strong>!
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

				<div
					style={{
						display: "grid",
						gridTemplateColumns: "1fr 1fr",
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
						className="tm-btn tm-btn--primary"
						style={{
							background: "linear-gradient(135deg, #166534 0%, #15803d 100%)",
							border: "none",
							padding: "0.75rem 1rem",
							fontSize: "0.98rem",
							fontWeight: 700,
							borderRadius: "12px",
							color: "#ffffff",
							cursor: "pointer",
						}}>
						💪 Em tự tin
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
	const [examLoadError, setExamLoadError] = useState("");
	const [examRetryKey, setExamRetryKey] = useState(0);
	const [loadedExamRequest, setLoadedExamRequest] = useState(null);
	const examRequestKey = `${id}:${examRetryKey}`;
	const isExamRequestLoaded = loadedExamRequest === examRequestKey;
	const [timeLeft, setTimeLeft] = useState(-1);
	const [submitting, setSubmitting] = useState(false);
	const [showLuckyModal, setShowLuckyModal] = useState(true);
	const [showAnswerSheet, setShowAnswerSheet] = useState(true);
	const [isExamActive, setIsExamActive] = useState(false);
	const [captureAttemptDetected, setCaptureAttemptDetected] = useState(false);

	const submittingRef = useRef(false);
	const kickedRef = useRef(false);
	const draftKeyRef = useRef(null);
	const submitRef = useRef(null);
	const answersRef = useRef(answers);
	const shortInputRefs = useRef({});

	useEffect(() => {
		answersRef.current = answers;
	}, [answers]);

	useEffect(() => {
		const blockShortcuts = (e) => {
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
	}, []);

	useEffect(() => {
		let cancelled = false;

		const fetchExamDetails = async () => {
			try {
				const { data } = await axiosClient.get(`/exams/${id}/take`);
				if (cancelled) return;
				const draft = loadDraft(data);
				draftKeyRef.current = draft.key;
				kickedRef.current = false;
				submittingRef.current = false;
				setAnswers(draft.answers);
				setExam(data);
				setExamLoadError("");
				setIsExamActive(false);
				setSubmitting(false);
				setShowLuckyModal(true);
				setTimeLeft(data.remainingSeconds);
				setLoadedExamRequest(examRequestKey);
			} catch (error) {
				if (!cancelled) {
					setExamLoadError(getErrorMessage(error, "Không thể tải thông tin đề thi"));
					setLoadedExamRequest(examRequestKey);
				}
			}
		};
		fetchExamDetails();
		return () => {
			cancelled = true;
		};
	}, [id, examRetryKey, examRequestKey]);

	const retryExamLoad = () => {
		setExamLoadError("");
		setExamRetryKey((key) => key + 1);
	};

	const clearDraft = () => {
		if (draftKeyRef.current) localStorage.removeItem(draftKeyRef.current);
	};

	const handleWaitExit = async () => {
		clearDraft();
		await exitExamFullscreen();
		try {
			await axiosClient.delete(`/exams/${id}/attempt`);
		} catch {
			// Bỏ qua nếu phiên tạm đã được xóa
		}
		toast.info("Chuẩn bị nháp và ngồi thẳng lưng nhé, sẵn sàng thì vào thi lại!");
		navigate("/exams");
	};

	const submit = async (violationReason = null) => {
		if (submittingRef.current || !exam) return;
		submittingRef.current = true;
		setSubmitting(true);
		setIsExamActive(false);

		try {
			const { data } = await axiosClient.post("/exams/submit", {
				examId: exam._id,
				answers: answersRef.current,
				violationReason,
			});
			clearDraft();
			await exitExamFullscreen();
			if (data.eloAward) {
				setUser((currentUser) =>
					currentUser
						? { ...currentUser, elo: (currentUser.elo ?? 1000) + data.eloAward }
						: currentUser,
				);
			}

			if (violationReason) {
				toast.error(
					`Bạn đã rời khỏi màn hình làm bài (${violationReason}). Hệ thống đã tự động chốt bài!`,
				);
				navigate("/exams", { replace: true });
			} else {
				const eloMessage = data.eloAward
					? ` Elo được điều chỉnh ${data.eloAward > 0 ? "+" : ""}${data.eloAward}.`
					: "";
				toast.success(
					`Nộp bài thành công! Bạn được ${data.score} điểm.${eloMessage}`,
				);
				navigate(`/results/${data.resultId}`, { replace: true });
			}
		} catch (error) {
			await exitExamFullscreen();
			if (violationReason) {
				clearDraft();
				toast.error("Bạn đã thoát khỏi màn hình làm bài nên bị hủy phiên thi!");
				navigate("/exams", { replace: true });
				return;
			}
			toast.error(getErrorMessage(error, "Lỗi khi nộp bài"));
			if (error.response?.status === 409) {
				clearDraft();
				navigate("/exams");
				return;
			}
			submittingRef.current = false;
			setSubmitting(false);
		}
	};

	useEffect(() => {
		submitRef.current = submit;
	});

	// Giám sát chống thoát màn hình / chuyển tab / đóng trình duyệt khi đang làm bài
	useEffect(() => {
		if (!isExamRequestLoaded || !isExamActive || !exam) return undefined;

		const triggerKick = (reason) => {
			if (kickedRef.current || submittingRef.current) return;
			kickedRef.current = true;
			submitRef.current?.(reason);
		};

		// 1. Bắt sự kiện thoát toàn màn hình (nhấn Esc hoặc nút thu nhỏ trên trình duyệt)
		const handleFullscreenChange = () => {
			if (!document.fullscreenElement) {
				triggerKick("Thoát chế độ toàn màn hình");
			}
		};

		// 2. Bắt sự kiện chuyển sang tab khác hoặc thu nhỏ cửa sổ Google Chrome
		const handleVisibilityChange = () => {
			if (document.hidden) {
				triggerKick("Chuyển tab hoặc thu nhỏ trình duyệt");
			}
		};

		// 3. Bắt sự kiện bấm nút Back trên trình duyệt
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
				window.setTimeout(overwriteClipboardWithExamWarning, 100);
			}
			if (isScreenshotShortcut || isDevToolsShortcut || isPrintOrSaveShortcut) {
				flushSync(() => setCaptureAttemptDetected(true));
			}
			triggerKick(
				isScreenshotShortcut
					? "Thử chụp màn hình"
					: isDevToolsShortcut
						? "Thử mở công cụ nhà phát triển"
						: "Thử in hoặc lưu đề thi",
			);
		};

		window.history.pushState(null, "", window.location.href);
		const handlePopState = () => {
			window.history.pushState(null, "", window.location.href);
			triggerKick("Bấm nút quay lại của trình duyệt");
		};

		// 4. Cảnh báo khi bấm dấu X đóng tab/cửa sổ trình duyệt + gửi nộp bài khẩn
		const handleBeforeUnload = (e) => {
			if (!submittingRef.current && !kickedRef.current) {
				e.preventDefault();
				e.returnValue = "";
			}
		};

		const handleBeforePrint = () => {
			document.documentElement.classList.add("tm-exam-print-blocked");
			window.addEventListener(
				"afterprint",
				() => document.documentElement.classList.remove("tm-exam-print-blocked"),
				{ once: true },
			);
			triggerKick("Thử in hoặc lưu đề thi");
		};

		const handlePageHide = () => {
			if (!submittingRef.current && !kickedRef.current && exam?._id) {
				kickedRef.current = true;
				const base = axiosClient.defaults.baseURL || "/api";
				const token = localStorage.getItem("token");
				fetch(`${base}/exams/submit`, {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						...(token ? { Authorization: `Bearer ${token}` } : {}),
					},
					body: JSON.stringify({
						examId: exam._id,
						answers: answersRef.current,
						violationReason: "Đóng tab hoặc thoát trình duyệt",
					}),
					keepalive: true,
				}).catch(() => {});
			}
		};

		document.addEventListener("fullscreenchange", handleFullscreenChange);
		document.addEventListener("visibilitychange", handleVisibilityChange);
		window.addEventListener("keydown", handleScreenshotShortcut, true);
		window.addEventListener("keyup", handleScreenshotShortcut, true);
		window.addEventListener("popstate", handlePopState);
		window.addEventListener("beforeunload", handleBeforeUnload);
		window.addEventListener("beforeprint", handleBeforePrint);
		window.addEventListener("pagehide", handlePageHide);

		return () => {
			document.removeEventListener("fullscreenchange", handleFullscreenChange);
			document.removeEventListener("visibilitychange", handleVisibilityChange);
			window.removeEventListener("keydown", handleScreenshotShortcut, true);
			window.removeEventListener("keyup", handleScreenshotShortcut, true);
			window.removeEventListener("popstate", handlePopState);
			window.removeEventListener("beforeunload", handleBeforeUnload);
			window.removeEventListener("beforeprint", handleBeforePrint);
			window.removeEventListener("pagehide", handlePageHide);
		};
	}, [isExamRequestLoaded, isExamActive, exam]);

	useEffect(() => {
		if (!isExamRequestLoaded || !exam) return undefined;
		const deadline = Date.now() + exam.remainingSeconds * 1000;
		const timerId = setInterval(() => {
			const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
			setTimeLeft(left);
			if (left === 0) {
				clearInterval(timerId);
				submitRef.current?.();
			}
		}, 1000);
		return () => clearInterval(timerId);
	}, [isExamRequestLoaded, exam]);

	const saveAnswers = (next) => {
		setAnswers(next);
		try {
			localStorage.setItem(draftKeyRef.current, JSON.stringify(next));
		} catch {
			// Bỏ qua lỗi bộ nhớ trình duyệt
		}
	};

	const handleSubmitClick = async () => {
		const isPdf = exam.examType === "pdf";
		const totalCount = isPdf
			? (exam.answerSheet?.length ?? 0)
			: exam.questions.length;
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
			: answers.length;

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
			// Đảm bảo vẫn giữ toàn màn hình nếu học sinh chọn làm tiếp
			await requestExamFullscreen();
			return;
		}
		submit();
	};

	const handleSelect = (questionId, label) => {
		const current = answers.find((answer) => answer.questionId === questionId);
		if (current?.selectedOption === label) {
			saveAnswers(answers.filter((answer) => answer.questionId !== questionId));
			return;
		}
		const next = [
			...answers.filter((a) => a.questionId !== questionId),
			{ questionId, selectedOption: label },
		];
		saveAnswers(next);
	};

	const handleSelectPdfMcq = (questionNumber, label) => {
		const current = answers.find((answer) => answer.questionNumber === questionNumber);
		if (current?.selectedOption === label) {
			saveAnswers(answers.filter((answer) => answer.questionNumber !== questionNumber));
			return;
		}
		const next = [
			...answers.filter((a) => a.questionNumber !== questionNumber),
			{ questionNumber, selectedOption: label },
		];
		saveAnswers(next);
	};

	const handleSelectPdfTf = (questionNumber, subIndex, choice) => {
		const existing = answers.find((a) => a.questionNumber === questionNumber);
		const parts = existing?.selectedOption
			? existing.selectedOption.split(",")
			: ["", "", "", ""];
		parts[subIndex] = parts[subIndex] === choice ? "" : choice;
		const selectedOption = parts.join(",");
		const next = [
			...answers.filter((a) => a.questionNumber !== questionNumber),
			...(parts.some(Boolean) ? [{ questionNumber, selectedOption }] : []),
		];
		saveAnswers(next);
	};

	const handleShortCharChange = (questionNumber, boxIndex, rawVal) => {
		const char = rawVal.slice(-1);
		const existing =
			answers.find((a) => a.questionNumber === questionNumber)?.selectedOption ||
			"";
		const chars = parseShortChars(existing);
		chars[boxIndex] = char;
		const joined = chars.join("");

		const next = joined.trim()
			? [
					...answers.filter((a) => a.questionNumber !== questionNumber),
					{ questionNumber, selectedOption: joined },
				]
			: answers.filter((a) => a.questionNumber !== questionNumber);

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

	const handleStartExam = () => {
		setShowLuckyModal(false);
		setIsExamActive(true);
	};

	const answerSheetToggle = (
		<button
			type="button"
			className="tm-btn tm-btn--ghost tm-exam__toggle"
			aria-expanded={showAnswerSheet}
			aria-controls="exam-answer-sheet"
			onClick={() => setShowAnswerSheet((visible) => !visible)}>
			{showAnswerSheet ? "Ẩn phiếu" : "Hiện phiếu"}
		</button>
	);
	const watermarkLabel =
		user?.fullName ||
		user?.name ||
		user?.username ||
		(user?._id ? `ID ${String(user._id).slice(-6)}` : "Học sinh");

	if (isExamRequestLoaded && examLoadError)
		return (
			<div className="tm-state" role="alert">
				<p>{examLoadError}</p>
				<div className="tm-actions">
					<button type="button" className="tm-btn tm-btn--primary" onClick={retryExamLoad}>
						Thử tải lại đề
					</button>
					<button type="button" className="tm-btn tm-btn--ghost" onClick={() => navigate("/exams")}>
						Về danh sách đề
					</button>
				</div>
			</div>
		);

	if (!isExamRequestLoaded || !exam) return <LoadingState message="Đang tải đề thi..." />;

	if (exam.examType === "pdf") {
		const sheet = exam.answerSheet || [];
		const selectedPdfOf = (num) =>
			answers.find((a) => a.questionNumber === num)?.selectedOption || "";

		const mcqSheet = sheet.filter((q) => q.type === "mcq");
		const tfSheet = sheet.filter((q) => q.type === "tf");
		const shortSheet = sheet.filter((q) => q.type === "short");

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
				{showLuckyModal && (
					<LuckyStartModal
						onStart={handleStartExam}
						onWait={handleWaitExit}
					/>
				)}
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
						<div
							className={`tm-timer${timeLeft <= 300 ? " tm-timer--urgent" : ""} tm-exam-pdf__timer`}
							role="timer"
							style={{
								margin: 0,
								padding: "0.2rem 0.65rem",
								fontSize: "0.95rem",
							}}>
							<span className="tm-timer__value">
								{Math.floor(timeLeft / 60)}:
								{(timeLeft % 60).toString().padStart(2, "0")}
							</span>
						</div>
						{answerSheetToggle}
						<button
							onClick={handleSubmitClick}
							disabled={submitting}
							className="tm-btn tm-btn--primary"
							style={{ padding: "0.35rem 1rem", fontSize: "0.9rem" }}>
							{submitting ? "Đang nộp..." : "Nộp bài"}
						</button>
					</div>
				</header>

				<div
					className={`tm-exam-pdf__layout${showAnswerSheet ? "" : " tm-exam-pdf__layout--answer-hidden"}`}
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

					{showAnswerSheet && (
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
								<div
									style={{
										fontSize: "0.85rem",
										fontWeight: 700,
										color: "#164e3f",
										marginBottom: "0.45rem",
									}}>
									Phần I. Trắc nghiệm 4 lựa chọn
								</div>
								<div
									style={{
										display: "grid",
										gridTemplateColumns: "1fr 1fr",
										gap: "0.4rem",
									}}>
									{mcqSheet.map((item) => {
										const chosen = selectedPdfOf(item.number);
										return (
											<div
												key={item.number}
												style={{
													display: "flex",
													alignItems: "center",
													justifyContent: "space-between",
													padding: "0.32rem 0.45rem",
													border: chosen
														? "1px solid #164e3f"
														: "1px solid #e2e8f0",
													borderRadius: "6px",
													background: chosen ? "#f0fdf4" : "#fff",
													fontSize: "0.84rem",
												}}>
												<strong>Câu {item.number}:</strong>
												<div style={{ display: "flex", gap: "0.18rem" }}>
													{MCQ_OPTIONS.map((opt) => {
														const active = chosen === opt;
														return (
															<button
																key={opt}
																type="button"
																onClick={() =>
																	handleSelectPdfMcq(item.number, opt)
																}
																style={{
																	width: "24px",
																	height: "24px",
																	borderRadius: "50%",
																	border: active
																		? "1px solid #164e3f"
																		: "1px solid #cbd5e1",
																	background: active ? "#164e3f" : "#fff",
																	color: active ? "#fff" : "#1e293b",
																	fontSize: "0.78rem",
																	fontWeight: 600,
																	padding: 0,
																	cursor: "pointer",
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
								<div
									style={{
										fontSize: "0.85rem",
										fontWeight: 700,
										color: "#164e3f",
										marginBottom: "0.45rem",
									}}>
									Phần II. Câu hỏi Đúng / Sai
								</div>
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
												<div style={{ fontWeight: 700, marginBottom: "0.3rem" }}>
													Câu {item.number}
												</div>
												{TF_SUB_LABELS.map((sub, idx) => (
													<div
														key={sub}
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
																				? "1px solid #164e3f"
																				: "1px solid #cbd5e1",
																			background: active
																				? choice === "Đ"
																					? "#164e3f"
																					: "#b91c1c"
																				: "#f8fafc",
																			color: active ? "#fff" : "#1e293b",
																			fontSize: "0.82rem",
																			fontWeight: 600,
																			cursor: "pointer",
																		}}>
																		{choice === "Đ" ? "Đúng" : "Sai"}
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
								<div
									style={{
										fontSize: "0.85rem",
										fontWeight: 700,
										color: "#164e3f",
										marginBottom: "0.25rem",
									}}>
									Phần III. Câu hỏi Trả lời ngắn
								</div>
								<p
									style={{
										fontSize: "0.78rem",
										color: "#64748b",
										margin: "0 0 0.5rem",
									}}>
									Điền tối đa 4 ký tự vào 4 ô (VD: <code>-2,5</code>).
								</p>
								<div
									style={{
										display: "flex",
										flexDirection: "column",
										gap: "0.45rem",
									}}>
									{shortSheet.map((item) => {
										const rawVal = selectedPdfOf(item.number);
										const chars = parseShortChars(rawVal);
										const hasValue = Boolean(rawVal.trim());
										return (
											<div
												key={item.number}
												style={{
													display: "flex",
													alignItems: "center",
													justifyContent: "space-between",
													padding: "0.45rem 0.65rem",
													border: hasValue
														? "1px solid #164e3f"
														: "1px solid #e2e8f0",
													borderRadius: "8px",
													background: hasValue ? "#f0fdf4" : "#fff",
													fontSize: "0.88rem",
												}}>
												<strong>Câu {item.number}:</strong>
												<div style={{ display: "flex", gap: "0.3rem" }}>
													{[0, 1, 2, 3].map((boxIdx) => (
														<input
															key={boxIdx}
															ref={(el) => {
																shortInputRefs.current[
																	`${item.number}-${boxIdx}`
																] = el;
															}}
															type="text"
															maxLength={1}
															aria-label={`Câu ${item.number} ô ${boxIdx + 1}`}
															value={chars[boxIdx]}
															onChange={(e) =>
																handleShortCharChange(
																	item.number,
																	boxIdx,
																	e.target.value,
																)
															}
															onKeyDown={(e) =>
																handleShortKeyDown(item.number, boxIdx, e)
															}
															style={{
																width: "32px",
																height: "34px",
																textAlign: "center",
																fontSize: "1rem",
																fontWeight: 700,
																borderRadius: "6px",
																border: chars[boxIdx]
																	? "2px solid #164e3f"
																	: "1.5px solid #cbd5e1",
																background: "#ffffff",
																color: "#0f172a",
																userSelect: "text",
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

						<button
							onClick={handleSubmitClick}
							disabled={submitting}
							className="tm-btn tm-btn--primary tm-btn--block"
							style={{ marginTop: "1rem" }}>
							{submitting ? "Đang nộp bài..." : "Nộp bài"}
						</button>
					</aside>
					)}
				</div>
			</div>
		);
	}

	const selectedOf = (questionId) =>
		answers.find((a) => a.questionId === questionId)?.selectedOption;

	return (
		<div
			className={`tm-exam${showAnswerSheet ? "" : " tm-exam--answer-hidden"}`}
			onContextMenu={blockExamContentExport}
			onCopy={blockExamContentExport}
			onCut={blockExamContentExport}
			onDragStart={blockExamContentExport}>
			{showLuckyModal && (
				<LuckyStartModal
					onStart={handleStartExam}
					onWait={handleWaitExit}
				/>
			)}

			{captureAttemptDetected && (
				<ExamCaptureOverlay label={watermarkLabel} title={exam.title} />
			)}

			<div className="tm-exam__paper">
				<div className="tm-exam__heading">
					<h1 className="tm-title">{exam.title}</h1>
					{answerSheetToggle}
				</div>

				{exam.questions.map((q, index) => (
					<article
						key={q._id}
						id={`question-${q._id}`}
						className="tm-q tm-q--exam">
						<h2 className="tm-q__content">
							<span className="tm-q__number">Câu {index + 1}</span>
							<MathText>{q.content}</MathText>
						</h2>
						<div className="tm-choices">
							{q.options.map((opt) => (
								<label
									key={opt.label}
									className={
										selectedOf(q._id) === opt.label
											? "tm-choice tm-choice--selected"
											: "tm-choice"
									}>
									<input
										type="radio"
										name={`q-${q._id}`}
										className="tm-choice__input"
									onClick={(event) => {
										if (selectedOf(q._id) === opt.label) {
											event.preventDefault();
											handleSelect(q._id, opt.label);
										}
									}}
									onChange={() => handleSelect(q._id, opt.label)}
										checked={selectedOf(q._id) === opt.label}
									/>
									<span className="tm-bubble">{opt.label}</span>
									<span className="tm-choice__text">
										<MathText>{opt.text}</MathText>
									</span>
								</label>
							))}
						</div>
					</article>
				))}

				<button
					onClick={handleSubmitClick}
					disabled={submitting}
					className="tm-btn tm-btn--primary tm-btn--block tm-exam__submit-end">
					{submitting ? "Đang nộp bài..." : "Nộp bài"}
				</button>
			</div>

			{showAnswerSheet && (
			<aside className="tm-sheet-answer" id="exam-answer-sheet">
				<div className="tm-sheet-answer__top">
					<div
						className={
							timeLeft <= 300
								? "tm-timer tm-timer--urgent"
								: "tm-timer"
						}
						role="timer">
						<span className="tm-timer__label">Thời gian</span>
						<span className="tm-timer__value">
							{Math.floor(timeLeft / 60)}:
							{(timeLeft % 60).toString().padStart(2, "0")}
						</span>
					</div>
					<p className="tm-sheet-answer__progress">
						Đã làm {answers.length}/{exam.questions.length} câu
					</p>
				</div>

				<div className="tm-sheet-answer__grid">
					{exam.questions.map((q, index) => (
						<button
							key={q._id}
							type="button"
							className={
								selectedOf(q._id)
									? "tm-cell tm-cell--done"
									: "tm-cell"
							}
							aria-label={`Đến câu ${index + 1}${selectedOf(q._id) ? ", đã trả lời" : ""}`}
							onClick={() => scrollToQuestion(q._id)}>
							{index + 1}
						</button>
					))}
				</div>

				<button
					onClick={handleSubmitClick}
					disabled={submitting}
					className="tm-btn tm-btn--primary tm-btn--block tm-exam__submit-side">
					{submitting ? "Đang nộp bài..." : "Nộp bài"}
				</button>
			</aside>
			)}
		</div>
	);
};

const scrollToQuestion = (questionId) => {
	document
		.getElementById(`question-${questionId}`)
		?.scrollIntoView({ behavior: "smooth", block: "start" });
};

export default ExamTake;
