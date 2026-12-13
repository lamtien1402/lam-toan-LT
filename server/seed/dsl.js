// Công cụ sinh câu hỏi: đáp án được tính bằng công thức, RNG cố định để seed lặp lại được
const { MCQ_OPTIONS } = require("../constants");
const raw = String.raw;

const makeRng = (seed) => {
	let state = seed >>> 0;
	const next = () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	const int = (min, max) => min + Math.floor(next() * (max - min + 1));
	const pick = (list) => list[int(0, list.length - 1)];
	return {
		next,
		int,
		pick,
		// Số nguyên khác 0
		nz: (min, max) => {
			let value = 0;
			while (value === 0) value = int(min, max);
			return value;
		},
		chance: (p) => next() < p,
		shuffle: (list) => {
			const copy = [...list];
			for (let i = copy.length - 1; i > 0; i--) {
				const j = int(0, i);
				[copy[i], copy[j]] = [copy[j], copy[i]];
			}
			return copy;
		},
	};
};

const round4 = (x) => Math.round(x * 1e4) / 1e4;
const fmt = (x) => String(round4(x)).replace(".", "{,}");
const M = (x) => `$${fmt(x)}$`;
const gcd = (a, b) => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
const C = (n, k) => (k < 0 || k > n ? 0 : fact(n) / (fact(k) * fact(n - k)));
const A = (n, k) => fact(n) / fact(n - k);

// Phân số tối giản dạng LaTeX, không có dấu $
const frac = (a, b) => {
	const g = gcd(a, b) || 1;
	let n = a / g;
	let d = b / g;
	if (d < 0) [n, d] = [-n, -d];
	if (d === 1) return String(n);
	return `${n < 0 ? "-" : ""}\\frac{${Math.abs(n)}}{${d}}`;
};
const F = (a, b) => `$${frac(a, b)}$`;

// Phân số nhân với pi, ví dụ \frac{3\pi}{4}
const piFrac = (a, b) => {
	const g = gcd(a, b) || 1;
	const n = a / g;
	const d = b / g;
	const top = `${Math.abs(n) === 1 ? "" : Math.abs(n)}\\pi`;
	const sign = n < 0 ? "-" : "";
	return d === 1 ? `${sign}${top}` : `${sign}\\frac{${top}}{${d}}`;
};

const sgn = (x) => (x < 0 ? `- ${-x}` : `+ ${x}`);

// Đa thức theo hệ số bậc cao trước, poly([1,-3,2]) -> x^{2} - 3x + 2
const poly = (coefs, v = "x") => {
	const degree = coefs.length - 1;
	let out = "";
	coefs.forEach((c, i) => {
		if (!c) return;
		const p = degree - i;
		const abs = Math.abs(c);
		const body = `${abs === 1 && p > 0 ? "" : fmt(abs)}${p > 0 ? v : ""}${p > 1 ? `^{${p}}` : ""}`;
		if (out) out += c < 0 ? ` - ${body}` : ` + ${body}`;
		else out = c < 0 ? `-${body}` : body;
	});
	return out || "0";
};

const surd = (k, s) => {
	if (s === 1) return String(k);
	if (k === 1) return `\\sqrt{${s}}`;
	return `${k}\\sqrt{${s}}`;
};

const cplx = (a, b) => {
	if (b === 0) return String(a);
	const im = Math.abs(b) === 1 ? "i" : `${Math.abs(b)}i`;
	if (a === 0) return `${b < 0 ? "-" : ""}${im}`;
	return `${a} ${b < 0 ? "-" : "+"} ${im}`;
};

const templates = [];

// make(r) trả về { q, a, w: [đáp án sai], e: lời giải }
const T = (grade, topic, difficulty, count, make) => {
	templates.push({ grade, topic, difficulty, count, make });
};

// Câu hỏi lý thuyết viết tay, đáp án đúng luôn là phần tử đầu của options
const fixed = [];
const Q = (grade, topic, difficulty, q, options, e) => {
	fixed.push({ grade, topic, difficulty, q, options, e });
};

const text = (value) => (typeof value === "number" ? M(value) : value);

// Bỏ hệ số 1 thừa (1x -> x) và đặt số âm trong ngoặc khi đứng sau phép toán
const tidy = (value) =>
	value
		.replace(/(?<![\d,.])1(?=[xyz](?![a-zA-Z]))/g, "")
		.replace(/([+-] |\\cdot )-(\d+)/g, "$1(-$2)");

const finalize = (template, q, correct, wrong, e, r) => {
	const position = r.int(0, 3);
	const texts = r.shuffle(wrong.slice(0, 3));
	texts.splice(position, 0, correct);
	return {
		content: tidy(q),
		options: texts.map((value, i) => ({ label: MCQ_OPTIONS[i], text: tidy(value) })),
		correctAnswer: MCQ_OPTIONS[position],
		explanation: tidy(e),
		topic: template.topic,
		grade: template.grade,
		difficulty: template.difficulty,
	};
};

const buildOptions = (item) => {
	const correct = text(item.a);
	const wrong = [];
	const add = (value) => {
		const option = text(value);
		if (option !== correct && !wrong.includes(option)) wrong.push(option);
	};
	item.w.forEach(add);
	if (typeof item.a === "number") {
		for (const delta of [1, -1, 2, -2, 3, 5, -5, 10])
			if (wrong.length < 3) add(item.a + delta);
	}
	return wrong.length >= 3 ? { correct, wrong } : null;
};

const buildQuestions = (seed = 20261108) => {
	const r = makeRng(seed);
	const output = [];
	const seen = new Set();

	for (const template of templates) {
		let produced = 0;
		for (let tries = 0; tries < template.count * 40 && produced < template.count; tries++) {
			const item = template.make(r);
			if (!item) continue;
			const key = `${template.grade}|${item.q}`;
			if (seen.has(key)) continue;
			const options = buildOptions(item);
			if (!options) continue;
			seen.add(key);
			output.push(finalize(template, item.q, options.correct, options.wrong, item.e, r));
			produced += 1;
		}
	}

	for (const item of fixed) {
		const [correct, ...wrong] = item.options;
		output.push(finalize(item, item.q, correct, wrong, item.e, r));
	}
	return output;
};

module.exports = {
	raw,
	makeRng,
	fmt,
	M,
	F,
	gcd,
	lcm,
	fact,
	C,
	A,
	frac,
	piFrac,
	sgn,
	poly,
	surd,
	cplx,
	T,
	Q,
	round4,
	buildQuestions,
};
