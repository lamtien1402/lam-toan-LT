import { missingAnswer } from "./vsatAnswerKey.js";

const ABCD = ["A", "B", "C", "D"];
const ABCDEF = ["A", "B", "C", "D", "E", "F"];
const blankStatement = () => ({ content: "", correct: true });
const blankTF = () => ({ points: 6, prompt: "", imageUrl: "", statements: Array.from({ length: 4 }, blankStatement) });
const blankMCQ = () => ({ prompt: "", imageUrl: "", points: 6, options: ABCD.map((label) => ({ label, text: "" })), correctAnswer: "A" });
const blankMatch = () => ({ prompt: "", imageUrl: "", points: 6, leftItems: Array.from({ length: 4 }, () => ({ content: "", correctOption: "A" })), rightOptions: ABCDEF.map((label) => ({ label, text: "" })) });
const blankShort = () => ({ prompt: "", imageUrl: "", points: 6, acceptedAnswersText: "", explanation: "" });

export const factories = { trueFalse: blankTF, matching: blankMatch, mcq: blankMCQ, shortAnswer: blankShort };
export function incomplete({ question: q }) {
	if (!q.prompt.trim()) return "chưa có nội dung";
	if (q.statements?.some((s) => !s.content.trim())) return "chưa đủ 4 mệnh đề";
	if (q.leftItems?.some((item) => !item.content.trim()) || q.rightOptions?.some((o) => !o.text.trim()))
		return "chưa đủ nội dung hai cột";
	if (q.options?.some((o) => !o.text.trim())) return "chưa đủ 4 phương án";
	const answerError = missingAnswer(q);
	if (answerError) return answerError;
	if (q.showExplanation && !q.explanation?.trim() && !q.explanationImageUrl) return "thiếu lời giải";
	if (q.points < 0 || q.points > 1000) return "điểm phải từ 0 đến 1000";
	return "";
}
