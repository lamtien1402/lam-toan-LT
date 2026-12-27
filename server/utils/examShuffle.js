const { randomInt } = require("node:crypto");

function shuffle(items) {
	const copy = [...items];
	for (let index = copy.length - 1; index > 0; index--) {
		const other = randomInt(index + 1);
		[copy[index], copy[other]] = [copy[other], copy[index]];
	}
	return copy;
}

// questions are already grouped in the exam's normal order.
function createExamShuffle(questions, essayCount) {
	const groups = new Map();
	const optionMaps = {};
	for (const question of questions) {
		const id = String(question._id);
		const type = question.type || "mcq";
		if (!groups.has(type)) groups.set(type, []);
		groups.get(type).push(id);
		const labels = type === "mcq"
			? question.options?.map(({ label }) => label)
			: type === "matching"
				? question.matching?.rightItems?.map(({ key }) => key)
				: null;
		if (labels?.length > 1) {
			const shuffledLabels = shuffle(labels);
			optionMaps[id] = Object.fromEntries(labels.map((label, i) => [label, shuffledLabels[i]]));
		}
	}
	return {
		questionOrder: [...groups.values()].flatMap(shuffle),
		optionMaps,
		essayOrder: shuffle(Array.from({ length: essayCount }, (_, index) => index)),
	};
}

function inSavedOrder(items, order, keyOf) {
	if (!order?.length) return items;
	const remaining = new Map(items.map((item, index) => [keyOf(item, index), item]));
	const arranged = [];
	for (const key of order) {
		if (!remaining.has(key)) continue;
		arranged.push(remaining.get(key));
		remaining.delete(key);
	}
	return arranged.concat([...remaining.values()]);
}

const orderBankQuestions = (questions, layout) =>
	inSavedOrder(questions, layout?.questionOrder, (question) => String(question._id));

const orderEssayQuestions = (questions, layout) =>
	inSavedOrder(questions, layout?.essayOrder, (_, index) => index);

const originalOptions = (layout, questionId) => layout?.optionMaps?.[String(questionId)];

function remapAnswer(value, labels) {
	const remapLabel = (label) => typeof label === "string" && Object.hasOwn(labels, label) ? labels[label] : label;
	if (typeof value === "string") return remapLabel(value);
	if (!value || typeof value !== "object" || Array.isArray(value)) return value;
	return Object.fromEntries(Object.entries(value).map(([key, label]) => [key, remapLabel(label)]));
}

function originalAnswer(answer, layout) {
	const labels = originalOptions(layout, answer?.questionId);
	if (!labels) return answer;
	return { ...answer, selectedOption: remapAnswer(answer.selectedOption, labels) };
}

function displayBankQuestion(question, layout) {
	const labels = originalOptions(layout, question._id);
	if (!labels) return question;
	const displayLabels = Object.fromEntries(Object.entries(labels).map(([label, original]) => [original, label]));
	const rearrange = (items, labelField) => {
		const byLabel = new Map(items.map((item) => [item[labelField], item]));
		return items.map((item) => {
			const label = item[labelField];
			const source = byLabel.get(labels[label]);
			return source ? { ...source, [labelField]: label } : item;
		});
	};
	const output = { ...question };
	if (question.options) {
		output.options = rearrange(question.options, "label");
		if (Object.hasOwn(question, "correctAnswer"))
			output.correctAnswer = remapAnswer(question.correctAnswer, displayLabels);
	}
	if (question.matching) {
		output.matching = {
			...question.matching,
			rightItems: rearrange(question.matching.rightItems || [], "key"),
		};
		if (Object.hasOwn(question.matching, "pairs"))
			output.matching.pairs = remapAnswer(question.matching.pairs, displayLabels);
	}
	if (Object.hasOwn(question, "selectedOption"))
		output.selectedOption = remapAnswer(question.selectedOption, displayLabels);
	return output;
}

function originalOptionLabels(layout, questionId) {
	const labels = originalOptions(layout, questionId);
	return labels && Object.entries(labels).some(([shown, original]) => shown !== original) ? labels : undefined;
}

module.exports = { createExamShuffle, orderBankQuestions, orderEssayQuestions, originalAnswer, displayBankQuestion, originalOptionLabels };
