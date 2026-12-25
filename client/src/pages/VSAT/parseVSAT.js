import { questionTypes } from "./vsatSections.js";
import { splitAnswerTable } from "./examAnswerTable.js";

const markers = {
	trueFalse: "abcd",
	mcq: "ABCD",
	matching: "1234ABCDEF",
	shortAnswer: "",
};

const header = /^c(?:â|a)u(?:\s+hỏi)?\s*(\d+)(?:\s*[.:)：．]|(?=\s|$))\s*/i;
const bareHeader = /^(\d+)\s*[.):：．](?!\d)\s*/;
const option = /^(?!\d\.\d)([a-fA-F1-9])\s*[).:：．]\s*/;
const answerKey = /^(?:đáp án đúng|đáp án|đáp số)(?=\s|[:.：]|$)\s*[:.：]?\s*/i;
const solution = /^(?:lời giải(?:\s+chi tiết)?|hướng dẫn giải|bài giải|giải thích|giải)(?:\s+câu\s*\d+)?\s*(?:[:.：]|$)\s*/i;
const solutionsHeading = /^(?:phần\s+)?(?:lời giải(?:\s+chi tiết)?|hướng dẫn giải|bài giải)\s*[:：.]?$/i;
const column = /^cột\s*[12]\s*[:.]?$/i;
const sectionHeader = /^phần\s+(?:[ivxlcdm]+|\d+)(?:[.:)]|\s|$)/i;
const shortTag = /^\[TLN\]\s*/i;
const standaloneSection = /^(?:trắc nghiệm(?: 4 (?:phương án|lựa chọn))?|đúng\s*[/–-]?\s*sai|trả lời ngắn|nối cột|ghép cột)\s*[:.]?$/i;
const examHeading = /^(?:đề thi|đề kiểm tra|môn\s*:|thời gian\s*:)/i;

// Không tìm dấu đầu câu hoặc phương án bên trong công thức LaTeX.
function maskMath(text) {
	return text.replace(/\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$/g,
		(math) => math.replace(/[^\n]/g, "\uE000"));
}

