export const splitAnswers = (value) => value.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);

// Cùng định dạng hiển thị với bài làm, nhưng cập nhật các trường đáp án của đề.
export function answerValue(question) {
	if (question.statements) return question.statements.map((item) => item.correct);
	if (question.leftItems) return question.leftItems.map((item) => item.correctOption);
	if (question.options) return question.correctAnswer;
	return question.acceptedAnswersText;
}

export function answerPatch(question, value, index) {
	if (question.statements) {
		return { statements: question.statements.map((item, i) =>
			i === index ? { ...item, correct: value } : item) };
	}
	if (question.leftItems) {
		return { leftItems: question.leftItems.map((item, i) =>
			i === index ? { ...item, correctOption: value ?? "" } : item) };
	}
	return question.options ? { correctAnswer: value } : { acceptedAnswersText: value };
}

export function missingAnswer(question) {
	if (question.statements?.some((item) => typeof item.correct !== "boolean")) return "chưa chọn đủ đáp án Đúng / Sai";
	if (question.leftItems?.some((item) => !item.correctOption)) return `chưa nối đủ ${question.leftItems.length} ý`;
	if (question.options && !question.correctAnswer) return "chưa chọn đáp án trắc nghiệm";
	if (question.acceptedAnswersText !== undefined && !splitAnswers(question.acceptedAnswersText).length) return "thiếu đáp án";
	return "";
}

export function answerSummary(question) {
	const value = answerValue(question);
	if (question.statements) {
		return value.map((choice, i) => {
			const label = choice == null ? "—" : choice ? "Đúng" : "Sai";
			return `${"abcd"[i]}) ${label}`;
		}).join(" · ");
	}
	if (question.leftItems) return value.map((letter, i) => `${i + 1} → ${letter || "—"}`).join(" · ");
	return question.options ? value : splitAnswers(value).join("; ");
}
