export const newAnswers = () => ({ trueFalse: {}, matching: {}, mcq: {}, shortAnswer: {} });

export const topicCompletionPercent = (completed, total) =>
	total ? Math.floor((completed * 100) / total) : 0;

export function readAnswer({ type, sectionIndex, subIndex }, answers) {
	const value = answers[type]?.[sectionIndex];
	return type === "mcq" ? value?.[subIndex] : value;
}

export function changeAnswer(answers, row, choice, item) {
	const { type, sectionIndex, subIndex, question } = row;
	const prev = answers[type][sectionIndex];
	let next = choice;
	if (type === "trueFalse") {
		next = [...(prev || Array(question.statements.length).fill(null))];
		next[item] = choice;
	}
	if (type === "mcq") next = { ...prev, [subIndex]: choice };
	if (type === "matching") next = { ...prev, [item]: choice };
	return { ...answers, [type]: { ...answers[type], [sectionIndex]: next } };
}

export function answerProgress(row, value) {
	const { type, question } = row;
	const items = question.statements || question.leftItems;
	if (!items) {
		const badge = String(value ?? "").trim();
		return { complete: Boolean(badge), empty: !badge, badge };
	}
	const choices = items.map((_, i) => type === "trueFalse"
		? value?.[i] === true ? "Đ" : value?.[i] === false ? "S" : ""
		: value?.[i] || "");
	const count = choices.filter(Boolean).length;
	return {
		complete: count === items.length, empty: count === 0,
		badge: choices.map((v) => v || "·").join(" "),
	};
}

export function reviewRows(parts, result) {
	return parts.flatMap((part) => part.rows.map((row, i) => {
		const value = readAnswer(row, result.answers);
		const key = readAnswer(row, result.correctAnswers);
		const item = result.breakdown[row.type].items[i];
		const correct = item.correct ?? (row.type === "trueFalse"
			? item.correctStatements === item.totalStatements : item.correctPairs === item.totalPairs);
		const status = answerProgress(row, value).empty ? "blank" : correct ? "right" : "wrong";
		return { ...row, value, key, item, status };
	}));
}
