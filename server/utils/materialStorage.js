const fs = require("fs/promises");
const path = require("path");
const cloudinary = require("cloudinary").v2;

const LOCAL_PREFIX = "local:";
const LOCAL_DIR = path.join(__dirname, "..", "uploads", "mock-materials");

// Tài liệu mẫu nằm trên ổ đĩa, tài liệu thật nằm trên Cloudinary
const removeStoredFile = async ({ cloudinaryId, fileUrl }) => {
	if (!cloudinaryId) return;

	if (cloudinaryId.startsWith(LOCAL_PREFIX)) {
		const fileName = path.basename(cloudinaryId.slice(LOCAL_PREFIX.length));
		await fs.rm(path.join(LOCAL_DIR, fileName), { force: true });
		return;
	}

	// PDF thường là loại image, file Word là loại raw: lấy đúng loại từ đường dẫn
	const resourceType =
		fileUrl?.match(/\/(image|video|raw)\/upload\//)?.[1] || "image";
	await cloudinary.uploader.destroy(cloudinaryId, {
		resource_type: resourceType,
		invalidate: true, // Xóa luôn bản lưu tạm trên CDN
	});
};

module.exports = { removeStoredFile, LOCAL_PREFIX, LOCAL_DIR };
