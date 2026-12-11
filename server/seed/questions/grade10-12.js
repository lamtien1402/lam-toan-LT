const { raw, F, fmt, frac, sgn, poly, surd, piFrac, cplx, C, A, fact, T, Q, round4 } = require("../dsl");

const TRIPLES = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]];
const setText = (values) => `$\\{${[...values].sort((a, b) => a - b).join("; ")}\\}$`;
const pointBad = (r, test, range = 6) => {
	for (;;) {
		const [x, y] = [r.int(-range, range), r.int(-range, range)];
		if (!test(x, y)) return `$(${x}; ${y})$`;
	}
};

// ======================= LỚP 10 =======================
let topic = "Mệnh đề - Tập hợp";
const sample = (r, n) => r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, n);
T(10, topic, "easy", 12, (r) => {
	const a = sample(r, 5), b = sample(r, 5);
	const inter = a.filter((v) => b.includes(v));
	if (!inter.length) return null;
	return { q: raw`Cho $A = ${setText(a).slice(1, -1)}$ và $B = ${setText(b).slice(1, -1)}$. Tập $A \cap B$ là:`, a: setText(inter), w: [setText([...new Set([...a, ...b])]), setText(a), setText(b)], e: "Giao gồm các phần tử thuộc cả hai tập." };
});
T(10, topic, "easy", 12, (r) => {
	const a = sample(r, 4), b = sample(r, 4);
	return { q: raw`Cho $A = ${setText(a).slice(1, -1)}$ và $B = ${setText(b).slice(1, -1)}$. Số phần tử của $A \cup B$ là:`, a: new Set([...a, ...b]).size, w: [a.filter((v) => b.includes(v)).length, 8 === new Set([...a, ...b]).size ? 7 : 8, new Set([...a, ...b]).size + 1], e: "Liệt kê các phần tử của hợp, mỗi phần tử một lần." };
});
T(10, topic, "medium", 12, (r) => {
	const a = sample(r, 6), b = sample(r, 4);
	const diff = a.filter((v) => !b.includes(v));
	if (!diff.length || diff.length === a.length) return null;
	return { q: raw`Cho $A = ${setText(a).slice(1, -1)}$ và $B = ${setText(b).slice(1, -1)}$. Tập $A \setminus B$ là:`, a: setText(diff), w: [setText(a.filter((v) => b.includes(v))), setText(b), setText(a)], e: "Hiệu gồm phần tử thuộc $A$ mà không thuộc $B$." };
});
T(10, topic, "medium", 8, (r) => {
	const n = r.int(2, 9);
	return { q: `Tập hợp có $${n}$ phần tử có bao nhiêu tập con?`, a: 2 ** n, w: [2 * n, n * n === 2 ** n ? n * n + 1 : n * n, 2 ** n - 1], e: `Số tập con là $2^{${n}} = ${2 ** n}$.` };
});
T(10, topic, "hard", 10, (r) => {
	const [t, m, b] = [r.int(30, 45), r.int(15, 25), r.int(12, 22)];
	const both = r.int(4, 11);
	if (m + b - both > t) return null;
	return { q: `Lớp có $${t}$ học sinh, $${m}$ em giỏi Toán, $${b}$ em giỏi Văn và $${both}$ em giỏi cả hai môn. Số học sinh không giỏi môn nào là:`, a: t - (m + b - both), w: [t - m - b < 0 ? 1 : t - m - b, t - both, m + b - both], e: `Số em giỏi ít nhất một môn là $${m + b - both}$, nên đáp án là $${t - (m + b - both)}$.` };
});
Q(10, topic, "easy", "Phủ định của mệnh đề \"$\\forall x \\in \\mathbb{R}, x^2 \\ge 0$\" là:", ["$\\exists x \\in \\mathbb{R}, x^2 < 0$", "$\\forall x \\in \\mathbb{R}, x^2 < 0$", "$\\exists x \\in \\mathbb{R}, x^2 \\ge 0$", "$\\forall x \\in \\mathbb{R}, x^2 \\le 0$"], "Phủ định của $\\forall$ là $\\exists$ và đổi dấu tính chất.");
Q(10, topic, "easy", "Câu nào sau đây **không** phải là mệnh đề?", ["Hôm nay trời đẹp quá!", "$2 + 3 = 5$", "$7$ là số chẵn", "Hà Nội là thủ đô của Việt Nam"], "Câu cảm thán không có tính đúng sai.");
Q(10, topic, "medium", "Mệnh đề \"Nếu $P$ thì $Q$\" có mệnh đề đảo là:", ["Nếu $Q$ thì $P$", "Nếu không $P$ thì không $Q$", "$P$ và $Q$", "$P$ hoặc $Q$"], "Đổi vai trò giả thiết và kết luận.");
Q(10, topic, "medium", "Tập $(-\\infty; 3] \\cap (1; +\\infty)$ bằng:", ["$(1; 3]$", "$[1; 3]$", "$(1; 3)$", "$(-\\infty; +\\infty)$"], "Lấy phần chung của hai khoảng.");

topic = "Bất phương trình bậc nhất hai ẩn";
T(10, topic, "medium", 14, (r) => {
	const [a, b, c] = [r.nz(-4, 4), r.nz(-4, 4), r.int(-8, 8)];
	const ok = (x, y) => a * x + b * y < c;
	let x, y;
	do { x = r.int(-5, 5); y = r.int(-5, 5); } while (!ok(x, y));
	return { q: `Điểm nào sau đây thuộc miền nghiệm của bất phương trình $${poly([a, 0], "x")} ${b < 0 ? "-" : "+"} ${Math.abs(b) === 1 ? "" : Math.abs(b)}y < ${c}$?`, a: `$(${x}; ${y})$`, w: [pointBad(r, ok), pointBad(r, ok), pointBad(r, ok), pointBad(r, ok)], e: `Thay tọa độ vào được $${a * x + b * y} < ${c}$ (đúng).` };
});
T(10, topic, "hard", 10, (r) => {
	const [a, b, s] = [r.int(1, 5), r.int(1, 5), r.int(4, 12)];
	const p = [[0, 0], [s, 0], [0, s]];
	const best = Math.max(...p.map(([x, y]) => a * x + b * y));
	if (a === b) return null;
	return { q: `Giá trị lớn nhất của $F = ${a}x + ${b}y$ trên miền $x \\ge 0$, $y \\ge 0$, $x + y \\le ${s}$ là:`, a: best, w: [(a + b) * s, Math.min(a, b) * s, 0], e: `Xét các đỉnh $(0;0)$, $(${s};0)$, $(0;${s})$, giá trị lớn nhất là $${best}$.` };
});
Q(10, topic, "easy", "Bất phương trình nào sau đây là bất phương trình bậc nhất hai ẩn?", ["$2x - 3y > 1$", "$x^2 + y > 0$", "$xy < 3$", "$x + y^2 \\le 2$"], "Dạng $ax + by < c$ với $a, b$ không đồng thời bằng $0$.");

topic = "Hàm số bậc hai";
T(10, topic, "easy", 12, (r) => {
	const [a, h, k] = [r.nz(-3, 3), r.int(-5, 5), r.int(-6, 6)];
	return { q: `Trục đối xứng của parabol $y = ${poly([a, -2 * a * h, a * h * h + k])}$ là:`, a: `$x = ${h}$`, w: [`$x = ${-h === h ? h + 1 : -h}$`, `$x = ${k === h ? h + 2 : k}$`, `$y = ${h}$`], e: raw`$x = -\frac{b}{2a} = ${h}$.` };
});
T(10, topic, "medium", 12, (r) => {
	const [a, h, k] = [r.nz(-3, 3), r.nz(-5, 5), r.int(-6, 6)];
	return { q: `Đỉnh của parabol $y = ${poly([a, -2 * a * h, a * h * h + k])}$ là:`, a: `$I(${h}; ${k})$`, w: [`$I(${-h}; ${k})$`, `$I(${h}; ${-k === k ? k + 1 : -k})$`, `$I(${k === h ? h + 1 : k}; ${h})$`], e: raw`$x_I = -\frac{b}{2a} = ${h}$, thay vào được $y_I = ${k}$.` };
});
T(10, topic, "medium", 12, (r) => {
	const [a, h, k] = [r.int(1, 4), r.int(-5, 5), r.int(-9, 9)];
	return { q: `Giá trị nhỏ nhất của hàm số $y = ${poly([a, -2 * a * h, a * h * h + k])}$ là:`, a: k, w: [h === k ? k + 1 : h, a * h * h + k === k ? k - 1 : a * h * h + k, k + a], e: `Hàm đạt nhỏ nhất tại đỉnh, giá trị $${k}$.` };
});
T(10, topic, "easy", 10, (r) => {
	const [a, b, c] = [r.nz(-5, 5), r.nz(-9, 9), r.nz(-9, 9)];
	return { q: `Đồ thị hàm số $y = ${poly([a, b, c])}$ cắt trục tung tại điểm có tung độ:`, a: c, w: [a === c ? c + 1 : a, b === c ? c + 2 : b, 0 === c ? 1 : 0], e: `Cho $x = 0$ được $y = ${c}$.` };
});
T(10, topic, "hard", 10, (r) => {
	const [a, h, k] = [r.nz(-2, 2), r.int(-3, 3), r.int(-4, 4)];
	const b = -2 * a * h, c = a * h * h + k;
	const x = h + r.nz(-3, 3);
	return { q: `Parabol $y = ax^2 + bx + c$ có đỉnh $I(${h}; ${k})$ và đi qua $A(${x}; ${a * x * x + b * x + c})$. Giá trị của $a$ là:`, a, w: [-a, k === a ? a + 2 : k, h === a ? a + 3 : h], e: `Viết $y = a(x ${sgn(-h)})^2 ${sgn(k)}$ rồi thay tọa độ $A$.`.replace("+ 0)", ")").replace("- 0)", ")") };
});

