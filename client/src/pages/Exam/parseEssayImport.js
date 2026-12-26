export const essayImportExample = `[CÂU TỰ LUẬN 1]
Đề bài:
Giải phương trình \\(2x + 3 = 7\\).

Điểm tối đa: 1

Bước 1 — 0,5 điểm:
Chuyển vế được \\(2x = 4\\).

Bước 2 — 0,5 điểm:
Chia hai vế cho 2, suy ra \\(x = 2\\).
[HẾT CÂU]`;

export const essayImportGuide = `Đọc file, lấy phần tự luận và giải từng bước. Giữ nguyên đề, số câu và các ý a), b), c). Viết công thức bằng LaTeX. Giữ xuống dòng trong đề và trong lời giải.
Mỗi câu bắt đầu bằng [CÂU TỰ LUẬN <số câu>] và kết thúc bằng [HẾT CÂU]. Ghi Đề bài:, Điểm tối đa: và mỗi bước theo mẫu Bước 1 — 0,5 điểm:. Nếu có hình, ghi [HÌNH CÂU <số câu>] trên dòng riêng để tôi dán hình sau.
Dùng thang điểm có sẵn. Nếu không có, hỏi tôi tổng điểm rồi chia điểm theo từng bước. Tổng điểm các bước phải bằng điểm tối đa. Nếu chữ hoặc hình bị mờ, ghi [CẦN KIỂM TRA] và không đoán. Chỉ trả về các câu theo mẫu dưới đây, không thêm lời dẫn.

${essayImportExample}`;

const pointPattern = "\\d+(?:[.,]\\d{1,2})?";
const pointUnit = "(?:điểm|đ\\.?)";
const stepPattern = new RegExp(
	`^bước\\s+\\d+\\s*(?:[—–:.-]\\s*|\\(\\s*)(${pointPattern})\\s*${pointUnit}\\s*\\)?\\s*[:.]?\\s*(.*)$`, "i",
);
const titledStepPattern = new RegExp(
	`^bước\\s+\\d+\\s*[—–:.-]\\s*(.+?)\\s*\\(\\s*(${pointPattern})\\s*${pointUnit}\\s*\\)\\s*[:.]?$`, "i",
);
const totalPattern = new RegExp(`^(?:điểm tối đa|tổng điểm)\\s*:\\s*(${pointPattern})\\s*(?:${pointUnit})?[.]?$`, "i");
const toPoints = (text) => Number(text.replace(",", "."));
const toCents = (points) => Math.round(points * 100);
const questionHeader = /^\[\s*câu tự luận\s+(\d+)\s*\]\s*:?\s*$|^câu(?:\s+tự luận)?\s+(\d+)(?:\s*[.:)–—-]\s*(.*))?$/i;

export function parseEssayImport(source) {
	const questions = [];
	const errors = [];
	const seenNumbers = new Set();
	let question = null;
	let section = "prompt";
	let step = null;

	function finishQuestion() {
		if (!question) return;
		const { number, prompt, needsImage, declaredMax, steps } = question;
		const content = prompt.join("\n").trim();
		const parsedSteps = steps.map(({ points, lines }) => ({ points, text: lines.join("\n").trim() }));
		const cents = parsedSteps.reduce((sum, item) => sum + toCents(item.points), 0);
		const issues = question.issues;
		if (!content && !needsImage) issues.push("thiếu đề bài");
		if (content.length > 20000) issues.push("đề bài dài quá 20.000 ký tự");
		if (!parsedSteps.length || parsedSteps.length > 30) issues.push("cần từ 1 đến 30 bước giải theo mẫu");
		parsedSteps.forEach(({ text, points }, index) => {
			if (!text || text.length > 20000 || points <= 0 || points > 100)
				issues.push(`bước ${index + 1} cần lời giải và điểm từ 0,01 đến 100`);
		});
		if (declaredMax != null && cents !== toCents(declaredMax))
			issues.push(`tổng điểm các bước là ${(cents / 100).toLocaleString("vi-VN")}, khác điểm tối đa đã ghi`);
		if (/\[CẦN KIỂM TRA\]/i.test(content) || parsedSteps.some(({ text }) => /\[CẦN KIỂM TRA\]/i.test(text)))
			issues.push("còn nội dung được đánh dấu [CẦN KIỂM TRA]");
		if (issues.length) errors.push(`Câu ${number}: ${issues.join("; ")}.`);
		questions.push({ number, content, steps: parsedSteps, needsImage, maxPoints: cents / 100, key: `${number}:${content}` });
		question = null;
		step = null;
	}

	for (const raw of source.split(/\r\n?|\n/)) {
		// Chỉ bỏ Markdown trên dòng nhận diện. Nội dung đề và lời giải giữ nguyên.
		const line = raw.trim().replace(/^>+\s*/, "").replace(/^#{1,6}\s+/, "").replace(/\*\*|__/g, "").trim();
		if (/^(?:```|~~~)(?:\w+)?$/.test(line) || /^[-*_]{3,}$/.test(line)) continue;
		const header = line.match(questionHeader);
		if (header) {
			finishQuestion();
			const number = Number(header[1] || header[2]);
			question = {
				number, prompt: header[3] ? [header[3]] : [], steps: [], needsImage: false, declaredMax: null,
				issues: seenNumbers.has(number) ? ["số câu bị trùng"] : [],
			};
			seenNumbers.add(number);
			section = "prompt";
			continue;
		}
		if (/^\[\s*hết câu\s*\]$/i.test(line)) {
			finishQuestion();
			continue;
		}
		if (!question) continue;
		if (section === "prompt" && /^\[\s*hình(?:\s+câu\s+\d+)?\s*\]$/i.test(line)) {
			question.needsImage = true;
			continue;
		}
		const total = line.match(totalPattern);
		if (total) {
			if (question.declaredMax != null) question.issues.push("điểm tối đa bị ghi hai lần");
			question.declaredMax = toPoints(total[1]);
			section = "solution";
			step = null;
			continue;
		}
		const heading = line.match(stepPattern);
		const titledHeading = heading ? null : line.match(titledStepPattern);
		if (heading || titledHeading) {
			const points = toPoints(heading ? heading[1] : titledHeading[2]);
			const text = heading ? heading[2] : titledHeading[1];
			step = { points, lines: text ? [text] : [] };
			question.steps.push(step);
			section = "solution";
			continue;
		}
		if (/^bước\s+\d+\s*(?:[—–:.(\-]|$)/i.test(line)) {
			question.issues.push(`dòng “${line.slice(0, 80)}” chưa ghi điểm đúng mẫu`);
			step = null;
			section = "solution";
			continue;
		}
		if (/^(?:điểm tối đa|tổng điểm)\s*:/i.test(line)) {
			question.issues.push("điểm tối đa chưa đúng định dạng");
			continue;
		}
		if (/^lời giải(?: chi tiết)?\s*:?$/i.test(line)) {
			section = "solution";
			continue;
		}
		if (section === "prompt") {
			const promptLabel = line.match(/^đề(?: bài)?\s*:\s*(.*)$/i);
			if (!promptLabel || promptLabel[1]) question.prompt.push(promptLabel ? promptLabel[1] : raw);
		} else if (step) {
			step.lines.push(raw);
		} else if (line) {
			question.issues.push("có lời giải chưa nằm dưới tiêu đề Bước kèm điểm");
		}
	}
	finishQuestion();
	if (source.trim() && !questions.length) errors.push("Chưa thấy tiêu đề [CÂU TỰ LUẬN 1] hoặc Câu 1.");
	return { questions, errors };
}
