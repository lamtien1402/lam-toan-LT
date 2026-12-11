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
} from "../../constants";

const EMPTY_OPTIONS = ["A", "B", "C", "D"].map((label) => ({ label, text: "" }));

const EMPTY_FORM = {
	content: "",
	explanation: "",
	topic: "",
	grade: 12,
	difficulty: "easy",
	options: EMPTY_OPTIONS,
	correctAnswer: "A",
};

const QUESTIONS_PER_PAGE = 20;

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
				limit: QUESTIONS_PER_PAGE,
			});
			const { data } = await axiosClient.get(`/questions?${params}`);
			// Vừa xóa hết câu của trang cuối thì lùi về trang trước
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
		// eslint-disable-next-line react-hooks/set-state-in-effect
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

	const resetForm = () => {
		setErrors({});
		setEditingId(null);
		setFormData({
			...formData,
			content: "",
			explanation: "",
			options: EMPTY_OPTIONS,
		});
	};

	const startEdit = (question) => {
		setErrors({});
		setEditingId(question._id);
		setFormData({
			content: question.content,
			explanation: question.explanation ?? "",
			topic: question.topic,
			grade: question.grade,
			difficulty: question.difficulty,
			options: question.options.map(({ label, text }) => ({ label, text })),
			correctAnswer: question.correctAnswer,
		});
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		setErrors({});
		try {
			if (editingId) await axiosClient.put(`/questions/${editingId}`, formData);
			else await axiosClient.post("/questions", formData);
			toast.success(editingId ? "Đã cập nhật câu hỏi" : "Thêm câu hỏi thành công");
			resetForm();
			fetchQuestions();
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

					<div className="tm-form__pair">
						<div className="tm-field">
							<label
								htmlFor="question-topic"
								className="tm-label">
								Chuyên đề
							</label>
							<input
								id="question-topic"
								{...fieldProps("topic")}
								type="text"
								list="question-topics"
								placeholder="Chuyên đề"
								required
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
									setFormData({ ...formData, grade: e.target.value })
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
					) : questions.map((q) => (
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
							<div className="tm-meta">
								<span className="tm-tag">Lớp {q.grade}</span>
								<span className="tm-tag">{q.topic}</span>
								<span className={`tm-level tm-level--${q.difficulty}`}>
									{DIFFICULTY_LABELS[q.difficulty] ?? q.difficulty}
								</span>
							</div>
						</article>
					))}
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