topic = "Dấu của tam thức bậc hai";
T(10, topic, "medium", 14, (r) => {
	const p = r.int(-8, 6), q = p + r.int(1, 8);
	return { q: `Tập nghiệm của bất phương trình $${poly([1, -(p + q), p * q])} < 0$ là:`, a: `$(${p}; ${q})$`, w: [`$(-\\infty; ${p}) \\cup (${q}; +\\infty)$`, `$[${p}; ${q}]$`, "$\\varnothing$"], e: `Tam thức có hai nghiệm $${p}$, $${q}$ và âm trong khoảng hai nghiệm.` };
});
T(10, topic, "medium", 14, (r) => {
	const p = r.int(-8, 6), q = p + r.int(1, 8);
	return { q: `Tập nghiệm của bất phương trình $${poly([1, -(p + q), p * q])} \\ge 0$ là:`, a: `$(-\\infty; ${p}] \\cup [${q}; +\\infty)$`, w: [`$[${p}; ${q}]$`, `$(-\\infty; ${p}) \\cup (${q}; +\\infty)$`, `$(${p}; ${q})$`], e: "Trong trái ngoài cùng dấu với hệ số $a = 1 > 0$." };
});
T(10, topic, "hard", 12, (r) => {
	const b = 2 * r.int(1, 7);
	return { q: `Tìm $m$ để $x^2 + ${b}x + m > 0$ với mọi $x \\in \\mathbb{R}$.`, a: `$m > ${(b * b) / 4}$`, w: [`$m < ${(b * b) / 4}$`, `$m \\ge ${(b * b) / 4 + 1}$`, `$m > ${-(b * b) / 4}$`], e: raw`Cần $\Delta < 0$: $${b * b} - 4m < 0$ nên $m > ${(b * b) / 4}$.` };
});
T(10, topic, "hard", 10, (r) => {
	const x = r.int(2, 9), c = r.int(1, 6);
	const inner = x * x - c;
	if (inner <= 0) return null;
	return { q: raw`Nghiệm dương của phương trình $\sqrt{x^2 - ${c}} = \sqrt{${inner}}$ là:`, a: x, w: [x + 1, inner === x ? x + 2 : inner, c === x ? x + 3 : c], e: `Bình phương hai vế: $x^2 = ${x * x}$, chọn $x = ${x}$.` };
});

topic = "Hệ thức lượng trong tam giác";
const COS60 = [[3, 8, 7], [5, 8, 7], [7, 15, 13], [8, 15, 13], [5, 21, 19], [16, 21, 19]];
T(10, topic, "medium", 12, (r) => {
	const [b, c, a] = r.pick(COS60), k = r.int(1, 3);
	return { q: raw`Tam giác $ABC$ có $AB = ${c * k}$, $AC = ${b * k}$, $\widehat{A} = 60^\circ$. Độ dài $BC$ là:`, a: a * k, w: [(b + c) * k, (c - b) * k + 1, a * k + 1], e: raw`$BC^2 = AB^2 + AC^2 - AB \cdot AC = ${(a * k) ** 2}$.` };
});
T(10, topic, "easy", 12, (r) => {
	const [b, c] = [2 * r.int(2, 10), 2 * r.int(2, 10)];
	return { q: raw`Tam giác $ABC$ có $AB = ${c}$, $AC = ${b}$, $\widehat{A} = 30^\circ$. Diện tích tam giác là:`, a: (b * c) / 4, w: [(b * c) / 2, b * c, (b + c) / 2 === (b * c) / 4 ? (b * c) / 4 + 1 : (b + c) / 2], e: raw`$S = \frac{1}{2} AB \cdot AC \sin A = ${(b * c) / 4}$.` };
});
T(10, topic, "medium", 10, (r) => {
	const a = r.int(2, 30);
	return { q: raw`Tam giác $ABC$ có $BC = ${a}$ và $\widehat{A} = 30^\circ$. Bán kính đường tròn ngoại tiếp là:`, a, w: [2 * a, a % 2 === 0 ? a / 2 : a + 1, a + 2], e: raw`$\frac{BC}{\sin A} = 2R$ nên $R = ${a}$.` };
});
T(10, topic, "hard", 10, (r) => {
	const [a, b, c] = r.pick([[13, 14, 15], [5, 5, 6], [5, 5, 8], [7, 15, 20], [9, 10, 17], [10, 13, 13]]);
	const p = (a + b + c) / 2, s = Math.sqrt(p * (p - a) * (p - b) * (p - c));
	return { q: `Tam giác có ba cạnh $${a}, ${b}, ${c}$. Diện tích tam giác là:`, a: s, w: [(a * b) / 2 === s ? s + 1 : (a * b) / 2, p, s + 2], e: `Dùng công thức Heron với $p = ${p}$.` };
});
Q(10, topic, "easy", "Định lý cosin trong tam giác $ABC$ là:", ["$a^2 = b^2 + c^2 - 2bc\\cos A$", "$a^2 = b^2 + c^2 + 2bc\\cos A$", "$a = b\\cos A + c$", "$a^2 = b^2 - c^2$"], "Công thức định lý cosin.");

topic = "Vectơ";
T(10, topic, "easy", 12, (r) => {
	const [a, b, c, d] = [r.int(-7, 7), r.int(-7, 7), r.int(-7, 7), r.int(-7, 7)];
	return { q: raw`Cho $\vec{a} = (${a}; ${b})$, $\vec{b} = (${c}; ${d})$. Tọa độ $\vec{a} + \vec{b}$ là:`, a: `$(${a + c}; ${b + d})$`, w: [`$(${a - c}; ${b - d})$`, `$(${a * c}; ${b * d})$`, `$(${a + d}; ${b + c})$`], e: "Cộng theo từng tọa độ." };
});
T(10, topic, "easy", 10, (r) => {
	const [a, b, c] = r.pick(TRIPLES), k = r.int(1, 3);
	return { q: raw`Độ dài vectơ $\vec{u} = (${a * k}; ${b * k})$ là:`, a: c * k, w: [(a + b) * k, c * k * c * k, c * k + 1], e: raw`$|\vec{u}| = \sqrt{${(a * k) ** 2} + ${(b * k) ** 2}} = ${c * k}$.` };
});
T(10, topic, "medium", 12, (r) => {
	const [a, b, c, d] = [r.nz(-7, 7), r.nz(-7, 7), r.nz(-7, 7), r.nz(-7, 7)];
	return { q: raw`Tích vô hướng của $\vec{a} = (${a}; ${b})$ và $\vec{b} = (${c}; ${d})$ là:`, a: a * c + b * d, w: [a * d + b * c === a * c + b * d ? a * c + b * d + 1 : a * d + b * c, a * c - b * d === a * c + b * d ? a * c + b * d + 2 : a * c - b * d, a + b + c + d], e: raw`$\vec{a} \cdot \vec{b} = ${a} \cdot ${c} + ${b} \cdot ${d} = ${a * c + b * d}$.` };
});
T(10, topic, "hard", 12, (r) => {
	const [a, b, k] = [r.nz(-6, 6), r.nz(-6, 6), r.nz(-3, 3)];
	const m = k * a;
	return { q: raw`Giá trị của $m$ để $\vec{u} = (${a}; ${b})$ vuông góc với $\vec{v} = (${-b * k}; m)$ là:`, a: m, w: [-m, b * k === m ? m + 1 : b * k, a === m ? m + 2 : a], e: raw`$${a} \cdot (${-b * k}) + ${b}m = 0$ nên $m = ${m}$.` };
});
Q(10, topic, "easy", "Với ba điểm $A, B, C$ bất kỳ, đẳng thức nào đúng (quy tắc ba điểm)?", ["$\\overrightarrow{AB} + \\overrightarrow{BC} = \\overrightarrow{AC}$", "$\\overrightarrow{AB} + \\overrightarrow{AC} = \\overrightarrow{BC}$", "$\\overrightarrow{AB} - \\overrightarrow{AC} = \\overrightarrow{BC}$", "$\\overrightarrow{AB} + \\overrightarrow{CB} = \\overrightarrow{AC}$"], "Quy tắc ba điểm.");
Q(10, topic, "medium", "$G$ là trọng tâm tam giác $ABC$ khi và chỉ khi:", ["$\\overrightarrow{GA} + \\overrightarrow{GB} + \\overrightarrow{GC} = \\vec{0}$", "$\\overrightarrow{GA} = \\overrightarrow{GB}$", "$\\overrightarrow{AG} = \\overrightarrow{BC}$", "$GA = GB = GC$"], "Tính chất trọng tâm.");

topic = "Tọa độ trong mặt phẳng";
T(10, topic, "easy", 12, (r) => {
	const [a, b, c] = r.pick(TRIPLES), [x, y] = [r.int(-6, 6), r.int(-6, 6)];
	return { q: `Khoảng cách giữa hai điểm $A(${x}; ${y})$ và $B(${x + a}; ${y + b})$ là:`, a: c, w: [a + b, c + 1, c * c], e: raw`$AB = \sqrt{${a * a} + ${b * b}} = ${c}$.` };
});
T(10, topic, "easy", 12, (r) => {
	const [x, y, u, v] = [r.int(-8, 8), r.int(-8, 8), r.int(-8, 8), r.int(-8, 8)];
	if ((x + u) % 2 || (y + v) % 2) return null;
	return { q: `Trung điểm của đoạn $AB$ với $A(${x}; ${y})$, $B(${u}; ${v})$ là:`, a: `$(${(x + u) / 2}; ${(y + v) / 2})$`, w: [`$(${x + u}; ${y + v})$`, `$(${(u - x) / 2}; ${(v - y) / 2})$`, `$(${(y + v) / 2}; ${(x + u) / 2})$`], e: "Trung bình cộng tọa độ." };
});
T(10, topic, "medium", 12, (r) => {
	const [x0, y0, d] = [r.int(-6, 6), r.int(-6, 6), r.int(1, 6)];
	const [A, B, H] = r.pick([[3, 4, 5], [4, 3, 5], [5, 12, 13], [12, 5, 13]]);
	const c = d * H - A * x0 - B * y0;
	return { q: `Khoảng cách từ điểm $M(${x0}; ${y0})$ đến đường thẳng $${A}x + ${B}y ${c === 0 ? "" : sgn(c)} = 0$ là:`, a: d, w: [d * H, d + 1, d + 2], e: raw`$d = \frac{|${A} \cdot (${x0}) + ${B} \cdot (${y0}) ${sgn(c)}|}{${H}} = ${d}$.` };
});
T(10, topic, "medium", 12, (r) => {
	const [a, b, R] = [r.nz(-6, 6), r.nz(-6, 6), r.int(1, 8)];
	return { q: `Đường tròn $(x ${sgn(-a)})^2 + (y ${sgn(-b)})^2 = ${R * R}$ có tâm và bán kính là:`, a: `$I(${a}; ${b}), R = ${R}$`, w: [`$I(${-a}; ${-b}), R = ${R}$`, `$I(${a}; ${b}), R = ${R * R}$`, `$I(${-a}; ${-b}), R = ${R * R}$`], e: `Dạng chuẩn $(x-a)^2 + (y-b)^2 = R^2$.` };
});
T(10, topic, "hard", 12, (r) => {
	const [a, b, R] = [r.nz(-5, 5), r.nz(-5, 5), r.int(1, 7)];
	const c = a * a + b * b - R * R;
	return { q: `Bán kính của đường tròn $x^2 + y^2 ${sgn(-2 * a)}x ${sgn(-2 * b)}y ${c === 0 ? "" : sgn(c)} = 0$ là:`, a: R, w: [R * R, R + 1, R + 2], e: raw`$R = \sqrt{a^2 + b^2 - c} = \sqrt{${R * R}} = ${R}$.` };
});
T(10, topic, "medium", 10, (r) => {
	const [a, b, c] = [r.nz(-6, 6), r.nz(-6, 6), r.int(-9, 9)];
	return { q: `Một vectơ pháp tuyến của đường thẳng $${poly([a, 0], "x")} ${b < 0 ? "-" : "+"} ${Math.abs(b) === 1 ? "" : Math.abs(b)}y ${c === 0 ? "" : sgn(c)} = 0$ là:`, a: `$(${a}; ${b})$`, w: [`$(${b}; ${-a})$`, `$(${-b}; ${a})$`, `$(${a}; ${c === b ? b + 1 : c})$`], e: "Đường thẳng $ax + by + c = 0$ có vectơ pháp tuyến $(a; b)$." };
});

