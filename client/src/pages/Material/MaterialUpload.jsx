import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import FieldError from "../../components/FieldError";
import useFieldErrors from "../../hooks/useFieldErrors";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import {
	ALLOWED_MATERIAL_EXTENSIONS,
	GRADES,
	MAX_UPLOAD_SIZE_BYTES,
	MAX_UPLOAD_SIZE_MB,
} from "../../constants";

const ALLOWED_FILE = new RegExp(
	`\\.(${ALLOWED_MATERIAL_EXTENSIONS.join("|")})$`,
	"i",
);

const MaterialUpload = () => {
	const navigate = useNavigate();
	const [loading, setLoading] = useState(false);
	const [formData, setFormData] = useState({
		title: "",
		description: "",
		semester: "",
		chapter: "",
		grade: "12",
	});
	const [file, setFile] = useState(null);
	const { errors, setErrors, showErrors, clearOnChange, fieldProps } =
		useFieldErrors();

	const setField = (key) => (e) =>
		setFormData({ ...formData, [key]: e.target.value });

	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!file) return setErrors({ file: "Vui lòng chọn file" });
		if (!ALLOWED_FILE.test(file.name))
			return setErrors({
				file: "Chỉ chấp nhận file PDF, Word hoặc ảnh JPG/PNG",
			});
		if (file.size > MAX_UPLOAD_SIZE_BYTES)
			return setErrors({ file: `File vượt quá dung lượng cho phép (${MAX_UPLOAD_SIZE_MB}MB)` });
		setErrors({});

		const data = new FormData();
		Object.entries(formData).forEach(([key, value]) => data.append(key, value));
		data.append("file", file);

		try {
			setLoading(true);
			// Khi gửi file cần header multipart/form-data
			await axiosClient.post("/materials/upload", data, {
				headers: { "Content-Type": "multipart/form-data" },
			});
			toast.success("Upload thành công!");
			navigate("/materials");
		} catch (error) {
			if (!showErrors(error))
				toast.error(getErrorMessage(error, "Lỗi khi upload file"));
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="tm-page tm-page--narrow">
			<header className="tm-pagehead">
				<h1 className="tm-title">Tải lên tài liệu mới</h1>
			</header>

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
							htmlFor="material-semester"
							className="tm-label">
							Học kỳ
						</label>
						<select
							id="material-semester"
							{...fieldProps("semester")}
							required
							className="tm-input"
							value={formData.semester}
							onChange={setField("semester")}>
							<option value="">-- Chọn học kỳ --</option>
							<option value="1">Học kỳ I</option>
							<option value="2">Học kỳ II</option>
						</select>
						<FieldError message={errors.semester} />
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
				<div className="tm-field">
					<label htmlFor="material-chapter" className="tm-label">
						Chương
					</label>
					<input
						id="material-chapter"
						{...fieldProps("chapter")}
						type="text"
						required
						maxLength={100}
						className="tm-input"
						value={formData.chapter}
						onChange={setField("chapter")}
						placeholder="Ví dụ: Chương 1 - Căn bậc hai"
					/>
					<FieldError message={errors.chapter} />
				</div>
				<div className="tm-field">
					<label
						htmlFor="material-file"
						className="tm-label">
						File đính kèm (PDF, Word, tối đa {MAX_UPLOAD_SIZE_MB}MB)
					</label>
					<input
						id="material-file"
						{...fieldProps("file")}
						type="file"
						required
						accept=".pdf,.doc,.docx"
						className="tm-file"
						onChange={(e) => setFile(e.target.files[0])}
					/>
					<FieldError message={errors.file} />
				</div>
				<button
					type="submit"
					disabled={loading}
					className="tm-btn tm-btn--primary tm-btn--block">
					{loading ? "Đang tải lên Cloudinary..." : "Xác nhận tải lên"}
				</button>
			</form>
		</div>
	);
};

export default MaterialUpload;
