import { useRef, useState } from "react";
import { toast } from "react-toastify";
import { MAX_UPLOAD_SIZE_BYTES, MAX_UPLOAD_SIZE_MB } from "../constants";
import { getErrorMessage } from "../services/apiError";
import axiosClient from "../services/axiosClient";

const VSATImageField = ({
	value = "",
	onChange,
	label = "Hình minh họa (không bắt buộc)",
	uploadUrl = "/vsat/upload-image",
	onUploadingChange,
	showPreview = true,
	pendingUpload = false,
}) => {
	const [uploading, setUploading] = useState(false);
	const uploadInProgress = useRef(false);
	const loading = uploading || pendingUpload;

	const upload = async (file) => {
		if (!file || pendingUpload || uploadInProgress.current) return;
		const mime = String(file.type || "").toLowerCase();
		const extension = mime === "image/png"
			? ".png"
			: mime === "image/jpeg"
				? ".jpg"
				: /\.png$/i.test(file.name)
					? ".png"
					: /\.jpe?g$/i.test(file.name)
						? ".jpg"
						: "";
		if (!extension) {
			toast.error("Chỉ nhận ảnh JPG hoặc PNG.");
			return;
		}
		if (file.size > MAX_UPLOAD_SIZE_BYTES) {
			toast.error(`Ảnh không được vượt quá ${MAX_UPLOAD_SIZE_MB} MB.`);
			return;
		}
		const data = new FormData();
		const uploadFile = new File([file], `pasted-image${extension}`, {
			type: mime || (extension === ".png" ? "image/png" : "image/jpeg"),
		});
		data.append("file", uploadFile);
		try {
			uploadInProgress.current = true;
			setUploading(true);
			onUploadingChange?.(true);
			const { data: result } = await axiosClient.post(uploadUrl, data, {
				headers: { "Content-Type": "multipart/form-data" },
			});
			onChange(result.imageUrl);
			toast.success("Đã tải ảnh minh họa lên.");
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa tải được ảnh minh họa"));
		} finally {
			uploadInProgress.current = false;
			setUploading(false);
			onUploadingChange?.(false);
		}
	};

	const handlePaste = (event) => {
		const items = Array.from(event.clipboardData?.items || []);
		const image = items.find((item) => item.type?.startsWith("image/"));
		const file = image?.getAsFile();
		if (!file) return;
		event.preventDefault();
		void upload(file);
	};

	return (
		<div className="vsat-image-field" role="group" aria-label={label} tabIndex={0} onPaste={handlePaste} onClick={(event) => { if (!event.target.closest("button, input")) event.currentTarget.focus(); }}>
			<div className="vsat-image-field__top">
				<strong>{label}</strong>
				<div className="vsat-image-field__actions">
					<label className="tm-btn tm-btn--ghost vsat-image-field__button">
						{loading ? "Đang tải ảnh..." : value ? "Thay ảnh" : "＋ Thêm ảnh"}
						<input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" disabled={loading} onChange={(event) => upload(event.target.files?.[0])} />
					</label>
					{value && <button className="tm-btn vsat-image-field__remove" type="button" disabled={loading} onClick={() => onChange("")}>Xóa ảnh</button>}
				</div>
			</div>
			{value && showPreview && <div className="vsat-image-field__preview"><img src={value} alt="Xem trước hình minh họa" /></div>}
			<p>{value ? "Chọn vùng này rồi nhấn Ctrl+V để thay ảnh bằng ảnh trong clipboard." : `Thêm ảnh JPG/PNG (tối đa ${MAX_UPLOAD_SIZE_MB} MB), hoặc chọn vùng này rồi nhấn Ctrl+V để dán ảnh.`}</p>
		</div>
	);
};

export default VSATImageField;