topic = "Thống kê";
T(10, topic, "easy", 12, (r) => {
	const vals = Array.from({ length: 6 }, () => r.int(3, 10));
	const s = vals.reduce((a, b) => a + b, 0);
	if (s % 6) return null;
	return { q: `Số trung bình của mẫu số liệu $${vals.join("; ")}$ là:`, a: s / 6, w: [s, Math.max(...vals) === s / 6 ? s / 6 + 1 : Math.max(...vals), s / 6 + 2], e: `$${s} : 6 = ${s / 6}$.` };
});
T(10, topic, "medium", 12, (r) => {
	const vals = Array.from({ length: 7 }, () => r.int(1, 30));
	const sorted = [...vals].sort((a, b) => a - b);
	return { q: `Trung vị của mẫu số liệu $${vals.join("; ")}$ là:`, a: sorted[3], w: [vals[3], sorted[2], sorted[4]], e: `Sắp xếp tăng dần: $${sorted.join("; ")}$; giá trị chính giữa là $${sorted[3]}$.` };
});
T(10, topic, "easy", 10, (r) => {
	const vals = Array.from({ length: 6 }, () => r.int(1, 40));
	const range = Math.max(...vals) - Math.min(...vals);
	return { q: `Khoảng biến thiên của mẫu số liệu $${vals.join("; ")}$ là:`, a: range, w: [Math.max(...vals), Math.min(...vals), range + 1], e: `$${Math.max(...vals)} - ${Math.min(...vals)} = ${range}$.` };
});
T(10, topic, "medium", 10, (r) => {
	const m = r.int(2, 9);
	const others = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => v !== m)).slice(0, 4);
	const list = r.shuffle([m, m, m, ...others]);
	return { q: `Mốt của mẫu số liệu $${list.join("; ")}$ là:`, a: m, w: others, e: `$${m}$ xuất hiện nhiều nhất.` };
});

topic = "Đại số tổ hợp";
T(10, topic, "easy", 12, (r) => {
	const [n, k] = [r.int(5, 12), r.int(2, 4)];
	return { q: raw`Giá trị của $C_{${n}}^{${k}}$ là:`, a: C(n, k), w: [A(n, k), C(n, k) * 2, n * k], e: raw`$C_{${n}}^{${k}} = \frac{${n}!}{${k}! \cdot ${n - k}!} = ${C(n, k)}$.` };
});
T(10, topic, "easy", 10, (r) => {
	const n = r.int(3, 7);
	return { q: `Có bao nhiêu cách xếp $${n}$ bạn thành một hàng dọc?`, a: fact(n), w: [n * n, 2 ** n, n], e: `Số hoán vị $${n}! = ${fact(n)}$.` };
});
T(10, topic, "medium", 12, (r) => {
	const [n, k] = [r.int(6, 12), r.int(2, 3)];
	return { q: `Từ $${n}$ học sinh, chọn $${k}$ em giữ $${k}$ chức vụ khác nhau. Số cách chọn là:`, a: A(n, k), w: [C(n, k), n * k, n ** k], e: `Chỉnh hợp chập $${k}$ của $${n}$: $${A(n, k)}$.` };
});
T(10, topic, "medium", 12, (r) => {
	const [b, g, x, y] = [r.int(4, 9), r.int(4, 9), r.int(1, 2), r.int(1, 2)];
	return { q: `Tổ có $${b}$ nam và $${g}$ nữ. Số cách chọn $${x}$ nam và $${y}$ nữ là:`, a: C(b, x) * C(g, y), w: [C(b, x) + C(g, y), C(b + g, x + y), A(b + g, x + y)], e: `Quy tắc nhân: $C_{${b}}^{${x}} \\cdot C_{${g}}^{${y}}$.` };
});
T(10, topic, "hard", 12, (r) => {
	const [n, k, a] = [r.int(4, 5), r.int(1, 3), r.int(2, 3)];
	return { q: `Hệ số của $x^{${k}}$ trong khai triển $(x + ${a})^{${n}}$ là:`, a: C(n, k) * a ** (n - k), w: [C(n, k), a ** (n - k), C(n, k) * a ** k === C(n, k) * a ** (n - k) ? C(n, k) * a ** k + 1 : C(n, k) * a ** k], e: `Số hạng tổng quát $C_{${n}}^{${n - k}} x^{${k}} ${a}^{${n - k}}$.` };
});
T(10, topic, "hard", 10, (r) => {
	const digits = r.int(4, 7);
	return { q: `Từ các chữ số $1, 2, ..., ${digits + 2}$ lập được bao nhiêu số tự nhiên có $3$ chữ số khác nhau?`, a: A(digits + 2, 3), w: [(digits + 2) ** 3, C(digits + 2, 3), 3 * (digits + 2)], e: `Chỉnh hợp chập $3$ của $${digits + 2}$ phần tử.` };
});

topic = "Xác suất";
T(10, topic, "medium", 14, (r) => {
	const [red, blue] = [r.int(3, 9), r.int(3, 9)];
	const total = C(red + blue, 2);
	return { q: `Hộp có $${red}$ bi đỏ và $${blue}$ bi xanh. Lấy ngẫu nhiên $2$ viên. Xác suất lấy được $2$ bi đỏ là:`, a: F(C(red, 2), total), w: [F(red, red + blue), F(C(blue, 2), total) === F(C(red, 2), total) ? F(1, 2) : F(C(blue, 2), total), F(red * blue, total)], e: raw`$\frac{C_{${red}}^2}{C_{${red + blue}}^2}$.` };
});
T(10, topic, "easy", 12, (r) => {
	const s = r.int(3, 11);
	const ways = 6 - Math.abs(7 - s);
	return { q: `Gieo hai xúc xắc cân đối. Xác suất để tổng số chấm bằng $${s}$ là:`, a: F(ways, 36), w: [F(ways + 1, 36), F(1, 6) === F(ways, 36) ? F(1, 12) : F(1, 6), F(ways + 3, 36)], e: `Có $${ways}$ kết quả thuận lợi.` };
});
T(10, topic, "hard", 12, (r) => {
	const [red, blue, k] = [r.int(4, 8), r.int(4, 8), 3];
	const total = C(red + blue, k), none = C(blue, k);
	return { q: `Hộp có $${red}$ bi đỏ và $${blue}$ bi xanh. Lấy ngẫu nhiên $3$ viên. Xác suất có ít nhất một bi đỏ là:`, a: F(total - none, total), w: [F(none, total), F(C(red, 3), total), F(red, red + blue)], e: "Dùng biến cố đối: không có bi đỏ nào." };
});
Q(10, topic, "easy", "Xác suất của một biến cố nằm trong khoảng:", ["$[0; 1]$", "$(0; 1)$", "$[0; 100]$", "$[-1; 1]$"], "$0 \\le P(A) \\le 1$.");

