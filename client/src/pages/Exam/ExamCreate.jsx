import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import MathText from "../../components/MathText";
import MathEditor from "../../components/MathEditor";
import VSATImageField from "../../components/VSATImageField";
import LoadingState from "../../components/LoadingState";
import {
	canManage,
	GRADES,
	MCQ_OPTIONS,
	MIN_SCORE_FOR_ANSWERS,
	TF_OPTIONS,
	TF_SUB_LABELS,
} from "../../constants";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import BankExamComposer from "./BankExamComposer";
import EssayEditor, { loadEssayQuestions } from "./EssayEditor";
import { bankError, bankPayload, bankTotal, loadBankRows } from "./bankDraft";
import useExamFolders, { emptyFolder } from "./useExamFolders";
import { ExamFolderFields } from "./ExamFolderFields";
import "./examCreate.css";

const EXAM_CATEGORY_OPTIONS = [
	{ value: "", label: "-- Chọn thể loại đề --" },
	{ value: "gk1", label: "GK1" },
	{ value: "ck1", label: "CK1" },
	{ value: "gk2", label: "GK2" },
	{ value: "ck2", label: "CK2" },
	{ value: "chapter", label: "Đề theo chương" },
	{ value: "topic", label: "Đề theo chuyên đề" },
	{ value: "vsat", label: "Đề VSAT" },
];

const parseShortChars = (str = "") => {
	const cleaned = String(str).slice(0, 4).split("");
	while (cleaned.length < 4) cleaned.push("");
	return cleaned;
};

const buildInitialRows = (mcqCount, tfCount, shortCount, existing = []) => {
	const existingMcq = existing.filter((item) => item.type === "mcq");
	const existingTf = existing.filter((item) => item.type === "tf");
	const existingShort = existing.filter((item) => item.type === "short");
	const rows = [];

	for (let i = 0; i < mcqCount; i++) {
		const prev = existingMcq[i];
		rows.push({
			id: prev?.id || `mcq-${i + 1}`,
			number: prev?.number ?? i + 1,
			type: "mcq",
			correctAnswer: prev?.correctAnswer ?? "",
			points: prev?.points !== undefined ? prev.points : 0.25,
			showExplanation:
				prev?.showExplanation ??
				Boolean(prev?.explanation || prev?.explanationImageUrl),
			explanation: prev?.explanation || "",
			explanationImageUrl: prev?.explanationImageUrl || "",
		});
	}

	for (let i = 0; i < tfCount; i++) {
		const prev = existingTf[i];
		rows.push({
			id: prev?.id || `tf-${i + 1}`,
			number: prev?.number ?? i + 1,
			type: "tf",
			correctAnswer: prev?.correctAnswer ?? "",
			points: prev?.points !== undefined ? prev.points : 0.25,
			showExplanation:
				prev?.showExplanation ??
				Boolean(prev?.explanation || prev?.explanationImageUrl),
			explanation: prev?.explanation || "",
			explanationImageUrl: prev?.explanationImageUrl || "",
		});
	}

	for (let i = 0; i < shortCount; i++) {
		const prev = existingShort[i];
		rows.push({
			id: prev?.id || `short-${i + 1}`,
			number: prev?.number ?? i + 1,
			type: "short",
			correctAnswer:
				prev?.correctAnswer !== undefined
					? String(prev.correctAnswer).slice(0, 4)
					: "",
			points: prev?.points !== undefined ? prev.points : 0.5,
			showExplanation:
				prev?.showExplanation ??
				Boolean(prev?.explanation || prev?.explanationImageUrl),
			explanation: prev?.explanation || "",
			explanationImageUrl: prev?.explanationImageUrl || "",
		});
	}

	return rows;
};

const parsePdfBulkAnswer = (row, rawAnswer) => {
	const answer = String(rawAnswer || "").trim();
	if (row.type === "mcq") {
		const label = answer.toUpperCase();
		return /^[ABCD]$/.test(label) ? label : null;
	}
	if (row.type === "tf") {
		const normalized = answer.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
		const compact = normalized.replace(/[\s,;|=-]+/g, "");
		const tokens = /^[dstf]{4}$/.test(compact)
			? compact.split("")
			: normalized.split(/[\s,;|=-]+/).filter(Boolean);
		if (tokens.length !== 4) return null;
		const answers = tokens.map((token) => {
			if (["d", "dung", "true", "t"].includes(token)) return TF_OPTIONS[0];
			if (["s", "sai", "false", "f"].includes(token)) return TF_OPTIONS[1];
			return null;
		});
		return answers.some((value) => value === null) ? null : answers.join(",");
	}
	return answer && answer.length <= 4 ? answer : null;
};

const parsePdfBulkAnswerLines = (text, answerRows) => {
	const rows = [...answerRows].sort((a, b) => Number(a.number) - Number(b.number));
	const seenNumbers = new Set();
	const duplicateNumbers = new Set();
	for (const row of rows) {
		const questionNumber = Number(row.number);
		if (seenNumbers.has(questionNumber)) duplicateNumbers.add(questionNumber);
		seenNumbers.add(questionNumber);
	}
	if (duplicateNumbers.size) {
		return {
			updates: new Map(),
			errors: [`Số câu ${[...duplicateNumbers].join(", ")} đang bị trùng; hãy đánh số liên tục trước khi dán đáp án.`],
		};
	}
	const byNumber = new Map(rows.map((row) => [Number(row.number), row]));
	const updates = new Map();
	const errors = [];
	let nextIndex = 0;
	for (const line of String(text || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean)) {
		const numbered = line.match(/^(?:câu\s*)?(\d+)\s*[:=)]\s*(.+)$/i) ||
			line.match(/^(?:câu\s*)?(\d+)[.-]\s+(.+)$/i) ||
			line.match(/^câu\s*(\d+)\s+(.+)$/i);
		const questionNumber = numbered ? Number(numbered[1]) : Number(rows[nextIndex]?.number);
		const answer = numbered ? numbered[2].trim() : line;
		const row = byNumber.get(questionNumber);
		if (!row) {
			errors.push(`Câu ${questionNumber || nextIndex + 1} không có trong đề.`);
			continue;
		}
		if (updates.has(questionNumber)) {
			errors.push(`Câu ${questionNumber} bị nhập đáp án hai lần.`);
			continue;
		}
		const correctAnswer = parsePdfBulkAnswer(row, answer);
		if (!correctAnswer) {
			errors.push(`Đáp án câu ${questionNumber} không đúng định dạng.`);
			continue;
		}
		updates.set(questionNumber, correctAnswer);
		if (numbered) nextIndex = Math.max(nextIndex, rows.findIndex((item) => Number(item.number) === questionNumber) + 1);
		else nextIndex += 1;
	}
	return { updates, errors };
};

