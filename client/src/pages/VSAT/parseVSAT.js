import { questionTypes } from "./vsatSections.js";

const markers = {
	trueFalse: "abcd",
	mcq: "ABCD",
	matching: "1234ABCDEF",
	shortAnswer: "",
};

const header = /^câu\s*(\d+)(?:\s*[.:)]|(?=\s|$))\s*/i;
const option = /^(?!\d\.\d)([a-fA-F1-9])\s*[).:]\s*/;
const answerKey = /^(?:đáp án đúng|đáp án|đáp số)(?=\s|[:.：]|$)\s*[:.：]?\s*/i;
const solution = /^(?:lời giải|hướng dẫn giải|giải thích)\s*(?:[:.：]|$)\s*/i;
const column = /^cột\s*[12]\s*[:.]?$/i;

// Only unwrap Markdown on structural labels. Keep emphasis inside the question.
function cleanLine(line) {
	const original = line.trim();
	const cleaned = original
		.replace(/^(?:>\s*|#{1,6}\s+|[-*•]\s+)/, "")
		.replace(/^\*\*(câu\s*\d+|[a-f1-9]|cột\s*[12]|đáp án đúng|đáp án|đáp số|lời giải|hướng dẫn giải|giải thích)([.):：]?)\*\*/i, "$1$2")
		.trim();
	return [header, option, column, answerKey, solution].some((pattern) => pattern.test(cleaned)) ? cleaned : original;
}

function splitQuestions(source) {
	const lines = source.normalize("NFC")
		.replace(/\r\n?/g, "\n")
		.replace(/[\u200B\uFEFF]/g, "")
		// Some chat exports double the delimiters. Keep LaTeX commands and matrix row breaks.
		.replace(/\\\\\(([\s\S]*?)\\\\\)/g, "\\($1\\)")
		.replace(/\\\\\[([\s\S]*?)\\\\\]/g, "\\[$1\\]")
		.split("\n");
	const blocks = [];
	let block;
	for (const raw of lines) {
		if (/^\s*(?:```\w*|---+)\s*$/.test(raw)) continue;
		const line = cleanLine(raw);
		const start = header.exec(line);
		if (start) {
			block = { number: Number(start[1]), lines: [line.slice(start[0].length)] };
			blocks.push(block);
		} else if (block || line) {
			if (!block) {
				block = { number: 1, lines: [] };
				blocks.push(block);
			}
			block.lines.push(line);
		}
	}
	return blocks;
}

function parseKey(type, text) {
	if (!text) return [];
	if (type === "shortAnswer") {
		const answers = text.split(";").map((s) => s.trim()
			.replace(/^\$(.+)\$$|^\\\((.+)\\\)$/, "$1$2")
			.replace(/^\\d?frac\{(-?\d+)\}\{(\d+)\}$/, "$1/$2")
			.trim()).filter(Boolean);
		if (!answers.length) throw new Error("Thiếu đáp án ngắn.");
		return answers;
	}
	const key = text.toUpperCase().replace(/[\s,;|/]+/g, "");
	if (type === "trueFalse") {
		const values = key.replaceAll("ĐÚNG", "Đ").replaceAll("SAI", "S").replaceAll("D", "Đ");
		if (!/^[ĐS]{4}$/.test(values)) throw new Error("Cần 4 đáp án theo thứ tự a–d, ví dụ Đ S Đ S.");
		return [...values].map((v) => v === "Đ");
	}
	if (type === "matching") {
		if (!/^[A-F]{4}$/.test(key)) throw new Error("Cần 4 chữ cái theo thứ tự 1–4, ví dụ B F A C.");
		return [...key];
	}
	if (!/^[A-D]$/.test(key)) throw new Error("Chọn một đáp án trắc nghiệm từ A đến D.");
	return [key];
}

function parseBlock({ number, lines }) {
	const stem = [];
	const items = [];
	const explanation = [];
	let target = stem;
	let key;
	let hasColumns = false;
	let inSolution = false;

	for (const line of lines) {
		if (inSolution) {
			explanation.push(line);
			continue;
		}
		if (solution.test(line)) {
			inSolution = true;
			explanation.push(line.replace(solution, ""));
			continue;
		}
		if (answerKey.test(line)) {
			if (key !== undefined) throw new Error("Có hai dòng đáp án. Mỗi câu cần bắt đầu bằng Câu 1., Câu 2., …");
			key = [];
			target = key;
			target.push(line.replace(answerKey, ""));
			continue;
		}
		if (column.test(line)) {
			hasColumns = true;
			continue;
		}
		const match = option.exec(line);
		if (match) {
			if (key) throw new Error("Đặt dòng đáp án sau tất cả các ý.");
			target = [line.slice(match[0].length)];
			items.push({ label: match[1], lines: target });
		} else {
			target.push(line);
		}
	}

	const content = stem.join("\n").trim();
	const short = /^\[TLN\]\s*/i;
	const prompt = content.replace(short, "");
	if (!prompt) throw new Error("Thiếu nội dung trước các ý.");
	const labels = items.map((item) => item.label).join("");
	let type;
	if (short.test(content)) type = "shortAnswer";
	else if (hasColumns || /\d/.test(labels)) type = "matching";
	else if (/[a-f]/.test(labels)) type = "trueFalse";
	else if (labels) type = "mcq";
	else if (key) type = "shortAnswer";
	else throw new Error("Chưa nhận ra dạng câu. Đặt mỗi ý trên một dòng hoặc ghi [TLN] trước câu trả lời ngắn.");
	if (labels !== markers[type]) {
		if (type === "shortAnswer") throw new Error("Câu [TLN] không có phương án lựa chọn.");
		throw new Error(`Cần đủ các ý ${[...markers[type]].join(", ")} theo thứ tự, mỗi ý trên một dòng. Đã nhận ${[...labels].join(", ") || "0 ý"}.`);
	}
	const values = items.map((item) => {
		const value = item.lines.join("\n").trim();
		if (!value) throw new Error(`Ý ${item.label} chưa có nội dung.`);
		return value;
	});
	const answers = parseKey(type, key?.join(" ").trim());
	const question = { prompt, imageUrl: "", points: 6 };
	if (type === "trueFalse") {
		question.statements = values.map((content, i) => ({ content, correct: answers[i] ?? null }));
	} else if (type === "matching") {
		question.leftItems = values.slice(0, 4).map((content, i) => ({ content, correctOption: answers[i] || "" }));
		question.rightOptions = values.slice(4).map((text, i) => ({ label: labels[i + 4], text }));
	} else if (type === "mcq") {
		question.options = values.map((text, i) => ({ label: labels[i], text }));
		question.correctAnswer = answers[0] || "";
	} else {
		question.acceptedAnswersText = answers.join("; ");
	}
	const detail = explanation.join("\n").trim();
	if (detail) {
		question.showExplanation = true;
		question.explanation = detail;
	}
	return { ...questionTypes.find((info) => info.type === type), number, question };
}

export function parseVSAT(source) {
	const rows = [];
	const errors = [];
	for (const block of splitQuestions(source)) {
		try {
			rows.push(parseBlock(block));
		} catch (error) {
			errors.push(`Câu ${block.number}: ${error.message}`);
		}
	}
	return { rows, errors };
}