// ======================= LỚP 11 =======================
topic = "Lượng giác";
T(11, topic, "easy", 12, (r) => {
	const [deg, denom] = r.pick([[30, 6], [45, 4], [60, 3], [90, 2], [120, 3], [135, 4], [150, 6], [180, 1], [210, 6], [240, 3], [270, 2], [300, 3], [315, 4], [330, 6]]);
	const num = (deg * denom) / 180;
	return { q: `Đổi $${deg}^\\circ$ sang radian ta được:`, a: `$${piFrac(num, denom)}$`, w: [`$${piFrac(num + 1, denom)}$`, `$${piFrac(denom, num + 1)}$`, `$${piFrac(num, denom + 1)}$`], e: raw`$${deg} \cdot \frac{\pi}{180} = ${piFrac(num, denom)}$.` };
});
T(11, topic, "medium", 12, (r) => {
	const [a, b, c] = r.pick(TRIPLES);
	return { q: raw`Cho $\sin\alpha = \frac{${a}}{${c}}$ với $0 < \alpha < \frac{\pi}{2}$. Giá trị $\cos\alpha$ là:`, a: F(b, c), w: [F(-b, c), F(a, b), F(b, a)], e: raw`$\cos\alpha = \sqrt{1 - \sin^2\alpha} = ${frac(b, c)}$.` };
});
T(11, topic, "medium", 12, (r) => {
	const [a, b, c] = r.pick(TRIPLES);
	return { q: raw`Cho $\sin\alpha = \frac{${a}}{${c}}$, $\cos\alpha = \frac{${b}}{${c}}$. Giá trị của $\sin 2\alpha$ là:`, a: F(2 * a * b, c * c), w: [F(a * b, c * c), F(b * b - a * a, c * c), F(2 * a, c)], e: raw`$\sin 2\alpha = 2\sin\alpha\cos\alpha$.` };
});
T(11, topic, "medium", 12, (r) => {
	const [a, b, c] = r.pick(TRIPLES);
	return { q: raw`Cho $\cos\alpha = \frac{${b}}{${c}}$ và $\sin\alpha = \frac{${a}}{${c}}$. Giá trị $\cos 2\alpha$ là:`, a: F(b * b - a * a, c * c), w: [F(a * a - b * b, c * c), F(2 * a * b, c * c), F(2 * b, c)], e: raw`$\cos 2\alpha = \cos^2\alpha - \sin^2\alpha$.` };
});
T(11, topic, "easy", 12, (r) => {
	const k = r.int(2, 9), f = r.pick(["sin", "cos"]);
	return { q: raw`Chu kỳ tuần hoàn của hàm số $y = ${"\\" + f}(${k}x)$ là:`, a: `$${piFrac(2, k)}$`, w: [`$${piFrac(1, k)}$`, `$${2 * k}\\pi$`, `$${k}\\pi$`], e: raw`$T = \frac{2\pi}{|a|}$.` };
});
T(11, topic, "easy", 8, (r) => {
	const k = r.int(2, 9);
	return { q: raw`Chu kỳ tuần hoàn của hàm số $y = \tan(${k}x)$ là:`, a: `$${piFrac(1, k)}$`, w: [`$${piFrac(2, k)}$`, `$${k}\\pi$`, `$${piFrac(1, 2 * k)}$`], e: raw`$T = \frac{\pi}{|a|}$.` };
});
T(11, topic, "hard", 8, (r) => {
	const a = r.int(2, 9), b = r.int(1, 9);
	return { q: raw`Giá trị lớn nhất của hàm số $y = ${a}\sin x ${sgn(b)}$ là:`, a: a + b, w: [a, b - a, a * b === a + b ? a + b + 1 : a * b], e: raw`Vì $\sin x \le 1$ nên $y \le ${a + b}$.` };
});
Q(11, topic, "easy", "Nghiệm của phương trình $\\sin x = 0$ là:", ["$x = k\\pi, k \\in \\mathbb{Z}$", "$x = \\frac{\\pi}{2} + k\\pi$", "$x = k2\\pi$", "$x = \\frac{\\pi}{2} + k2\\pi$"], "Sin bằng $0$ tại các bội của $\\pi$.");
Q(11, topic, "easy", "Nghiệm của phương trình $\\cos x = 1$ là:", ["$x = k2\\pi, k \\in \\mathbb{Z}$", "$x = k\\pi$", "$x = \\frac{\\pi}{2} + k\\pi$", "$x = \\pi + k2\\pi$"], "Cos bằng $1$ tại $x = k2\\pi$.");
Q(11, topic, "medium", "Công thức nào đúng?", ["$\\cos(a + b) = \\cos a\\cos b - \\sin a\\sin b$", "$\\cos(a + b) = \\cos a + \\cos b$", "$\\sin(a + b) = \\sin a\\cos b - \\cos a\\sin b$", "$\\sin(a + b) = \\sin a + \\sin b$"], "Công thức cộng.");
Q(11, topic, "medium", "Hàm số nào sau đây là hàm số lẻ?", ["$y = \\sin x$", "$y = \\cos x$", "$y = x^2$", "$y = |x|$"], "$\\sin(-x) = -\\sin x$.");
Q(11, topic, "hard", "Phương trình $\\sin x = 2$ có bao nhiêu nghiệm?", ["Không có nghiệm", "Một nghiệm", "Hai nghiệm", "Vô số nghiệm"], "Vì $-1 \\le \\sin x \\le 1$.");

topic = "Dãy số - Cấp số cộng";
T(11, topic, "easy", 14, (r) => {
	const [u, d, n] = [r.int(-9, 12), r.nz(-6, 7), r.int(5, 30)];
	return { q: `Cấp số cộng có $u_1 = ${u}$, công sai $d = ${d}$. Số hạng $u_{${n}}$ là:`, a: u + (n - 1) * d, w: [u + n * d, u * n + d, u + (n + 1) * d], e: `$u_n = u_1 + (n-1)d = ${u + (n - 1) * d}$.` };
});
T(11, topic, "medium", 12, (r) => {
	const [u, d, n] = [r.int(-9, 12), r.nz(-5, 6), r.int(6, 25)];
	return { q: `Cấp số cộng có $u_1 = ${u}$, $d = ${d}$. Tổng $${n}$ số hạng đầu là:`, a: (n * (2 * u + (n - 1) * d)) / 2, w: [n * (2 * u + (n - 1) * d), (n * (u + (n - 1) * d)) / 2 === (n * (2 * u + (n - 1) * d)) / 2 ? u + 1 : Math.floor((n * (u + (n - 1) * d)) / 2), u + (n - 1) * d], e: raw`$S_n = \frac{n(2u_1 + (n-1)d)}{2}$.` };
});
T(11, topic, "medium", 12, (r) => {
	const [u, d, i, j] = [r.int(-9, 12), r.nz(-6, 6), r.int(2, 5), r.int(7, 12)];
	return { q: `Cấp số cộng có $u_{${i}} = ${u + (i - 1) * d}$ và $u_{${j}} = ${u + (j - 1) * d}$. Công sai là:`, a: d, w: [-d, u === d ? d + 2 : u, d + 1], e: raw`$d = \frac{u_{${j}} - u_{${i}}}{${j - i}} = ${d}$.` };
});
T(11, topic, "hard", 10, (r) => {
	const [a, b] = [r.int(1, 30), r.int(1, 9)];
	const u1 = a + b;
	const n = r.int(8, 20);
	return { q: `Dãy số có $u_n = ${b}n + ${a}$. Tổng $${n}$ số hạng đầu là:`, a: (n * (u1 + (a + b * n))) / 2, w: [a + b * n, n * u1, (n * (a + b * n)) / 2 + 1], e: `Đây là cấp số cộng với $u_1 = ${u1}$, $d = ${b}$.` };
});

topic = "Cấp số nhân";
T(11, topic, "easy", 12, (r) => {
	const [u, q, n] = [r.nz(-5, 5), r.pick([2, 3, -2]), r.int(3, 8)];
	return { q: `Cấp số nhân có $u_1 = ${u}$, công bội $q = ${q}$. Số hạng $u_{${n}}$ là:`, a: u * q ** (n - 1), w: [u * q ** n, u + q * (n - 1), -u * q ** (n - 1)], e: `$u_n = u_1 q^{n-1} = ${u * q ** (n - 1)}$.` };
});
T(11, topic, "medium", 12, (r) => {
	const [u, q, n] = [r.int(1, 5), r.pick([2, 3]), r.int(3, 8)];
	return { q: `Cấp số nhân có $u_1 = ${u}$, $q = ${q}$. Tổng $${n}$ số hạng đầu là:`, a: (u * (q ** n - 1)) / (q - 1), w: [u * q ** (n - 1), u * q ** n, (u * (q ** n - 1)) / (q - 1) + u], e: raw`$S_n = u_1 \frac{q^n - 1}{q - 1}$.` };
});
T(11, topic, "hard", 10, (r) => {
	const [p, q0] = r.pick([[1, 2], [1, 3], [2, 3], [1, 4], [1, 5]]);
	const u = r.int(1, 3) * q0;
	return { q: raw`Tổng của cấp số nhân lùi vô hạn có $u_1 = ${u}$, $q = \frac{${p}}{${q0}}$ là:`, a: F(u * q0, q0 - p), w: [F(u * p, q0), F(u * q0, q0 + p), u], e: raw`$S = \frac{u_1}{1 - q} = ${frac(u * q0, q0 - p)}$.` };
});
T(11, topic, "medium", 10, (r) => {
	const [p, q] = [r.int(1, 8), r.pick([2, 3, 4])];
	return { q: `Ba số $${p}; x; ${p * q * q}$ theo thứ tự lập thành cấp số nhân với $x > 0$. Giá trị $x$ là:`, a: p * q, w: [p + q, (p + p * q * q) / 2 === p * q ? p * q + 1 : (p + p * q * q) / 2, p * q * q], e: `$x^2 = ${p} \\cdot ${p * q * q}$ nên $x = ${p * q}$.` };
});

topic = "Giới hạn";
T(11, topic, "easy", 12, (r) => {
	const [a, b, c, d] = [r.int(1, 9), r.int(-9, 9), r.int(1, 9), r.int(1, 9)];
	return { q: raw`$\lim \frac{${poly([a, b], "n")}}{${poly([c, d], "n")}}$ bằng:`, a: F(a, c), w: [F(b === 0 ? 1 : b, d), "$+\\infty$", "$0$"], e: raw`Chia tử và mẫu cho $n$, giới hạn bằng $${frac(a, c)}$.` };
});
T(11, topic, "easy", 10, (r) => {
	const [a, b, c, x] = [r.nz(-4, 4), r.nz(-6, 6), r.int(-9, 9), r.nz(-3, 3)];
	return { q: raw`$\lim_{x \to ${x}} (${poly([a, b, c])})$ bằng:`, a: a * x * x + b * x + c, w: [a * x * x - b * x + c, a + b + c === a * x * x + b * x + c ? c - 1 : a + b + c, c === a * x * x + b * x + c ? c + 1 : c], e: "Hàm đa thức liên tục, thay trực tiếp." };
});
T(11, topic, "medium", 12, (r) => {
	const a = r.nz(-9, 9);
	return { q: raw`$\lim_{x \to ${a}} \frac{x^2 - ${a * a}}{x ${sgn(-a)}}$ bằng:`, a: 2 * a, w: [a, 0, a * a], e: `Phân tích tử rồi rút gọn: $x ${sgn(a)} \\to ${2 * a}$.` };
});
T(11, topic, "medium", 12, (r) => {
	const [a, b] = [r.nz(-7, 7), r.nz(-7, 7)];
	if (a === b) return null;
	return { q: raw`$\lim_{x \to ${a}} \frac{${poly([1, -(a + b), a * b])}}{x ${sgn(-a)}}$ bằng:`, a: a - b, w: [a + b, b - a, 0 === a - b ? 1 : 0], e: `Tử bằng $(x ${sgn(-a)})(x ${sgn(-b)})$, rút gọn rồi thay $x = ${a}$.` };
});
T(11, topic, "hard", 10, (r) => {
	const a = r.int(1, 9), k = r.pick([4, 9, 16, 25, 36]);
	if (a === k) return null;
	const root = Math.sqrt(k);
	return { q: raw`$\lim_{x \to ${a}} \frac{\sqrt{x ${sgn(k - a)}} - ${root}}{x - ${a}}$ bằng:`, a: F(1, 2 * root), w: [F(1, root), "$0$", F(2, root + 1)], e: raw`Nhân liên hợp được $\frac{1}{\sqrt{x ${sgn(k - a)}} + ${root}} \to ${frac(1, 2 * root)}$.` };
});
Q(11, topic, "easy", "$\\lim \\frac{1}{n}$ bằng:", ["$0$", "$1$", "$+\\infty$", "Không tồn tại"], "Giới hạn cơ bản.");
Q(11, topic, "medium", "$\\lim q^n = 0$ khi:", ["$|q| < 1$", "$|q| > 1$", "$q = 1$", "$q > 1$"], "Giới hạn cơ bản của dãy lũy thừa.");
Q(11, topic, "medium", "Hàm số đa thức liên tục trên:", ["$\\mathbb{R}$", "$(0; +\\infty)$", "$[0; 1]$", "Chỉ tại $x = 0$"], "Hàm đa thức liên tục trên toàn bộ $\\mathbb{R}$.");

