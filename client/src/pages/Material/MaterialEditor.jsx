import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import LoadingState from "../../components/LoadingState";
import { GRADES } from "../../constants";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";

const MaterialEditor = () => {
	const { id } = useParams();
	const navigate = useNavigate();
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [formData, setFormData] = useState({
		title: "",
		description: "",
		grade: "",
		semester: "",
		chapter: "",
	});

	useEffect(() => {
		if (!id) {
			navigate("/materials", { replace: true });
			return;
		}
		let isCurrent = true;
		axiosClient
			.get(`/materials/${id}`)
			.then(({ data }) => {
				if (!isCurrent) return;
				setFormData({
					title: data.title ?? "",
					description: data.description ?? "",
					grade: data.grade ? String(data.grade) : "",
					semester: data.semester ?? "",
					chapter: data.chapter ?? "",
				});
			})
			.catch((error) => {
				toast.error(getErrorMessage(error, "Không thể tải thông tin tài liệu"));
				navigate("/materials");
			})
			.finally(() => {
				if (isCurrent) setLoading(false);
			});
		return () => {
			isCurrent = false;
		};
	}, [id, navigate]);

	const setField = (key) => (event) =>
		setFormData((previous) => ({ ...previous, [key]: event.target.value }));

	const handleSubmit = async (event) => {
		event.preventDefault();
		setSaving(true);
		try {
			await axiosClient.put(`/materials/${id}`, {
				...formData,
				grade: formData.grade ? Number(formData.grade) : undefined,
			});
			toast.success("Đã cập nhật thông tin tài liệu");
			navigate(`/materials/${id}`);
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể cập nhật tài liệu"));
		} finally {
			setSaving(false);
		}
	};

	if (loading) return <LoadingState message="Đang tải thông tin tài liệu..." />;

	return (
		<div className="tm-page tm-page--narrow">
			<header className="tm-pagehead">
				<h1 className="tm-title">Sửa thông tin tài liệu PDF</h1>
				<Link to={`/materials/${id}`} className="tm-btn tm-btn--ghost">
					Quay lại
				</Link>
			</header>

			<form onSubmit={handleSubmit} className="tm-sheet tm-form">
				<label className="tm-field">
					<span className="tm-label">Tên tài liệu *</span>
					<input
						type="text"
						required
						className="tm-input"
						value={formData.title}
						onChange={setField("title")}
					/>
				</label>
				<label className="tm-field">
					<span className="tm-label">Mô tả ngắn</span>
					<input
						type="text"
						className="tm-input"
						value={formData.description}
						onChange={setField("description")}
					/>
				</label>
				<div className="tm-form__pair">
					<label className="tm-field">
						<span className="tm-label">Khối lớp</span>
						<select
							className="tm-input"
							value={formData.grade}
							onChange={setField("grade")}>
							<option value="">-- Chọn lớp --</option>
							{GRADES.map((grade) => (
								<option key={grade} value={grade}>
									Lớp {grade}
								</option>
							))}
						</select>
					</label>
					<label className="tm-field">
						<span className="tm-label">Học kỳ *</span>
						<select
							required
							className="tm-input"
							value={formData.semester}
							onChange={setField("semester")}>
							<option value="">-- Chọn học kỳ --</option>
							<option value="1">Học kỳ I</option>
							<option value="2">Học kỳ II</option>
						</select>
					</label>
				</div>
				<label className="tm-field">
					<span className="tm-label">Chương *</span>
					<input
						type="text"
						required
						maxLength={100}
						className="tm-input"
						value={formData.chapter}
						onChange={setField("chapter")}
						placeholder="Ví dụ: Chương 1 - Căn bậc hai"
					/>
				</label>
				<button
					type="submit"
					disabled={saving}
					className="tm-btn tm-btn--primary tm-btn--block">
					{saving ? "Đang lưu..." : "Lưu thông tin"}
				</button>
			</form>
		</div>
	);
};

export default MaterialEditor;
