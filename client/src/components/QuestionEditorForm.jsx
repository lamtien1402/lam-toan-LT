import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import FieldError from "./FieldError";
import MathFormulaInput from "./MathFormulaInput";
import MathText from "./MathText";
import useFieldErrors from "../hooks/useFieldErrors";
import { getErrorMessage } from "../services/apiError";
import axiosClient from "../services/axiosClient";
import {
	extractImageFromClipboard,
	prepareClipboardImage,
} from "../utils/clipboardImage";
import {
	DIFFICULTY_OPTIONS,
	GRADES,
	MCQ_OPTIONS,
} from "../constants";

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

export const EMPTY_QUESTION_FORM = {
	type: "mcq",
	content: "",
	image: "",
	imageFile: null,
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

export const buildQuestionPayload = (formData) => {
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
		return { ...base, shortAnswer: shortString };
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
			pairs[item.key] = String(
				formData.matching.pairs[item.key] || "",
			).toUpperCase();
		});
		return { ...base, matching: { leftItems, rightItems, pairs } };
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

const questionToFormData = (question, defaults = {}) => {
	if (!question) {
		return {
			...EMPTY_QUESTION_FORM,
			grade: Number(defaults.grade) || 12,
			options: EMPTY_OPTIONS.map((o) => ({ ...o })),
			statements: createEmptyStatements(),
			shortAnswer: createEmptyShortChars(),
			matching: createEmptyMatching(),
		};
	}
	const qType = question.type || "mcq";
	return {
		type: qType,
		content: question.content ?? "",
		image: getQuestionImage(question),
		imageFile: null,
		explanation: question.explanation ?? "",
		topic: question.topic ?? "",
		grade: Number(question.grade) || Number(defaults.grade) || 12,
		difficulty: question.difficulty ?? "easy",
		options:
			Array.isArray(question.options) && question.options.length > 0
				? question.options.map(({ label, text }) => ({ label, text }))
				: EMPTY_OPTIONS.map((o) => ({ ...o })),
		correctAnswer: question.correctAnswer ?? "A",
		statements:
			Array.isArray(question.statements) && question.statements.length === 4
				? question.statements.map((s, idx) => ({
						key: s.key || TF_LABELS[idx],
						text: s.text ?? "",
						answer:
							s.answer === "false" || s.answer === false ? "false" : "true",
					}))
				: createEmptyStatements(),
		shortAnswer: parseShortCharsFromQuestion(question),
		matching: normalizeMatchingFromQuestion(question),
	};
};