topic = "Đạo hàm";
T(11, topic, "easy", 14, (r) => {
	const [a, n] = [r.nz(-6, 6), r.int(2, 6)];
	const coefs = Array(n).fill(0); coefs[0] = a * n;
	const orig = Array(n + 1).fill(0); orig[0] = a;
	return { q: `Đạo hàm của hàm số $y = ${poly(orig)}$ là:`, a: `$y' = ${poly(coefs)}$`, w: [`$y' = ${poly([a, ...Array(n - 1).fill(0)])}$`, `$y' = ${poly([a * n, ...Array(n).fill(0)])}$`, `$y' = ${poly([n, ...Array(n - 1).fill(0)])}$`], e: `$(x^n)' = nx^{n-1}$.` };
});
T(11, topic, "medium", 14, (r) => {
	const [a, b, c, d, x] = [r.nz(-3, 3), r.nz(-4, 4), r.nz(-5, 5), r.int(-9, 9), r.nz(-3, 3)];
	return { q: `Cho $f(x) = ${poly([a, b, c, d])}$. Giá trị $f'(${x})$ là:`, a: 3 * a * x * x + 2 * b * x + c, w: [a * x ** 3 + b * x * x + c * x + d, 3 * a * x * x + b * x + c === 3 * a * x * x + 2 * b * x + c ? c + 1 : 3 * a * x * x + b * x + c, 3 * a * x * x + 2 * b * x], e: `$f'(x) = ${poly([3 * a, 2 * b, c])}$.` };
});
T(11, topic, "medium", 12, (r) => {
	const [a, b, c, x] = [r.nz(-3, 3), r.nz(-5, 5), r.int(-6, 6), r.nz(-3, 3)];
	return { q: `Hệ số góc tiếp tuyến của đồ thị $y = ${poly([a, b, c])}$ tại điểm có hoành độ $x = ${x}$ là:`, a: 2 * a * x + b, w: [a * x * x + b * x + c, 2 * a * x - b, a * x + b], e: `$y' = ${poly([2 * a, b])}$, thay $x = ${x}$.` };
});
T(11, topic, "easy", 10, (r) => {
	const k = r.int(2, 9), f = r.pick([["sin", raw`\cos`, 1], ["cos", raw`\sin`, -1]]);
	return { q: raw`Đạo hàm của hàm số $y = ${"\\" + f[0]}(${k}x)$ là:`, a: `$y' = ${f[2] < 0 ? "-" : ""}${k}${f[1]}(${k}x)$`, w: [`$y' = ${f[2] < 0 ? "" : "-"}${k}${f[1]}(${k}x)$`, `$y' = ${f[1]}(${k}x)$`, `$y' = ${k}\\${f[0]}(${k}x)$`], e: "Đạo hàm hàm hợp." };
});
T(11, topic, "hard", 12, (r) => {
	const [a, b, c, d] = [r.int(1, 4), r.nz(-5, 5), r.int(1, 4), r.nz(-5, 5)];
	return { q: `Đạo hàm của $y = (${poly([a, b])})(${poly([c, d])})$ là:`, a: `$y' = ${poly([2 * a * c, a * d + b * c])}$`, w: [`$y' = ${poly([a * c, a * d + b * c])}$`, `$y' = ${poly([2 * a * c, a * d - b * c])}$`, `$y' = ${a * c}$`], e: `Khai triển $y = ${poly([a * c, a * d + b * c, b * d])}$ rồi đạo hàm.` };
});
T(11, topic, "hard", 10, (r) => {
	const [a, b, c, d] = [r.int(1, 6), r.nz(-6, 6), r.int(1, 4), r.nz(-6, 6)];
	if (a * d === b * c) return null;
	return { q: raw`Đạo hàm của $y = \frac{${poly([a, b])}}{${poly([c, d])}}$ là:`, a: raw`$y' = \frac{${a * d - b * c}}{(${poly([c, d])})^2}$`, w: [raw`$y' = \frac{${b * c - a * d}}{(${poly([c, d])})^2}$`, raw`$y' = \frac{${a * d + b * c}}{(${poly([c, d])})^2}$`, raw`$y' = \frac{${a}}{${c}}$`], e: raw`$\left(\frac{ax+b}{cx+d}\right)' = \frac{ad - bc}{(cx+d)^2}$.` };
});

topic = "Mũ - Logarit";
T(11, topic, "easy", 12, (r) => {
	const [a, n] = [r.pick([2, 3, 4, 5, 10]), r.int(2, 5)];
	return { q: raw`Giá trị của $\log_{${a}} ${a ** n}$ là:`, a: n, w: [a ** n, a, n + 1], e: raw`$\log_a a^n = n$.` };
});
T(11, topic, "easy", 10, (r) => {
	const [a, m, n] = [r.int(2, 9), r.int(2, 7), r.int(2, 7)];
	return { q: raw`Rút gọn biểu thức $${a}^{${m}} \cdot ${a}^{${n}} : ${a}^{${m}}$:`, a: `$${a}^{${n}}$`, w: [`$${a}^{${m + n}}$`, `$${a}^{${m}}$`, `$${a}^{${2 * m + n}}$`], e: "Dùng quy tắc nhân, chia lũy thừa cùng cơ số." };
});
T(11, topic, "medium", 12, (r) => {
	const [a, n, b] = [r.pick([2, 3]), r.int(2, 5), r.nz(-6, 6)];
	return { q: raw`Nghiệm của phương trình $\log_{${a}}(x ${sgn(-b)}) = ${n}$ là:`, a: a ** n + b, w: [a ** n - b, a * n + b, n + b], e: `$x ${sgn(-b)} = ${a}^{${n}}$ nên $x = ${a ** n + b}$.` };
});
T(11, topic, "medium", 12, (r) => {
	const [a, n, b] = [r.pick([2, 3, 5]), r.int(2, 6), r.nz(-5, 5)];
	return { q: `Nghiệm của phương trình $${a}^{x ${sgn(b)}} = ${a ** n}$ là:`, a: n - b, w: [n + b, n, a ** n - b], e: `$x ${sgn(b)} = ${n}$ nên $x = ${n - b}$.` };
});
T(11, topic, "medium", 12, (r) => {
	const [a, p, q] = [r.pick([2, 3, 6]), r.int(1, 5), r.int(1, 5)];
	return { q: raw`Giá trị của $\log_{${a}} ${a ** p} + \log_{${a}} ${a ** q}$ là:`, a: p + q, w: [p * q === p + q ? p + q + 1 : p * q, a ** (p + q), p + q + 1], e: raw`$\log_a x + \log_a y = \log_a(xy)$.` };
});
T(11, topic, "hard", 12, (r) => {
	const [a, b] = [r.pick([2, 3, 5, 7]), r.int(2, 30)];
	return { q: raw`Giá trị của $${a}^{\log_{${a}} ${b}}$ là:`, a: b, w: [a * b, b + a, a === b ? b + 3 : a], e: raw`$a^{\log_a b} = b$.` };
});
T(11, topic, "hard", 10, (r) => {
	const [a, n] = [r.pick([2, 3]), r.int(2, 4)];
	return { q: raw`Tập nghiệm của bất phương trình $\log_{${a}} x < ${n}$ là:`, a: `$(0; ${a ** n})$`, w: [`$(${a ** n}; +\\infty)$`, `$(-\\infty; ${a ** n})$`, `$(0; ${a * n + 1})$`], e: `Điều kiện $x > 0$, cơ số lớn hơn $1$ nên $x < ${a ** n}$.` };
});
Q(11, topic, "easy", "Hàm số $y = 2^x$ có tập xác định là:", ["$\\mathbb{R}$", "$(0; +\\infty)$", "$[0; +\\infty)$", "$\\mathbb{R} \\setminus \\{0\\}$"], "Hàm mũ xác định trên $\\mathbb{R}$.");
Q(11, topic, "medium", "Hàm số $y = \\log_{\\frac{1}{2}} x$ là hàm số:", ["Nghịch biến trên $(0; +\\infty)$", "Đồng biến trên $(0; +\\infty)$", "Đồng biến trên $\\mathbb{R}$", "Là hàm hằng"], "Cơ số nhỏ hơn $1$ nên hàm nghịch biến.");

topic = "Quan hệ song song - vuông góc";
T(11, topic, "medium", 12, (r) => {
	const a = r.int(2, 12);
	return { q: raw`Hình lập phương $ABCD.A'B'C'D'$ có cạnh $${a}$. Khoảng cách giữa hai mặt phẳng $(ABCD)$ và $(A'B'C'D')$ là:`, a, w: [`$${surd(a, 2)}$`, `$${surd(a, 3)}$`, 2 * a], e: "Bằng độ dài cạnh." };
});
T(11, topic, "medium", 10, (r) => {
	const a = r.int(2, 12);
	return { q: raw`Đường chéo của hình lập phương cạnh $${a}$ có độ dài:`, a: `$${surd(a, 3)}$`, w: [`$${surd(a, 2)}$`, `$${3 * a}$`, `$${a * a}$`], e: raw`$d = a\sqrt{3}$.` };
});
Q(11, topic, "easy", "Qua ba điểm không thẳng hàng có bao nhiêu mặt phẳng?", ["Đúng một", "Hai", "Vô số", "Không có"], "Tiên đề xác định mặt phẳng.");
Q(11, topic, "easy", "Hai đường thẳng không có điểm chung và không đồng phẳng được gọi là:", ["Chéo nhau", "Song song", "Cắt nhau", "Trùng nhau"], "Định nghĩa hai đường thẳng chéo nhau.");
Q(11, topic, "medium", "Đường thẳng vuông góc với mặt phẳng khi nó:", ["Vuông góc với hai đường thẳng cắt nhau trong mặt phẳng", "Vuông góc với một đường thẳng trong mặt phẳng", "Song song với mặt phẳng", "Nằm trong mặt phẳng"], "Điều kiện để đường thẳng vuông góc với mặt phẳng.");
Q(11, topic, "medium", "Hình chóp đều có chân đường cao trùng với:", ["Tâm của đáy", "Một đỉnh của đáy", "Trung điểm một cạnh đáy", "Một điểm bất kỳ của đáy"], "Tính chất của hình chóp đều.");
Q(11, topic, "hard", "Góc giữa hai mặt phẳng được xác định bằng:", ["Góc giữa hai đường thẳng lần lượt vuông góc với hai mặt phẳng đó", "Tổng hai góc bất kỳ", "Góc giữa hai đường thẳng song song", "Luôn bằng $90^\\circ$"], "Định nghĩa góc giữa hai mặt phẳng.");