const QuestionSolutionEditor = ({
	questionNumber,
	questionPreview = "",
	idPrefix,
	value = {},
	onChange,
}) => {
	const enabled = Boolean(
		value.showExplanation ?? (value.explanation || value.explanationImageUrl),
	);
	return (
		<div className="exam-question-solution">
			<label className="exam-question-solution__toggle">
				<input
					type="checkbox"
					checked={enabled}
					onChange={(event) => onChange({ showExplanation: event.target.checked })}
				/>
				<span>
					<strong>Thêm lời giải chi tiết · Câu {questionNumber}</strong>
					<small>Có thể nhập công thức và dán ảnh từ clipboard.</small>
				</span>
			</label>
			{questionPreview && (
				<div className="exam-question-solution__question">
					<MathText>{questionPreview}</MathText>
				</div>
			)}
			{enabled && (
				<div className="exam-question-solution__fields">
					<MathEditor
						id={`${idPrefix}-explanation`}
						label={`Lời giải câu ${questionNumber}`}
						previewTextClassName="tm-solution-text"
						value={value.explanation || ""}
						onChange={(explanation) => onChange({ explanation })}
						required={false}
						maxLength={20000}
						rows={2}
					/>
					<VSATImageField
						label="Ảnh lời giải (không bắt buộc)"
						value={value.explanationImageUrl || ""}
						onChange={(explanationImageUrl) => onChange({ explanationImageUrl })}
						uploadUrl="/exams/upload-solution-image"
					/>
				</div>
			)}
		</div>
	);
};

