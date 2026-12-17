import { useState } from "react";
import { toast } from "react-toastify";
import { MAX_UPLOAD_SIZE_BYTES, MAX_UPLOAD_SIZE_MB } from "../constants";
import { getErrorMessage } from "../services/apiError";
import axiosClient from "../services/axiosClient";

const VSATImageField = ({ value = "", onChange, label = "Hình minh họa (không bắt buộc)" }) => {
	const [uploading, setUploading] = useState(false);

	const upload = async (file) => {
		if (!file) return;
		if (!file.name.toLowerCase().match(/\.(jpe?g|png)$/)) {
			toast.error("Chỉ nhận ảnh JPG hoặc PNG.");
			return;
		}
		if (file.size > MAX_UPLOAD_SIZE_BYTES) {
			toast.error(`Ảnh không được vượt quá ${MAX_UPLOAD_SIZE_MB} MB.`);
			return;
		}
		const data = new FormData();
		data.append("file", file);
		try {
			setUploading(true);
			const { data: result } = await axiosClient.post("/vsat/upload-image", data, {
				headers: { "Content-Type": "multipart/form-data" },
			});
			onChange(result.imageUrl);
			toast.success("Đã tải ảnh minh họa lên.");
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa tải được ảnh minh họa"));
		} finally {
			setUploading(false);
		}
	};

	return (
		<div className="vsat-image-field">
			<div className="vsat-image-field__top">
				<strong>{label}</strong>
				<label className="tm-btn tm-btn--ghost vsat-image-field__button">
					{uploading ? "Đang tải ảnh..." : value ? "Thay ảnh" : "＋ Thêm ảnh"}
					<input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" disabled={uploading} onChange={(event) => upload(event.target.files?.[0])} />
				</label>
			</div>
			{value ? (
				<div className="vsat-image-field__preview"><img src={value} alt="Xem trước hình minh họa" /><button type="button" onClick={() => onChange("")}>Xóa ảnh</button></div>
			) : <p>Thêm đồ thị, hình học, bảng hoặc sơ đồ (JPG/PNG, tối đa {MAX_UPLOAD_SIZE_MB} MB).</p>}
		</div>
	);
};

export default VSATImageField;