topic = "Xác suất nâng cao";
T(11, topic, "medium", 12, (r) => {
	const [a, b] = [r.pick([0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]), r.pick([0.1, 0.2, 0.25, 0.5, 0.75, 0.9])];
	return { q: `Hai biến cố $A$, $B$ độc lập với $P(A) = ${fmt(a)}$, $P(B) = ${fmt(b)}$. Xác suất $P(AB)$ là:`, a: round4(a * b), w: [round4(a + b), round4(a + b - a * b), round4(1 - a * b)], e: "$P(AB) = P(A) \\cdot P(B)$." };
});
T(11, topic, "medium", 12, (r) => {
	const [a, b] = [r.pick([0.2, 0.3, 0.4, 0.5, 0.6]), r.pick([0.1, 0.2, 0.3, 0.4])];
	return { q: `Hai biến cố $A$, $B$ xung khắc với $P(A) = ${fmt(a)}$, $P(B) = ${fmt(b)}$. Xác suất $P(A \\cup B)$ là:`, a: round4(a + b), w: [round4(a * b), round4(a + b - a * b), round4(Math.abs(a - b))], e: "Biến cố xung khắc: $P(A \\cup B) = P(A) + P(B)$." };
});
T(11, topic, "hard", 12, (r) => {
	const [a, b] = [r.pick([0.5, 0.6, 0.7, 0.8, 0.9]), r.pick([0.4, 0.5, 0.6, 0.7, 0.8])];
	return { q: `Hai xạ thủ độc lập bắn vào bia, xác suất trúng lần lượt là $${fmt(a)}$ và $${fmt(b)}$. Xác suất có ít nhất một người bắn trúng là:`, a: round4(1 - (1 - a) * (1 - b)), w: [round4(a * b), round4((1 - a) * (1 - b)), round4(a + b - 2 * a * b)], e: "Dùng biến cố đối: cả hai cùng bắn trượt." };
});

topic = "Thống kê ghép nhóm";
T(11, topic, "easy", 12, (r) => {
	const [lo, w] = [r.int(0, 40) * 5, r.pick([5, 10, 20])];
	return { q: `Giá trị đại diện của nhóm $[${lo}; ${lo + w})$ là:`, a: lo + w / 2, w: [lo, lo + w, w], e: `$(${lo} + ${lo + w}) : 2$.` };
});
T(11, topic, "medium", 10, (r) => {
	const f = Array.from({ length: 4 }, () => r.int(2, 20));
	const max = Math.max(...f);
	if (f.filter((v) => v === max).length > 1) return null;
	const labels = ["[0; 10)", "[10; 20)", "[20; 30)", "[30; 40)"];
	const idx = f.indexOf(max);
	return { q: `Bảng tần số ghép nhóm có các nhóm ${labels.map((l, i) => `$${l}$: $${f[i]}$`).join(", ")}. Nhóm chứa mốt là:`, a: `$${labels[idx]}$`, w: labels.filter((_, i) => i !== idx).map((l) => `$${l}$`), e: "Nhóm chứa mốt là nhóm có tần số lớn nhất." };
});

// ======================= LỚP 12 =======================
topic = "Ứng dụng đạo hàm";
T(12, topic, "medium", 12, (r) => {
	const [a, c] = [r.int(1, 4), r.int(-9, 9)];
	return { q: `Giá trị cực đại của hàm số $y = ${poly([1, 0, -3 * a * a, c])}$ là:`, a: 2 * a ** 3 + c, w: [-2 * a ** 3 + c, c, -a], e: `$y' = 3x^2 - ${3 * a * a}$, cực đại tại $x = ${-a}$, $y_{CĐ} = ${2 * a ** 3 + c}$.` };
});
T(12, topic, "medium", 12, (r) => {
	const [a, c] = [r.int(1, 6), r.int(-9, 9)];
	return { q: `Hàm số $y = ${poly([1, 0, -3 * a * a, c])}$ nghịch biến trên khoảng:`, a: `$(${-a}; ${a})$`, w: [`$(-\\infty; ${-a})$`, `$(${a}; +\\infty)$`, `$(0; +\\infty)$`], e: `$y' < 0$ khi $x \\in (${-a}; ${a})$.` };
});
T(12, topic, "hard", 12, (r) => {
	const [a, c, b] = [r.int(1, 3), r.int(-9, 9), r.int(4, 6)];
	const f = (x) => x ** 3 - 3 * a * a * x + c;
	return { q: `Giá trị lớn nhất của hàm số $y = ${poly([1, 0, -3 * a * a, c])}$ trên đoạn $[0; ${b}]$ là:`, a: Math.max(f(0), f(a), f(b)), w: [Math.min(f(0), f(a), f(b)), f(0) === Math.max(f(0), f(a), f(b)) ? f(a) + 1 : f(0), f(a) === Math.max(f(0), f(a), f(b)) ? f(b) : f(a)], e: `So sánh $f(0) = ${f(0)}$, $f(${a}) = ${f(a)}$, $f(${b}) = ${f(b)}$.` };
});
T(12, topic, "medium", 10, (r) => {
	const [a, c] = [r.int(1, 3), r.int(-9, 9)];
	return { q: `Hàm số $y = ${poly([1, 0, -2 * a * a, 0, c])}$ có giá trị cực tiểu là:`, a: c - a ** 4, w: [c, c + a ** 4, -a], e: `Cực tiểu tại $x = \\pm ${a}$, giá trị $${c - a ** 4}$.` };
});
T(12, topic, "easy", 12, (r) => {
	const [a, b, c, d] = [r.nz(-5, 5), r.nz(-6, 6), r.int(1, 4), r.nz(-8, 8)];
	if (a * d === b * c) return null;
	return { q: raw`Tiệm cận đứng của đồ thị $y = \frac{${poly([a, b])}}{${poly([c, d])}}$ là:`, a: `$x = ${frac(-d, c)}$`, w: [`$x = ${frac(d, c)}$`, `$y = ${frac(a, c)}$`, `$x = ${frac(a, c) === frac(-d, c) ? frac(a + 1, c) : frac(a, c)}$`], e: `Nghiệm của mẫu là $x = ${frac(-d, c)}$.` };
});
T(12, topic, "easy", 12, (r) => {
	const [a, b, c, d] = [r.nz(-5, 5), r.nz(-6, 6), r.int(1, 4), r.nz(-8, 8)];
	if (a * d === b * c) return null;
	return { q: raw`Tiệm cận ngang của đồ thị $y = \frac{${poly([a, b])}}{${poly([c, d])}}$ là:`, a: `$y = ${frac(a, c)}$`, w: [`$y = ${frac(-a, c)}$`, `$x = ${frac(-d, c)}$`, `$y = ${frac(b, d) === frac(a, c) ? frac(a + 1, c) : frac(b, d)}$`], e: "Tỉ số hệ số của $x$ ở tử và mẫu." };
});
T(12, topic, "hard", 10, (r) => {
	const p = 2 * r.int(5, 40);
	return { q: `Trong các hình chữ nhật có chu vi $${p}$ cm, diện tích lớn nhất là (cm²):`, a: (p / 4) ** 2, w: [(p * p) / 4, p, (p / 4) ** 2 - 1], e: `Diện tích lớn nhất khi là hình vuông cạnh $${fmt(p / 4)}$ cm.` };
});
Q(12, topic, "easy", "Nếu $f'(x) > 0$ với mọi $x \\in (a; b)$ thì hàm số $f$:", ["Đồng biến trên $(a; b)$", "Nghịch biến trên $(a; b)$", "Không đổi trên $(a; b)$", "Không xác định"], "Dấu hiệu đồng biến của hàm số.");
Q(12, topic, "medium", "Hàm số bậc ba có thể có số điểm cực trị là:", ["$0$ hoặc $2$", "$1$", "$3$", "$1$ hoặc $3$"], "$y'$ là tam thức bậc hai: có $0$ hoặc $2$ nghiệm đổi dấu.");

topic = "Nguyên hàm";
T(12, topic, "easy", 12, (r) => {
	const n = r.int(2, 8);
	return { q: raw`Họ nguyên hàm của $f(x) = x^{${n}}$ là:`, a: raw`$\frac{x^{${n + 1}}}{${n + 1}} + C$`, w: [raw`$${n}x^{${n - 1}} + C$`, raw`$x^{${n + 1}} + C$`, raw`$\frac{x^{${n}}}{${n}} + C$`], e: raw`$\int x^n dx = \frac{x^{n+1}}{n+1} + C$.` };
});
T(12, topic, "medium", 12, (r) => {
	const k = r.int(2, 9), f = r.pick(["cos", "sin"]);
	const sign = f === "cos" ? "" : "-";
	const g = f === "cos" ? "sin" : "cos";
	return { q: raw`Họ nguyên hàm của $f(x) = ${"\\" + f}(${k}x)$ là:`, a: raw`$${sign}\frac{1}{${k}}${"\\" + g}(${k}x) + C$`, w: [`$${sign === "" ? "-" : ""}\\frac{1}{${k}}\\${g}(${k}x) + C$`, `$${sign}${k}\\${g}(${k}x) + C$`, `$\\${g}(${k}x) + C$`], e: raw`$\int \cos(kx) dx = \frac{1}{k}\sin(kx) + C$, $\int \sin(kx) dx = -\frac{1}{k}\cos(kx) + C$.` };
});
T(12, topic, "medium", 12, (r) => {
	const k = r.int(2, 9);
	return { q: raw`Họ nguyên hàm của $f(x) = e^{${k}x}$ là:`, a: raw`$\frac{1}{${k}}e^{${k}x} + C$`, w: [raw`$${k}e^{${k}x} + C$`, raw`$e^{${k}x} + C$`, raw`$\frac{1}{${k + 1}}e^{${k + 1}x} + C$`], e: raw`$\int e^{kx}dx = \frac{1}{k}e^{kx} + C$.` };
});
T(12, topic, "hard", 12, (r) => {
	const [a, b, c] = [r.int(1, 6), r.nz(-7, 7), r.int(-9, 9)];
	return { q: `Biết $F(x)$ là một nguyên hàm của $f(x) = ${poly([2 * a, b])}$ và $F(0) = ${c}$. Giá trị $F(1)$ là:`, a: a + b + c, w: [2 * a + b + c, a + b, c - a - b === a + b + c ? a + b + c + 1 : c - a - b], e: `$F(x) = ${poly([a, b, c])}$.` };
});
Q(12, topic, "easy", "$\\int \\frac{1}{x} dx$ bằng:", ["$\\ln|x| + C$", "$-\\frac{1}{x^2} + C$", "$x + C$", "$e^x + C$"], "Công thức nguyên hàm cơ bản.");
Q(12, topic, "easy", "$\\int e^x dx$ bằng:", ["$e^x + C$", "$xe^x + C$", "$\\frac{e^{x+1}}{x+1} + C$", "$\\ln x + C$"], "Công thức nguyên hàm cơ bản.");
Q(12, topic, "medium", "Nếu $F'(x) = f(x)$ thì $F$ được gọi là:", ["Một nguyên hàm của $f$", "Đạo hàm của $f$", "Tích phân xác định của $f$", "Hàm ngược của $f$"], "Định nghĩa nguyên hàm.");

