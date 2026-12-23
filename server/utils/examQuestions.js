const { validationResult } = require("express-validator");
const Question = require("../models/Question");
const { questionRules } = require("../validations/rules");
const { pickFields } = require("./questionFields");
const { HttpError } = require("./http");

// Chỉ gán mã thật sau khi đã đối chiếu các câu soạn mới với danh sách đề.
async function prepareQuestions(body, examId, userId) {
	const { questions, manualQuestions = [] } = body;
	if (!Array.isArray(manualQuestions)) throw new HttpError(400, "Danh sách câu thủ công không hợp lệ");
	const selected = new Set(questions);
	const pending = [];
	const mapping = new Map();
	for (const draft of manualQuestions) {
		const key = draft?.id;
		if (!selected.has(key) || !/^(manual|custom)-[\w-]+$/.test(key) || mapping.has(key))
			throw new HttpError(400, "Mã câu thủ công không hợp lệ hoặc bị trùng");

		const input = { body: { ...draft.question, grade: body.grade } };
		for (const rule of questionRules) await rule.run(input);
		const errors = validationResult(input);
		if (!errors.isEmpty())
			throw new HttpError(400, `Câu ${questions.indexOf(key) + 1}: ${errors.array()[0].msg}`);

		const question = new Question({
			...pickFields(input.body),
			createdBy: userId,
			examOnlyFor: draft.saveToBank === true ? null : examId,
		});
		mapping.set(key, String(question._id));
		pending.push(question);
	}

	const existingIds = [...selected].filter((id) => !mapping.has(id));
	if (existingIds.some((id) => !/^[a-f\d]{24}$/i.test(id)))
		throw new HttpError(400, "Thiếu nội dung câu thủ công");
	const existing = await Question.find({
		_id: { $in: existingIds },
		examOnlyFor: { $in: [null, examId] },
	}).select("type");
	if (existing.length !== existingIds.length)
		throw new HttpError(400, "Có câu hỏi không tồn tại trong ngân hàng");

	const resolve = (id) => mapping.get(id) || id;
	const remap = (items) => Array.isArray(items)
		? items.map((item) => ({ ...item, questionId: resolve(item?.questionId) }))
		: items;
	return {
		ids: [...selected].map(resolve),
		byId: new Map([...existing, ...pending].map((q) => [String(q._id), q])),
		configs: remap(body.questionConfigs),
		solutions: remap(body.questionSolutions),
		pending,
	};
}

async function saveWithQuestions(exam, pending = []) {
	if (!pending.length) return exam.save();
	await exam.validate();
	try {
		await Question.insertMany(pending);
		await exam.save();
	} catch (error) {
		await Question.deleteMany({ _id: { $in: pending.map((q) => q._id) } });
		throw error;
	}
}

module.exports = { prepareQuestions, saveWithQuestions };
