const { randomInt } = require("node:crypto");
const { candidateFields, candidateNumberLength, shortColumns } = require("../../shared/paperExam.json");
const { HttpError } = require("./http");

const generateCandidateNumber = () =>
	String(randomInt(10 ** candidateNumberLength)).padStart(candidateNumberLength, "0");
const generatePaperExamCode = () => String(randomInt(10000)).padStart(4, "0");

function matchesPaperExamCode(marked, code) {
	return typeof code === "string" && /^\d{4}$/.test(code) &&
		Array.isArray(marked) && marked.length === 4 &&
		Array.from(code).every((digit, index) => marked[index] === digit);
}

const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));

function validatePaperIdentity(paper, candidateNumber, { requireCandidateNumber = true } = {}) {
	const details = paper?.details;
	const missing = Object.entries(candidateFields).filter(([key]) =>
		typeof details?.[key] !== "string" || !details[key].trim() || details[key].length > 120,
	).map(([, label]) => label);

	for (const [field, message] of [
		["writtenNumber", "Hãy ghi đủ số báo danh được cấp."],
		["markedNumber", "Hãy tô số báo danh khớp với số được cấp."],
	]) {
		if (!requireCandidateNumber) break;
		const digits = paper?.[field];
		if (!Array.isArray(digits) || digits.length !== candidateNumberLength ||
			digits.some((digit, index) => digit !== candidateNumber?.[index]))
			missing.push(message);
	}
	if (missing.length) throw new HttpError(400, `Kiểm tra thông tin trên phiếu: ${missing.join(" · ")}`);
}

function readCells(cells, marked) {
	if (cells === undefined) return Array(shortColumns).fill("");
	if (!Array.isArray(cells) || cells.length !== shortColumns ||
		cells.some((cell, index) => typeof cell !== "string" || !/^(?:[0-9.,-])?$/.test(cell) ||
			(marked && ((cell === "-" && index !== 0) || (cell === "," && (index === 0 || index === 3)) || cell === "."))))
		throw new HttpError(400, "Dữ liệu tô trả lời ngắn không hợp lệ.");
	return cells;
}

function validatePaperShortAnswers({ paper, answers, shortQuestions, idField }) {
	const entries = isRecord(paper?.short) ? paper.short : {};
	const shortKeys = new Set(shortQuestions.map(String));
	// Short answers are graded only from the two rows of cells sent by the paper sheet.
	const validAnswers = answers.filter((answer) => !shortKeys.has(String(answer?.[idField])));
	const invalidShort = [];

	shortQuestions.forEach((key, index) => {
		const entry = Object.hasOwn(entries, String(key)) ? entries[String(key)] : undefined;
		if (entry !== undefined && !isRecord(entry)) throw new HttpError(400, "Dữ liệu tô trả lời ngắn không hợp lệ.");
		const written = readCells(entry?.written, false);
		const marked = readCells(entry?.marked, true);
		if (!written.some(Boolean) && !marked.some(Boolean)) return;
		const value = marked.join("");
		const cellsMatch = written.every((symbol, column) => symbol === marked[column]);
		const noGaps = marked.every((cell, column) => cell === (value[column] || ""));
		if (!cellsMatch || !noGaps || !/^-?\d+(?:,\d+)?$/.test(value)) {
			invalidShort.push(index + 1);
			return;
		}
		validAnswers.push({ [idField]: key, selectedOption: value });
	});

	return { answers: validAnswers, invalidShort };
}

module.exports = { generateCandidateNumber, generatePaperExamCode, matchesPaperExamCode, validatePaperIdentity, validatePaperShortAnswers };
