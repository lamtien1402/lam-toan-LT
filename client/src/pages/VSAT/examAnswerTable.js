const keyHeading = /^\s*(?:\*\*)?(?:bảng\s+)?(?:đáp án|đáp số)(?:\s+(?:tham khảo|trắc nghiệm))?\s*[:：]?\s*(?:\*\*)?\s*$/gim;
const validCell = /^(?:[A-F]|(?:Đúng|Sai|[ĐDSA-F])(?:[\s,;/-]+(?:Đúng|Sai|[ĐDSA-F])){3}|[+-]?\d+(?:[.,]\d+)?(?:\/\d+)?|\$[^$\n]{1,60}\$)$/iu;
const cells = (line) => line.trim().replace(/^\||\|$/g, "").split(/\t+|\s*\|\s*|\s{2,}/).map((item) => item.trim()).filter(Boolean);

function readGrid(lines) {
	const result = [];
	for (let i = 0; i < lines.length; i += 2) {
		const labels = cells(lines[i]);
		const answers = cells(lines[i + 1] || "");
		if (!/^câu(?:\s+số)?\s*:?$/i.test(labels[0] || "")) return [];
		const numbers = labels.slice(1);
		const keys = /^đáp án\s*:?$/i.test(answers[0] || "") ? answers.slice(1) : answers;
		if (numbers.length && numbers.length === keys.length &&
			numbers.every((number) => /^\d+$/.test(number)) && keys.every((key) => validCell.test(key))) {
			result.push(...numbers.map((number, index) => [Number(number), keys[index]]));
		} else return [];
	}
	return result;
}

function readPairs(lines) {
	const result = [];
	for (const line of lines) {
		const matches = [...line.matchAll(/(?:^|[\s;|])(?:câu\s*)?(\d{1,4})(?:\s*[.):：=]\s*(?!\d[.,]\d)|\s+(?=[A-FĐS])|(?=[A-F]\b))/gi)];
		if (!matches.length || matches[0].index !== 0) return [];
		for (let i = 0; i < matches.length; i++) {
			const match = matches[i];
			const answer = line.slice(match.index + match[0].length, matches[i + 1]?.index).trim()
				.replace(/[;|,]\s*$/, "");
			if (!validCell.test(answer)) return [];
			result.push([Number(match[1]), answer]);
		}
	}
	return result;
}

export function splitAnswerTable(source) {
	const normalized = source.replace(/\r\n?/g, "\n");
	const headings = [...normalized.matchAll(keyHeading)].reverse();
	for (const heading of headings) {
		const lines = normalized.slice(heading.index + heading[0].length).split("\n")
			.map((line) => line.trim()).filter((line) => line && !/^[|\s:-]+$/.test(line));
		const grid = readGrid(lines);
		const entries = grid.length ? grid : readPairs(lines);
		// Một đáp án riêng của câu vẫn được xử lý bởi bộ tách câu hiện tại.
		if (!entries.length || !/\d/.test(normalized.slice(0, heading.index))) continue;
		const answers = new Map();
		const ambiguous = new Set();
		for (const [number, answer] of entries) {
			if (answers.has(number) && answers.get(number) !== answer) ambiguous.add(number);
			answers.set(number, answer);
		}
		for (const number of ambiguous) answers.delete(number);
		return { source: normalized.slice(0, heading.index).trimEnd(), answers, ambiguous };
	}
	return { source: normalized, answers: new Map(), ambiguous: new Set() };
}