topic = "Tích phân";
T(12, topic, "easy", 12, (r) => {
	const [a, c, b] = [r.int(1, 5), r.int(-5, 9), r.int(1, 5)];
	return { q: raw`Giá trị của $\int_0^{${b}} (${poly([2 * a, c])}) dx$ là:`, a: a * b * b + c * b, w: [2 * a * b + c, 2 * a * b * b + c * b, a * b * b], e: raw`$\left[${poly([a, c, 0])}\right]_0^{${b}} = ${a * b * b + c * b}$.` };
});
T(12, topic, "easy", 10, (r) => {
	const b = r.int(1, 9);
	return { q: raw`Giá trị của $\int_0^{${b}} x^2 dx$ là:`, a: F(b ** 3, 3), w: [F(b * b, 2), F(b ** 3, 2), `$${2 * b}$`], e: raw`$\left[\frac{x^3}{3}\right]_0^{${b}} = ${frac(b ** 3, 3)}$.` };
});
T(12, topic, "medium", 12, (r) => {
	const [a, b] = [r.nz(-8, 12), r.nz(-8, 12)];
	if (a + b === 0) return null;
	return { q: raw`Biết $\int_0^1 f(x)dx = ${a}$ và $\int_1^3 f(x)dx = ${b}$. Giá trị của $\int_0^3 f(x)dx$ là:`, a: a + b, w: [a - b, b - a, a * b], e: "Tính chất cộng cận tích phân." };
});
T(12, topic, "medium", 10, (r) => {
	const k = r.int(2, 9);
	return { q: raw`Giá trị của $\int_1^{e} \frac{${k}}{x} dx$ là:`, a: k, w: [`$${k}e$`, `$${k}(e - 1)$`, 1], e: raw`$\left[${k}\ln x\right]_1^e = ${k}$.` };
});
T(12, topic, "hard", 12, (r) => {
	const a = r.int(1, 5);
	return { q: raw`Diện tích hình phẳng giới hạn bởi $y = x^2 - ${a * a}$ và trục hoành là:`, a: F(4 * a ** 3, 3), w: [F(2 * a ** 3, 3), F(8 * a ** 3, 3), `$${2 * a * a}$`], e: raw`$S = \int_{-${a}}^{${a}} |x^2 - ${a * a}| dx = ${frac(4 * a ** 3, 3)}$.` };
});
T(12, topic, "hard", 10, (r) => {
	const b = r.int(1, 8);
	return { q: raw`Thể tích khối tròn xoay khi quay hình phẳng giới hạn bởi $y = \sqrt{x}$, trục $Ox$, $x = 0$, $x = ${b}$ quanh $Ox$ là:`, a: `$${piFrac(b * b, 2)}$`, w: [`$${b * b}\\pi$`, `$${piFrac(b ** 3, 3)}$`, `$${piFrac(b, 2)}$`], e: raw`$V = \pi \int_0^{${b}} x\,dx = ${piFrac(b * b, 2)}$.` };
});
Q(12, topic, "easy", "$\\int_a^a f(x)dx$ bằng:", ["$0$", "$1$", "$f(a)$", "$a$"], "Hai cận bằng nhau thì tích phân bằng $0$.");
Q(12, topic, "medium", "Đổi cận tích phân: $\\int_b^a f(x)dx$ bằng:", ["$-\\int_a^b f(x)dx$", "$\\int_a^b f(x)dx$", "$0$", "$2\\int_a^b f(x)dx$"], "Tính chất đổi cận.");

topic = "Hình học Oxyz";
T(12, topic, "easy", 12, (r) => {
	const [a, b, c, d, e, f] = Array.from({ length: 6 }, () => r.int(-7, 7));
	return { q: raw`Cho $\vec{a} = (${a}; ${b}; ${c})$, $\vec{b} = (${d}; ${e}; ${f})$. Tọa độ $\vec{a} - \vec{b}$ là:`, a: `$(${a - d}; ${b - e}; ${c - f})$`, w: [`$(${a + d}; ${b + e}; ${c + f})$`, `$(${d - a}; ${e - b}; ${f - c})$`, `$(${a * d}; ${b * e}; ${c * f})$`], e: "Trừ theo từng tọa độ." };
});
T(12, topic, "easy", 12, (r) => {
	const [a, b, c] = r.pick([[1, 2, 2], [2, 3, 6], [1, 4, 8], [4, 4, 7], [2, 6, 9], [6, 6, 7]]);
	const d = Math.sqrt(a * a + b * b + c * c), k = r.int(1, 3);
	return { q: raw`Độ dài vectơ $\vec{u} = (${a * k}; ${-b * k}; ${c * k})$ là:`, a: d * k, w: [(a + b + c) * k, d * k * d * k, d * k + 1], e: raw`$|\vec{u}| = \sqrt{${(a * k) ** 2} + ${(b * k) ** 2} + ${(c * k) ** 2}} = ${d * k}$.` };
});
T(12, topic, "medium", 12, (r) => {
	const [a, b, c, d, e, f] = Array.from({ length: 6 }, () => r.nz(-6, 6));
	return { q: raw`Tích vô hướng của $\vec{a} = (${a}; ${b}; ${c})$ và $\vec{b} = (${d}; ${e}; ${f})$ là:`, a: a * d + b * e + c * f, w: [a * d - b * e + c * f === a * d + b * e + c * f ? a * d + b * e + c * f + 1 : a * d - b * e + c * f, a + b + c + d + e + f === a * d + b * e + c * f ? a * d + b * e + c * f + 2 : a + b + c + d + e + f, a * e + b * f + c * d === a * d + b * e + c * f ? a * d + b * e + c * f + 3 : a * e + b * f + c * d], e: "Tổng tích các tọa độ tương ứng." };
});
T(12, topic, "medium", 12, (r) => {
	const [A, B, C, H] = r.pick([[2, 1, 2, 3], [1, 2, 2, 3], [2, 3, 6, 7], [1, 4, 8, 9]]);
	const [x, y, z, d] = [r.int(-5, 5), r.int(-5, 5), r.int(-5, 5), r.int(1, 5)];
	const D = d * H - A * x - B * y - C * z;
	return { q: `Khoảng cách từ $M(${x}; ${y}; ${z})$ đến mặt phẳng $${A === 1 ? "" : A}x + ${B === 1 ? "" : B}y + ${C === 1 ? "" : C}z ${D === 0 ? "" : sgn(D)} = 0$ là:`, a: d, w: [d * H, d + 1, d + 2], e: raw`$d = \frac{|${A * x + B * y + C * z + D}|}{${H}} = ${d}$.` };
});
T(12, topic, "medium", 12, (r) => {
	const [a, b, c, R] = [r.nz(-5, 5), r.nz(-5, 5), r.nz(-5, 5), r.int(1, 8)];
	return { q: `Mặt cầu $(x ${sgn(-a)})^2 + (y ${sgn(-b)})^2 + (z ${sgn(-c)})^2 = ${R * R}$ có tâm và bán kính:`, a: `$I(${a}; ${b}; ${c}), R = ${R}$`, w: [`$I(${-a}; ${-b}; ${-c}), R = ${R}$`, `$I(${a}; ${b}; ${c}), R = ${R * R}$`, `$I(${-a}; ${-b}; ${-c}), R = ${R * R}$`], e: "Dạng chuẩn của phương trình mặt cầu." };
});
T(12, topic, "easy", 12, (r) => {
	const [a, b, c, d] = [r.nz(-6, 6), r.nz(-6, 6), r.nz(-6, 6), r.int(-9, 9)];
	const v = (coef, name) => `${coef < 0 ? "-" : "+"} ${Math.abs(coef) === 1 ? "" : Math.abs(coef)}${name}`;
	return { q: `Một vectơ pháp tuyến của mặt phẳng $${poly([a, 0], "x")} ${v(b, "y")} ${v(c, "z")} ${d === 0 ? "" : sgn(d)} = 0$ là:`, a: `$(${a}; ${b}; ${c})$`, w: [`$(${-a}; ${b}; ${c})$`, `$(${a}; ${b}; ${c === d ? c + 1 : d})$`, `$(${b}; ${a}; ${c})$`], e: "Hệ số của $x, y, z$ là tọa độ vectơ pháp tuyến." };
});
T(12, topic, "hard", 12, (r) => {
	const [a, b, c, d, e, f] = Array.from({ length: 6 }, () => r.int(-4, 4));
	const cross = [b * f - c * e, c * d - a * f, a * e - b * d];
	if (cross.every((v) => v === 0)) return null;
	return { q: raw`Tích có hướng $[\vec{a}, \vec{b}]$ với $\vec{a} = (${a}; ${b}; ${c})$, $\vec{b} = (${d}; ${e}; ${f})$ là:`, a: `$(${cross.join("; ")})$`, w: [`$(${cross.map((v) => -v).join("; ")})$`, `$(${[b * f + c * e, c * d + a * f, a * e + b * d].join("; ")})$`, `$(${[a * d, b * e, c * f].join("; ")})$`], e: "Áp dụng công thức định thức cấp hai." };
});
T(12, topic, "medium", 10, (r) => {
	const [x, y, z, a, b, c] = [r.int(-6, 6), r.int(-6, 6), r.int(-6, 6), r.nz(-5, 5), r.nz(-5, 5), r.nz(-5, 5)];
	// Phương án sai không được cùng phương với vectơ chỉ phương đúng
	if (b === -a || (b * z === c * y && c * x === a * z && a * y === b * x)) return null;
	return { q: raw`Một vectơ chỉ phương của đường thẳng $\frac{x ${sgn(-x)}}{${a}} = \frac{y ${sgn(-y)}}{${b}} = \frac{z ${sgn(-z)}}{${c}}$ là:`.replace(/x \+ 0|x - 0/, "x").replace(/y \+ 0|y - 0/, "y").replace(/z \+ 0|z - 0/, "z"), a: `$(${a}; ${b}; ${c})$`, w: [`$(${x === a ? a + 1 : x}; ${y}; ${z})$`, `$(${-x === a ? a + 2 : -x}; ${-y}; ${-z})$`, `$(${b}; ${a}; ${c === -c ? 1 : -c})$`], e: "Mẫu số trong phương trình chính tắc là tọa độ vectơ chỉ phương." };
});

