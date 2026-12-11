const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

const FONT_DIR = path.join(path.dirname(require.resolve("dejavu-fonts-ttf/package.json")), "ttf");
const REGULAR = path.join(FONT_DIR, "DejaVuSans.ttf");
const BOLD = path.join(FONT_DIR, "DejaVuSans-Bold.ttf");

const SYMBOLS = {
	cdot: "·", times: "×", Rightarrow: "⇒", Leftrightarrow: "⇔", in: "∈", notin: "∉",
	cap: "∩", cup: "∪", setminus: "\\", varnothing: "∅", pi: "π", alpha: "α", beta: "β",
	Delta: "Δ", Omega: "Ω", infty: "∞", le: "≤", leq: "≤", ge: "≥", geq: "≥", neq: "≠", ne: "≠",
	approx: "≈", pm: "±", to: "→", forall: "∀", exists: "∃", perp: "⊥", parallel: "∥",
	mid: "|", sum: "∑", int: "∫", dots: "…", cdots: "⋯", circ: "°",
};
const SUPER = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹", n: "ⁿ", "+": "⁺", "-": "⁻" };
const SUB = { 0: "₀", 1: "₁", 2: "₂", 3: "₃", 4: "₄", 5: "₅", 6: "₆", 7: "₇", 8: "₈", 9: "₉", n: "ₙ" };

// Giữ chỗ cho ngoặc nhọn thật, phân biệt với ngoặc nhóm của LaTeX
const OPEN_BRACE = "";
const CLOSE_BRACE = "";

const mapChars = (value, table, fallback) =>
	[...value].every((c) => table[c]) ? [...value].map((c) => table[c]).join("") : fallback;

const wrap = (value) => (/^[\w.,√π]+$/u.test(value) ? value : `(${value})`);

// PDF không dựng được LaTeX nên chuyển công thức sang ký hiệu Unicode dễ đọc
const delatex = (input) => {
	let s = input
		.replace(/\*\*/g, "")
		.replace(/\\begin\{cases\}/g, `${OPEN_BRACE} `)
		.replace(/\\end\{cases\}/g, ` ${CLOSE_BRACE}`)
		.replace(/\\\\/g, " ; ")
		.replace(/\$/g, "")
		.replace(/\{,\}/g, ",")
		.replace(/\\left|\\right/g, "")
		.replace(/\\[,;!]/g, " ")
		.replace(/\\\{/g, OPEN_BRACE)
		.replace(/\\\}/g, CLOSE_BRACE)
		.replace(/\\%/g, "%")
		.replace(/\\mathbb\{(\w)\}/g, (_, c) => ({ R: "ℝ", N: "ℕ", Z: "ℤ", Q: "ℚ" })[c] ?? c);

	// Xử lý từ trong ra ngoài vì các ngoặc có thể lồng nhau
	const inner = /\\(?:d?frac)\{([^{}]*)\}\{([^{}]*)\}/;
	const rules = [
		[inner, (_, a, b) => `${wrap(a)}/${wrap(b)}`],
		[/\\sqrt\[3\]\{([^{}]*)\}/, (_, a) => `∛${wrap(a)}`],
		[/\\sqrt\{([^{}]*)\}/, (_, a) => `√${wrap(a)}`],
		[/\\text\{([^{}]*)\}/, "$1"],
		[/\\vec\{([^{}]*)\}/, "$1⃗"],
		[/\\overrightarrow\{([^{}]*)\}/, "vectơ $1"],
		[/\\widehat\{([^{}]*)\}/, "góc $1"],
		[/\\bar\{([^{}]*)\}/, "$1̄"],
		[/\\int_\{?([^{}\s^]+)\}?\^\{?([^{}\s]+)\}?/, "∫[$1→$2] "],
		[/\^\{([^{}]*)\}/, (_, a) => mapChars(a, SUPER, `^(${a})`)],
		[/_\{([^{}]*)\}/, (_, a) => mapChars(a, SUB, `_${a}`)],
	];
	let changed = true;
	while (changed) {
		changed = false;
		for (const [pattern, replacement] of rules) {
			if (pattern.test(s)) {
				s = s.replace(pattern, replacement);
				changed = true;
			}
		}
	}

	return s
		.replace(/\^\\circ/g, "°")
		.replace(/\\([a-zA-Z]+)/g, (_, name) => SYMBOLS[name] ?? name)
		.replace(/\^(\w)/g, (_, c) => SUPER[c] ?? `^${c}`)
		.replace(/_(\w)/g, (_, c) => SUB[c] ?? `_${c}`)
		.replace(/[{}]/g, "")
		.replaceAll(OPEN_BRACE, "{")
		.replaceAll(CLOSE_BRACE, "}")
		.replace(/[ \t]+/g, " ")
		.trim();
};

// sections: [{ heading, lines: [chuỗi có thể chứa LaTeX] }]
const writePdf = (filePath, { title, subtitle, sections }) =>
	new Promise((resolve, reject) => {
		const doc = new PDFDocument({ size: "A4", margin: 56, info: { Title: delatex(title) } });
		const stream = fs.createWriteStream(filePath);
		doc.pipe(stream);
		stream.on("finish", resolve);
		stream.on("error", reject);
		doc.on("error", reject);

		doc.registerFont("regular", REGULAR);
		doc.registerFont("bold", BOLD);

		doc.font("bold").fontSize(17).fillColor("#17463c").text(delatex(title), { align: "center" });
		doc.moveDown(0.3);
		doc.font("regular").fontSize(10).fillColor("#667").text(subtitle, { align: "center" });
		doc.moveDown(1);

		for (const { heading, lines } of sections) {
			doc.font("bold").fontSize(12.5).fillColor("#17463c").text(delatex(heading));
			doc.moveDown(0.3);
			doc.font("regular").fontSize(10.5).fillColor("#1b2b33");
			for (const line of lines) {
				doc.text(delatex(line), { lineGap: 2.5 });
				doc.moveDown(0.25);
			}
			doc.moveDown(0.6);
		}
		doc.end();
	});

module.exports = { writePdf, delatex };
