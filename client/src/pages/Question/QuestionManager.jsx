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

const EMPTY_OPTIONS = MCQ_OPTIONS.map((label) => ({ label, text: "" }));

const EMPTY_FORM = {
	content: "",
	image: "", // URL hoặc data URL (base64)
	imageFile: null, // Chỉ giữ tham chiếu file để hiển thị tên khi xem trước
	explanation: "",
	topic: "",
	grade: 12,
	difficulty: "easy",
	options: EMPTY_OPTIONS,
	correctAnswer: "A",
};

const getQuestionImage = (q) => q?.image || q?.imageUrl || q?.img || "";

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
		grade: "",
		difficulty: "",
		topic: "",
	});
	const appliedFilters = useDebounced(filters);
	const { errors, setErrors, showErrors, clearError, clearOnChange, fieldProps } =
		useFieldErrors();

	const changeFilter = (key, value) => {
		setFilters({ ...filters, [key]: value });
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

	const handleOptionChange = (index, value) => {
		setFormData((previous) => ({
			...previous,
			options: previous.options.map((option, i) =>
				i === index ? { ...option, text: value } : option,
			),
		}));
	};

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
			topic: previous.topic ?? "",
			grade: previous.grade,
			difficulty: previous.difficulty,
			options: EMPTY_OPTIONS.map((opt) => ({ ...opt })),
		}));
		const fileInput = document.getElementById("question-image-file");
		if (fileInput) fileInput.value = "";
	};

	const startEdit = (question) => {
		setErrors({});
		setEditingId(question._id);
		setFormData({
			content: question.content ?? "",
			image: getQuestionImage(question),
			imageFile: null,
			explanation: question.explanation ?? "",
			topic: question.topic ?? "",
			grade: Number(question.grade) || 12,
			difficulty: question.difficulty ?? "easy",
			options: question.options.map(({ label, text }) => ({ label, text })),
			correctAnswer: question.correctAnswer ?? "A",
		});
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const buildPayload = () => ({
		content: (formData.content || "").trim(),
		image: (formData.image || "").trim(),
		explanation: (formData.explanation || "").trim(),
		topic: (formData.topic || "").trim(),
		grade: Number(formData.grade),
		difficulty: formData.difficulty,
		options: formData.options.map((opt) => ({
			label: opt.label,
			text: (opt.text || "").trim(),
		})),
		correctAnswer: formData.correctAnswer,
	});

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
							htmlFor="question-content"
							className="tm-label">
							Nội dung
						</label>
						<MathFormulaInput
							as="textarea"
							id="question-content"
							{...fieldProps("content")}
							required
							rows={7}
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

					<div className="tm-form__pair">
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
								{["A", "B", "C", "D"].map((label) => (
									<option
										key={label}
										value={label}>
										{label}
									</option>
								))}
							</select>
						</div>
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
							rows={6}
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