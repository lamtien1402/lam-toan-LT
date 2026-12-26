const { HttpError } = require("./http");

const roundPoints = (value) => Math.round(value * 100) / 100;
const essayMax = (questions = []) => roundPoints(
	questions.reduce((total, question) => total + question.steps.reduce((sum, step) => sum + step.points, 0), 0),
);

function normalizeEssayQuestions(questions = []) {
	if (!Array.isArray(questions) || questions.length > 30)
		throw new HttpError(400, "Mỗi đề có thể có tối đa 30 câu tự luận.");
	return questions.map((question, index) => {
		const label = `Câu tự luận ${index + 1}`;
		const content = typeof question?.content === "string" ? question.content.trim() : "";
		const image = typeof question?.image === "string" ? question.image.trim() : "";
		if ((!content && !image) || content.length > 20000 || (image && !/^https:\/\/[^\s]+$/i.test(image)))
			throw new HttpError(400, `${label}: Hãy nhập đề hoặc tải ảnh hợp lệ.`);
		if (!Array.isArray(question.steps) || !question.steps.length || question.steps.length > 30)
			throw new HttpError(400, `${label}: Hãy nhập từ 1 đến 30 bước giải.`);
		const steps = question.steps.map((step, stepIndex) => {
			const text = typeof step?.text === "string" ? step.text.trim() : "";
			const points = step?.points;
			if (!text || text.length > 20000 || !Number.isFinite(points) || points <= 0 || points > 100 ||
				Math.abs(points - roundPoints(points)) > 1e-8)
				throw new HttpError(400, `${label}, bước ${stepIndex + 1}: Cần có lời giải và điểm dương, tối đa hai chữ số thập phân.`);
			return { text, points };
		});
		return { content, image, steps };
	});
}

module.exports = { normalizeEssayQuestions, essayMax, roundPoints };
