import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import MathText from "../../components/MathText";
import MathEditor from "../../components/MathEditor";
import VSATImageField from "../../components/VSATImageField";
import LoadingState from "../../components/LoadingState";
import {
	canManage,
	DIFFICULTY_LABELS,
	GRADES,
	MCQ_OPTIONS,
	TF_OPTIONS,
	TF_SUB_LABELS,
} from "../../constants";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";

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

// Chuyển chuỗi đáp án ngắn sang mảng đúng 4 ô ký tự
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

	// Phần I: Trắc nghiệm 4 lựa chọn (mặc định Câu 1 -> mcqCount)
	for (let i = 0; i < mcqCount; i++) {
		const prev = existingMcq[i];
		rows.push({
			id: prev?.id || `mcq-${i + 1}`,
			number: prev?.number ?? i + 1,
			type: "mcq",
			correctAnswer: prev?.correctAnswer ?? "",
			points: prev?.points !== undefined ? prev.points : 0.25,
			showExplanation: prev?.showExplanation ?? Boolean(prev?.explanation || prev?.explanationImageUrl),
			explanation: prev?.explanation || "",
			explanationImageUrl: prev?.explanationImageUrl || "",
		});
	}

	// Phần II: Đúng / Sai (mặc định bắt đầu lại từ Câu 1 -> tfCount)
	for (let i = 0; i < tfCount; i++) {
		const prev = existingTf[i];
		rows.push({
			id: prev?.id || `tf-${i + 1}`,
			number: prev?.number ?? i + 1,
			type: "tf",
			correctAnswer: prev?.correctAnswer ?? "",
			points: prev?.points !== undefined ? prev.points : 0.25,
			showExplanation: prev?.showExplanation ?? Boolean(prev?.explanation || prev?.explanationImageUrl),
			explanation: prev?.explanation || "",
			explanationImageUrl: prev?.explanationImageUrl || "",
		});
	}

	// Phần III: Trả lời ngắn (mặc định bắt đầu lại từ Câu 1 -> shortCount)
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
			showExplanation: prev?.showExplanation ?? Boolean(prev?.explanation || prev?.explanationImageUrl),
			explanation: prev?.explanation || "",
			explanationImageUrl: prev?.explanationImageUrl || "",
		});
	}

	return rows;
};

