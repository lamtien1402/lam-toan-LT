export const questionTypes = [
	{ type: "trueFalse", label: "Đúng / Sai", hint: "4 mệnh đề" },
	{ type: "matching", label: "Nối cột", hint: "4 ý · 6 lựa chọn" },
	{ type: "mcq", label: "Trắc nghiệm", hint: "4 phương án" },
	{ type: "shortAnswer", label: "Trả lời ngắn", hint: "Nhập đáp án" },
];

// Mỗi câu trắc nghiệm nhập riêng có một nhóm riêng, giữ nguyên nhóm cũ của đề.
export function appendQuestions(sections, rows) {
	const next = {
		trueFalse: [...sections.trueFalse],
		matching: [...sections.matching],
		mcqGroups: [...sections.mcqGroups],
		shortAnswer: [...sections.shortAnswer],
	};
	for (const { type, question } of rows) {
		if (type === "mcq") next.mcqGroups.push({ passage: "", imageUrl: "", questions: [question] });
		else next[type].push(question);
	}
	return next;
}

// Keep the original answer keys even when a section is omitted.
export function getParts(sections) {
	let number = 0;
	const parts = [];
	for (const info of questionTypes) {
		const rows = info.type === "mcq"
			? (sections.mcqGroups || []).flatMap((group, sectionIndex) =>
				(group.questions || []).map((question, subIndex) => ({ question, group, sectionIndex, subIndex })))
			: (sections[info.type] || []).map((question, sectionIndex) => ({ question, sectionIndex }));
		if (!rows.length) continue;
		const roman = ["I", "II", "III", "IV"][parts.length];
		parts.push({
			...info, roman,
			rows: rows.map((row) => ({ ...info, ...row, roman, number: ++number })),
		});
	}
	return parts;
}