// Only unwrap Markdown on structural labels. Keep emphasis inside the question.
function cleanLine(line) {
	const original = line.trim();
	const cleaned = original
		.replace(/^(?:>\s*|#{1,6}\s+|[-*•]\s+)/, "")
		.replace(/^\*\*(c(?:â|a)u(?:\s+hỏi)?\s*\d+|\d+|[a-f]|cột\s*[12]|đáp án đúng|đáp án|đáp số|(?:lời giải(?:\s+chi tiết)?|hướng dẫn giải|bài giải|giải thích|giải)(?:\s+câu\s*\d+)?)([.):：．]?)\*\*/i, "$1$2")
		.replace(/^\*\*\(([a-fA-F])\)\*\*/, "$1)")
		.replace(/^\(([a-fA-F1-9])\)\s*/, "$1) ")
		.trim();
	return [header, bareHeader, option, column, answerKey, solution].some((pattern) => pattern.test(cleaned)) ? cleaned : original;
}

function splitSolutionSection(source, mode) {
	const lines = source.split("\n");
	const masked = maskMath(source).split("\n");
	for (let i = 0; i < lines.length; i++) {
		const label = masked[i].trim().replace(/^#{1,6}\s+/, "").replace(/^\*\*(.*?)\*\*$/, "$1");
		if (!solutionsHeading.test(label)) continue;
		const tail = lines.slice(i + 1);
		const first = tail.findIndex((line) => line.trim() && !/^[-*]{3,}$/.test(line.trim()));
		if (first < 0 || !header.test(cleanLine(tail[first]))) continue;
		const head = lines.slice(0, i).join("\n");
		const known = new Set(splitQuestions(splitAnswerTable(head).source, mode).map((block) => block.number));
		const entries = new Map();
		const duplicates = new Set();
		let number;
		for (let j = first; j < tail.length; j++) {
			const line = tail[j];
			const marker = !masked[i + j + 1].trim().startsWith("\uE000") && header.exec(cleanLine(line));
			if (marker) {
				number = Number(marker[1]);
				if (entries.has(number)) duplicates.add(number);
				else entries.set(number, []);
				const firstLine = cleanLine(line).slice(marker[0].length).replace(solution, "");
				if (firstLine) entries.get(number).push(firstLine);
			} else if (number !== undefined) entries.get(number).push(line);
		}
		// Một dòng “Lời giải:” trống giữa hai câu vẫn thuộc phần câu hỏi.
		if (![...entries.keys()].some((id) => known.has(id))) continue;
		return { source: head, entries, duplicates };
	}
	return { source, entries: new Map(), duplicates: new Set() };
}

function sectionType(line) {
	if (/đúng\s*[/–-]?\s*sai/i.test(line)) return "trueFalse";
	if (/trả lời ngắn|đáp số ngắn/i.test(line)) return "shortAnswer";
	if (/nối cột|ghép cột/i.test(line)) return "matching";
	if (/trắc nghiệm/i.test(line)) return "mcq";
}

function splitQuestions(source, mode) {
	const normalized = source.normalize("NFC")
		.replace(/\r\n?/g, "\n")
		.replace(/[\u200B\uFEFF]/g, "")
		// Some chat exports double the delimiters. Keep LaTeX commands and matrix row breaks.
		.replace(/\\\\\(([\s\S]*?)\\\\\)/g, "\\($1\\)")
		.replace(/\\\\\[([\s\S]*?)\\\\\]/g, "\\[$1\\]");
	const shadow = maskMath(normalized);
	const explicit = /^\s*(?:(?:[-*•]|#{1,6})\s+)?\*{0,2}c(?:â|a)u(?:\s+hỏi)?\s*\d+/im.test(shadow);
	const firstContent = shadow.split("\n").map((line) => line.trim().replace(/^#{1,6}\s+/, "").replace(/^\*\*(.*?)\*\*/, "$1"))
		.find((line) => line && !sectionHeader.test(line) && !standaloneSection.test(line) && !examHeading.test(line) && !/^```\w*$/.test(line));
	const allowBare = !explicit && mode !== "matching" && !/^\s*cột\s*[12]/im.test(shadow) &&
		bareHeader.test(cleanLine(firstContent || ""));
	const lines = normalized.split("\n");
	const maskedLines = shadow.split("\n");
	const blocks = [];
	let block;
	let hint;
	let previousNumber;
	function addLine(raw, protectedLine) {
		if (/^\s*(?:```\w*|---+)\s*$/.test(raw)) return;
		const heading = protectedLine.trim().replace(/^#{1,6}\s+/, "").replace(/^\*\*(.*?)\*\*/, "$1");
		if (sectionHeader.test(heading) || standaloneSection.test(heading)) {
			hint = sectionType(heading);
			block = undefined;
			return;
		}
		if (/^(?:[-–—]+\s*)?hết(?:\s*[-–—]+)?$/i.test(heading)) return;
		if (!block && (explicit || allowBare) && examHeading.test(heading)) return;
		const line = protectedLine.trim().startsWith("\uE000") ? raw : cleanLine(raw);
		const structural = protectedLine.trim().startsWith("\uE000") ? "" : line;
		const start = header.exec(structural) || (allowBare ? bareHeader.exec(structural) : null);
		if (start) {
			block = { number: Number(start[1]), lines: [line.slice(start[0].length)], hint, numbered: true };
			previousNumber = block.number;
			blocks.push(block);
		} else if (block || line) {
			if (!block) {
				block = { number: (previousNumber || 0) + 1, lines: [], hint };
				blocks.push(block);
			}
			block.lines.push(raw);
		}
	}
	for (let i = 0; i < lines.length; i++) {
		const raw = lines[i];
		const masked = maskedLines[i];
		// Một số văn bản Word gom cả đề vào cùng một dòng.
		const inlineHeaders = /(?:^|[\s;])(?<label>\*{0,2}c(?:â|a)u(?:\s+hỏi)?\s*(\d+)\s*(?:\*\*)?\s*[.:)：．](?:\*\*)?)/gi;
		let offset = 0;
		for (const match of masked.matchAll(inlineHeaders)) {
			const start = match.index + match[0].length - match.groups.label.length;
			if (start === 0 || !masked.slice(offset, start).trim()) continue;
			const prefix = cleanLine(raw.slice(offset, start));
			const currentNumber = Number(header.exec(prefix)?.[1] || previousNumber);
			if (!currentNumber || Number(match[2]) !== currentNumber + 1) continue;
			addLine(raw.slice(offset, start), masked.slice(offset, start));
			offset = start;
		}
		addLine(raw.slice(offset), masked.slice(offset));
	}
	return blocks;
}

// Tách các lựa chọn nằm chung dòng, chỉ nhận ký hiệu ngoài công thức.
function expandInlineChoices(lines) {
	const rawMasks = maskMath(lines.join("\n")).split("\n");
	const cleanedLines = lines.map((raw, i) => rawMasks[i].trim().startsWith("\uE000") ? raw : cleanLine(raw));
	const maskedLines = maskMath(cleanedLines.join("\n")).split("\n");
	let inDetails = false;
	return lines.flatMap((raw, i) => {
		const line = cleanedLines[i];
		const masked = maskedLines[i];
		const canReadMarker = !masked.trim().startsWith("\uE000");
		if (canReadMarker && (solution.test(line) || answerKey.test(line))) inDetails = true;
		if (inDetails) return [raw];
		const pattern = /(?:^|\s)(?<label>\*{0,2}(?:[a-fA-F](?:\*\*)?\s*[).:：．]|\([a-fA-F]\))(?:\*\*)?)/g;
		const matches = [...masked.matchAll(pattern)].map((match) => ({
			start: match.index + match[0].length - match.groups.label.length,
			label: match.groups.label.match(/[a-fA-F]/)[0],
		}));
		if (!matches.length) return [line];
		const atStart = !masked.slice(0, matches[0].start).trim();
		const sequence = [matches[0]];
		for (const match of matches.slice(1)) {
			if (match.label.toUpperCase().charCodeAt(0) === sequence.at(-1).label.toUpperCase().charCodeAt(0) + 1) sequence.push(match);
		}
		if (!atStart && sequence.length < 2) return [line];
		const details = [];
		if (/[df]/i.test(sequence.at(-1).label)) {
			const detailPattern = /\s(?<label>\*{0,2}(?:đáp án đúng|đáp án|đáp số|lời giải|hướng dẫn giải|giải thích)(?:\*\*)?\s*[:：](?:\*\*)?)/gi;
			for (const match of masked.matchAll(detailPattern)) {
				const start = match.index + match[0].length - match.groups.label.length;
				if (start > sequence.at(-1).start) details.push(start);
			}
		}
		const pieces = [];
		if (!atStart) pieces.push(line.slice(0, sequence[0].start).trim());
		for (let j = 0; j < sequence.length; j++) {
			const start = sequence[j].start;
			const end = sequence[j + 1]?.start ?? details[0] ?? line.length;
			pieces.push(cleanLine(line.slice(start, end)));
		}
		for (let j = 0; j < details.length; j++) {
			pieces.push(cleanLine(line.slice(details[j], details[j + 1] ?? line.length)));
		}
		if (details.length) inDetails = true;
		return pieces;
	});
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

export function importedAnswerPatch(row, text) {
	const answers = parseKey(row.type, text);
	if (!answers.length) return null;
	const { question } = row;
	if (row.type === "trueFalse") return { statements: question.statements.map((item, index) => ({ ...item, correct: item.correct ?? answers[index] })) };
	if (row.type === "matching") return { leftItems: question.leftItems.map((item, index) => ({ ...item, correctOption: item.correctOption || answers[index] })) };
	if (row.type === "mcq") return { correctAnswer: answers[0] };
	return { acceptedAnswersText: answers.join("; ") };
}

function parseBlock({ number, lines, hint, numbered }, mode) {
	const stem = [];
	const items = [];
	const explanation = [];
	let target = stem;
	let key;
	let hasColumns = false;
	let inSolution = false;

	const expanded = expandInlineChoices(lines);
	const maskedLines = maskMath(expanded.join("\n")).split("\n");
	for (let i = 0; i < expanded.length; i++) {
		if (inSolution) {
			explanation.push(expanded[i]);
			continue;
		}
		const structural = !maskedLines[i].trim().startsWith("\uE000");
		const line = structural ? cleanLine(expanded[i]) : expanded[i];
		if (structural && solution.test(line)) {
			inSolution = true;
			const firstLine = line.replace(solution, "");
			if (firstLine) explanation.push(firstLine);
			continue;
		}
		if (structural && answerKey.test(line)) {
			if (key !== undefined) throw new Error("Có hai dòng đáp án. Mỗi câu cần bắt đầu bằng Câu 1., Câu 2., …");
			key = [];
			target = key;
			target.push(line.replace(answerKey, ""));
			continue;
		}
		if (structural && column.test(line)) {
			hasColumns = true;
			continue;
		}
		const match = structural ? option.exec(line) : null;
		if (match) {
			if (key) throw new Error("Đặt dòng đáp án sau tất cả các ý.");
			target = [line.slice(match[0].length)];
			items.push({ label: match[1], lines: target });
		} else {
			target.push(line);
		}
	}

	const content = stem.join("\n").trim();
	const prompt = content.replace(shortTag, "");
	if (!prompt) throw new Error("Thiếu nội dung trước các ý.");
	let labels = items.map((item) => item.label).join("");
	let type;
	if (shortTag.test(content)) type = "shortAnswer";
	else if (mode) type = mode;
	else if (hasColumns || /\d/.test(labels)) type = "matching";
	else if (hint) type = hint;
	else if (/[a-f]/.test(labels)) type = "trueFalse";
	else if (labels) type = "mcq";
	else if (key || numbered) type = "shortAnswer";
	else throw new Error("Chưa nhận ra dạng câu. Đặt mỗi ý trên một dòng hoặc ghi [TLN] trước câu trả lời ngắn.");
	if (mode || hint) labels = type === "trueFalse" ? labels.toLowerCase() : labels.toUpperCase();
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
	const detail = explanation.join("\n");
	if (detail.trim()) {
		question.showExplanation = true;
		question.explanation = detail;
	}
	return { ...questionTypes.find((info) => info.type === type), number, question,
		answerOrigin: answers.length ? "source" : undefined };
}

export function parseVSAT(source, mode = "") {
	const rows = [];
	const errors = [];
	const rejected = [];
	const warnings = [];
	const trailingTable = splitAnswerTable(source);
	const solutions = splitSolutionSection(trailingTable.source, mode);
	const table = splitAnswerTable(solutions.source);
	const blocks = splitQuestions(table.source, mode);
	const frequencies = new Map();
	for (const block of blocks) frequencies.set(block.number, (frequencies.get(block.number) || 0) + 1);
	const unresolved = new Set([...table.ambiguous, ...trailingTable.ambiguous]);
	const unresolvedSolutions = new Set(solutions.duplicates);
	const solutionFor = (number) => {
		const lines = solutions.entries.get(number);
		if (!lines) return "";
		if (frequencies.get(number) !== 1 || solutions.duplicates.has(number)) {
			unresolvedSolutions.add(number);
			return "";
		}
		const detail = lines.join("\n");
		return detail.trim() ? detail : "";
	};
	for (let i = 0; i < blocks.length; i++) {
		const block = blocks[i];
		try {
			const row = { ...parseBlock(block, mode), sourceIndex: i };
			const answer = trailingTable.answers.get(block.number) ?? table.answers.get(block.number);
			if (answer && !row.answerOrigin) {
				if (frequencies.get(block.number) !== 1) unresolved.add(block.number);
				else {
					try {
						Object.assign(row.question, importedAnswerPatch(row, answer));
						row.answerOrigin = "source";
					} catch {
						unresolved.add(block.number);
					}
				}
			}
			const detail = solutionFor(block.number);
			if (detail && !row.question.explanation) Object.assign(row.question, { explanation: detail, showExplanation: true });
			rows.push(row);
		} catch (error) {
			errors.push(`Câu ${block.number}: ${error.message}`);
			const section = questionTypes.find((item) => item.type === block.hint);
			const detail = solutionFor(block.number);
			const original = block.lines.join("\n");
			const suffix = detail && !block.lines.some((line) => solution.test(cleanLine(line))) ? `\nLời giải:\n${detail}` : "";
			rejected.push(`${section ? `Phần I. ${section.label}\n` : ""}Câu ${block.number}. ${original}${suffix}`);
		}
	}
	if (unresolved.size) warnings.push(`Kiểm tra bảng đáp án ở câu ${[...unresolved].join(", ")}. Số câu bị trùng hoặc đáp án chưa khớp dạng.`);
	for (const number of solutions.entries.keys()) {
		if (!frequencies.has(number)) unresolvedSolutions.add(number);
	}
	if (unresolvedSolutions.size) warnings.push(`Chưa ghép được lời giải câu ${[...unresolvedSolutions].join(", ")}. Hãy kiểm tra số câu trong phần lời giải.`);
	return { rows, errors, rejected, warnings };
}
