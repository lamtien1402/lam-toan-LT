const { validationResult } = require("express-validator");
const Material = require("../models/Material");
const escapeRegex = require("../utils/escapeRegex");
const { removeStoredFile } = require("../utils/materialStorage");
const assertGradeAccess = require("../utils/gradeAccess");
const {
	HttpError,
	assertOwner,
	parsePagination,
	safeSort,
	definedOnly,
} = require("../utils/http");

const SORT_FIELDS = ["createdAt", "-createdAt", "title", "-title"];

const findOwnedMaterial = async (id, user) => {
	const material = await Material.findById(id);
	if (!material) throw new HttpError(404, "Không tìm thấy tài liệu");
	assertOwner(material.uploadedBy, user);
	return material;
};

// File đã lên Cloudinary trước khi kiểm tra các ô chữ, nên phải dọn nếu dữ liệu sai
exports.discardInvalidUpload = async (req, res, next) => {
	if (req.file && !validationResult(req).isEmpty())
		await removeStoredFile({
			cloudinaryId: req.file.filename,
			fileUrl: req.file.path,
		});
	next();
};

// Upload tài liệu dạng file
exports.uploadMaterial = async (req, res) => {
	if (!req.file)
		return res.status(400).json({ message: "Vui lòng đính kèm file" });

	const { title, description, topic, semester, chapter, grade } = req.body;
	const material = await Material.create({
		title,
		description,
		topic,
		semester,
		chapter,
		grade,
		type: "file",
		fileUrl: req.file.path,
		cloudinaryId: req.file.filename, // public_id trên Cloudinary
		uploadedBy: req.user._id,
	});
	res.status(201).json(material);
};

// Soạn tài liệu trực tiếp trên web
exports.createArticle = async (req, res) => {
	const { title, description, topic, grade, content } = req.body;
	const material = await Material.create({
		title,
		description,
		topic,
		grade,
		content,
		type: "article",
		uploadedBy: req.user._id,
	});
	res.status(201).json(material);
};

// Lấy danh sách tài liệu (Có lọc theo lớp, chuyên đề và phân trang)
exports.getMaterials = async (req, res) => {
	const { grade, topic, semester, chapter, search, type, sort } = req.query;
	const { page, limit, skip } = parsePagination(req.query);

	const query = {};
	if (["student", "vsat"].includes(req.user.role)) {
		const scopedGrade = req.user.role === "vsat" ? 12 : req.user.grade;
		query.$or = scopedGrade == null ? [{ grade: null }] : [{ grade: scopedGrade }, { grade: null }];
	} else if (grade) query.grade = Number(grade);
	if (topic) query.topic = { $regex: escapeRegex(topic), $options: "i" };
	if (semester) query.semester = semester;
	if (chapter) query.chapter = chapter;
	if (search) query.title = { $regex: escapeRegex(search), $options: "i" };
	if (type) query.type = String(type);

	const [materials, count] = await Promise.all([
		Material.find(query)
			.select("-content -fileUrl -cloudinaryId")
			.populate("uploadedBy", "name")
			.sort(safeSort(sort, SORT_FIELDS)) // VD: sort='createdAt' (cũ nhất), sort='-createdAt' (mới nhất)
			.skip(skip)
			.limit(limit),
		Material.countDocuments(query),
	]);

	res.json({
		materials,
		total: count,
		totalPages: Math.ceil(count / limit),
		currentPage: page,
	});
};

exports.getMaterialTopics = async (req, res) => {
	let filter = req.query.grade ? { grade: Number(req.query.grade) } : {};
	if (["student", "vsat"].includes(req.user.role)) {
		const scopedGrade = req.user.role === "vsat" ? 12 : req.user.grade;
		filter = { $or: scopedGrade == null ? [{ grade: null }] : [{ grade: scopedGrade }, { grade: null }] };
	}
	const topics = await Material.distinct("topic", filter);
	res.json(topics.filter(Boolean).sort((a, b) => a.localeCompare(b, "vi")));
};

exports.getMaterialFilters = async (req, res) => {
	const [semesters, chapters] = await Promise.all([
		Material.distinct("semester", { type: "file" }),
		Material.distinct("chapter", { type: "file" }),
	]);
	res.json({
		semesters: semesters
			.filter((semester) => ["1", "2"].includes(semester))
			.sort((a, b) => Number(a) - Number(b)),
		chapters: chapters.filter(Boolean).sort((a, b) => a.localeCompare(b, "vi")),
	});
};

exports.getMaterialById = async (req, res) => {
	const material = await Material.findById(req.params.id).populate(
		"uploadedBy",
		"name",
	);
	if (!material)
		return res.status(404).json({ message: "Không tìm thấy tài liệu" });
	assertGradeAccess(req.user, material.grade, {
		resourceName: "Tài liệu này",
		action: "đọc tài liệu",
	});
	res.json(material);
};

// Xóa tài liệu (Xóa file đang lưu rồi xóa trong DB)
exports.deleteMaterial = async (req, res) => {
	const material = await findOwnedMaterial(req.params.id, req.user);
	await removeStoredFile(material);
	await material.deleteOne();
	res.json({ message: "Đã xóa tài liệu thành công" });
};

// Cập nhật thông tin tài liệu (Không upload lại file)
exports.updateMaterial = async (req, res) => {
	const material = await findOwnedMaterial(req.params.id, req.user);
	const { title, description, topic, semester, chapter, grade, content } = req.body;

	material.set(definedOnly({ title, description, topic, semester, chapter, grade }));
	if (material.type === "article") {
		if (content !== undefined && !content.trim())
			throw new HttpError(400, "Nội dung tài liệu không được để trống");
		if (content !== undefined) material.content = content;
	}
	await material.save();
	res.json(material);
};
