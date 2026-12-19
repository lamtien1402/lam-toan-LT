import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import FieldError from "../../components/FieldError";
import MathFormulaInput from "../../components/MathFormulaInput";
import MathText from "../../components/MathText";
import Pager from "../../components/Pager";
import LoadingState from "../../components/LoadingState";
import { confirmDialog } from "../../services/dialogs";
import { useAuth } from "../../context/AuthContext";
import useDebounced from "../../hooks/useDebounced";
import useFieldErrors from "../../hooks/useFieldErrors";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import {
	canManage,
	DIFFICULTY_LABELS,
	DIFFICULTY_OPTIONS,
	GRADES,
	MCQ_OPTIONS,
	DEFAULT_PAGE_SIZE,
} from "../../constants";

const TF_LABELS = ["a", "b", "c", "d"];
const DEFAULT_MATCHING_LETTERS = ["A", "B", "C", "D", "E", "F"];

const EMPTY_OPTIONS = MCQ_OPTIONS.map((label) => ({ label, text: "" }));

const createEmptyStatements = () =>
	TF_LABELS.map((key) => ({ key, text: "", answer: "true" }));

const createEmptyShortChars = () => ["", "", "", ""];

const createEmptyMatching = () => ({
	leftItems: [
		{ key: "1", text: "" },
		{ key: "2", text: "" },
		{ key: "3", text: "" },
	],
	rightItems: [
		{ key: "A", text: "" },
		{ key: "B", text: "" },
		{ key: "C", text: "" },
		{ key: "D", text: "" },
	],
	pairs: { "1": "", "2": "", "3": "" },
});

const EMPTY_FORM = {
	type: "mcq", // "mcq" | "tf" | "short" | "matching"
	content: "",
	image: "", // URL hoặc data URL (base64)
	imageFile: null, // Chỉ giữ tham chiếu file để hiển thị tên khi xem trước
	explanation: "",
	topic: "",
	grade: 12,
	difficulty: "easy",
	options: EMPTY_OPTIONS,
	correctAnswer: "A",
	statements: createEmptyStatements(),
	shortAnswer: createEmptyShortChars(),
	matching: createEmptyMatching(),
};

const TYPE_LABELS = {
	mcq: "Trắc nghiệm",
	tf: "Đúng / Sai (4 ý)",
	short: "Trả lời ngắn (4 ô)",
	matching: "Ghép cột (VSAT)",
};

const getQuestionImage = (q) => q?.image || q?.imageUrl || q?.img || "";

const parseShortCharsFromQuestion = (q) => {
	if (Array.isArray(q?.shortAnswer)) {
		return Array.from({ length: 4 }, (_, i) =>
			String(q.shortAnswer[i] ?? "").slice(0, 1).toUpperCase(),
		);
	}
	const raw = String(q?.shortAnswer ?? q?.correctAnswer ?? "").toUpperCase();
	return Array.from({ length: 4 }, (_, i) => raw[i] ?? "");
};

const normalizeMatchingFromQuestion = (q) => {
	const base = createEmptyMatching();
	const leftItems =
		Array.isArray(q?.matching?.leftItems) && q.matching.leftItems.length > 0
			? q.matching.leftItems.map((item, idx) => ({
					key: String(item.key ?? idx + 1),
					text: item.text ?? "",
				}))
			: base.leftItems;

	const rightItems =
		Array.isArray(q?.matching?.rightItems) && q.matching.rightItems.length > 0
			? q.matching.rightItems.map((item, idx) => ({
					key: String(
						item.key ??
							DEFAULT_MATCHING_LETTERS[idx] ??
							String.fromCharCode(65 + idx),
					),
					text: item.text ?? "",
				}))
			: base.rightItems;

	const rawPairs = q?.matching?.pairs || {};
	const pairs = {};
	leftItems.forEach((item) => {
		pairs[item.key] = String(rawPairs[item.key] ?? "").toUpperCase();
	});

	return { leftItems, rightItems, pairs };
};