topic = "Số phức";
T(12, topic, "easy", 12, (r) => {
	const [a, b, c] = r.pick(TRIPLES), [s, t] = [r.pick([1, -1]), r.pick([1, -1])];
	return { q: `Mô-đun của số phức $z = ${cplx(s * a, t * b)}$ là:`, a: c, w: [a + b, c * c, c + 1], e: raw`$|z| = \sqrt{${a * a} + ${b * b}} = ${c}$.` };
});
T(12, topic, "easy", 10, (r) => {
	const [a, b] = [r.nz(-9, 9), r.nz(-9, 9)];
	return { q: raw`Số phức liên hợp của $z = ${cplx(a, b)}$ là:`, a: raw`$\bar{z} = ${cplx(a, -b)}$`, w: [raw`$\bar{z} = ${cplx(-a, b)}$`, raw`$\bar{z} = ${cplx(-a, -b)}$`, raw`$\bar{z} = ${cplx(b, a)}$`], e: "Đổi dấu phần ảo." };
});
T(12, topic, "medium", 12, (r) => {
	const [a, b, c, d] = [r.nz(-6, 6), r.nz(-6, 6), r.nz(-6, 6), r.nz(-6, 6)];
	return { q: `Tích $(${cplx(a, b)})(${cplx(c, d)})$ bằng:`, a: `$${cplx(a * c - b * d, a * d + b * c)}$`, w: [`$${cplx(a * c + b * d, a * d + b * c)}$`, `$${cplx(a * c, b * d)}$`, `$${cplx(a * c - b * d, a * d - b * c)}$`], e: "Khai triển và dùng $i^2 = -1$." };
});
T(12, topic, "medium", 10, (r) => {
	const [a, b] = [r.nz(-7, 7), r.int(1, 8)];
	return { q: `Phương trình $z^2 ${sgn(-2 * a)}z + ${a * a + b * b} = 0$ có nghiệm phức với phần ảo dương là:`, a: `$${cplx(a, b)}$`, w: [`$${cplx(-a, b)}$`, `$${cplx(a, -b)}$`, `$${cplx(b, a)}$`], e: raw`$\Delta' = -${b * b}$ nên $z = ${a} \pm ${b === 1 ? "" : b}i$.` };
});
Q(12, topic, "easy", "$i^2$ bằng:", ["$-1$", "$1$", "$i$", "$0$"], "Định nghĩa đơn vị ảo.");

topic = "Khối đa diện";
T(12, topic, "easy", 12, (r) => {
	const [B, h] = [3 * r.int(1, 10), r.int(2, 12)];
	return { q: `Khối chóp có diện tích đáy $${B}$ và chiều cao $${h}$ có thể tích là:`, a: (B * h) / 3, w: [B * h, (B * h) / 2, B + h], e: raw`$V = \frac{1}{3}Bh$.` };
});
T(12, topic, "easy", 12, (r) => {
	const [B, h] = [r.int(3, 30), r.int(2, 12)];
	return { q: `Khối lăng trụ có diện tích đáy $${B}$ và chiều cao $${h}$ có thể tích là:`, a: B * h, w: [F(B * h, 3), F(B * h, 2), B + h], e: "$V = Bh$." };
});
T(12, topic, "medium", 12, (r) => {
	const a = r.int(2, 12);
	return { q: raw`Khối lăng trụ tam giác đều có cạnh đáy $${a}$ và chiều cao $${a}$ có thể tích là:`, a: raw`$\frac{${a ** 3}\sqrt{3}}{4}$`, w: [raw`$\frac{${a ** 3}\sqrt{3}}{12}$`, raw`$\frac{${a ** 3}\sqrt{3}}{2}$`, raw`$${a ** 3}\sqrt{3}$`], e: raw`$V = \frac{a^2\sqrt{3}}{4} \cdot a$.` };
});
T(12, topic, "hard", 10, (r) => {
	const k = r.pick([2, 3, 4]), V = r.int(2, 30);
	return { q: `Khối chóp có thể tích $${V}$. Nếu tăng cả ba kích thước (theo tỉ lệ đồng dạng) lên $${k}$ lần thì thể tích khối mới là:`, a: V * k ** 3, w: [V * k, V * k * k, V + k ** 3], e: `Tỉ số thể tích bằng lập phương tỉ số đồng dạng: $${V} \\cdot ${k ** 3}$.` };
});
Q(12, topic, "easy", "Khối lập phương có bao nhiêu mặt?", ["$6$", "$4$", "$8$", "$12$"], "Khối lập phương có 6 mặt, 12 cạnh, 8 đỉnh.");
Q(12, topic, "medium", "Khối tứ diện đều có bao nhiêu cạnh?", ["$6$", "$4$", "$8$", "$12$"], "Tứ diện có 4 mặt, 6 cạnh, 4 đỉnh.");
Q(12, topic, "medium", "Khối bát diện đều có số đỉnh là:", ["$6$", "$8$", "$12$", "$4$"], "Bát diện đều có 8 mặt, 12 cạnh, 6 đỉnh.");

topic = "Khối tròn xoay";
T(12, topic, "easy", 12, (r) => {
	const [R, h] = [r.int(2, 9), r.int(2, 12)];
	return { q: `Khối trụ có bán kính đáy $${R}$ và chiều cao $${h}$ có thể tích là:`, a: `$${R * R * h}\\pi$`, w: [`$${piFrac(R * R * h, 3)}$`, `$${2 * R * h}\\pi$`, `$${R * h}\\pi$`], e: raw`$V = \pi R^2 h$.` };
});
T(12, topic, "medium", 12, (r) => {
	const [a, b, c] = r.pick(TRIPLES);
	return { q: `Khối nón có bán kính đáy $${a}$ và đường sinh $${c}$ có chiều cao là:`, a: b, w: [a + c, c - a, b + 1], e: raw`$h = \sqrt{l^2 - R^2} = ${b}$.` };
});
T(12, topic, "hard", 10, (r) => {
	const [a, b] = [2 * r.int(1, 4), 2 * r.int(1, 3)];
	const [x, y, z] = [a, b + 1, b * 2];
	const d2 = x * x + y * y + z * z, d = Math.sqrt(d2);
	if (!Number.isInteger(d)) return null;
	return { q: `Mặt cầu ngoại tiếp hình hộp chữ nhật có ba kích thước $${x}, ${y}, ${z}$ có bán kính là:`, a: F(d, 2), w: [d, F(d, 3), F(d + 1, 2)], e: raw`$R = \frac{\sqrt{a^2 + b^2 + c^2}}{2} = ${frac(d, 2)}$.` };
});

topic = "Xác suất có điều kiện";
T(12, topic, "medium", 14, (r) => {
	const b = r.pick([0.2, 0.4, 0.5, 0.8]), k = r.pick([0.25, 0.5, 0.75]);
	const ab = round4(b * k);
	return { q: `Cho $P(B) = ${fmt(b)}$ và $P(A \\cap B) = ${fmt(ab)}$. Giá trị $P(A \\mid B)$ là:`, a: k, w: [ab, b === k ? round4(k + 0.1) : b, round4(1 - k)], e: raw`$P(A \mid B) = \frac{P(A \cap B)}{P(B)} = ${fmt(k)}$.` };
});
T(12, topic, "hard", 14, (r) => {
	const b = r.pick([0.2, 0.3, 0.4, 0.5, 0.6]), x = r.pick([0.5, 0.6, 0.7, 0.8, 0.9]), y = r.pick([0.1, 0.2, 0.3, 0.4]);
	const v = round4(b * x + (1 - b) * y);
	return { q: raw`Cho $P(B) = ${fmt(b)}$, $P(A \mid B) = ${fmt(x)}$, $P(A \mid \bar{B}) = ${fmt(y)}$. Giá trị $P(A)$ là:`, a: v, w: [round4(b * x), round4(x + y), round4(x * y)], e: "Công thức xác suất toàn phần." };
});

topic = "Thống kê - Độ phân tán";
T(12, topic, "medium", 12, (r) => {
	const m = r.int(3, 12);
	const d = [r.int(1, 3), r.int(1, 3)];
	const vals = [m - d[0], m + d[0], m - d[1], m + d[1], m];
	const variance = (2 * d[0] * d[0] + 2 * d[1] * d[1]) / 5;
	return { q: `Phương sai của mẫu số liệu $${r.shuffle(vals).join("; ")}$ là:`, a: variance, w: [variance * 5, round4(Math.sqrt(variance)), m], e: `Trung bình $${m}$, phương sai $${fmt(variance)}$.` };
});
T(12, topic, "medium", 12, (r) => {
	const s = Array.from({ length: 7 }, () => r.int(1, 40)).sort((a, b) => a - b);
	if (s[1] === s[5]) return null;
	return { q: `Mẫu số liệu đã sắp xếp $${s.join("; ")}$ có khoảng tứ phân vị là:`, a: s[5] - s[1], w: [s[6] - s[0] === s[5] - s[1] ? s[5] - s[1] + 1 : s[6] - s[0], s[3], s[5]], e: `$Q_1 = ${s[1]}$, $Q_3 = ${s[5]}$, nên $\\Delta_Q = ${s[5] - s[1]}$.` };
});
T(12, topic, "easy", 10, (r) => {
	const v = r.pick([4, 9, 16, 25, 36, 49]);
	return { q: `Mẫu số liệu có phương sai bằng $${v}$ thì độ lệch chuẩn là:`, a: Math.sqrt(v), w: [v, v * v, Math.sqrt(v) + 1], e: "Độ lệch chuẩn là căn bậc hai của phương sai." };
});
