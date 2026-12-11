const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;
const { HttpError } = require("../utils/http");
require("dotenv").config({ quiet: true });

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
const WORD_EXTENSIONS = [".doc", ".docx"];
const ALLOWED_EXTENSIONS = [".pdf", ...WORD_EXTENSIONS, ".jpg", ".jpeg", ".png"];

// Cấu hình Cloudinary
cloudinary.config({
	cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
	api_key: process.env.CLOUDINARY_API_KEY,
	api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Cấu hình Storage cho Multer
// Cloudinary không nhận diện được định dạng Word: phải lưu dạng raw,
// và public_id cần có đuôi file để tải về mở được
const storage = new CloudinaryStorage({
	cloudinary: cloudinary,
	params: async (req, file) => {
		const folder = process.env.CLOUDINARY_FOLDER;
		const extension = path.extname(file.originalname).toLowerCase();
		if (WORD_EXTENSIONS.includes(extension))
			return {
				folder,
				resource_type: "raw",
				public_id: `${crypto.randomUUID()}${extension}`,
			};
		return {
			folder,
			resource_type: "auto",
			allowed_formats: ["jpg", "png", "jpeg", "pdf"],
		};
	},
});

// Chặn sai định dạng trước khi file được gửi lên Cloudinary
const fileFilter = (req, file, callback) => {
	const extension = path.extname(file.originalname).toLowerCase();
	if (ALLOWED_EXTENSIONS.includes(extension)) return callback(null, true);
	callback(new HttpError(400, "Chỉ chấp nhận file PDF, Word hoặc ảnh JPG/PNG"));
};

const upload = multer({
	storage,
	fileFilter,
	limits: { fileSize: MAX_FILE_SIZE },
});

module.exports = upload;