const QuestionEditorForm = ({
	idPrefix = "q",
	initialQuestion = null,
	defaultGrade = 12,
	submitLabel = "Lưu câu hỏi",
	submitting = false,
	showCancel = false,
	onCancel,
	onSubmit,
	renderExtraFooter,
}) => {
	const [topics, setTopics] = useState([]);
	const [formData, setFormData] = useState(() =>
		questionToFormData(initialQuestion, { grade: defaultGrade }),
	);
	const { errors, setErrors, showErrors, clearError, clearOnChange, fieldProps } =
		useFieldErrors();

	useEffect(() => {
		setErrors({});
		setFormData(questionToFormData(initialQuestion, { grade: defaultGrade }));
	}, [initialQuestion, defaultGrade, setErrors]);

	useEffect(() => {
		axiosClient
			.get("/questions/topics")
			.then(({ data }) => setTopics(Array.isArray(data) ? data : []))
			.catch(() => {});
	}, []);

	const handleTypeChange = (nextType) => {
		setErrors({});
		setFormData((prev) => ({
			...prev,
			type: nextType,
			options:
				prev.options?.length === 4
					? prev.options
					: EMPTY_OPTIONS.map((o) => ({ ...o })),
			statements:
				prev.statements?.length === 4
					? prev.statements
					: createEmptyStatements(),
			shortAnswer:
				prev.shortAnswer?.length === 4
					? prev.shortAnswer
					: createEmptyShortChars(),
			matching: prev.matching?.leftItems?.length
				? prev.matching
				: createEmptyMatching(),
		}));
	};

	const handleOptionChange = (index, value) => {
		setFormData((prev) => ({
			...prev,
			options: prev.options.map((opt, i) =>
				i === index ? { ...opt, text: value } : opt,
			),
		}));
	};

	const handleStatementTextChange = (index, value) => {
		setFormData((prev) => ({
			...prev,
			statements: prev.statements.map((stmt, i) =>
				i === index ? { ...stmt, text: value } : stmt,
			),
		}));
	};

	const handleStatementAnswerChange = (index, answer) => {
		setFormData((prev) => ({
			...prev,
			statements: prev.statements.map((stmt, i) =>
				i === index ? { ...stmt, answer } : stmt,
			),
		}));
	};

	const handleShortCharChange = (index, rawValue) => {
		const ch = String(rawValue ?? "")
			.replace(/\s+/g, "")
			.toUpperCase()
			.slice(-1);
		setFormData((prev) => {
			const next = [...prev.shortAnswer];
			next[index] = ch;
			return { ...prev, shortAnswer: next };
		});
		clearError("shortAnswer");
		if (ch && index < 3) {
			document.getElementById(`${idPrefix}-short-char-${index + 1}`)?.focus();
		}
	};

	const handleShortPaste = (e) => {
		const pasted = e.clipboardData
			?.getData("text")
			?.replace(/\s+/g, "")
			.toUpperCase();
		if (!pasted) return;
		e.preventDefault();
		setFormData((prev) => ({
			...prev,
			shortAnswer: Array.from({ length: 4 }, (_, i) => pasted[i] ?? ""),
		}));
		clearError("shortAnswer");
	};

	const handleAddLeftItem = () => {
		setFormData((prev) => {
			const nextKey = String(prev.matching.leftItems.length + 1);
			return {
				...prev,
				matching: {
					...prev.matching,
					leftItems: [...prev.matching.leftItems, { key: nextKey, text: "" }],
					pairs: { ...prev.matching.pairs, [nextKey]: "" },
				},
			};
		});
	};

	const handleRemoveLeftItem = (index) => {
		setFormData((prev) => {
			if (prev.matching.leftItems.length <= 2) return prev;
			const filtered = prev.matching.leftItems
				.filter((_, i) => i !== index)
				.map((item, idx) => ({ ...item, key: String(idx + 1) }));
			const nextPairs = {};
			filtered.forEach((item, idx) => {
				const oldKey = String(idx < index ? idx + 1 : idx + 2);
				nextPairs[item.key] = prev.matching.pairs[oldKey] || "";
			});
			return {
				...prev,
				matching: { ...prev.matching, leftItems: filtered, pairs: nextPairs },
			};
		});
	};

	const handleAddRightItem = () => {
		setFormData((prev) => {
			const idx = prev.matching.rightItems.length;
			const nextKey =
				DEFAULT_MATCHING_LETTERS[idx] || String.fromCharCode(65 + idx);
			return {
				...prev,
				matching: {
					...prev.matching,
					rightItems: [
						...prev.matching.rightItems,
						{ key: nextKey, text: "" },
					],
				},
			};
		});
	};

	const handleRemoveRightItem = (index) => {
		setFormData((prev) => {
			if (prev.matching.rightItems.length <= 2) return prev;
			const removedKey = prev.matching.rightItems[index]?.key;
			const nextRight = prev.matching.rightItems
				.filter((_, i) => i !== index)
				.map((item, idx) => ({
					...item,
					key:
						DEFAULT_MATCHING_LETTERS[idx] || String.fromCharCode(65 + idx),
				}));
			const validKeys = new Set(nextRight.map((r) => r.key));
			const nextPairs = {};
			Object.entries(prev.matching.pairs || {}).forEach(([k, v]) => {
				nextPairs[k] = v === removedKey || !validKeys.has(v) ? "" : v;
			});
			return {
				...prev,
				matching: { ...prev.matching, rightItems: nextRight, pairs: nextPairs },
			};
		});
	};

	const handleMatchingPairChange = (leftKey, rightLetter) => {
		setFormData((prev) => ({
			...prev,
			matching: {
				...prev.matching,
				pairs: { ...prev.matching.pairs, [leftKey]: rightLetter },
			},
		}));
		clearError("matching");
	};

	const applyImageFile = async (file, { fromPaste = false } = {}) => {
		if (!file) return;
		if (!file.type?.startsWith("image/")) {
			toast.error("Vui lòng chọn hoặc dán tệp hình ảnh hợp lệ");
			return;
		}
		try {
			const prepared = await prepareClipboardImage(file, {
				maxBytes: 450 * 1024,
				maxDimension: 1800,
			});
			setFormData((prev) => ({
				...prev,
				image: prepared.dataUrl,
				imageFile: prepared.file,
			}));
			clearError("image");
			if (fromPaste) {
				toast.info(
					prepared.compressed
						? "Đã dán ảnh và tối ưu dung lượng (vẫn giữ độ nét)"
						: "Đã dán ảnh gốc kèm theo",
				);
			}
		} catch {
			toast.error("Không thể xử lý hình ảnh");
		}
	};

	const handleImagePaste = (e) => {
		const file = extractImageFromClipboard(e.clipboardData);
		if (!file) return;
		e.preventDefault();
		applyImageFile(file, { fromPaste: true });
	};

	const handleFormPaste = (e) => {
		const target = e.target;
		const isTextBox =
			target?.tagName === "INPUT" ||
			target?.tagName === "TEXTAREA" ||
			target?.isContentEditable;
		if (isTextBox && target?.id !== `${idPrefix}-image-paste`) return;

		const file = extractImageFromClipboard(e.clipboardData);
		if (!file) return;
		e.preventDefault();
		applyImageFile(file, { fromPaste: true });
	};

	const handleRemoveImage = () => {
		setFormData((prev) => ({ ...prev, image: "", imageFile: null }));
		const fileInput = document.getElementById(`${idPrefix}-image-file`);
		if (fileInput) fileInput.value = "";
	};

	const handleFormSubmit = async (e) => {
		e.preventDefault();
		setErrors({});
		const payload = buildQuestionPayload(formData);
		if (formData.type === "short" && !payload.shortAnswer) {
			setErrors({ shortAnswer: "Vui lòng nhập ít nhất 1 ký tự đáp án" });
			return;
		}
		try {
			const result = await onSubmit?.(payload, formData);
			if (result?.reset) {
				setFormData(questionToFormData(null, { grade: formData.grade }));
				const fileInput = document.getElementById(`${idPrefix}-image-file`);
				if (fileInput) fileInput.value = "";
			}
		} catch (error) {
			if (!showErrors(error)) {
				toast.error(getErrorMessage(error, "Không thể lưu câu hỏi"));
			}
		}
	};

	const matchingLetterOptions = formData.matching.rightItems.map((r) => r.key);

	return (
		<form
			onSubmit={handleFormSubmit}
			onChange={clearOnChange}
			onPaste={handleFormPaste}
			className="tm-form">
			<div className="tm-field">
				<label htmlFor={`${idPrefix}-type`} className="tm-label">
					Dạng câu hỏi
				</label>
				<select
					id={`${idPrefix}-type`}
					className="tm-input"
					value={formData.type}
					onChange={(e) => handleTypeChange(e.target.value)}>
					<option value="mcq">Trắc nghiệm 1 đáp án (A/B/C/D)</option>
					<option value="tf">Đúng / Sai (4 ý a, b, c, d)</option>
					<option value="short">Trả lời ngắn (tối đa 4 ô ký tự)</option>
					<option value="matching">Ghép cột (VSAT)</option>
				</select>
			</div>

			<div className="tm-field">
				<label htmlFor={`${idPrefix}-content`} className="tm-label">
					Nội dung
				</label>
				<MathFormulaInput
					as="textarea"
					id={`${idPrefix}-content`}
					{...fieldProps("content")}
					required
					rows={5}
					placeholder="Nhập câu hỏi; chọn Chèn công thức để thêm biểu thức toán."
					className="tm-input tm-math-textarea tm-math-textarea--question"
					containerClassName="tm-math-input tm-math-input--editor"
					value={formData.content}
					onValueChange={(value) =>
						setFormData((prev) => ({ ...prev, content: value }))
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

			<div className="tm-field" onPaste={handleImagePaste}>
				<label htmlFor={`${idPrefix}-image-paste`} className="tm-label">
					Hình kèm theo (không bắt buộc)
				</label>
				<div className="tm-paste-box">
					<input
						id={`${idPrefix}-image-paste`}
						{...fieldProps("image")}
						type="text"
						placeholder="Click vào đây rồi nhấn Ctrl+V để dán ảnh, hoặc dán link ảnh..."
						className="tm-input"
						value={formData.image.startsWith("data:") ? "" : formData.image}
						onChange={(e) =>
							setFormData((prev) => ({
								...prev,
								image: e.target.value,
								imageFile: null,
							}))
						}
					/>
					<div className="tm-file-row">
						<input
							id={`${idPrefix}-image-file`}
							type="file"
							accept="image/*"
							className="tm-input"
							onChange={(e) => applyImageFile(e.target.files?.[0])}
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
					<label htmlFor={`${idPrefix}-topic`} className="tm-label">
						Chuyên đề (không bắt buộc)
					</label>
					<input
						id={`${idPrefix}-topic`}
						{...fieldProps("topic")}
						type="text"
						list={`${idPrefix}-topics`}
						className="tm-input"
						value={formData.topic}
						onChange={(e) =>
							setFormData((prev) => ({ ...prev, topic: e.target.value }))
						}
					/>
					<datalist id={`${idPrefix}-topics`}>
						{topics.map((t) => (
							<option key={t} value={t} />
						))}
					</datalist>
				</div>
				<div className="tm-field">
					<label htmlFor={`${idPrefix}-grade`} className="tm-label">
						Lớp
					</label>
					<select
						id={`${idPrefix}-grade`}
						className="tm-input"
						value={formData.grade}
						onChange={(e) =>
							setFormData((prev) => ({
								...prev,
								grade: Number(e.target.value),
							}))
						}>
						{GRADES.map((g) => (
							<option key={g} value={g}>
								Lớp {g}
							</option>
						))}
					</select>
				</div>
			</div>

			{formData.type === "mcq" && (
				<>
					<div className="tm-optionfields">
						{formData.options.map((opt, index) => (
							<div key={opt.label} className="tm-field">
								<div className="tm-optionfield">
									<span className="tm-bubble" aria-hidden="true">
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
										onValueChange={(value) => handleOptionChange(index, value)}
										onFormulaInsert={() =>
											clearError(`options[${index}].text`)
										}
									/>
								</div>
								<FieldError message={errors[`options[${index}].text`]} />
							</div>
						))}
					</div>
					<div className="tm-field">
						<label htmlFor={`${idPrefix}-answer`} className="tm-label">
							Đáp án đúng
						</label>
						<select
							id={`${idPrefix}-answer`}
							className="tm-input"
							value={formData.correctAnswer}
							onChange={(e) =>
								setFormData((prev) => ({
									...prev,
									correctAnswer: e.target.value,
								}))
							}>
							{MCQ_OPTIONS.map((label) => (
								<option key={label} value={label}>
									{label}
								</option>
							))}
						</select>
					</div>
				</>
			)}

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
						</div>
					))}
				</div>
			)}

			{formData.type === "short" && (
				<div className="tm-field">
					<label className="tm-label">
						Đáp án chuẩn (tối đa 4 ô ký tự — không bắt buộc điền đủ 4 ô)
					</label>
					<div onPaste={handleShortPaste} style={{ display: "flex", gap: "0.5rem" }}>
						{formData.shortAnswer.map((ch, idx) => (
							<input
								key={idx}
								id={`${idPrefix}-short-char-${idx}`}
								type="text"
								maxLength={1}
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
									style={{ display: "flex", gap: "0.35rem", alignItems: "center" }}>
									<strong>{item.key}.</strong>
									<input
										type="text"
										required
										className="tm-input"
										value={item.text}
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
											onClick={() => handleRemoveLeftItem(idx)}>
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
									style={{ display: "flex", gap: "0.35rem", alignItems: "center" }}>
									<strong>{item.key}.</strong>
									<input
										type="text"
										required
										className="tm-input"
										value={item.text}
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
											onClick={() => handleRemoveRightItem(idx)}>
											✕
										</button>
									)}
								</div>
							))}
						</div>
					</div>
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
								<strong>{left.key}</strong>
								<select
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
				</div>
			)}

			<div className="tm-field">
				<label htmlFor={`${idPrefix}-difficulty`} className="tm-label">
					Độ khó
				</label>
				<select
					id={`${idPrefix}-difficulty`}
					className="tm-input"
					value={formData.difficulty}
					onChange={(e) =>
						setFormData((prev) => ({ ...prev, difficulty: e.target.value }))
					}>
					{DIFFICULTY_OPTIONS.map(({ value, label }) => (
						<option key={value} value={value}>
							{label}
						</option>
					))}
				</select>
			</div>

			<div className="tm-field">
				<label htmlFor={`${idPrefix}-explanation`} className="tm-label">
					Lời giải (không bắt buộc)
				</label>
				<MathFormulaInput
					as="textarea"
					id={`${idPrefix}-explanation`}
					rows={4}
					className="tm-input tm-math-textarea tm-math-textarea--explanation"
					containerClassName="tm-math-input tm-math-input--editor"
					value={formData.explanation}
					onValueChange={(value) =>
						setFormData((prev) => ({ ...prev, explanation: value }))
					}
				/>
			</div>

			{renderExtraFooter?.()}

			<button
				type="submit"
				disabled={submitting}
				className="tm-btn tm-btn--primary tm-btn--block">
				{submitting ? "Đang lưu..." : submitLabel}
			</button>
			{showCancel && (
				<button
					type="button"
					className="tm-btn tm-btn--ghost tm-btn--block"
					onClick={onCancel}>
					Hủy
				</button>
			)}
		</form>
	);
};

export default QuestionEditorForm;