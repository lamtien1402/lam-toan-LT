import { factories, incomplete } from "../VSAT/questionDraft.js";
import { questionTypes } from "../VSAT/vsatSections.js";

export const bankTypes = { trueFalse: "tf", matching: "matching", mcq: "mcq", shortAnswer: "short" };
export const manualOrder = ["mcq", "trueFalse", "matching", "shortAnswer"];
const orderedRows = (rows) => rows
	.map((row, index) => ({ row, index }))
	.sort((a, b) => {
		const aOrder = manualOrder.indexOf(a.row.type);
		const bOrder = manualOrder.indexOf(b.row.type);
		return (aOrder < 0 ? 99 : aOrder) - (bOrder < 0 ? 99 : bOrder) || a.index - b.index;
	})
	.map(({ row }) => row);
const defaults = (type) => type === "shortAnswer" ? 0.5 : 0.25;
let nextDraftId = 0;

export function newBankRow(type, question = factories[type]()) {
	return {
		key: `draft-${++nextDraftId}`, type, saveToBank: true, chapter: "", difficulty: "medium",
		question: { ...question, points: defaults(type) },
	};
}

export function fromBank(source, points, solution) {
	const type = questionTypes.find((info) => bankTypes[info.type] === (source.type || "mcq")).type;
	const question = {
		prompt: source.content, imageUrl: source.image || "", points: points ?? defaults(type),
		explanation: solution?.explanation ?? source.explanation ?? "",
		explanationImageUrl: solution?.explanationImageUrl || "",
		showExplanation: solution?.showExplanation ?? Boolean(solution ? solution.explanation?.trim() || solution.explanationImageUrl : source.explanation?.trim()),
	};
	if (type === "trueFalse") {
		question.statements = source.statements.map(({ text, answer }) => ({
			content: text, correct: answer === "true" || answer === true,
		}));
	} else if (type === "matching") {
		const { leftItems, rightItems, pairs } = source.matching;
		question.leftItems = leftItems.map(({ key, text }) => ({ key, content: text, correctOption: pairs[key] }));
		question.rightOptions = rightItems.map(({ key, text }) => ({ label: key, text }));
	} else if (type === "mcq") {
		question.options = source.options;
		question.correctAnswer = source.correctAnswer;
	} else {
		question.acceptedAnswersText = source.shortAnswer;
	}
	return {
		key: source._id, type, question, original: question, sourceId: source._id, private: Boolean(source.examOnlyFor),
		saveToBank: false, chapter: source.chapter || "", difficulty: source.difficulty || "medium",
	};
}

export function loadBankRows(exam) {
	const configs = new Map((exam.questionConfigs || []).map((item) => [item.questionId, item.points]));
	const solutions = new Map((exam.questionSolutions || []).map((item) => [item.questionId, item]));
	return orderedRows(exam.questions.map((q) => fromBank(q, configs.get(q._id), solutions.get(q._id))));
}

// Điểm và lời giải thuộc từng đề. Chỉ tách bản sao nếu nội dung hoặc đáp án thay đổi.
export function needsCopy({ question, original }) {
	if (!original) return true;
	return ["prompt", "imageUrl", "correctAnswer", "acceptedAnswersText", "statements", "options", "leftItems", "rightOptions"]
		.some((key) => question[key] !== original[key] && JSON.stringify(question[key]) !== JSON.stringify(original[key]));
}

export function bankError(row) {
	const error = incomplete(row);
	if (error) return error;
	const q = row.question;
	if (q.points > 100) return "cần đặt điểm từ 0 đến 100";
	if (row.type === "shortAnswer" && (/;/.test(q.acceptedAnswersText) || q.acceptedAnswersText.replace(/\s/g, "").length > 4))
		return "cần một đáp án duy nhất từ 1 đến 4 ký tự";
	return "";
}

export function bankTotal(rows) {
	return Number(rows.reduce((sum, { question: q }) =>
		sum + q.points * (q.statements?.length ?? q.leftItems?.length ?? 1), 0).toFixed(2));
}

export function questionPayload({ type, chapter, difficulty, question: q }) {
	const payload = {
		type: bankTypes[type], content: q.prompt.trim(), image: q.imageUrl,
		chapter, difficulty, explanation: q.explanation || "",
	};
	if (type === "trueFalse") {
		payload.statements = q.statements.map(({ content, correct }, i) => ({
			key: "abcd"[i], text: content, answer: String(correct),
		}));
	} else if (type === "matching") {
		const leftItems = q.leftItems.map(({ key, content }, i) => ({ key: key || String(i + 1), text: content }));
		payload.matching = {
			leftItems,
			rightItems: q.rightOptions.map(({ label, text }) => ({ key: label, text })),
			pairs: Object.fromEntries(leftItems.map(({ key }, i) => [key, q.leftItems[i].correctOption])),
		};
	} else if (type === "mcq") {
		payload.options = q.options;
		payload.correctAnswer = q.correctAnswer;
	} else {
		payload.shortAnswer = q.acceptedAnswersText.trim();
	}
	return payload;
}

export function bankPayload(rows) {
	const questions = [], manualQuestions = [], questionConfigs = [], questionSolutions = [];
	rows.forEach((row, index) => {
		const q = row.question;
		const questionId = needsCopy(row) ? `manual-${index + 1}` : row.sourceId;
		if (questionId !== row.sourceId) {
			manualQuestions.push({ id: questionId, sourceQuestionId: row.sourceId, saveToBank: row.saveToBank, question: questionPayload(row) });
		}
		questions.push(questionId);
		questionConfigs.push({ questionId, points: q.points });
		questionSolutions.push({
			questionId, showExplanation: Boolean(q.showExplanation),
			explanation: q.explanation || "", explanationImageUrl: q.explanationImageUrl || "",
		});
	});
	return { questions, manualQuestions, questionConfigs, questionSolutions };
}