const ExamCreate = () => {
	const { id } = useParams();
	const [params] = useSearchParams();
	const isEdit = Boolean(id);
	const navigate = useNavigate();
	const { user } = useAuth();

	const [loading, setLoading] = useState(isEdit);
	const [submitting, setSubmitting] = useState(false);

	// Thông tin chung
	const [title, setTitle] = useState("");
	const [examCode, setExamCode] = useState("");
	const [description, setDescription] = useState("");
	const [grade, setGrade] = useState(() => GRADES.includes(Number(params.get("grade"))) ? Number(params.get("grade")) : 12);
	const [allGrades, setAllGrades] = useState(false);
	const [category, setCategory] = useState(() => params.get("chapterId") ? "chapter" : "");
	const folders = useExamFolders();
	const [folder, setFolder] = useState(() => ({
		chapterId: params.get("chapterId") || "", lessonId: params.get("lessonId") || "",
	}));
	const [duration, setDuration] = useState(90);
	const [maxAttempts, setMaxAttempts] = useState(0);
	const [answerMinScore, setAnswerMinScore] = useState("");
	const [shuffleQuestions, setShuffleQuestions] = useState(false);
	const [examType, setExamType] = useState("bank");
	const [scoringMode, setScoringMode] = useState("auto10");
	const [essayQuestions, setEssayQuestions] = useState([]);

	// Dành cho đề PDF
	const [pdfFile, setPdfFile] = useState(null);
	const [existingPdfUrl, setExistingPdfUrl] = useState("");
	const [mcqCount, setMcqCount] = useState(12);
	const [tfCount, setTfCount] = useState(4);
	const [shortCount, setShortCount] = useState(6);
	const [answerKey, setAnswerKey] = useState(() => buildInitialRows(12, 4, 6));
	const [bulkPdfAnswerText, setBulkPdfAnswerText] = useState("");
	const [editingRowId, setEditingRowId] = useState(null);
	const shortInputRefs = useRef({});

	const [bankRows, setBankRows] = useState([]);
	const [selected, select] = useState(1);

	useEffect(() => {
		if (!isEdit) return;
		const loadExam = async () => {
			try {
				const { data } = await axiosClient.get(`/exams/${id}/teacher`);
				if (!canManage(user, data.createdBy?._id)) {
					toast.error("Bạn không có quyền chỉnh sửa đề thi này");
					navigate("/exams");
					return;
				}
				setTitle(data.title || "");
				setExamCode(data.examCode || "");
				setDescription(data.description || "");
				setGrade(data.grade || 12);
				setAllGrades(data.allGrades === true);
				setCategory(data.category || "");
				setFolder({ chapterId: data.chapterId || "", lessonId: data.lessonId || "" });
				setDuration(data.duration || 90);
				setMaxAttempts(data.maxAttempts ?? 0);
				setAnswerMinScore(String(data.answerMinScore ?? (data.allowAnswersWithoutMinScore ? 0 : "")));
				setShuffleQuestions(data.shuffleQuestions === true);
				setExamType(data.examType || "bank");
				setScoringMode(data.scoringMode === "manual" ? "manual" : "auto10");
				setEssayQuestions(loadEssayQuestions(data.essayQuestions));

				if (data.examType === "pdf") {
					setExistingPdfUrl(data.pdfUrl || "");
					const savedKey = Array.isArray(data.answerKey) ? data.answerKey : [];
					setMcqCount(savedKey.filter((q) => q.type === "mcq").length);
					setTfCount(savedKey.filter((q) => q.type === "tf").length);
					setShortCount(savedKey.filter((q) => q.type === "short").length);
					setAnswerKey(
						savedKey.map((item, idx) => ({
							id: `${item.type}-${idx + 1}`,
							number: Number(item.number),
							type: item.type,
							correctAnswer: item.correctAnswer ?? "",
							points:
								item.points !== undefined && item.points !== null
									? Number(item.points)
									: item.type === "short"
										? 0.5
										: 0.25,
							showExplanation:
								item.showExplanation ??
								Boolean(item.explanation || item.explanationImageUrl),
							explanation: item.explanation || "",
							explanationImageUrl: item.explanationImageUrl || "",
						})),
					);
				} else {
					setBankRows(loadBankRows(data));
					select(1);
				}
			} catch (error) {
				toast.error(getErrorMessage(error, "Không thể tải thông tin đề thi"));
				navigate("/exams");
			} finally {
				setLoading(false);
			}
		};
		loadExam();
	}, [id, isEdit, navigate, user]);

	const handleCountsChange = (nextMcq, nextTf, nextShort) => {
		const m = Math.max(0, Math.min(100, Number(nextMcq) || 0));
		const t = Math.max(0, Math.min(50, Number(nextTf) || 0));
		const s = Math.max(0, Math.min(50, Number(nextShort) || 0));
		setMcqCount(m);
		setTfCount(t);
		setShortCount(s);
		setAnswerKey((prev) => buildInitialRows(m, t, s, prev));
	};

	const updateRow = (rowId, patch) => {
		setAnswerKey((prev) =>
			prev.map((row) => (row.id === rowId ? { ...row, ...patch } : row)),
		);
	};

	const renumberSection = (type, startFrom = 1) => {
		let counter = startFrom;
		setAnswerKey((prev) =>
			prev.map((row) => {
				if (row.type !== type) return row;
				return { ...row, number: counter++ };
			}),
		);
	};

	const updateTfPart = (rowId, subIndex, choice) => {
		setAnswerKey((prev) =>
			prev.map((row) => {
				if (row.id !== rowId) return row;
				const parts = (row.correctAnswer || "").split(",");
				while (parts.length < 4) parts.push("");
				parts[subIndex] = choice;
				return { ...row, correctAnswer: parts.join(",") };
			}),
		);
	};

	const handleShortCharChange = (rowId, boxIndex, rawVal) => {
		const char = rawVal.slice(-1);
		setAnswerKey((prev) =>
			prev.map((row) => {
				if (row.id !== rowId) return row;
				const chars = parseShortChars(row.correctAnswer);
				chars[boxIndex] = char;
				return { ...row, correctAnswer: chars.join("") };
			}),
		);
		if (char && boxIndex < 3) {
			shortInputRefs.current[`${rowId}-${boxIndex + 1}`]?.focus();
		}
	};

	const handleShortKeyDown = (rowId, boxIndex, e) => {
		if (e.key === "Backspace" && !e.currentTarget.value && boxIndex > 0) {
			shortInputRefs.current[`${rowId}-${boxIndex - 1}`]?.focus();
		} else if (e.key === "ArrowLeft" && boxIndex > 0) {
			shortInputRefs.current[`${rowId}-${boxIndex - 1}`]?.focus();
		} else if (e.key === "ArrowRight" && boxIndex < 3) {
			shortInputRefs.current[`${rowId}-${boxIndex + 1}`]?.focus();
		}
	};

	const handleShortPaste = (rowId, e) => {
		e.preventDefault();
		const pasted = (e.clipboardData.getData("text") || "").trim().slice(0, 4);
		if (!pasted) return;
		updateRow(rowId, { correctAnswer: pasted });
		const targetIdx = Math.min(3, pasted.length - 1);
		shortInputRefs.current[`${rowId}-${targetIdx}`]?.focus();
	};

	const applyBulkPoints = (type, value) => {
		const pts = Math.max(0, Number(value) || 0);
		setAnswerKey((prev) =>
			prev.map((row) => (row.type === type ? { ...row, points: pts } : row)),
		);
	};

	const applyBulkPdfAnswers = () => {
		const { updates, errors } = parsePdfBulkAnswerLines(bulkPdfAnswerText, answerKey);
		if (errors.length) {
			toast.error(errors.slice(0, 3).join(" "));
			return;
		}
		if (!updates.size) {
			toast.error("Chưa có đáp án hợp lệ để áp dụng.");
			return;
		}
		setAnswerKey((previous) => previous.map((row) => updates.has(Number(row.number))
			? { ...row, correctAnswer: updates.get(Number(row.number)) }
			: row));
		setBulkPdfAnswerText("");
		toast.success(`Đã áp dụng ${updates.size} đáp án. Hãy lưu đề để cập nhật.`);
	};

	const updatePdfSolution = (rowId, patch) => updateRow(rowId, patch);

	const totalMaxScore = answerKey.reduce((sum, item) => {
		const pts = Number(item.points) || 0;
		return sum + (item.type === "tf" ? pts * 4 : pts);
	}, 0);

	const renderEditableQuestionNumber = (item) => {
		const isEditing = editingRowId === item.id;
		if (isEditing) {
			return (
				<div
					style={{
						display: "inline-flex",
						alignItems: "center",
						gap: "0.25rem",
					}}>
					<strong style={{ fontSize: "0.9rem" }}>Câu</strong>
					<input
						type="number"
						min={1}
						max={500}
						autoFocus
						defaultValue={item.number}
						onBlur={(e) => {
							updateRow(item.id, {
								number: Math.max(1, Number(e.target.value) || 1),
							});
							setEditingRowId(null);
						}}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								updateRow(item.id, {
									number: Math.max(1, Number(e.currentTarget.value) || 1),
								});
								setEditingRowId(null);
							} else if (e.key === "Escape") {
								setEditingRowId(null);
							}
						}}
						style={{
							width: "54px",
							padding: "0.15rem 0.35rem",
							borderRadius: "6px",
							border: "1.5px solid #164e3f",
							fontWeight: 700,
							fontSize: "0.9rem",
						}}
					/>
				</div>
			);
		}

		return (
			<button
				type="button"
				title="Nhấn để sửa số câu"
				onClick={() => setEditingRowId(item.id)}
				style={{
					display: "inline-flex",
					alignItems: "center",
					gap: "0.3rem",
					padding: "0.15rem 0.4rem",
					marginLeft: "-0.4rem",
					borderRadius: "6px",
					border: "1px dashed transparent",
					background: "transparent",
					cursor: "pointer",
					fontWeight: 700,
					fontSize: "0.95rem",
					color: "#0f172a",
				}}>
				<span>Câu {item.number}</span>
				<span style={{ fontSize: "0.75rem", color: "#64748b" }}>✎</span>
			</button>
		);
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!title.trim()) {
			toast.error("Vui lòng nhập tên đề thi");
			return;
		}

		if (examType === "pdf") {
			if (answerKey.length === 0) {
				toast.error("Vui lòng thiết lập ít nhất 1 câu hỏi");
				return;
			}
			const seenByPart = new Set();
			for (const q of answerKey) {
				const key = `${q.type}-${q.number}`;
				if (seenByPart.has(key)) {
					const partName =
						q.type === "mcq"
							? "Phần I"
							: q.type === "tf"
								? "Phần II"
								: "Phần III";
					toast.error(
						`Bị trùng số Câu ${q.number} ở ${partName}. Vui lòng kiểm tra lại!`,
					);
					return;
				}
				seenByPart.add(key);
			}

			const unanswered = answerKey.find((question) => {
				if (question.type === "mcq")
					return !MCQ_OPTIONS.includes(question.correctAnswer);
				if (question.type === "tf") {
					const parts = String(question.correctAnswer || "").split(",");
					return (
						parts.length !== 4 ||
						parts.some((part) => !TF_OPTIONS.includes(part))
					);
				}
				return false;
			});
			if (unanswered) {
				toast.error(
					`Vui lòng chọn đáp án đúng cho Câu ${unanswered.number} (${unanswered.type === "mcq" ? "Phần I" : "Phần II"})`,
				);
				return;
			}

			const emptyShort = answerKey.find(
				(q) => q.type === "short" && !String(q.correctAnswer || "").trim(),
			);
			if (emptyShort) {
				toast.error(
					`Vui lòng nhập đáp án cho Câu ${emptyShort.number} (Phần III)`,
				);
				return;
			}
		}

		if (examType === "bank") {
			if (!bankRows.length && !essayQuestions.length) return toast.error("Hãy thêm ít nhất một câu hỏi.");
			const index = bankRows.findIndex(bankError);
			if (index >= 0) {
				select(index + 1);
				toast.error(`Câu ${index + 1} ${bankError(bankRows[index])}.`);
				document.querySelector(".vsat-picker")?.scrollIntoView();
				return;
			}
			if (!essayQuestions.length && bankTotal(bankRows) <= 0) return toast.error("Tổng điểm phải lớn hơn 0.");
			const emptyEssay = essayQuestions.findIndex(({ content, image }) => !content.trim() && !image);
			if (emptyEssay >= 0) return toast.error(`Hãy nhập đề hoặc tải ảnh cho câu tự luận ${emptyEssay + 1}.`);
		}

		const incompleteSolution = examType === "pdf" && answerKey.some((question) =>
			question.showExplanation && !String(question.explanation || "").trim() && !question.explanationImageUrl);
		if (incompleteSolution) {
			toast.error(
				"Vui lòng nhập nội dung hoặc thêm ảnh cho mỗi lời giải đã bật.",
			);
			return;
		}

		setSubmitting(true);
		try {
			const essays = essayQuestions.map(({ content, image, steps }) => ({
				content, image, steps: steps.map(({ text, points }) => ({ text, points: Number(points) })),
			}));
			const bankScoringMode = essays.length ? "manual" : scoringMode;
			const normalizedKey = answerKey.map((item) => ({
				number: Number(item.number),
				type: item.type,
				correctAnswer:
					item.type === "short"
						? String(item.correctAnswer || "")
								.trim()
								.slice(0, 4)
						: String(item.correctAnswer).trim(),
				points: Math.max(0, Number(item.points) || 0),
				showExplanation: Boolean(item.showExplanation),
				explanation: item.explanation || "",
				explanationImageUrl: item.explanationImageUrl || "",
			}));

			if (isEdit) {
				const payload = {
					title: title.trim(),
					examCode: examCode.trim(),
					description: description.trim(),
					grade: Number(grade),
					category: category || "",
					...folder,
					duration: Number(duration),
					maxAttempts: Number(maxAttempts) || 0,
					...(user?.role === "admin" && { answerMinScore, allGrades }),
				};
				if (examType === "pdf") {
					payload.answerKey = normalizedKey;
				} else {
					Object.assign(payload, {
						scoringMode: bankScoringMode, essayQuestions: essays, ...bankPayload(bankRows),
						...(user?.role === "admin" && { shuffleQuestions }),
					});
				}
				const { data } = await axiosClient.put(`/exams/${id}`, payload);
				if (data.regradedCount > 0) {
					toast.success(`Đã lưu đề, chấm lại ${data.regradedCount} bài và xét lại Elo.`);
				} else {
					toast.success("Cập nhật đề thi thành công!");
				}
				navigate(`/exams/${id}`);
				return;
			}

			if (examType === "pdf") {
				if (!pdfFile) {
					toast.error("Vui lòng tải lên file PDF đề thi");
					setSubmitting(false);
					return;
				}
				const formData = new FormData();
				formData.append("title", title.trim());
				formData.append("examCode", examCode.trim());
				formData.append("description", description.trim());
				formData.append("grade", Number(grade));
				formData.append("category", category || "");
				formData.append("chapterId", folder.chapterId);
				formData.append("lessonId", folder.lessonId);
				formData.append("duration", Number(duration));
				formData.append("maxAttempts", Number(maxAttempts) || 0);
				if (user?.role === "admin") {
					formData.append("answerMinScore", answerMinScore);
					formData.append("allGrades", String(allGrades));
				}
				formData.append("examType", "pdf");
				formData.append("file", pdfFile);
				formData.append("answerKey", JSON.stringify(normalizedKey));
				await axiosClient.post("/exams", formData, {
					headers: { "Content-Type": undefined },
				});
				toast.success("Tạo đề thi PDF thành công!");
				navigate("/exams");
			} else {
				await axiosClient.post("/exams", {
					title: title.trim(),
					examCode: examCode.trim(),
					description: description.trim(),
					grade: Number(grade),
					category: category || "",
					...folder,
					duration: Number(duration),
					maxAttempts: Number(maxAttempts) || 0,
					...(user?.role === "admin" && { answerMinScore, shuffleQuestions, allGrades }),
					examType: "bank",
					scoringMode: bankScoringMode,
					essayQuestions: essays,
					...bankPayload(bankRows),
				});
				toast.success("Tạo đề thi thành công!");
				navigate("/exams");
			}
		} catch (error) {
			toast.error(
				getErrorMessage(error, isEdit ? "Lỗi cập nhật đề thi" : "Lỗi tạo đề thi"),
			);
		} finally {
			setSubmitting(false);
		}
	};

	if (loading) return <LoadingState message="Đang tải thông tin đề thi..." />;

	const mcqRows = answerKey.filter((q) => q.type === "mcq");
	const tfRows = answerKey.filter((q) => q.type === "tf");
	const shortRows = answerKey.filter((q) => q.type === "short");

	return (
		<div className={`tm-page exam-create-page${user?.role === "admin" ? " exam-create-page--admin" : ""}`}>
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">
						{isEdit ? "Chỉnh sửa đề thi" : "Tạo đề thi mới"}
					</h1>
					<p className="tm-subtitle">
						{isEdit
							? "Cập nhật thông tin đề thi, đáp án và điểm số từng câu."
							: "Soạn thủ công, dán đề, chọn từ ngân hàng hoặc tải đề PDF kèm bảng đáp án."}
					</p>
				</div>
				<Link
					to={isEdit ? `/exams/${id}` : "/exams"}
					className="tm-btn tm-btn--ghost">
					Quay lại
				</Link>
			</header>

			<form onSubmit={handleSubmit} className="tm-stack">
				<section className="tm-sheet tm-stack">
					<h2 className="tm-heading" style={{ marginTop: 0 }}>
						1. Thông tin chung
					</h2>
					{!isEdit && <div className="tm-actions">
						<button type="submit" disabled={submitting} className="tm-btn tm-btn--primary">
							{submitting ? "Đang lưu..." : "Tạo đề thi"}
						</button>
					</div>}
					<div className="tm-filters tm-filters--four">
						<label className="tm-field" style={{ gridColumn: "span 2" }}>
							<span className="tm-label">Tên đề thi *</span>
							<input
								type="text"
								className="tm-input"
								required
								value={title}
								onChange={(e) => setTitle(e.target.value)}
								placeholder="Ví dụ: Đề thi thử THPT Quốc gia môn Toán"
							/>
						</label>
						<label className="tm-field">
							<span className="tm-label">Mã đề (tùy chọn)</span>
							<input className="tm-input" type="text" maxLength={16} value={examCode}
								onChange={(event) => setExamCode(event.target.value)} placeholder="Ví dụ: 0122" />
						</label>
						<label className="tm-field">
							<span className="tm-label">Khối lớp</span>
							<select
								className="tm-input"
								value={allGrades && user?.role === "admin" ? "all" : grade}
								onChange={(e) => {
									const value = e.target.value;
									setAllGrades(value === "all");
									if (value !== "all" && Number(value) !== grade) {
										setGrade(Number(value));
										setFolder(emptyFolder());
									}
								}}>
								{user?.role === "admin" && category !== "vsat" && <option value="all">Tất cả khối</option>}
								{GRADES.map((g) => (
									<option key={g} value={g}>
										Lớp {g}
									</option>
								))}
							</select>
						</label>
						<label className="tm-field">
							<span className="tm-label">Thể loại đề</span>
							<select
								className="tm-input"
								value={category}
								onChange={(e) => {
									setCategory(e.target.value);
									if (e.target.value === "vsat") setAllGrades(false);
								}}>
								{EXAM_CATEGORY_OPTIONS.map((opt) => (
									<option key={opt.value} value={opt.value}>
										{opt.label}
									</option>
								))}
							</select>
						</label>
					</div>

					{allGrades && (
						<label className="tm-field">
							<span className="tm-label">Khối nguồn của ngân hàng câu hỏi và thư mục</span>
							<select className="tm-input" value={grade} onChange={(event) => {
								setGrade(Number(event.target.value));
								setFolder(emptyFolder());
							}}>
								{GRADES.map((g) => <option key={g} value={g}>Lớp {g}</option>)}
							</select>
							<small className="tm-meta">Học sinh ở mọi khối đều có thể làm đề này khi đề mở.</small>
						</label>
					)}

					<div className="tm-stack">
						<strong className="tm-label">Thư mục đề theo chương (tùy chọn)</strong>
						<ExamFolderFields grade={grade} folders={folders} value={folder} onChange={setFolder} />
						{user?.role === "admin" && <small className="tm-meta">Tạo thêm chương và bài trong trang Thi thử của từng lớp.</small>}
					</div>

					<div className="tm-filters tm-filters--four">
						<label className="tm-field">
							<span className="tm-label">Thời gian (phút)</span>
							<input
								type="number"
								className="tm-input"
								min={1}
								max={300}
								required
								value={duration}
								onChange={(e) => setDuration(Number(e.target.value))}
							/>
						</label>
						<label className="tm-field">
							<span className="tm-label">
								Số lượt làm tối đa (0 = không giới hạn)
							</span>
							<input
								type="number"
								className="tm-input"
								min={0}
								max={100}
								value={maxAttempts}
								onChange={(e) => setMaxAttempts(Number(e.target.value))}
							/>
						</label>
						{!isEdit && (
							<label className="tm-field exam-create-format-field" style={{ gridColumn: "span 2" }}>
								<span className="tm-label">Hình thức đề</span>
								<select
									className="tm-input"
									value={examType}
									onChange={(e) => {
										const nextType = e.target.value;
										setExamType(nextType);
									}}>
									<option value="pdf">Đề file PDF + Bảng đáp án</option>
									<option value="bank">Soạn thủ công / Ngân hàng câu hỏi</option>
								</select>
							</label>
						)}
					</div>

					{user?.role === "admin" && (
						<label className="tm-field">
							<span className="tm-label">Điểm tối thiểu để xem đáp án</span>
							<input type="number" className="tm-input" min={0} step="any"
								placeholder={String(MIN_SCORE_FOR_ANSWERS)} value={answerMinScore}
								onChange={(event) => setAnswerMinScore(event.target.value)} />
							<small className="tm-meta">
								Để trống dùng mức mặc định {MIN_SCORE_FOR_ANSWERS} điểm. Nhập 0 để cho xem đáp án sau khi nộp, không cần điểm tối thiểu.
							</small>
						</label>
					)}

					{user?.role === "admin" && examType === "bank" && (
						<div className="tm-stack">
							<label className="tm-check">
								<input type="checkbox" checked={shuffleQuestions}
									onChange={(event) => setShuffleQuestions(event.target.checked)} />
								<strong>Trộn câu và phương án</strong>
							</label>
							<small className="tm-meta">
								Mỗi lượt mới trộn câu trong từng dạng và đổi vị trí phương án trắc nghiệm hoặc cột ghép.
								Nếu phương án nhắc đến vị trí khác, ví dụ “Cả A và B”, hãy sửa nội dung trước khi bật trộn.
							</small>
						</div>
					)}

					<div className="tm-filters tm-filters--four">
						<label className="tm-field" style={{ gridColumn: "span 4" }}>
							<span className="tm-label">Mô tả / Ghi chú</span>
							<input
								type="text"
								className="tm-input"
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="Ghi chú thêm cho học sinh..."
							/>
						</label>
					</div>
				</section>

				{examType === "pdf" ? (
					<section className="tm-sheet tm-stack">
						<div
							style={{
								display: "flex",
								flexWrap: "wrap",
								justifyContent: "space-between",
								alignItems: "center",
								gap: "1rem",
							}}>
							<h2 className="tm-heading" style={{ margin: 0 }}>
								2. Đề PDF & Bảng đáp án / Điểm từng câu
							</h2>
							<span className="tm-badge tm-badge--open">
								Tổng điểm tối đa: {parseFloat(totalMaxScore.toFixed(2))} điểm
							</span>
						</div>

						{!isEdit ? (
							<label className="tm-field">
								<span className="tm-label">Chọn file PDF đề thi *</span>
								<input
									type="file"
									accept="application/pdf"
									className="tm-input"
									onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
								/>
							</label>
						) : (
							existingPdfUrl && (
								<p className="tm-meta" style={{ margin: 0 }}>
									File đề hiện tại: <strong>{existingPdfUrl}</strong>
								</p>
							)
						)}

						{isEdit && (
							<details className="tm-sheet bank-bulk-answer">
								<summary>Dán đáp án hàng loạt</summary>
								<p className="tm-meta">Mỗi dòng một đáp án theo số câu hoặc thứ tự. Ví dụ: <strong>Câu 1: A</strong>, <strong>Câu 2: Đ-S-Đ-S</strong>, <strong>Câu 3: 0,5</strong>.</p>
								<textarea className="tm-input" aria-label="Bảng đáp án PDF hàng loạt" rows={6} value={bulkPdfAnswerText}
									placeholder={"Câu 1: A\nCâu 2: Đ-S-Đ-S\nCâu 3: 0,5"}
									onChange={(event) => setBulkPdfAnswerText(event.target.value)} />
								<div className="tm-actions" style={{ justifyContent: "flex-end", marginTop: "0.65rem" }}>
									<button type="button" className="tm-btn tm-btn--primary" onClick={applyBulkPdfAnswers}>
										Áp dụng đáp án
									</button>
								</div>
							</details>
						)}

						<div className="tm-filters tm-filters--four">
							<label className="tm-field">
								<span className="tm-label">Số câu Trắc nghiệm (A/B/C/D)</span>
								<input
									type="number"
									className="tm-input"
									min={0}
									max={100}
									value={mcqCount}
									onChange={(e) =>
										handleCountsChange(e.target.value, tfCount, shortCount)
									}
								/>
							</label>
							<label className="tm-field">
								<span className="tm-label">Số câu Đúng / Sai (4 ý a,b,c,d)</span>
								<input
									type="number"
									className="tm-input"
									min={0}
									max={50}
									value={tfCount}
									onChange={(e) =>
										handleCountsChange(mcqCount, e.target.value, shortCount)
									}
								/>
							</label>
							<label className="tm-field">
								<span className="tm-label">
									Số câu Trả lời ngắn (4 ô ký tự)
								</span>
								<input
									type="number"
									className="tm-input"
									min={0}
									max={50}
									value={shortCount}
									onChange={(e) =>
										handleCountsChange(mcqCount, tfCount, e.target.value)
									}
								/>
							</label>
						</div>

						<div className="tm-filters tm-filters--four">
							{mcqRows.length > 0 && (
								<label className="tm-field">
									<span className="tm-label">Đặt nhanh điểm mỗi câu TN</span>
									<input
										type="number"
										step="any"
										min={0}
										className="tm-input"
										placeholder="VD: 0.25"
										onChange={(e) => applyBulkPoints("mcq", e.target.value)}
									/>
								</label>
							)}
							{tfRows.length > 0 && (
								<label className="tm-field">
									<span className="tm-label">Đặt nhanh điểm mỗi ý Đ/S</span>
									<input
										type="number"
										step="any"
										min={0}
										className="tm-input"
										placeholder="VD: 0.25"
										onChange={(e) => applyBulkPoints("tf", e.target.value)}
									/>
								</label>
							)}
							{shortRows.length > 0 && (
								<label className="tm-field">
									<span className="tm-label">
										Đặt nhanh điểm câu Trả lời ngắn
									</span>
									<input
										type="number"
										step="any"
										min={0}
										className="tm-input"
										placeholder="VD: 0.5"
										onChange={(e) => applyBulkPoints("short", e.target.value)}
									/>
								</label>
							)}
						</div>

						{mcqRows.length > 0 && (
							<div>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										gap: "0.5rem",
										marginBottom: "0.5rem",
										flexWrap: "wrap",
									}}>
									<h3 className="tm-label" style={{ marginBottom: 0 }}>
										Phần I. Trắc nghiệm 4 lựa chọn (Nhấn vào số câu để sửa)
									</h3>
									<button
										type="button"
										onClick={() => renumberSection("mcq", 1)}
										style={{
											padding: "0.2rem 0.6rem",
											fontSize: "0.8rem",
											borderRadius: "6px",
											border: "1px solid #cbd5e1",
											background: "#f8fafc",
											color: "#1e293b",
											fontWeight: 600,
											cursor: "pointer",
										}}>
										Đánh lại từ Câu 1
									</button>
								</div>
								<div
									style={{
										display: "grid",
										gridTemplateColumns: "repeat(auto-fill, minmax(275px, 1fr))",
										gap: "0.6rem",
									}}>
									{mcqRows.map((item) => (
										<div
											key={item.id}
											style={{
												display: "flex",
												alignItems: "center",
												justifyContent: "space-between",
												gap: "0.5rem",
												padding: "0.5rem 0.65rem",
												border: "1px solid #d7e3dc",
												borderRadius: "8px",
												background: "#fff",
											}}>
											{renderEditableQuestionNumber(item)}
											<div style={{ display: "flex", gap: "0.2rem" }}>
												{MCQ_OPTIONS.map((opt) => {
													const active = item.correctAnswer === opt;
													return (
														<button
															key={opt}
															type="button"
															onClick={() =>
																updateRow(item.id, { correctAnswer: opt })
															}
															style={{
																width: "26px",
																height: "26px",
																borderRadius: "50%",
																border: active
																	? "1px solid #164e3f"
																	: "1px solid #cbd5e1",
																background: active ? "#164e3f" : "#fff",
																color: active ? "#fff" : "#1e293b",
																fontWeight: 600,
																cursor: "pointer",
															}}>
															{opt}
														</button>
													);
												})}
											</div>
											<input
												type="number"
												step="any"
												min={0}
												aria-label={`Điểm câu ${item.number}`}
												value={item.points}
												onChange={(e) =>
													updateRow(item.id, {
														points: Math.max(0, Number(e.target.value)),
													})
												}
												style={{
													width: "64px",
													padding: "0.25rem 0.4rem",
													borderRadius: "6px",
													border: "1px solid #cbd5e1",
													textAlign: "right",
												}}
											/>
										</div>
									))}
								</div>
							</div>
						)}

						{tfRows.length > 0 && (
							<div>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										gap: "0.5rem",
										marginBottom: "0.5rem",
										flexWrap: "wrap",
									}}>
									<h3 className="tm-label" style={{ marginBottom: 0 }}>
										Phần II. Câu hỏi Đúng / Sai (Điểm tính trên mỗi ý đúng)
									</h3>
									<div
										style={{
											display: "flex",
											gap: "0.4rem",
											flexWrap: "wrap",
										}}>
										<button
											type="button"
											onClick={() => renumberSection("tf", 1)}
											style={{
												padding: "0.2rem 0.6rem",
												fontSize: "0.8rem",
												borderRadius: "6px",
												border: "1px solid #164e3f",
												background: "#f0fdf4",
												color: "#164e3f",
												fontWeight: 600,
												cursor: "pointer",
											}}>
											Đánh lại từ Câu 1
										</button>
										<button
											type="button"
											onClick={() => renumberSection("tf", mcqRows.length + 1)}
											style={{
												padding: "0.2rem 0.6rem",
												fontSize: "0.8rem",
												borderRadius: "6px",
												border: "1px solid #cbd5e1",
												background: "#f8fafc",
												color: "#1e293b",
												fontWeight: 600,
												cursor: "pointer",
											}}>
											Nối tiếp Phần I (Câu {mcqRows.length + 1})
										</button>
									</div>
								</div>
								<div
									style={{
										display: "grid",
										gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
										gap: "0.65rem",
									}}>
									{tfRows.map((item) => {
										const parts = (item.correctAnswer || "").split(",");
										while (parts.length < 4) parts.push("");
										return (
											<div
												key={item.id}
												style={{
													padding: "0.65rem 0.75rem",
													border: "1px solid #d7e3dc",
													borderRadius: "8px",
													background: "#fff",
												}}>
												<div
													style={{
														display: "flex",
														alignItems: "center",
														justifyContent: "space-between",
														marginBottom: "0.45rem",
													}}>
													{renderEditableQuestionNumber(item)}
													<label
														style={{
															display: "flex",
															alignItems: "center",
															gap: "0.35rem",
															fontSize: "0.85rem",
														}}>
														<span>Điểm/ý:</span>
														<input
															type="number"
															step="any"
															min={0}
															value={item.points}
															onChange={(e) =>
																updateRow(item.id, {
																	points: Math.max(0, Number(e.target.value)),
																})
															}
															style={{
																width: "64px",
																padding: "0.2rem 0.4rem",
																borderRadius: "6px",
																border: "1px solid #cbd5e1",
																textAlign: "right",
															}}
														/>
													</label>
												</div>
												{TF_SUB_LABELS.map((sub, idx) => (
													<div
														key={sub}
														style={{
															display: "flex",
															alignItems: "center",
															justifyContent: "space-between",
															padding: "0.2rem 0",
														}}>
														<span>Ý {sub})</span>
														<div style={{ display: "flex", gap: "0.35rem" }}>
															{["Đ", "S"].map((choice) => {
																const active = parts[idx] === choice;
																return (
																	<button
																		key={choice}
																		type="button"
																		onClick={() =>
																			updateTfPart(item.id, idx, choice)
																		}
																		style={{
																			padding: "0.15rem 0.55rem",
																			borderRadius: "6px",
																			border: active
																				? "1px solid #164e3f"
																				: "1px solid #cbd5e1",
																			background: active
																				? choice === "Đ"
																					? "#164e3f"
																					: "#b91c1c"
																				: "#f8fafc",
																			color: active ? "#fff" : "#1e293b",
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

						{shortRows.length > 0 && (
							<div>
								<div
									style={{
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										gap: "0.5rem",
										marginBottom: "0.25rem",
										flexWrap: "wrap",
									}}>
									<h3 className="tm-label" style={{ marginBottom: 0 }}>
										Phần III. Câu hỏi Trả lời ngắn (4 ô ký tự — mỗi ô 1 ký tự)
									</h3>
									<div
										style={{
											display: "flex",
											gap: "0.4rem",
											flexWrap: "wrap",
										}}>
										<button
											type="button"
											onClick={() => renumberSection("short", 1)}
											style={{
												padding: "0.2rem 0.6rem",
												fontSize: "0.8rem",
												borderRadius: "6px",
												border: "1px solid #164e3f",
												background: "#f0fdf4",
												color: "#164e3f",
												fontWeight: 600,
												cursor: "pointer",
											}}>
											Đánh lại từ Câu 1
										</button>
										<button
											type="button"
											onClick={() =>
												renumberSection(
													"short",
													mcqRows.length + tfRows.length + 1,
												)
											}
											style={{
												padding: "0.2rem 0.6rem",
												fontSize: "0.8rem",
												borderRadius: "6px",
												border: "1px solid #cbd5e1",
												background: "#f8fafc",
												color: "#1e293b",
												fontWeight: 600,
												cursor: "pointer",
											}}>
											Nối tiếp Phần II (Câu {mcqRows.length + tfRows.length + 1})
										</button>
									</div>
								</div>
								<div
									style={{
										display: "grid",
										gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
										gap: "0.65rem",
									}}>
									{shortRows.map((item) => {
										const chars = parseShortChars(item.correctAnswer);
										return (
											<div
												key={item.id}
												style={{
													display: "flex",
													alignItems: "center",
													justifyContent: "space-between",
													gap: "0.5rem",
													padding: "0.55rem 0.7rem",
													border: "1px solid #d7e3dc",
													borderRadius: "8px",
													background: "#fff",
												}}>
												{renderEditableQuestionNumber(item)}
												<div style={{ display: "flex", gap: "0.3rem" }}>
													{[0, 1, 2, 3].map((boxIdx) => (
														<input
															key={boxIdx}
															ref={(el) => {
																shortInputRefs.current[`${item.id}-${boxIdx}`] =
																	el;
															}}
															type="text"
															maxLength={1}
															value={chars[boxIdx]}
															onChange={(e) =>
																handleShortCharChange(
																	item.id,
																	boxIdx,
																	e.target.value,
																)
															}
															onKeyDown={(e) =>
																handleShortKeyDown(item.id, boxIdx, e)
															}
															onPaste={(e) => handleShortPaste(item.id, e)}
															style={{
																width: "32px",
																height: "36px",
																textAlign: "center",
																fontSize: "1.05rem",
																fontWeight: 700,
																borderRadius: "6px",
																border: chars[boxIdx]
																	? "2px solid #164e3f"
																	: "1.5px solid #cbd5e1",
																background: chars[boxIdx] ? "#f0fdf4" : "#f8fafc",
															}}
														/>
													))}
												</div>
												<input
													type="number"
													step="any"
													min={0}
													value={item.points}
													onChange={(e) =>
														updateRow(item.id, {
															points: Math.max(0, Number(e.target.value)),
														})
													}
													style={{
														width: "62px",
														padding: "0.25rem 0.4rem",
														borderRadius: "6px",
														border: "1px solid #cbd5e1",
														textAlign: "right",
													}}
												/>
											</div>
										);
									})}
								</div>
							</div>
						)}

						<div className="exam-solutions-list">
							<div className="exam-solutions-list__heading">
								<h3>Lời giải chi tiết theo câu</h3>
								<p>
									Bật lời giải cho những câu cần giải thích sau khi học sinh nộp
									bài.
								</p>
							</div>
							{answerKey.map((item) => (
								<QuestionSolutionEditor
									key={item.id}
									idPrefix={`pdf-${item.id}`}
									questionNumber={`${item.type === "mcq" ? "I" : item.type === "tf" ? "II" : "III"} · ${item.number}`}
									value={item}
									onChange={(patch) => updatePdfSolution(item.id, patch)}
								/>
							))}
						</div>
					</section>
				) : (
					<>
						<BankExamComposer grade={grade} rows={bankRows} setRows={setBankRows}
							selected={selected} select={select} scoringMode={essayQuestions.length ? "manual" : scoringMode}
							setScoringMode={setScoringMode} hasEssay={essayQuestions.length > 0} saving={submitting} isEdit={isEdit} />
						<EssayEditor questions={essayQuestions} onChange={setEssayQuestions} automaticMax={bankTotal(bankRows)} />
					</>
				)}

				<div className="tm-actions" style={{ justifyContent: "flex-end" }}>
					<Link
						to={isEdit ? `/exams/${id}` : "/exams"}
						className="tm-btn tm-btn--ghost">
						Hủy
					</Link>
					<button
						type="submit"
						disabled={submitting}
						className="tm-btn tm-btn--primary">
						{submitting
							? "Đang lưu..."
							: isEdit
								? "Lưu thay đổi"
								: "Tạo đề thi"}
					</button>
				</div>
			</form>
		</div>
	);
};

export default ExamCreate;
