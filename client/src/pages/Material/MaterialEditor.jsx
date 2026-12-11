import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { confirmDialog } from "../../services/dialogs";
import ArticleContent from "../../components/ArticleContent";
import FieldError from "../../components/FieldError";
import LoadingState from "../../components/LoadingState";
import MathFormulaInput from "../../components/MathFormulaInput";
import useFieldErrors from "../../hooks/useFieldErrors";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import { GRADES } from "../../constants";
import { MATERIAL_TEMPLATES } from "./materialTemplates";

const CONTENT_HINT = `# Tiêu đề lớn
## Tiêu đề nhỏ
Đoạn văn có công thức $x^2 + 1$.

- Gạch đầu dòng

$$\\int_0^1 x\\,dx = \\frac{1}{2}$$`;

// Soạn bài mới (/materials/new) hoặc sửa tài liệu có sẵn (/materials/:id/edit)
const MaterialEditor = () => {
	const { id } = useParams();
	const navigate = useNavigate();
	const [type, setType] = useState("article");
	const [loading, setLoading] = useState(Boolean(id));
	const [saving, setSaving] = useState(false);
	const [formData, setFormData] = useState({
		title: "",
		description: "",
		topic: "",
		grade: "12",
		content: "",
	});
	const { errors, setErrors, showErrors, clearError, clearOnChange, fieldProps } =
		useFieldErrors();

	useEffect(() => {
		if (!id) return;
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setLoading(true);
		axiosClient
			.get(`/materials/${id}`)
			.then(({ data }) => {
				setType(data.type);
				setFormData({
					title: data.title,
					description: data.description ?? "",
					topic: data.topic ?? "",
					grade: data.grade ?? "",
					content: data.content ?? "",
				});
			})
			.catch((error) => {
				toast.error(getErrorMessage(error, "Không thể tải tài liệu"));
				navigate("/materials");
			})
			.finally(() => {
				setLoading(false);
			});
	}, [id, navigate]);

	const setField = (key) => (e) =>
		setFormData({ ...formData, [key]: e.target.value });

	const applyTemplate = async (template) => {
		if (
			formData.content.trim() &&
			!(await confirmDialog({
				title: "Thay nội dung đang soạn?",
				text: `Nội dung hiện tại sẽ được thay bằng mẫu "${template.label}".`,
				confirmText: "Thay nội dung",
			}))
		)
			return;
		clearError("content");
		setFormData({ ...formData, content: template.content });
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		if (type === "article" && !formData.content.trim())
			return setErrors({ content: "Nội dung tài liệu không được để trống" });
		setErrors({});
		setSaving(true);
		try {
			const { data } = id
				? await axiosClient.put(`/materials/${id}`, formData)
				: await axiosClient.post("/materials/article", formData);
			toast.success("Đã lưu tài liệu");
			navigate(`/materials/${data._id}`);
		} catch (error) {
			if (!showErrors(error))
				toast.error(getErrorMessage(error, "Không thể lưu tài liệu"));
			setSaving(false);
		}
	};

	const isArticle = type === "article";

	if (loading) return <LoadingState message="Đang tải tài liệu..." />;

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<h1 className="tm-title">
					{id ? "Sửa tài liệu" : "Soạn tài liệu mới"}
				</h1>
			</header>

			<div className="tm-split tm-split--even">
				<form
					onSubmit={handleSubmit}
					onChange={clearOnChange}
					className="tm-sheet tm-form">
					<div className="tm-field">
						<label
							htmlFor="material-title"
							className="tm-label">
							Tên tài liệu
						</label>
						<input
							id="material-title"
							{...fieldProps("title")}
							type="text"
							required
							className="tm-input"
							value={formData.title}
							onChange={setField("title")}
						/>
						<FieldError message={errors.title} />
					</div>
					<div className="tm-field">
						<label
							htmlFor="material-description"
							className="tm-label">
							Mô tả ngắn
						</label>
						<input
							id="material-description"
							type="text"
							className="tm-input"
							value={formData.description}
							onChange={setField("description")}
						/>
					</div>
					<div className="tm-form__pair">
						<div className="tm-field">
							<label
								htmlFor="material-topic"
								className="tm-label">
								Chuyên đề
							</label>
							<input
								id="material-topic"
								{...fieldProps("topic")}
								type="text"
								required
								className="tm-input"
								value={formData.topic}
								onChange={setField("topic")}
							/>
							<FieldError message={errors.topic} />
						</div>
						<div className="tm-field">
							<label
								htmlFor="material-grade"
								className="tm-label">
								Lớp
							</label>
							<select
								id="material-grade"
								className="tm-input"
								value={formData.grade}
								onChange={setField("grade")}>
								<option value="">-- Chọn lớp --</option>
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
					{isArticle && !id && (
						<div className="tm-field">
							<span className="tm-label">Mẫu nội dung</span>
							<div className="tm-actions">
								{MATERIAL_TEMPLATES.map((template) => (
									<button
										key={template.id}
										type="button"
										className="tm-btn tm-btn--ghost"
										title={template.description}
										onClick={() => applyTemplate(template)}>
										{template.label}
									</button>
								))}
							</div>
						</div>
					)}
					{isArticle && (
						<div className="tm-field">
							<label
								htmlFor="material-content"
								className="tm-label">
								Nội dung
							</label>
							<MathFormulaInput
								as="textarea"
								id="material-content"
								{...fieldProps("content")}
								required
								rows={16}
								placeholder={CONTENT_HINT}
								className="tm-input tm-math-textarea"
								value={formData.content}
								onValueChange={(value) =>
									setFormData((previous) => ({ ...previous, content: value }))
								}
								onFormulaInsert={() => clearError("content")}
							/>
							<FieldError message={errors.content} />
						</div>
					)}
					<button
						type="submit"
						disabled={saving}
						className="tm-btn tm-btn--primary tm-btn--block">
						{saving ? "Đang lưu..." : "Lưu tài liệu"}
					</button>
				</form>

				{isArticle && (
					<section className="tm-sheet">
						<h2 className="tm-heading">Xem trước</h2>
						{formData.content ? (
							<ArticleContent content={formData.content} />
						) : (
							<p className="tm-subtitle">
								Nội dung sẽ hiện ở đây khi bạn gõ.
							</p>
						)}
					</section>
				)}
			</div>
		</div>
	);
};

export default MaterialEditor;
