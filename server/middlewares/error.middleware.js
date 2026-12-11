const multer = require("multer");

const notFound = (req, res) => {
	res.status(404).json({ message: "Không tìm thấy đường dẫn API" });
};

const uploadMessage = (error) =>
	error.code === "LIMIT_FILE_SIZE"
		? "File vượt quá dung lượng cho phép (20MB)"
		: "File tải lên không hợp lệ";

// Express 5 tự chuyển lỗi của hàm async đến đây
// eslint-disable-next-line no-unused-vars
const errorHandler = (error, req, res, next) => {
	if (error instanceof multer.MulterError)
		return res.status(400).json({ message: uploadMessage(error) });
	if (error.name === "CastError")
		return res.status(400).json({ message: "Dữ liệu truy vấn không hợp lệ" });
	if (error.name === "ValidationError")
		return res.status(400).json({ message: error.message });
	if (error.code === 11000)
		return res.status(409).json({ message: "Dữ liệu đã tồn tại" });
	// HttpError của ứng dụng và lỗi 4xx của body-parser (JSON sai cú pháp, quá lớn)
	if (error.expose && error.status >= 400 && error.status < 500)
		return res.status(error.status).json({
			message:
				error.type === "entity.parse.failed"
					? "Dữ liệu gửi lên không đúng định dạng JSON"
					: error.message,
		});

	console.error(error);
	res.status(500).json({ message: "Lỗi máy chủ, vui lòng thử lại sau" });
};

module.exports = { notFound, errorHandler };