const QuestionSolutionEditor = ({ questionNumber, questionPreview = "", idPrefix, value = {}, onChange }) => {
	const enabled = Boolean(value.showExplanation ?? (value.explanation || value.explanationImageUrl));
	return (
		<div className="exam-question-solution">
			<label className="exam-question-solution__toggle">
				<input
					type="checkbox"
					checked={enabled}
					onChange={(event) => onChange({ showExplanation: event.target.checked })}
				/>
				<span><strong>Thêm lời giải chi tiết · Câu {questionNumber}</strong><small>Có thể nhập công thức và dán ảnh từ clipboard.</small></span>
			</label>
			{questionPreview && <div className="exam-question-solution__question"><MathText>{questionPreview}</MathText></div>}
			{enabled && (
				<div className="exam-question-solution__fields">
					<MathEditor
						id={`${idPrefix}-explanation`}
						label={`Lời giải câu ${questionNumber}`}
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
	const isEdit = Boolean(id);
	const navigate = useNavigate();
	const { user } = useAuth();

	const [loading, setLoading] = useState(isEdit);
	const [submitting, setSubmitting] = useState(false);

	// Thông tin chung
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [grade, setGrade] = useState(12);
	const [category, setCategory] = useState("");
	const [duration, setDuration] = useState(90);
	const [maxAttempts, setMaxAttempts] = useState(0);
	const [examType, setExamType] = useState("pdf");

	// Dành cho đề PDF
	const [pdfFile, setPdfFile] = useState(null);
	const [existingPdfUrl, setExistingPdfUrl] = useState("");
	const [mcqCount, setMcqCount] = useState(12);
	const [tfCount, setTfCount] = useState(4);
	const [shortCount, setShortCount] = useState(6);
	const [answerKey, setAnswerKey] = useState(() => buildInitialRows(12, 4, 6));

	// Lưu id câu đang được bấm sửa số câu
	const [editingRowId, setEditingRowId] = useState(null);

	// Ref để tự động nhảy con trỏ giữa 4 ô ký tự
	const shortInputRefs = useRef({});
	// Dành cho đề từ ngân hàng câu hỏi
	const [bankQuestions, setBankQuestions] = useState([]);
	const [bankLoading, setBankLoading] = useState(isEdit);
	const [selectedQuestions, setSelectedQuestions] = useState([]);
	const [questionSolutions, setQuestionSolutions] = useState({});
	const [bankSearch, setBankSearch] = useState("");

	// Tải dữ liệu đề thi khi ở chế độ Sửa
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
				setDescription(data.description || "");
				setGrade(data.grade || 12);
				setCategory(data.category || "");
				setDuration(data.duration || 90);
				setMaxAttempts(data.maxAttempts ?? 0);
				setExamType(data.examType || "bank");

				if (data.examType === "pdf") {
					setQuestionSolutions({});
					setExistingPdfUrl(data.pdfUrl || "");
					const savedKey = Array.isArray(data.answerKey) ? data.answerKey : [];
					const mcqs = savedKey.filter((q) => q.type === "mcq").length;
					const tfs = savedKey.filter((q) => q.type === "tf").length;
					const shorts = savedKey.filter((q) => q.type === "short").length;
					setMcqCount(mcqs);
					setTfCount(tfs);
					setShortCount(shorts);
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
							showExplanation: item.showExplanation ?? Boolean(item.explanation || item.explanationImageUrl),
							explanation: item.explanation || "",
							explanationImageUrl: item.explanationImageUrl || "",
						})),
					);
				} else {
					setSelectedQuestions((data.questions || []).map((q) => q._id || q));
					setQuestionSolutions(Object.fromEntries((data.questionSolutions || []).map((solution) => [String(solution.questionId), {
						showExplanation: solution.showExplanation ?? Boolean(solution.explanation || solution.explanationImageUrl),
						explanation: solution.explanation || "",
						explanationImageUrl: solution.explanationImageUrl || "",
					}])));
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

	// Tải danh sách câu hỏi ngân hàng khi chọn chế độ ngân hàng
	useEffect(() => {
		if (examType !== "bank") return;
		let isCurrent = true;
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setBankLoading(true);
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setBankQuestions([]);
		axiosClient
			.get("/questions", { params: { grade, limit: 200 } })
			.then(({ data }) => {
				if (isCurrent)
					setBankQuestions(Array.isArray(data) ? data : data.questions || []);
			})
			.catch(() => {})
			.finally(() => {
				if (isCurrent) setBankLoading(false);
			});
		return () => {
			isCurrent = false;
		};
	}, [examType, grade]);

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

	// Đánh số lại hàng loạt cho 1 phần (startFrom = 1 hoặc nối tiếp phần trước)
	const renumberSection = (type, startFrom = 1) => {
		let counter = startFrom;
		setAnswerKey((prev) =>
			prev.map((row) => {
				if (row.type !== type) return row;
				const nextNum = counter++;
				return { ...row, number: nextNum };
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

	// Xử lý nhập từng ký tự vào 1 trong 4 ô của câu Trả lời ngắn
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

	// Hỗ trợ phím Backspace lùi về ô trước & phím mũi tên trái/phải
	const handleShortKeyDown = (rowId, boxIndex, e) => {
		if (e.key === "Backspace" && !e.currentTarget.value && boxIndex > 0) {
			shortInputRefs.current[`${rowId}-${boxIndex - 1}`]?.focus();
		} else if (e.key === "ArrowLeft" && boxIndex > 0) {
			shortInputRefs.current[`${rowId}-${boxIndex - 1}`]?.focus();
		} else if (e.key === "ArrowRight" && boxIndex < 3) {
			shortInputRefs.current[`${rowId}-${boxIndex + 1}`]?.focus();
		}
	};

	// Hỗ trợ dán (Paste) chuỗi 4 ký tự liền lúc (VD: "-2,5" hoặc "1234")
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

	const toggleBankQuestion = (qId) => {
		if (selectedQuestions.includes(qId)) {
			setSelectedQuestions((prev) => prev.filter((item) => item !== qId));
			return;
		}
		const bankQuestion = bankQuestions.find((question) => question._id === qId);
		setQuestionSolutions((current) => current[qId] ? current : ({
			...current,
			[qId]: {
				showExplanation: Boolean(bankQuestion?.explanation),
				explanation: bankQuestion?.explanation || "",
				explanationImageUrl: "",
			},
		}));
		setSelectedQuestions((prev) => prev.includes(qId) ? prev : [...prev, qId]);
	};

	const updatePdfSolution = (rowId, patch) => updateRow(rowId, patch);
	const updateBankSolution = (questionId, patch) => setQuestionSolutions((current) => ({
		...current,
		[questionId]: { ...(current[questionId] || {}), ...patch },
	}));

	const totalMaxScore = answerKey.reduce((sum, item) => {
		const pts = Number(item.points) || 0;
		return sum + (item.type === "tf" ? pts * 4 : pts);
	}, 0);

	// Component nhỏ hiển thị tiêu đề "Câu X ✎" và cho phép click sửa số câu
	const renderEditableQuestionNumber = (item) => {
		const isEditing = editingRowId === item.id;
		if (isEditing) {
			return (
				<div style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
					<strong style={{ fontSize: "0.9rem" }}>Câu</strong>
					<input
						type="number"
						min={1}
						max={500}
						autoFocus
						defaultValue={item.number}
						onBlur={(e) => {
							const nextNum = Math.max(1, Number(e.target.value) || 1);
							updateRow(item.id, { number: nextNum });
							setEditingRowId(null);
						}}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								const nextNum = Math.max(1, Number(e.currentTarget.value) || 1);
								updateRow(item.id, { number: nextNum });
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
				}}
				onMouseEnter={(e) => {
					e.currentTarget.style.borderColor = "#94a3b8";
					e.currentTarget.style.background = "#f8fafc";
				}}
				onMouseLeave={(e) => {
					e.currentTarget.style.borderColor = "transparent";
					e.currentTarget.style.background = "transparent";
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

			// Kiểm tra trùng số câu trong cùng 1 phần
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
					toast.error(`Bị trùng số Câu ${q.number} ở ${partName}. Vui lòng kiểm tra lại!`);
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
				const partLabel =
					unanswered.type === "mcq" ? "Phần I" : "Phần II";
				toast.error(`Vui lòng chọn đáp án đúng cho Câu ${unanswered.number} (${partLabel})`);
				return;
			}

			const emptyShort = answerKey.find(
				(q) => q.type === "short" && !String(q.correctAnswer || "").trim(),
			);
			if (emptyShort) {
				toast.error(`Vui lòng nhập đáp án cho Câu ${emptyShort.number} (Phần III)`);
				return;
			}
		}

		const incompleteSolution = examType === "pdf"
			? answerKey.find((question) => question.showExplanation && !String(question.explanation || "").trim() && !question.explanationImageUrl)
			: selectedQuestions.find((questionId) => {
				const solution = questionSolutions[questionId] || {};
				return solution.showExplanation && !String(solution.explanation || "").trim() && !solution.explanationImageUrl;
			});
		if (incompleteSolution) {
			toast.error("Vui lòng nhập nội dung hoặc thêm ảnh cho mỗi lời giải đã bật.");
			return;
		}

		setSubmitting(true);
		try {
			const normalizedKey = answerKey.map((item) => ({
				number: Number(item.number),
				type: item.type,
				correctAnswer:
					item.type === "short"
						? String(item.correctAnswer || "").trim().slice(0, 4)
						: String(item.correctAnswer).trim(),
				points: Math.max(0, Number(item.points) || 0),
				showExplanation: Boolean(item.showExplanation),
				explanation: String(item.explanation || "").trim(),
				explanationImageUrl: item.explanationImageUrl || "",
			}));
			const normalizedSolutions = selectedQuestions.map((questionId) => {
				const question = bankQuestions.find((item) => item._id === questionId);
				const solution = questionSolutions[questionId] || {
					showExplanation: Boolean(question?.explanation),
					explanation: question?.explanation || "",
					explanationImageUrl: "",
				};
				return {
					questionId,
					showExplanation: Boolean(solution.showExplanation),
					explanation: String(solution.explanation || "").trim(),
					explanationImageUrl: solution.explanationImageUrl || "",
				};
			});

			if (isEdit) {
				const payload = {
					title: title.trim(),
					description: description.trim(),
					grade: Number(grade),
					category: category || "",
					duration: Number(duration),
					maxAttempts: Number(maxAttempts) || 0,
				};

				if (examType === "pdf") {
					payload.answerKey = normalizedKey;
				} else {
					if (selectedQuestions.length === 0) {
						toast.error("Vui lòng chọn ít nhất 1 câu hỏi");
						setSubmitting(false);
						return;
					}
					payload.questions = selectedQuestions;
					payload.questionSolutions = normalizedSolutions;
				}

				await axiosClient.put(`/exams/${id}`, payload);
				toast.success("Cập nhật đề thi và bảng điểm thành công!");
				navigate(`/exams/${id}`);
				return;
			}

			// Chế độ tạo mới
			if (examType === "pdf") {
				if (!pdfFile) {
					toast.error("Vui lòng tải lên file PDF đề thi");
					setSubmitting(false);
					return;
				}
				const formData = new FormData();
				formData.append("title", title.trim());
				formData.append("description", description.trim());
				formData.append("grade", Number(grade));
				formData.append("category", category || "");
				formData.append("duration", Number(duration));
				formData.append("maxAttempts", Number(maxAttempts) || 0);
				formData.append("examType", "pdf");
				formData.append("file", pdfFile);
				formData.append("answerKey", JSON.stringify(normalizedKey));

				await axiosClient.post("/exams", formData, {
					headers: { "Content-Type": undefined },
				});
				toast.success("Tạo đề thi PDF thành công!");
				navigate("/exams");
			} else {
				if (selectedQuestions.length === 0) {
					toast.error("Vui lòng chọn ít nhất 1 câu hỏi từ ngân hàng");
					setSubmitting(false);
					return;
				}
				await axiosClient.post("/exams", {
					title: title.trim(),
					description: description.trim(),
					grade: Number(grade),
					category: category || "",
					duration: Number(duration),
					maxAttempts: Number(maxAttempts) || 0,
					examType: "bank",
					questions: selectedQuestions,
					questionSolutions: normalizedSolutions,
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

	if (loading) {
		return <LoadingState message="Đang tải thông tin đề thi..." />;
	}

	const mcqRows = answerKey.filter((q) => q.type === "mcq");
	const tfRows = answerKey.filter((q) => q.type === "tf");
	const shortRows = answerKey.filter((q) => q.type === "short");
	const filteredBank = bankQuestions.filter((q) =>
		q.content?.toLowerCase().includes(bankSearch.toLowerCase()),
	);

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">
						{isEdit ? "Chỉnh sửa đề thi" : "Tạo đề thi mới"}
					</h1>
					<p className="tm-subtitle">
						{isEdit
							? "Cập nhật thông tin đề thi, đáp án và điểm số từng câu."
							: "Tải lên đề PDF kèm phiếu đáp án hoặc chọn câu hỏi từ ngân hàng."}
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
							<span className="tm-label">Khối lớp</span>
							<select
								className="tm-input"
								value={grade}
								onChange={(e) => {
									setGrade(Number(e.target.value));
									if (examType === "bank") setBankLoading(true);
								}}>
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
								onChange={(e) => setCategory(e.target.value)}>
								{EXAM_CATEGORY_OPTIONS.map((opt) => (
									<option key={opt.value} value={opt.value}>
										{opt.label}
									</option>
								))}
							</select>
						</label>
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
							<span className="tm-label">Số lượt làm tối đa (0 = không giới hạn)</span>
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
							<label className="tm-field" style={{ gridColumn: "span 2" }}>
								<span className="tm-label">Hình thức đề</span>
								<select
									className="tm-input"
									value={examType}
									onChange={(e) => {
										const nextType = e.target.value;
										setExamType(nextType);
										setBankLoading(nextType === "bank");
									}}>
									<option value="pdf">Đề file PDF + Bảng đáp án</option>
									<option value="bank">Chọn từ Ngân hàng câu hỏi</option>
								</select>
							</label>
						)}
					</div>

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

						{/* Cấu hình số lượng câu 3 phần */}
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
								<span className="tm-label">Số câu Trả lời ngắn (4 ô ký tự)</span>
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

						{/* Đặt nhanh điểm từng phần */}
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
									<span className="tm-label">Đặt nhanh điểm câu Trả lời ngắn</span>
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

						{/* PHẦN I: TRẮC NGHIỆM */}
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

						{/* PHẦN II: ĐÚNG / SAI */}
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
									<div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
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

						{/* PHẦN III: TRẢ LỜI NGẮN (4 Ô KÝ TỰ) */}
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
										Phần III. Câu hỏi Trả lời ngắn (4 ô ký tự — mỗi ô 1 ký tự: số, dấu trừ "-", dấu phẩy ",")
									</h3>
									<div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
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
												renumberSection("short", mcqRows.length + tfRows.length + 1)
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
								<p className="tm-meta" style={{ marginTop: 0, marginBottom: "0.6rem" }}>
									Ví dụ: Nếu đáp án là <strong>-2,5</strong> thì điền lần lượt 4 ô là{" "}
									<code>[-] [2] [,] [5]</code>. Nếu ít hơn 4 ký tự (VD: <strong>18</strong>), điền 2 ô đầu{" "}
									<code>[1] [8] [ ] [ ]</code>.
								</p>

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

												{/* 4 ô điền ký tự */}
												<div
													style={{
														display: "flex",
														gap: "0.3rem",
														alignItems: "center",
													}}>
													{[0, 1, 2, 3].map((boxIdx) => (
														<input
															key={boxIdx}
															ref={(el) => {
																shortInputRefs.current[`${item.id}-${boxIdx}`] = el;
															}}
															type="text"
															maxLength={1}
															aria-label={`Câu ${item.number} ô ${boxIdx + 1}`}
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
																color: "#0f172a",
															}}
														/>
													))}
												</div>

												{/* Điểm câu */}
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
								<p>Bật lời giải cho những câu cần giải thích sau khi học sinh nộp bài.</p>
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
					<section className="tm-sheet tm-stack">
						<div
							style={{
								display: "flex",
								justifyContent: "space-between",
								alignItems: "center",
							}}>
							<h2 className="tm-heading" style={{ margin: 0 }}>
								2. Chọn câu hỏi từ ngân hàng ({selectedQuestions.length} câu đã chọn)
							</h2>
							<input
								type="text"
								className="tm-input"
								style={{ maxWidth: "280px" }}
								placeholder="Tìm nội dung câu hỏi..."
								value={bankSearch}
								onChange={(e) => setBankSearch(e.target.value)}
							/>
						</div>

						<div
							style={{
								maxHeight: "420px",
								overflowY: "auto",
								display: "flex",
								flexDirection: "column",
								gap: "0.5rem",
							}}>
							{bankLoading ? (
								<LoadingState message="Đang tải câu hỏi..." />
							) : filteredBank.length === 0 ? (
								<p className="tm-state">Không có câu hỏi phù hợp.</p>
							) : (
								filteredBank.map((q) => {
									const checked = selectedQuestions.includes(q._id);
									return (
										<label
											key={q._id}
											style={{
												display: "flex",
												alignItems: "flex-start",
												gap: "0.65rem",
												padding: "0.65rem",
												border: checked ? "1px solid #164e3f" : "1px solid #e2e8f0",
												borderRadius: "8px",
												background: checked ? "#f0fdf4" : "#fff",
												cursor: "pointer",
											}}>
											<input
												type="checkbox"
												checked={checked}
												onChange={() => toggleBankQuestion(q._id)}
											/>
											<div style={{ flex: 1 }}>
												<MathText>{q.content}</MathText>
												<div className="tm-meta" style={{ marginTop: "0.25rem" }}>
													<span className="tm-tag">{q.topic}</span>
													<span>{DIFFICULTY_LABELS[q.difficulty]}</span>
												</div>
											</div>
										</label>
									);
								})
							)}
						</div>
						{selectedQuestions.length > 0 && (
							<div className="exam-solutions-list">
								<div className="exam-solutions-list__heading">
									<h3>Lời giải chi tiết theo câu</h3>
									<p>Bật lời giải cho câu đã chọn; lời giải có thể gồm công thức và ảnh.</p>
								</div>
								{selectedQuestions.map((questionId, index) => {
									const question = bankQuestions.find((item) => item._id === questionId);
									const solution = questionSolutions[questionId] || {
										showExplanation: Boolean(question?.explanation),
										explanation: question?.explanation || "",
										explanationImageUrl: "",
									};
									return (
										<QuestionSolutionEditor
											key={questionId}
											idPrefix={`bank-${questionId}`}
											questionNumber={index + 1}
											questionPreview={question?.content || ""}
											value={solution}
											onChange={(patch) => updateBankSolution(questionId, patch)}
										/>
									);
								})}
							</div>
						)}
					</section>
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