const QuestionManager = () => {
	const { user } = useAuth();
	const [questions, setQuestions] = useState([]);
	const [loading, setLoading] = useState(true);
	const [total, setTotal] = useState(0);
	const [totalPages, setTotalPages] = useState(1);
	const [topics, setTopics] = useState([]);
	const [formData, setFormData] = useState(EMPTY_FORM);
	const [editingId, setEditingId] = useState(null);
	const [page, setPage] = useState(1);
	const [filters, setFilters] = useState({
		search: "",
		type: "",
		grade: "",
		difficulty: "",
		topic: "",
	});
	const appliedFilters = useDebounced(filters);
	const { errors, setErrors, showErrors, clearError, clearOnChange, fieldProps } =
		useFieldErrors();

	const changeFilter = (key, value) => {
		setFilters((prev) => ({ ...prev, [key]: value }));
		setPage(1);
	};

	const fetchQuestions = useCallback(async () => {
		setLoading(true);
		try {
			const params = new URLSearchParams({
				...appliedFilters,
				page,
				limit: DEFAULT_PAGE_SIZE,
			});
			const { data } = await axiosClient.get(`/questions?${params}`);
			if (data.questions.length === 0 && page > 1) {
				setPage(page - 1);
				return;
			}
			setQuestions(data.questions);
			setTotal(data.total);
			setTotalPages(data.totalPages || 1);
		} catch (error) {
			toast.error(getErrorMessage(error, "Lỗi tải câu hỏi"));
		} finally {
			setLoading(false);
		}
	}, [appliedFilters, page]);

	useEffect(() => {
		fetchQuestions();
	}, [fetchQuestions]);

	useEffect(() => {
		axiosClient
			.get("/questions/topics")
			.then(({ data }) => setTopics(data))
			.catch(console.error);
	}, []);

	const handleTypeChange = (nextType) => {
		setErrors({});
		setFormData((previous) => ({
			...previous,
			type: nextType,
			options:
				previous.options?.length === 4
					? previous.options
					: EMPTY_OPTIONS.map((o) => ({ ...o })),
			statements:
				previous.statements?.length === 4
					? previous.statements
					: createEmptyStatements(),
			shortAnswer:
				previous.shortAnswer?.length === 4
					? previous.shortAnswer
					: createEmptyShortChars(),
			matching: previous.matching?.leftItems?.length
				? previous.matching
				: createEmptyMatching(),
		}));
	};

	// --- MCQ ---
	const handleOptionChange = (index, value) => {
		setFormData((previous) => ({
			...previous,
			options: previous.options.map((option, i) =>
				i === index ? { ...option, text: value } : option,
			),
		}));
	};

	// --- Đúng / Sai 4 ý ---
	const handleStatementTextChange = (index, value) => {
		setFormData((previous) => ({
			...previous,
			statements: previous.statements.map((stmt, i) =>
				i === index ? { ...stmt, text: value } : stmt,
			),
		}));
	};

	const handleStatementAnswerChange = (index, answer) => {
		setFormData((previous) => ({
			...previous,
			statements: previous.statements.map((stmt, i) =>
				i === index ? { ...stmt, answer } : stmt,
			),
		}));
	};

	// --- Trả lời ngắn 4 ô ký tự ---
	const handleShortCharChange = (index, rawValue) => {
		const normalized = String(rawValue ?? "")
			.replace(/\s+/g, "")
			.toUpperCase();
		const ch = normalized.slice(-1);

		setFormData((previous) => {
			const next = [...previous.shortAnswer];
			next[index] = ch;
			return { ...previous, shortAnswer: next };
		});
		clearError("shortAnswer");

		if (ch && index < 3) {
			const nextInput = document.getElementById(`short-char-${index + 1}`);
			nextInput?.focus();
		}
	};

	const handleShortPaste = (e) => {
		const pasted = e.clipboardData
			?.getData("text")
			?.replace(/\s+/g, "")
			.toUpperCase();
		if (!pasted) return;
		e.preventDefault();
		const next = Array.from({ length: 4 }, (_, i) => pasted[i] ?? "");
		setFormData((previous) => ({ ...previous, shortAnswer: next }));
		clearError("shortAnswer");
	};

	// --- Ghép cột VSAT ---
	const handleAddLeftItem = () => {
		setFormData((previous) => {
			const nextKey = String(previous.matching.leftItems.length + 1);
			return {
				...previous,
				matching: {
					...previous.matching,
					leftItems: [...previous.matching.leftItems, { key: nextKey, text: "" }],
					pairs: { ...previous.matching.pairs, [nextKey]: "" },
				},
			};
		});
	};

	const handleRemoveLeftItem = (index) => {
		setFormData((previous) => {
			if (previous.matching.leftItems.length <= 2) return previous;
			const filtered = previous.matching.leftItems
				.filter((_, i) => i !== index)
				.map((item, idx) => ({ ...item, key: String(idx + 1) }));
			const nextPairs = {};
			filtered.forEach((item, idx) => {
				const oldKey = String(idx < index ? idx + 1 : idx + 2);
				nextPairs[item.key] = previous.matching.pairs[oldKey] || "";
			});
			return {
				...previous,
				matching: {
					...previous.matching,
					leftItems: filtered,
					pairs: nextPairs,
				},
			};
		});
	};

	const handleAddRightItem = () => {
		setFormData((previous) => {
			const idx = previous.matching.rightItems.length;
			const nextKey =
				DEFAULT_MATCHING_LETTERS[idx] || String.fromCharCode(65 + idx);
			return {
				...previous,
				matching: {
					...previous.matching,
					rightItems: [
						...previous.matching.rightItems,
						{ key: nextKey, text: "" },
					],
				},
			};
		});
	};

	const handleRemoveRightItem = (index) => {
		setFormData((previous) => {
			if (previous.matching.rightItems.length <= 2) return previous;
			const removedKey = previous.matching.rightItems[index]?.key;
			const nextRight = previous.matching.rightItems
				.filter((_, i) => i !== index)
				.map((item, idx) => ({
					...item,
					key:
						DEFAULT_MATCHING_LETTERS[idx] || String.fromCharCode(65 + idx),
				}));
			const validKeys = new Set(nextRight.map((r) => r.key));
			const nextPairs = {};
			Object.entries(previous.matching.pairs || {}).forEach(([k, v]) => {
				nextPairs[k] = v === removedKey || !validKeys.has(v) ? "" : v;
			});
			return {
				...previous,
				matching: {
					...previous.matching,
					rightItems: nextRight,
					pairs: nextPairs,
				},
			};
		});
	};

	const handleMatchingPairChange = (leftKey, rightLetter) => {
		setFormData((previous) => ({
			...previous,
			matching: {
				...previous.matching,
				pairs: {
					...previous.matching.pairs,
					[leftKey]: rightLetter,
				},
			},
		}));
		clearError("matching");
	};

	// --- Ảnh ---
	const applyImageFile = (file) => {
		if (!file) return;
		if (!file.type.startsWith("image/")) {
			toast.error("Vui lòng chọn hoặc dán tệp hình ảnh hợp lệ");
			return;
		}

		const reader = new FileReader();
		reader.onload = () => {
			setFormData((previous) => ({
				...previous,
				image: typeof reader.result === "string" ? reader.result : "",
				imageFile: file,
			}));
			clearError("image");
		};
		reader.readAsDataURL(file);
	};

	const handleImageFileChange = (e) => {
		const file = e.target.files?.[0];
		applyImageFile(file);
	};

	const handleImagePaste = (e) => {
		const items = e.clipboardData?.items;
		if (!items) return;

		for (const item of items) {
			if (item.type && item.type.startsWith("image/")) {
				const file = item.getAsFile();
				if (file) {
					e.preventDefault();
					applyImageFile(file);
					toast.info("Đã dán hình kèm theo");
					break;
				}
			}
		}
	};

	const handleRemoveImage = () => {
		setFormData((previous) => ({
			...previous,
			image: "",
			imageFile: null,
		}));
		const fileInput = document.getElementById("question-image-file");
		if (fileInput) fileInput.value = "";
	};

	const resetForm = () => {
		setErrors({});
		setEditingId(null);
		setFormData((previous) => ({
			...EMPTY_FORM,
			type: previous.type,
			topic: previous.topic ?? "",
			grade: previous.grade,
			difficulty: previous.difficulty,
			options: EMPTY_OPTIONS.map((opt) => ({ ...opt })),
			statements: createEmptyStatements(),
			shortAnswer: createEmptyShortChars(),
			matching: createEmptyMatching(),
		}));
		const fileInput = document.getElementById("question-image-file");
		if (fileInput) fileInput.value = "";
	};

	const startEdit = (question) => {
		setErrors({});
		setEditingId(question._id);
		const qType = question.type || "mcq";
		setFormData({
			type: qType,
			content: question.content ?? "",
			image: getQuestionImage(question),
			imageFile: null,
			explanation: question.explanation ?? "",
			topic: question.topic ?? "",
			grade: Number(question.grade) || 12,
			difficulty: question.difficulty ?? "easy",
			options:
				Array.isArray(question.options) && question.options.length > 0
					? question.options.map(({ label, text }) => ({ label, text }))
					: EMPTY_OPTIONS.map((opt) => ({ ...opt })),
			correctAnswer: question.correctAnswer ?? "A",
			statements:
				Array.isArray(question.statements) && question.statements.length === 4
					? question.statements.map((s, idx) => ({
							key: s.key || TF_LABELS[idx],
							text: s.text ?? "",
							answer: s.answer === "false" || s.answer === false ? "false" : "true",
						}))
					: createEmptyStatements(),
			shortAnswer: parseShortCharsFromQuestion(question),
			matching: normalizeMatchingFromQuestion(question),
		});
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const buildPayload = () => {
		const base = {
			type: formData.type,
			content: (formData.content || "").trim(),
			image: (formData.image || "").trim(),
			explanation: (formData.explanation || "").trim(),
			topic: (formData.topic || "").trim(),
			grade: Number(formData.grade),
			difficulty: formData.difficulty,
		};

		if (formData.type === "tf") {
			return {
				...base,
				statements: formData.statements.map((s) => ({
					key: s.key,
					text: (s.text || "").trim(),
					answer: s.answer,
				})),
			};
		}

		if (formData.type === "short") {
			const shortString = formData.shortAnswer
				.map((ch) => String(ch || "").trim().toUpperCase())
				.join("");
			return {
				...base,
				shortAnswer: shortString,
			};
		}

		if (formData.type === "matching") {
			const leftItems = formData.matching.leftItems.map((item) => ({
				key: item.key,
				text: (item.text || "").trim(),
			}));
			const rightItems = formData.matching.rightItems.map((item) => ({
				key: item.key,
				text: (item.text || "").trim(),
			}));
			const pairs = {};
			leftItems.forEach((item) => {
				pairs[item.key] = String(formData.matching.pairs[item.key] || "").toUpperCase();
			});
			return {
				...base,
				matching: { leftItems, rightItems, pairs },
			};
		}

		return {
			...base,
			options: formData.options.map((opt) => ({
				label: opt.label,
				text: (opt.text || "").trim(),
			})),
			correctAnswer: formData.correctAnswer,
		};
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		setErrors({});
		try {
			const payload = buildPayload();

			if (editingId) {
				await axiosClient.put(`/questions/${editingId}`, payload);
			} else {
				await axiosClient.post("/questions", payload);
			}

			toast.success(editingId ? "Đã cập nhật câu hỏi" : "Thêm câu hỏi thành công");
			resetForm();
			if (!editingId && page !== 1) {
				setPage(1);
			} else {
				fetchQuestions();
			}
		} catch (error) {
			if (!showErrors(error))
				toast.error(getErrorMessage(error, "Không thể lưu câu hỏi"));
		}
	};

	const handleDelete = async (id) => {
		if (
			!(await confirmDialog({
				title: "Xóa câu hỏi?",
				text: "Câu hỏi này sẽ bị xóa khỏi ngân hàng.",
				confirmText: "Xóa câu hỏi",
				danger: true,
			}))
		)
			return;
		try {
			await axiosClient.delete(`/questions/${id}`);
			toast.success("Đã xóa");
			if (editingId === id) resetForm();
			fetchQuestions();
		} catch (error) {
			toast.error(getErrorMessage(error, "Lỗi khi xóa"));
		}
	};

	const matchingLetterOptions = formData.matching.rightItems.map((r) => r.key);

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<h1 className="tm-title">Ngân hàng câu hỏi</h1>
			</header>

			<div className="tm-split">
				<form
					onSubmit={handleSubmit}
					onChange={clearOnChange}
					className="tm-sheet tm-form tm-split__side">
					<h2 className="tm-heading">
						{editingId ? "Sửa câu hỏi" : "Thêm câu hỏi mới"}
					</h2>

					<div className="tm-field">
						<label
							htmlFor="question-type"
							className="tm-label">
							Dạng câu hỏi
						</label>
						<select
							id="question-type"
							className="tm-input"
							value={formData.type}
							onChange={(e) => handleTypeChange(e.target.value)}>
							<option value="mcq">Trắc nghiệm 1 đáp án (A/B/C/D)</option>
							<option value="tf">Đúng / Sai (4 ý a, b, c, d)</option>
							<option value="short">Trả lời ngắn (4 ô ký tự)</option>
							<option value="matching">Ghép cột (VSAT)</option>
						</select>
					</div>

					<div className="tm-field">
						<label
							htmlFor="question-content"
							className="tm-label">
							Nội dung
						</label>
						<MathFormulaInput
							as="textarea"
							id="question-content"
							{...fieldProps("content")}
							required
							rows={6}
							placeholder="Nhập câu hỏi; chọn Chèn công thức để thêm biểu thức toán."
							className="tm-input tm-math-textarea tm-math-textarea--question"
							containerClassName="tm-math-input tm-math-input--editor"
							value={formData.content}
							onValueChange={(value) =>
								setFormData((previous) => ({ ...previous, content: value }))
							}
							onFormulaInsert={() => clearError("content")}
						/>
						<FieldError message={errors.content} />
						{formData.content && (
							<div className="tm-preview tm-preview--editor">
								<span className="tm-preview__label">Xem trước nội dung</span>
								<MathText>{formData.content}</MathText>
							</div>
						)}
					</div>

					{/* Ô Hình kèm theo: hỗ trợ chọn file + copy dán (Ctrl+V) + link ảnh */}
					<div
						className="tm-field"
						onPaste={handleImagePaste}>
						<label
							htmlFor="question-image-paste"
							className="tm-label">
							Hình kèm theo (không bắt buộc)
						</label>

						<div className="tm-paste-box">
							<input
								id="question-image-paste"
								{...fieldProps("image")}
								type="text"
								placeholder="Click vào đây rồi nhấn Ctrl+V để dán ảnh, hoặc dán link ảnh..."
								className="tm-input"
								value={formData.image.startsWith("data:") ? "" : formData.image}
								onChange={(e) =>
									setFormData((previous) => ({
										...previous,
										image: e.target.value,
										imageFile: null,
									}))
								}
							/>
							<div className="tm-file-row">
								<input
									id="question-image-file"
									type="file"
									accept="image/*"
									className="tm-input"
									onChange={handleImageFileChange}
								/>
								{formData.image && (
									<button
										type="button"
										className="tm-btn tm-btn--ghost"
										onClick={handleRemoveImage}>
										Gỡ hình
									</button>
								)}
							</div>
						</div>

						<FieldError message={errors.image} />

						{formData.image && (
							<div className="tm-preview tm-preview--editor">
								<span className="tm-preview__label">
									Xem trước hình kèm theo
									{formData.imageFile ? ` (${formData.imageFile.name})` : ""}
								</span>
								<img
									src={formData.image}
									alt="Hình kèm theo câu hỏi"
									className="tm-q__image-preview"
								/>
							</div>
						)}
					</div>

					<div className="tm-form__pair">
						<div className="tm-field">
							<label
								htmlFor="question-topic"
								className="tm-label">
								Chuyên đề (không bắt buộc)
							</label>
							<input
								id="question-topic"
								{...fieldProps("topic")}
								type="text"
								list="question-topics"
								placeholder="Chuyên đề (không bắt buộc)"
								className="tm-input"
								value={formData.topic}
								onChange={(e) =>
									setFormData({ ...formData, topic: e.target.value })
								}
							/>
							<datalist id="question-topics">
								{topics.map((topic) => (
									<option
										key={topic}
										value={topic}
									/>
								))}
							</datalist>
							<FieldError message={errors.topic} />
						</div>
						<div className="tm-field">
							<label
								htmlFor="question-grade"
								className="tm-label">
								Lớp
							</label>
							<select
								id="question-grade"
								className="tm-input"
								value={formData.grade}
								onChange={(e) =>
									setFormData({ ...formData, grade: Number(e.target.value) })
								}>
								{GRADES.map((g) => (
									<option
										key={g}
										value={g}>
										Lớp {g}
									</option>
								))}
							</select>
						</div>
					</div>

					{/* DẠNG 0: TRẮC NGHIỆM MCQ */}
					{formData.type === "mcq" && (
						<>
							<div className="tm-optionfields">
								{formData.options.map((opt, index) => (
									<div
										key={opt.label}
										className="tm-field">
										<div className="tm-optionfield">
											<span
												className="tm-bubble"
												aria-hidden="true">
												{opt.label}
											</span>
											<MathFormulaInput
												as="textarea"
												{...fieldProps(`options[${index}].text`)}
												required
												rows={2}
												aria-label={`Đáp án ${opt.label}`}
												className="tm-input"
												value={opt.text}
												onValueChange={(value) =>
													handleOptionChange(index, value)
												}
												onFormulaInsert={() =>
													clearError(`options[${index}].text`)
												}
											/>
										</div>
										<FieldError message={errors[`options[${index}].text`]} />
										{opt.text && (
											<div className="tm-preview">
												<MathText>{opt.text}</MathText>
											</div>
										)}
									</div>
								))}
							</div>

							<div className="tm-field">
								<label
									htmlFor="question-answer"
									className="tm-label">
									Đáp án đúng
								</label>
								<select
									id="question-answer"
									className="tm-input"
									value={formData.correctAnswer}
									onChange={(e) =>
										setFormData({
											...formData,
											correctAnswer: e.target.value,
										})
									}>
									{MCQ_OPTIONS.map((label) => (
										<option
											key={label}
											value={label}>
											{label}
										</option>
									))}
								</select>
							</div>
						</>
					)}

					{/* DẠNG 1: ĐÚNG / SAI 4 Ý (a, b, c, d) */}
					{formData.type === "tf" && (
						<div className="tm-stack">
							<span className="tm-label">
								Các mệnh đề Đúng / Sai (4 ý a, b, c, d)
							</span>
							{formData.statements.map((stmt, index) => (
								<div
									key={stmt.key}
									style={{
										padding: "0.65rem",
										border: "1px solid #d7e3dc",
										borderRadius: "8px",
										background: "#f8fafc",
									}}>
									<div
										style={{
											display: "flex",
											alignItems: "center",
											gap: "0.5rem",
											marginBottom: "0.45rem",
										}}>
										<span className="tm-bubble" aria-hidden="true">
											{stmt.key}
										</span>
										<div style={{ flex: 1 }}>
											<MathFormulaInput
												as="textarea"
												required
												rows={2}
												aria-label={`Nội dung ý ${stmt.key}`}
												placeholder={`Nội dung ý ${stmt.key})`}
												className="tm-input"
												value={stmt.text}
												onValueChange={(value) =>
													handleStatementTextChange(index, value)
												}
											/>
										</div>
									</div>
									<div
										style={{
											display: "flex",
											gap: "0.4rem",
											justifyContent: "flex-end",
										}}>
										<button
											type="button"
											onClick={() => handleStatementAnswerChange(index, "true")}
											className={`tm-btn ${
												stmt.answer === "true"
													? "tm-btn--primary"
													: "tm-btn--ghost"
											}`}>
											Đúng
										</button>
										<button
											type="button"
											onClick={() => handleStatementAnswerChange(index, "false")}
											className={`tm-btn ${
												stmt.answer === "false"
													? "tm-btn--primary"
													: "tm-btn--ghost"
											}`}>
											Sai
										</button>
									</div>
									{stmt.text && (
										<div className="tm-preview" style={{ marginTop: "0.4rem" }}>
											<MathText>{stmt.text}</MathText>
										</div>
									)}
								</div>
							))}
						</div>
					)}

					{/* DẠNG 2: TRẢ LỜI NGẮN 4 Ô KÝ TỰ */}
					{formData.type === "short" && (
						<div className="tm-field">
							<label className="tm-label">
								Đáp án chuẩn (4 ô ký tự — hỗ trợ dán Ctrl+V)
							</label>
							<div
								onPaste={handleShortPaste}
								style={{ display: "flex", gap: "0.5rem" }}>
								{formData.shortAnswer.map((ch, idx) => (
									<input
										key={idx}
										id={`short-char-${idx}`}
										type="text"
										maxLength={1}
										required
										value={ch}
										aria-label={`Ô ký tự ${idx + 1}`}
										onChange={(e) => handleShortCharChange(idx, e.target.value)}
										style={{
											width: "48px",
											height: "48px",
											textAlign: "center",
											fontSize: "1.15rem",
											fontWeight: 700,
											textTransform: "uppercase",
											borderRadius: "8px",
											border: "1.5px solid #94a3b8",
											background: "#ffffff",
										}}
									/>
								))}
							</div>
							<FieldError message={errors.shortAnswer} />
						</div>
					)}

					{/* DẠNG 3: GHÉP CỘT VSAT */}
					{formData.type === "matching" && (
						<div className="tm-stack">
							<div
								style={{
									display: "grid",
									gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
									gap: "0.75rem",
								}}>
								<div className="tm-stack">
									<div
										style={{
											display: "flex",
											justifyContent: "space-between",
											alignItems: "center",
										}}>
										<strong>Cột 1 (Số)</strong>
										<button
											type="button"
											className="tm-btn tm-btn--ghost"
											onClick={handleAddLeftItem}>
											+ Thêm số
										</button>
									</div>
									{formData.matching.leftItems.map((item, idx) => (
										<div
											key={item.key}
											style={{
												display: "flex",
												gap: "0.35rem",
												alignItems: "center",
											}}>
											<strong>{item.key}.</strong>
											<input
												type="text"
												required
												className="tm-input"
												value={item.text}
												placeholder={`Nội dung ${item.key}`}
												onChange={(e) => {
													const val = e.target.value;
													setFormData((prev) => ({
														...prev,
														matching: {
															...prev.matching,
															leftItems: prev.matching.leftItems.map((r, i) =>
																i === idx ? { ...r, text: val } : r,
															),
														},
													}));
												}}
											/>
											{formData.matching.leftItems.length > 2 && (
												<button
													type="button"
													className="tm-btn tm-btn--ghost"
													onClick={() => handleRemoveLeftItem(idx)}
													aria-label={`Xóa dòng số ${item.key}`}>
													✕
												</button>
											)}
										</div>
									))}
								</div>

								<div className="tm-stack">
									<div
										style={{
											display: "flex",
											justifyContent: "space-between",
											alignItems: "center",
										}}>
										<strong>Cột 2 (Chữ)</strong>
										<button
											type="button"
											className="tm-btn tm-btn--ghost"
											onClick={handleAddRightItem}>
											+ Thêm chữ
										</button>
									</div>
									{formData.matching.rightItems.map((item, idx) => (
										<div
											key={item.key}
											style={{
												display: "flex",
												gap: "0.35rem",
												alignItems: "center",
											}}>
											<strong>{item.key}.</strong>
											<input
												type="text"
												required
												className="tm-input"
												value={item.text}
												placeholder={`Nội dung ${item.key}`}
												onChange={(e) => {
													const val = e.target.value;
													setFormData((prev) => ({
														...prev,
														matching: {
															...prev.matching,
															rightItems: prev.matching.rightItems.map((r, i) =>
																i === idx ? { ...r, text: val } : r,
															),
														},
													}));
												}}
											/>
											{formData.matching.rightItems.length > 2 && (
												<button
													type="button"
													className="tm-btn tm-btn--ghost"
													onClick={() => handleRemoveRightItem(idx)}
													aria-label={`Xóa dòng chữ ${item.key}`}>
													✕
												</button>
											)}
										</div>
									))}
								</div>
							</div>

							{/* Đáp án ghép: luôn cố định cột số bên trái, kế bên là dropdown chỉ chứa chữ cái */}
							<div>
								<span className="tm-label" style={{ display: "block", marginBottom: "0.4rem" }}>
									Đáp án ghép cột (cố định cột số — chọn chữ cái tương ứng)
								</span>
								<div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
									{formData.matching.leftItems.map((left) => (
										<div
											key={left.key}
											style={{
												display: "inline-flex",
												alignItems: "center",
												gap: "0.35rem",
												padding: "0.35rem 0.55rem",
												border: "1px solid #cbd5e1",
												borderRadius: "8px",
												background: "#f8fafc",
											}}>
											<strong style={{ minWidth: "18px", textAlign: "center" }}>
												{left.key}
											</strong>
											<select
												aria-label={`Đáp án ghép cho ${left.key}`}
												value={formData.matching.pairs[left.key] || ""}
												onChange={(e) =>
													handleMatchingPairChange(left.key, e.target.value)
												}
												style={{
													minWidth: "60px",
													padding: "0.25rem 0.35rem",
													borderRadius: "6px",
													border: "1px solid #94a3b8",
													fontWeight: 700,
												}}>
												<option value="">--</option>
												{matchingLetterOptions.map((letter) => (
													<option key={letter} value={letter}>
														{letter}
													</option>
												))}
											</select>
										</div>
									))}
								</div>
								<FieldError message={errors.matching} />
							</div>
						</div>
					)}

					<div className="tm-field">
						<label
							htmlFor="question-difficulty"
							className="tm-label">
							Độ khó
						</label>
						<select
							id="question-difficulty"
							className="tm-input"
							value={formData.difficulty}
							onChange={(e) =>
								setFormData({
									...formData,
									difficulty: e.target.value,
								})
							}>
							{DIFFICULTY_OPTIONS.map(({ value, label }) => (
								<option
									key={value}
									value={value}>
									{label}
								</option>
							))}
						</select>
					</div>

					<div className="tm-field">
						<label
							htmlFor="question-explanation"
							className="tm-label">
							Lời giải (không bắt buộc)
						</label>
						<MathFormulaInput
							as="textarea"
							id="question-explanation"
							name="explanation"
							rows={5}
							placeholder="Học sinh sẽ thấy lời giải sau khi nộp bài"
							className="tm-input tm-math-textarea tm-math-textarea--explanation"
							containerClassName="tm-math-input tm-math-input--editor"
							value={formData.explanation}
							onValueChange={(value) =>
								setFormData((previous) => ({
									...previous,
									explanation: value,
								}))
							}
							onFormulaInsert={() => clearError("explanation")}
						/>
						{formData.explanation && (
							<div className="tm-preview tm-preview--editor">
								<span className="tm-preview__label">Xem trước lời giải</span>
								<MathText>{formData.explanation}</MathText>
							</div>
						)}
					</div>

					<button
						type="submit"
						className="tm-btn tm-btn--primary tm-btn--block">
						{editingId ? "Lưu thay đổi" : "Thêm vào ngân hàng"}
					</button>
					{editingId && (
						<button
							type="button"
							className="tm-btn tm-btn--ghost tm-btn--block"
							onClick={resetForm}>
							Hủy sửa
						</button>
					)}
				</form>

				<section className="tm-stack">
					<h2 className="tm-heading">Danh sách câu hỏi ({total})</h2>

					<div className="tm-filters tm-filters--four">
						<input
							type="text"
							aria-label="Tìm theo nội dung"
							placeholder="Tìm nội dung..."
							className="tm-input"
							value={filters.search}
							onChange={(e) => changeFilter("search", e.target.value)}
						/>
						<select
							aria-label="Lọc theo dạng câu hỏi"
							className="tm-input"
							value={filters.type}
							onChange={(e) => changeFilter("type", e.target.value)}>
							<option value="">Dạng (Tất cả)</option>
							<option value="mcq">Trắc nghiệm</option>
							<option value="tf">Đúng / Sai (4 ý)</option>
							<option value="short">Trả lời ngắn (4 ô)</option>
							<option value="matching">Ghép cột (VSAT)</option>
						</select>
						<select
							aria-label="Lọc theo khối lớp"
							className="tm-input"
							value={filters.grade}
							onChange={(e) => changeFilter("grade", e.target.value)}>
							<option value="">Khối lớp (Tất cả)</option>
							{GRADES.map((g) => (
								<option
									key={g}
									value={g}>
									Lớp {g}
								</option>
							))}
						</select>
						<select
							aria-label="Lọc theo độ khó"
							className="tm-input"
							value={filters.difficulty}
							onChange={(e) => changeFilter("difficulty", e.target.value)}>
							<option value="">Độ khó (Tất cả)</option>
							{DIFFICULTY_OPTIONS.map(({ value, label }) => (
								<option
									key={value}
									value={value}>
									{label}
								</option>
							))}
						</select>
						<input
							type="text"
							list="question-topics"
							aria-label="Lọc theo chủ đề"
							placeholder="Chủ đề..."
							className="tm-input"
							value={filters.topic}
							onChange={(e) => changeFilter("topic", e.target.value)}
						/>
					</div>

					{loading ? (
						<LoadingState message="Đang tải danh sách câu hỏi..." />
					) : (
						questions.map((q) => {
							const attachedImage = getQuestionImage(q);
							const qType = q.type || "mcq";
							const shortChars = parseShortCharsFromQuestion(q);
							const matchingData = normalizeMatchingFromQuestion(q);

							return (
								<article
									key={q._id}
									className="tm-q">
									<div className="tm-q__head">
										<div className="tm-q__content">
											<MathText>{q.content}</MathText>
										</div>
										{canManage(user, q.createdBy) && (
											<div className="tm-actions">
												<button
													type="button"
													onClick={() => startEdit(q)}
													className="tm-action">
													Sửa
												</button>
												<button
													type="button"
													onClick={() => handleDelete(q._id)}
													className="tm-danger">
													Xóa
												</button>
											</div>
										)}
									</div>

									{qType === "mcq" && Array.isArray(q.options) && (
										<div className="tm-answers">
											{q.options.map((opt) => (
												<div
													key={opt.label}
													className={
														q.correctAnswer === opt.label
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
									)}

									{qType === "tf" && Array.isArray(q.statements) && (
										<div className="tm-stack" style={{ marginTop: "0.5rem" }}>
											{q.statements.map((stmt) => (
												<div
													key={stmt.key}
													className="tm-answer tm-answer--correct"
													style={{ justifyContent: "space-between" }}>
													<span>
														<strong>{stmt.key})</strong>{" "}
														<MathText>{stmt.text}</MathText>
													</span>
													<strong>
														{stmt.answer === "false" || stmt.answer === false
															? "Sai"
															: "Đúng"}
													</strong>
												</div>
											))}
										</div>
									)}

									{qType === "short" && (
										<div
											style={{
												display: "flex",
												alignItems: "center",
												gap: "0.4rem",
												marginTop: "0.5rem",
											}}>
											<span className="tm-meta">Đáp án:</span>
											{shortChars.map((ch, idx) => (
												<span
													key={idx}
													className="tm-bubble"
													style={{ borderRadius: "6px" }}>
													{ch || "-"}
												</span>
											))}
										</div>
									)}

									{qType === "matching" && (
										<div className="tm-stack" style={{ marginTop: "0.5rem" }}>
											<div
												style={{
													display: "grid",
													gridTemplateColumns: "1fr 1fr",
													gap: "0.6rem",
												}}>
												<div>
													{matchingData.leftItems.map((l) => (
														<div key={l.key} className="tm-meta">
															<strong>{l.key}.</strong>{" "}
															<MathText>{l.text}</MathText>
														</div>
													))}
												</div>
												<div>
													{matchingData.rightItems.map((r) => (
														<div key={r.key} className="tm-meta">
															<strong>{r.key}.</strong>{" "}
															<MathText>{r.text}</MathText>
														</div>
													))}
												</div>
											</div>
											<div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
												{matchingData.leftItems.map((l) => (
													<span key={l.key} className="tm-tag">
														{l.key} → {matchingData.pairs[l.key] || "?"}
													</span>
												))}
											</div>
										</div>
									)}

									{attachedImage && (
										<div
											className="tm-q__attached-image"
											style={{
												marginTop: "0.75rem",
												padding: "0.65rem 0.8rem",
												border: "1px solid #d7e3dc",
												borderRadius: "8px",
												background: "#f8fafc",
											}}>
											<div
												style={{
													fontSize: "0.82rem",
													fontWeight: 700,
													color: "#164e3f",
													marginBottom: "0.45rem",
												}}>
												Hình ảnh kèm theo
											</div>
											<img
												src={attachedImage}
												alt="Hình ảnh kèm theo câu hỏi"
												className="tm-q__image"
												style={{
													display: "block",
													maxWidth: "100%",
													maxHeight: "320px",
													objectFit: "contain",
													borderRadius: "6px",
													background: "#ffffff",
												}}
											/>
										</div>
									)}

									<div className="tm-meta">
										<span className="tm-tag">{TYPE_LABELS[qType] ?? qType}</span>
										<span className="tm-tag">Lớp {q.grade}</span>
										{q.topic && <span className="tm-tag">{q.topic}</span>}
										<span className={`tm-level tm-level--${q.difficulty}`}>
											{DIFFICULTY_LABELS[q.difficulty] ?? q.difficulty}
										</span>
									</div>
								</article>
							);
						})
					)}
					{!loading && questions.length === 0 && (
						<p className="tm-state">Không có câu hỏi phù hợp.</p>
					)}
					<Pager
						page={page}
						totalPages={totalPages}
						onChange={setPage}
						label="Phân trang câu hỏi"
					/>
				</section>
			</div>
		</div>
	);
};

export default QuestionManager;