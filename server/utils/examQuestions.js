const { validationResult } = require("express-validator");
const Question = require("../models/Question");
const { questionRules } = require("../validations/rules");
const { pickFields } = require("./questionFields");
const { HttpError } = require("./http");

const questionLayout = (question) => JSON.stringify([
	question.type || "mcq",
	question.options?.map(({ label }) => label),
	question.statements?.map(({ key }) => key),
	question.matching?.leftItems?.map(({ key }) => key),
	question.matching?.rightItems?.map(({ key }) => key),
]);

const bankQuestionOrder = { mcq: 0, tf: 1, matching: 2, short: 3 };

function sortBankExamQuestions(exam) {
	if (!exam?.questions || exam.examType === "pdf") return exam;
	exam.questions.sort((a, b) =>
		(bankQuestionOrder[a?.type || "mcq"] ?? 99) - (bankQuestionOrder[b?.type || "mcq"] ?? 99));
	return exam;
}

function applyQuestionOverrides(exam, { forStudent = false } = {}) {
	if (!exam?.questionOverrides?.length) return;
	const overrides = new Map(exam.questionOverrides.map(({ questionId, fields }) => [String(questionId), fields]));
	for (const question of exam.questions) {
		const fields = overrides.get(String(question._id));
		if (!fields) continue;
		if (!forStudent) {
			question.set(fields);
			continue;
		}
		const { content, image, options, statements, matching } = fields;
		question.set({ content, image, options,
			statements: statements?.map(({ key, text }) => ({ key, text })),
			matching: matching && { leftItems: matching.leftItems, rightItems: matching.rightItems },
		});
	}
}

// Chỉ gán mã thật sau khi đã đối chiếu các câu soạn mới với danh sách đề.
async function prepareQuestions(body, examId, userId, { preserveIds } = {}) {
	const { questions, manualQuestions = [] } = body;
	if (!Array.isArray(manualQuestions)) throw new HttpError(400, "Danh sách câu thủ công không hợp lệ");
	const selected = new Set(questions);
	const pending = [];
	const mapping = new Map();
	const overrides = [];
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
		if (preserveIds) {
			const sourceId = draft.sourceQuestionId;
			if (!sourceId || !preserveIds.includes(sourceId))
				throw new HttpError(409, "Đề đã có bài làm. Bạn có thể sửa từng câu hiện có, nhưng không thể thêm hoặc xóa câu.");
			await question.validate();
			const { content, image, options, correctAnswer, statements, shortAnswer, matching } = question.toObject({ flattenMaps: true });
			overrides.push({ questionId: sourceId, fields: { content, image, options, correctAnswer, statements, shortAnswer, matching }, question });
			mapping.set(key, sourceId);
		} else {
			mapping.set(key, String(question._id));
			pending.push(question);
		}
	}

	const existingIds = preserveIds || [...selected].filter((id) => !mapping.has(id));
	if (existingIds.some((id) => !/^[a-f\d]{24}$/i.test(id)))
		throw new HttpError(400, "Thiếu nội dung câu thủ công");
	const existing = await Question.find({
		_id: { $in: existingIds },
		examOnlyFor: { $in: [null, examId] },
	}).select(preserveIds ? "type options.label statements.key matching.leftItems.key matching.rightItems.key" : "type");
	if (existing.length !== existingIds.length)
		throw new HttpError(400, "Có câu hỏi không tồn tại trong ngân hàng");

	const resolve = (id) => mapping.get(id) || id;
	const ids = [...selected].map(resolve);
	const byId = new Map([...existing, ...pending].map((q) => [String(q._id), q]));
	if (preserveIds) {
		if (ids.length !== preserveIds.length || new Set(ids).size !== preserveIds.length || ids.some((id) => !preserveIds.includes(id)))
			throw new HttpError(409, "Đề đã có bài làm. Bạn có thể sửa từng câu hiện có, nhưng không thể thêm hoặc xóa câu.");
		for (const { questionId, question } of overrides) {
			if (questionLayout(byId.get(questionId)) !== questionLayout(question))
				throw new HttpError(409, "Đề đã có bài làm. Vui lòng giữ nguyên dạng câu và thứ tự các phương án khi sửa.");
			byId.set(questionId, question);
		}
	}
	const remap = (items) => Array.isArray(items)
		? items.map((item) => ({ ...item, questionId: resolve(item?.questionId) }))
		: items;
	return {
		ids,
		byId,
		configs: remap(body.questionConfigs),
		solutions: remap(body.questionSolutions),
		pending,
		overrides: overrides.map(({ questionId, fields }) => ({ questionId, fields })),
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

module.exports = { applyQuestionOverrides, prepareQuestions, saveWithQuestions, sortBankExamQuestions };
