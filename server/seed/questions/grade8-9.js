const { raw, M, F, gcd, frac, sgn, poly, surd, piFrac, T, Q, fmt } = require("../dsl");

const TRIPLES = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 40, 41]];

// ======================= LỚP 8 =======================
let topic = "Đa thức";
T(8, topic, "easy", 12, (r) => {
	const [a, b, c] = [r.int(2, 9), r.nz(-9, 9), r.nz(-9, 9)];
	return { q: `Kết quả của phép nhân $${a}x(${poly([b, c])})$ là:`, a: `$${poly([a * b, a * c, 0])}$`, w: [`$${poly([a * b, c, 0])}$`, `$${poly([a * b, a * c])}$`, `$${poly([b, a * c, 0])}$`], e: "Nhân đơn thức với từng hạng tử của đa thức." };
});
T(8, topic, "medium", 12, (r) => {
	const [a, b, c, d] = [r.int(1, 4), r.nz(-6, 6), r.int(1, 4), r.nz(-6, 6)];
	return { q: `Khai triển $(${poly([a, b])})(${poly([c, d])})$ ta được:`, a: `$${poly([a * c, a * d + b * c, b * d])}$`, w: [`$${poly([a * c, b * d])}$`, `$${poly([a * c, a * d - b * c, b * d])}$`, `$${poly([a + c, a * d + b * c, b * d])}$`], e: "Nhân từng hạng tử rồi thu gọn." };
});
T(8, topic, "medium", 12, (r) => {
	const [a, b, c, x] = [r.nz(-4, 4), r.nz(-6, 6), r.int(-9, 9), r.nz(-4, 4)];
	return { q: `Giá trị của $P(x) = ${poly([a, b, c])}$ tại $x = ${x}$ là:`, a: a * x * x + b * x + c, w: [-a * x * x + b * x + c, a * x * x - b * x + c, a * x + b * x + c], e: `Thay $x = ${x}$: $${a * x * x + b * x + c}$.` };
});
T(8, topic, "hard", 10, (r) => {
	const [a, b] = [r.int(2, 6), r.nz(-5, 5)], d = r.int(1, 4);
	const p = [a * d, b * d + a, b];
	return { q: `Thương của phép chia đa thức $${poly(p, "x")}$ cho $${poly([d, 1])}$ là:`, a: `$${poly([a, b])}$`, w: [`$${poly([a, -b])}$`, `$${poly([a * d, b])}$`, `$${poly([b, a])}$`], e: `Vì $(${poly([a, b])})(${poly([d, 1])}) = ${poly(p)}$.` };
});

topic = "Hằng đẳng thức";
T(8, topic, "easy", 14, (r) => {
	const a = r.nz(-12, 12);
	return { q: `Khai triển $(x ${sgn(a)})^2$ ta được:`, a: `$${poly([1, 2 * a, a * a])}$`, w: [`$${poly([1, a * a])}$`, `$${poly([1, a, a * a])}$`, `$${poly([1, -2 * a, a * a])}$`], e: `$(A+B)^2 = A^2 + 2AB + B^2$.` };
});
T(8, topic, "easy", 12, (r) => {
	const a = r.int(2, 15);
	return { q: `Tích $(x - ${a})(x + ${a})$ bằng:`, a: `$${poly([1, 0, -a * a])}$`, w: [`$${poly([1, 0, a * a])}$`, `$${poly([1, -2 * a, -a * a])}$`, `$${poly([1, -a * a])}$`], e: `$(A-B)(A+B) = A^2 - B^2$.` };
});
T(8, topic, "medium", 12, (r) => {
	const a = r.pick([101, 99, 102, 98, 51, 49, 201, 199, 1001, 999]);
	const near = a > 200 && a < 300 ? 200 : a < 60 ? 50 : a > 900 ? 1000 : a > 190 && a < 210 ? 200 : 100;
	const d = a - near;
	return { q: `Tính nhanh $${a}^2$ bằng hằng đẳng thức.`, a: a * a, w: [near * near + d * d, a * a + 2 * near, near * near + 2 * near * d - d * d], e: `$(${near} ${sgn(d)})^2 = ${near * near} ${sgn(2 * near * d)} + ${d * d} = ${a * a}$.` };
});
T(8, topic, "medium", 10, (r) => {
	const a = r.int(1, 6);
	return { q: `Hệ số của $x^2$ trong khai triển $(x + ${a})^3$ là:`, a: 3 * a, w: [3 * a * a, a, a ** 3], e: `$(x+a)^3 = x^3 + 3ax^2 + 3a^2x + a^3$, hệ số là $${3 * a}$.` };
});
T(8, topic, "hard", 10, (r) => {
	const a = r.int(2, 9);
	return { q: `Phân tích $x^3 + ${a ** 3}$ thành nhân tử:`, a: `$(x + ${a})(${poly([1, -a, a * a])})$`, w: [`$(x + ${a})(${poly([1, a, a * a])})$`, `$(x - ${a})(${poly([1, a, a * a])})$`, `$(x + ${a})^3$`], e: `$A^3 + B^3 = (A+B)(A^2 - AB + B^2)$.` };
});
T(8, topic, "hard", 10, (r) => {
	const s = r.int(3, 12), p = r.int(1, 15);
	return { q: `Cho $x + y = ${s}$ và $xy = ${p}$. Giá trị của $x^2 + y^2$ là:`, a: s * s - 2 * p, w: [s * s + 2 * p, s * s - p, s * s], e: `$x^2 + y^2 = (x+y)^2 - 2xy = ${s * s - 2 * p}$.` };
});

topic = "Phân tích đa thức thành nhân tử";
T(8, topic, "easy", 12, (r) => {
	const k = r.int(2, 9), [a, b] = [r.int(1, 6), r.nz(-9, 9)];
	return { q: `Phân tích $${poly([k * a, k * b, 0])}$ thành nhân tử:`, a: `$${k}x(${poly([a, b])})$`, w: [`$${k}x(${poly([a, k * b])})$`, `$x(${poly([a, b])})$`, `$${k}(${poly([a, b])})$`], e: `Đặt nhân tử chung $${k}x$.` };
});
T(8, topic, "medium", 12, (r) => {
	const a = r.int(2, 13);
	return { q: `Phân tích $x^2 - ${a * a}$ thành nhân tử:`, a: `$(x - ${a})(x + ${a})$`, w: [`$(x - ${a})^2$`, `$(x + ${a})^2$`, `$(x - ${a * a})(x + 1)$`], e: "Dùng hiệu hai bình phương." };
});
T(8, topic, "medium", 14, (r) => {
	const [p, q] = [r.nz(-9, 9), r.nz(-9, 9)];
	if (p === q || p === -q) return null;
	const f = (x) => (x < 0 ? `(x - ${-x})` : `(x + ${x})`);
	return { q: `Phân tích $${poly([1, p + q, p * q])}$ thành nhân tử:`, a: `$${f(p)}${f(q)}$`, w: [`$${f(-p)}${f(-q)}$`, `$${f(p)}${f(-q)}$`, `$${f(-p)}${f(q)}$`], e: `Hai số có tổng $${p + q}$ và tích $${p * q}$ là $${p}$ và $${q}$.` };
});
T(8, topic, "hard", 10, (r) => {
	const [p, q] = [r.nz(-7, 7), r.nz(-7, 7)];
	if (p === q) return null;
	return { q: `Tập nghiệm của phương trình $${poly([1, -(p + q), p * q])} = 0$ là:`, a: `$\\{${Math.min(p, q)}; ${Math.max(p, q)}\\}$`, w: [`$\\{${Math.min(-p, -q)}; ${Math.max(-p, -q)}\\}$`, `$\\{${p}\\}$`, `$\\{${p + q}; ${p * q}\\}$`], e: `Phân tích thành $(x ${sgn(-p)})(x ${sgn(-q)}) = 0$.` };
});

topic = "Phân thức đại số";
T(8, topic, "easy", 12, (r) => {
	const a = r.nz(-9, 9), b = r.int(1, 9);
	return { q: raw`Điều kiện xác định của phân thức $\frac{${b}}{x ${sgn(a)}}$ là:`, a: `$x \\neq ${-a}$`, w: [`$x \\neq ${a}$`, `$x \\neq 0$`, `$x = ${-a}$`], e: `Mẫu phải khác $0$: $x ${sgn(a)} \\neq 0$.` };
});
T(8, topic, "medium", 12, (r) => {
	const a = r.int(2, 9), k = r.int(2, 6);
	return { q: raw`Rút gọn phân thức $\frac{${k}x^2 - ${k * a * a}}{x - ${a}}$ (với $x \neq ${a}$):`, a: `$${poly([k, k * a])}$`, w: [`$${poly([k, -k * a])}$`, `$${poly([1, a])}$`, `$${poly([k, a])}$`], e: `Tử bằng $${k}(x - ${a})(x + ${a})$.` };
});
T(8, topic, "medium", 12, (r) => {
	const d = r.int(2, 9), a = r.int(1, 9), b = r.int(1, 9);
	if (a * b === 2 * (a + b)) return null;
	return { q: raw`Rút gọn $\frac{${a}}{${d}x} + \frac{${b}}{${d}x}$:`, a: raw`$${(() => { const g = gcd(a + b, d); return raw`\frac{${(a + b) / g}}{${d / g === 1 ? "" : d / g}x}`; })()}$`, w: [raw`$\frac{${a + b + 1}}{${d}x}$`, raw`$\frac{${a * b}}{${2 * d}x}$`, raw`$\frac{${a + b}}{${2 * d}x^2}$`], e: "Cùng mẫu: cộng tử rồi rút gọn." };
});
T(8, topic, "hard", 10, (r) => {
	const [a, b] = [r.int(1, 7), r.int(1, 7)];
	if (a === b) return null;
	return { q: raw`Giá trị của $x$ để phân thức $\frac{x - ${a}}{x + ${b}}$ bằng $0$ là:`, a, w: [-b, -a, b], e: `Tử bằng $0$ và mẫu khác $0$: $x = ${a}$.` };
});

topic = "Phương trình bậc nhất";
T(8, topic, "easy", 14, (r) => {
	const [a, x, b] = [r.int(2, 9), r.nz(-9, 9), r.nz(-20, 20)];
	return { q: `Nghiệm của phương trình $${a}x ${sgn(b)} = ${a * x + b}$ là:`, a: x, w: [-x, x + 1, a * x], e: `$${a}x = ${a * x}$ nên $x = ${x}$.` };
});
T(8, topic, "medium", 14, (r) => {
	const [a, b, c, x] = [r.int(2, 6), r.nz(-6, 6), r.int(1, 5), r.int(-6, 9)];
	if (a === c) return null;
	const d = a * (x + b) - c * x;
	return { q: `Giải phương trình $${a}(x ${sgn(b)}) = ${poly([c, d])}$.`, a: x, w: [-x === x ? x + 1 : -x, x + 2, x - 1], e: `Chuyển vế: $${a - c}x = ${(a - c) * x}$ nên $x = ${x}$.` };
});
T(8, topic, "medium", 10, (r) => {
	const x = r.int(5, 40), k = r.int(2, 4), s = x + k * x;
	return { q: `Tổng của hai số là $${s}$, số lớn gấp $${k}$ lần số bé. Số bé là:`, a: x, w: [k * x, s - k, x + k], e: `Gọi số bé là $x$: $${k + 1}x = ${s}$, $x = ${x}$.` };
});
T(8, topic, "hard", 12, (r) => {
	const v1 = r.pick([30, 40, 50]), v2 = v1 + r.pick([10, 20]), t = r.pick([2, 3, 4, 5, 6]);
	const s = (v1 * v2 * t) / (v2 - v1);
	if (!Number.isInteger(s)) return null;
	return { q: `Một ô tô đi từ A đến B với vận tốc $${v1}$ km/h rồi về với vận tốc $${v2}$ km/h. Thời gian về ít hơn thời gian đi $${t}$ giờ. Quãng đường AB dài (km):`, a: s, w: [(v1 + v2) * t, v1 * t, s + v1], e: raw`$\frac{S}{${v1}} - \frac{S}{${v2}} = ${t}$ cho $S = ${s}$ km.` };
});
T(8, topic, "hard", 10, (r) => {
	const [a, b] = [r.int(2, 9), r.int(1, 9)];
	return { q: `Phương trình $(${a}x - ${a * b})(x + ${b + 1}) = 0$ có tập nghiệm là:`, a: `$\\{${-(b + 1)}; ${b}\\}$`, w: [`$\\{${b + 1}; ${-b}\\}$`, `$\\{${b}\\}$`, `$\\{${-(b + 1)}; ${a * b}\\}$`], e: `$x = ${b}$ hoặc $x = ${-(b + 1)}$.` };
});

topic = "Hàm số bậc nhất";
T(8, topic, "easy", 12, (r) => {
	const [a, b, x] = [r.nz(-6, 6), r.int(-9, 9), r.int(-5, 5)];
	return { q: `Cho hàm số $y = ${poly([a, b])}$. Giá trị của $y$ khi $x = ${x}$ là:`, a: a * x + b, w: [a + b + x, a * x - b === a * x + b ? a * x + b + 1 : a * x - b, x], e: `$y = ${a * x + b}$.` };
});
T(8, topic, "easy", 12, (r) => {
	const [a, b] = [r.nz(-9, 9), r.nz(-9, 9)];
	if (a === b) return null;
	return { q: `Hệ số góc của đường thẳng $y = ${poly([a, b])}$ là:`, a, w: [b, -a === b ? a + 1 : -a, a + b], e: `Đường thẳng $y = ax + b$ có hệ số góc $a$.` };
});
T(8, topic, "medium", 12, (r) => {
	const a = r.nz(-5, 5), [b, c] = [r.nz(-9, 9), r.nz(-9, 9)];
	if (b === c) return null;
	return { q: `Đường thẳng nào sau đây song song với đường thẳng $y = ${poly([a, b])}$?`, a: `$y = ${poly([a, c])}$`, w: [`$y = ${poly([-a, b])}$`, `$y = ${poly([a + 1, b])}$`, `$y = ${poly([a, b])}$`], e: "Hai đường song song khi cùng hệ số góc và khác tung độ gốc." };
});
T(8, topic, "medium", 12, (r) => {
	const a = r.int(1, 6), x0 = r.nz(-6, 6);
	const b = -a * x0;
	return { q: `Đường thẳng $y = ${poly([a, b])}$ cắt trục hoành tại điểm có hoành độ:`, a: x0, w: [b === x0 ? x0 + 1 : b, -x0, a], e: `Cho $y = 0$: $x = ${x0}$.` };
});
T(8, topic, "hard", 12, (r) => {
	const [a, b, x1, x2] = [r.nz(-5, 5), r.int(-6, 6), r.int(-4, 0), r.int(1, 5)];
	return { q: `Đường thẳng đi qua hai điểm $A(${x1}; ${a * x1 + b})$ và $B(${x2}; ${a * x2 + b})$ có phương trình là:`, a: `$y = ${poly([a, b])}$`, w: [`$y = ${poly([-a, b])}$`, `$y = ${poly([a, b + 1])}$`, `$y = ${poly([a + 1, b])}$`], e: `Hệ số góc $a = ${a}$, thay tọa độ tìm được $b = ${b}$.` };
});

topic = "Định lý Pythagore";
T(8, topic, "easy", 14, (r) => {
	const [a, b, c] = r.pick(TRIPLES), k = r.int(1, 4);
	return { q: `Tam giác vuông có hai cạnh góc vuông $${a * k}$ cm và $${b * k}$ cm. Cạnh huyền dài (cm):`, a: c * k, w: [(a + b) * k, (b - a) * k + c, c * k + 1], e: raw`$\sqrt{${(a * k) ** 2} + ${(b * k) ** 2}} = ${c * k}$ cm.` };
});
T(8, topic, "medium", 12, (r) => {
	const [a, b, c] = r.pick(TRIPLES), k = r.int(1, 4);
	return { q: `Tam giác vuông có cạnh huyền $${c * k}$ cm, một cạnh góc vuông $${a * k}$ cm. Cạnh góc vuông còn lại dài (cm):`, a: b * k, w: [(c + a) * k, (c - a) * k, b * k + 2], e: raw`$\sqrt{${(c * k) ** 2} - ${(a * k) ** 2}} = ${b * k}$ cm.` };
});
T(8, topic, "medium", 10, (r) => {
	const n = r.pick([2, 3, 5, 6, 7, 8, 10]);
	return { q: `Hình vuông cạnh $${n}$ cm có độ dài đường chéo là (cm):`, a: `$${surd(n, 2)}$`, w: [`$${2 * n}$`, `$${surd(n, 3)}$`, `$${n * n}$`], e: raw`$d = a\sqrt{2}$.` };
});
T(8, topic, "hard", 10, (r) => {
	const [a, b, c] = r.pick(TRIPLES), k = r.int(1, 3);
	const area = (a * b * k * k) / 2;
	return { q: `Tam giác vuông có hai cạnh góc vuông $${a * k}$ và $${b * k}$. Đường cao ứng với cạnh huyền có độ dài là:`, a: F(a * b * k, c), w: [F(a * b * k, 2 * c), F(c, a + b), F(area, c * k * 2 + 1)], e: `$h = \\frac{bc}{a}$, ở đây bằng $${frac(a * b * k, c)}$.` };
});
Q(8, topic, "easy", "Bộ ba số nào là độ dài ba cạnh của tam giác vuông?", ["$6; 8; 10$", "$2; 3; 4$", "$4; 5; 7$", "$1; 2; 3$"], "$6^2 + 8^2 = 10^2$.");

topic = "Tứ giác";
T(8, topic, "easy", 12, (r) => {
	const [a, b, c] = [r.int(50, 120), r.int(50, 110), r.int(50, 100)];
	return { q: raw`Tứ giác $ABCD$ có $\widehat{A} = ${a}^\circ$, $\widehat{B} = ${b}^\circ$, $\widehat{C} = ${c}^\circ$. Số đo $\widehat{D}$ là:`, a: `$${360 - a - b - c}^\\circ$`, w: [`$${180 - c}^\\circ$`, `$${a + b + c - 180}^\\circ$`, `$${360 - a - b}^\\circ$`], e: "Tổng bốn góc của tứ giác bằng $360^\\circ$." };
});
T(8, topic, "medium", 10, (r) => {
	const a = r.int(40, 140);
	return { q: raw`Hình bình hành $ABCD$ có $\widehat{A} = ${a}^\circ$. Số đo $\widehat{B}$ là:`, a: `$${180 - a}^\\circ$`, w: [`$${a}^\\circ$`, `$${360 - a}^\\circ$`, `$${90 - (a % 90)}^\\circ$`], e: "Hai góc kề một cạnh của hình bình hành bù nhau." };
});
T(8, topic, "medium", 10, (r) => {
	const [a, b, c] = r.pick(TRIPLES), k = r.int(1, 3);
	return { q: `Hình chữ nhật có hai cạnh $${a * k}$ và $${b * k}$ thì đường chéo dài:`, a: c * k, w: [(a + b) * k, a * b * k, c * k + 2], e: `Dùng định lý Pythagore, đường chéo dài $${c * k}$.` };
});
Q(8, topic, "easy", "Tứ giác có hai đường chéo cắt nhau tại trung điểm mỗi đường là:", ["Hình bình hành", "Hình thang", "Hình thang cân", "Tứ giác bất kỳ"], "Dấu hiệu nhận biết hình bình hành.");
Q(8, topic, "medium", "Hình bình hành có một góc vuông là:", ["Hình chữ nhật", "Hình thoi", "Hình thang cân", "Tam giác vuông"], "Dấu hiệu nhận biết hình chữ nhật.");
Q(8, topic, "medium", "Hình thoi có hai đường chéo:", ["Vuông góc với nhau", "Bằng nhau", "Song song", "Trùng nhau"], "Hai đường chéo của hình thoi vuông góc tại trung điểm mỗi đường.");
Q(8, topic, "hard", "Hình chữ nhật có hai đường chéo vuông góc là:", ["Hình vuông", "Hình thoi không vuông", "Hình thang", "Hình bình hành không đặc biệt"], "Hình chữ nhật có thêm đường chéo vuông góc là hình vuông.");

topic = "Định lý Thalès - Tam giác đồng dạng";
T(8, topic, "easy", 10, (r) => {
	const a = 2 * r.int(3, 25);
	return { q: `Cho tam giác $ABC$, $M, N$ lần lượt là trung điểm $AB, AC$ và $BC = ${a}$ cm. Độ dài $MN$ là (cm):`, a: a / 2, w: [a, 2 * a, a / 2 + 2], e: "Đường trung bình bằng nửa cạnh đáy." };
});
T(8, topic, "medium", 12, (r) => {
	const [am, mb, an] = [r.int(2, 8), r.int(2, 8), r.int(2, 8) * 1];
	const nc = (an * mb) / am;
	if (!Number.isInteger(nc)) return null;
	return { q: `Cho $MN \\parallel BC$ với $M \\in AB$, $N \\in AC$. Biết $AM = ${am}$, $MB = ${mb}$, $AN = ${an}$. Độ dài $NC$ là:`, a: nc, w: [an + mb, am + an, nc + 1], e: raw`Theo Thalès: $\frac{AM}{MB} = \frac{AN}{NC}$ nên $NC = ${nc}$.` };
});
T(8, topic, "medium", 10, (r) => {
	const [p, q] = r.pick([[1, 2], [2, 3], [3, 4], [1, 3], [3, 5]]), s = r.int(2, 9);
	return { q: raw`Tam giác $ABC$ đồng dạng với $A'B'C'$ theo tỉ số $k = \frac{${p}}{${q}}$. Biết $A'B' = ${q * s}$ cm. Độ dài $AB$ là (cm):`, a: p * s, w: [q * s, (q * q * s) / p === p * s ? p * s + 1 : q * s + p, s], e: `$AB = k \\cdot A'B' = ${p * s}$ cm.` };
});
T(8, topic, "hard", 10, (r) => {
	const [p, q] = r.pick([[1, 2], [2, 3], [3, 4], [1, 3], [2, 5]]), s = r.int(1, 6);
	const big = q * q * s, small = p * p * s;
	return { q: raw`Hai tam giác đồng dạng theo tỉ số $\frac{${p}}{${q}}$. Tam giác lớn có diện tích $${big}$ cm². Diện tích tam giác nhỏ là (cm²):`, a: small, w: [p * q * s === small ? small + 1 : p * q * s, big - small === small ? small + 2 : big - small, p * s], e: "Tỉ số diện tích bằng bình phương tỉ số đồng dạng." };
});
Q(8, topic, "easy", "Hai tam giác có hai cặp góc tương ứng bằng nhau thì:", ["Đồng dạng với nhau", "Bằng nhau", "Có diện tích bằng nhau", "Có chu vi bằng nhau"], "Trường hợp đồng dạng góc - góc.");

topic = "Hình chóp đều";
T(8, topic, "medium", 12, (r) => {
	const a = 3 * r.int(1, 5), h = r.int(2, 12);
	return { q: `Hình chóp tứ giác đều có cạnh đáy $${a}$ cm, chiều cao $${h}$ cm. Thể tích là (cm³):`, a: (a * a * h) / 3, w: [a * a * h, a * h, (a * a * h) / 2], e: raw`$V = \frac{1}{3} S_{đáy} h = ${(a * a * h) / 3}$ cm³.` };
});
T(8, topic, "medium", 10, (r) => {
	const [a, d] = [r.int(2, 12), r.int(3, 15)];
	return { q: `Hình chóp tứ giác đều có cạnh đáy $${a}$ cm, trung đoạn $${d}$ cm. Diện tích xung quanh là (cm²):`, a: 2 * a * d, w: [a * a * d, 4 * a * d, a * d], e: raw`$S_{xq} = p \cdot d = 2 \cdot ${a} \cdot ${d} = ${2 * a * d}$ cm².` };
});
Q(8, topic, "easy", "Hình chóp tam giác đều có đáy là:", ["Tam giác đều", "Hình vuông", "Tam giác vuông", "Lục giác đều"], "Đáy của hình chóp tam giác đều là tam giác đều.");
Q(8, topic, "easy", "Mặt bên của hình chóp tứ giác đều là:", ["Tam giác cân", "Hình vuông", "Hình chữ nhật", "Hình thang"], "Các mặt bên là những tam giác cân bằng nhau.");

topic = "Xác suất của biến cố";
T(8, topic, "easy", 10, (r) => {
	const k = r.int(1, 6), a = r.pick([2, 3]);
	const ways = [1, 2, 3, 4, 5, 6].filter((v) => v % a === 0 && v !== k).length;
	return { q: `Gieo một xúc xắc cân đối. Xác suất xuất hiện mặt có số chấm chia hết cho $${a}$ và khác $${k}$ là:`, a: F(ways, 6), w: [F(ways + 1, 6), F(1, 6) === F(ways, 6) ? F(1, 2) : F(1, 6), F(ways + 2, 6)], e: `Có $${ways}$ kết quả thuận lợi trong $6$ kết quả.` };
});
T(8, topic, "medium", 12, (r) => {
	const n = r.int(10, 30), multiple = r.pick([2, 3, 4, 5]);
	const cnt = Math.floor(n / multiple);
	return { q: `Chọn ngẫu nhiên một số từ $1$ đến $${n}$. Xác suất chọn được bội của $${multiple}$ là:`, a: F(cnt, n), w: [F(1, multiple) === F(cnt, n) ? F(cnt + 1, n) : F(1, multiple), F(n - cnt, n), F(cnt + 2, n)], e: `Có $${cnt}$ bội của $${multiple}$ trong $${n}$ số.` };
});

// ======================= LỚP 9 =======================
topic = "Căn thức bậc hai";
T(9, topic, "easy", 14, (r) => {
	const k = r.int(2, 9), s = r.pick([2, 3, 5, 6, 7]);
	return { q: raw`Rút gọn $\sqrt{${k * k * s}}$ ta được:`, a: `$${surd(k, s)}$`, w: [`$${surd(s, k * k === s ? 2 : k)}$`, `$${surd(k * k, s)}$`, `$${surd(k + 1, s)}$`], e: raw`$\sqrt{${k * k} \cdot ${s}} = ${surd(k, s)}$.` };
});
T(9, topic, "easy", 12, (r) => {
	const a = r.nz(-9, 9), b = r.int(1, 9);
	return { q: raw`Điều kiện xác định của $\sqrt{${b}x ${sgn(a * b)}}$ là:`, a: `$x \\ge ${-a}$`, w: [`$x \\le ${-a}$`, `$x > ${-a}$`, `$x \\ge ${a}$`], e: `Biểu thức dưới căn không âm: $x \\ge ${-a}$.` };
});
T(9, topic, "medium", 12, (r) => {
	const k = r.int(2, 6), s = r.pick([2, 3, 5]);
	const [a, b, c] = [r.int(1, 4), r.int(1, 4), r.int(2, 5)];
	const v = a * c + b * k;
	return { q: raw`Rút gọn $${a === 1 ? "" : a}\sqrt{${c * c * s}} + ${b === 1 ? "" : b}\sqrt{${k * k * s}}$:`, a: `$${surd(v, s)}$`, w: [`$${surd(a + b, s)}$`, `$${surd(a * c * b * k, s)}$`, `$${surd(v + 1, s)}$`], e: `Đưa thừa số ra ngoài dấu căn rồi cộng các căn đồng dạng được $${surd(v, s)}$.` };
});
T(9, topic, "medium", 10, (r) => {
	const a = r.int(2, 10);
	return { q: raw`Giá trị của $\sqrt[3]{${a ** 3}}$ là:`, a, w: [a * a, 3 * a, a + 1], e: `$${a}^3 = ${a ** 3}$.` };
});
T(9, topic, "hard", 12, (r) => {
	const s = r.pick([2, 3, 5, 7]), a = r.int(s + 1, 9);
	return { q: raw`Trục căn thức ở mẫu của $\frac{${a * a - s}}{${a} - \sqrt{${s}}}$ ta được:`, a: raw`$${a} + \sqrt{${s}}$`, w: [raw`$${a} - \sqrt{${s}}$`, raw`$${a * a - s} + \sqrt{${s}}$`, raw`$\sqrt{${s}} - ${a}$`], e: raw`Nhân tử và mẫu với $${a} + \sqrt{${s}}$; mẫu bằng $${a * a - s}$.` };
});
T(9, topic, "hard", 10, (r) => {
	const a = r.int(2, 6), s = r.pick([2, 3, 5]);
	if (a * a <= s) return null;
	const inner = a * a + s, mid = 2 * a;
	return { q: raw`Rút gọn $\sqrt{${inner} - ${mid}\sqrt{${s}}}$:`, a: raw`$${a} - \sqrt{${s}}$`, w: [raw`$${a} + \sqrt{${s}}$`, raw`$\sqrt{${s}} - ${a}$`, raw`$${inner} - \sqrt{${s}}$`], e: raw`$${inner} - ${mid}\sqrt{${s}} = (${a} - \sqrt{${s}})^2$ và $${a} > \sqrt{${s}}$.` };
});

topic = "Hệ phương trình bậc nhất hai ẩn";
const system = (a, b, e, c, d, f) => raw`$\begin{cases} ${poly([a, 0], "x")} ${b < 0 ? "-" : "+"} ${Math.abs(b) === 1 ? "" : Math.abs(b)}y = ${e} \\ ${poly([c, 0], "x")} ${d < 0 ? "-" : "+"} ${Math.abs(d) === 1 ? "" : Math.abs(d)}y = ${f} \end{cases}$`;
T(9, topic, "easy", 14, (r) => {
	const [x, y] = [r.int(-6, 6), r.int(-6, 6)];
	if (x === y) return null;
	return { q: `Nghiệm của hệ phương trình ${system(1, 1, x + y, 1, -1, x - y)} là:`, a: `$(${x}; ${y})$`, w: [`$(${y}; ${x})$`, `$(${-x}; ${y})$`, `$(${x}; ${-y})$`], e: `Cộng hai phương trình: $2x = ${2 * x}$, suy ra $x = ${x}$, $y = ${y}$.` };
});
T(9, topic, "medium", 16, (r) => {
	const [a, b, c, d] = [r.int(1, 5), r.nz(-5, 5), r.int(1, 5), r.nz(-5, 5)];
	if (a * d === b * c) return null;
	const [x, y] = [r.int(-5, 5), r.int(-5, 5)];
	if (x === y) return null;
	return { q: `Giải hệ phương trình ${system(a, b, a * x + b * y, c, d, c * x + d * y)}. Giá trị của $x + y$ là:`, a: x + y, w: [x - y, x * y === x + y ? x + y + 1 : x * y, x + y + 2], e: `Hệ có nghiệm duy nhất $(${x}; ${y})$.` };
});
T(9, topic, "medium", 10, (r) => {
	const [x, y] = [r.int(11, 40), r.int(1, 10)];
	return { q: `Tổng hai số là $${x + y}$, hiệu hai số là $${x - y}$. Số lớn là:`, a: x, w: [y, x + y, x - y], e: `Số lớn $= (${x + y} + ${x - y}) : 2 = ${x}$.` };
});
T(9, topic, "hard", 12, (r) => {
	const [cats, ducks] = [r.int(6, 25), r.int(6, 25)];
	return { q: `Một trại có $${cats + ducks}$ con gà và thỏ, tổng cộng $${2 * ducks + 4 * cats}$ chân. Số con thỏ là:`, a: cats, w: [ducks === cats ? cats + 1 : ducks, cats + ducks, cats + 2], e: raw`Gọi số thỏ là $x$, gà là $y$: $x + y = ${cats + ducks}$ và $4x + 2y = ${2 * ducks + 4 * cats}$, suy ra $x = ${cats}$.` };
});
T(9, topic, "hard", 10, (r) => {
	const a = r.int(2, 6), b = r.int(1, 6), k = r.int(2, 4);
	return { q: raw`Giá trị của $m$ để hệ $\begin{cases} ${a}x + ${b}y = 1 \\ ${a * k}x + my = ${k + 1} \end{cases}$ vô nghiệm là:`, a: b * k, w: [a * k, b + k, -b * k], e: raw`Hệ vô nghiệm khi $\frac{${a}}{${a * k}} = \frac{${b}}{m} \ne \frac{1}{${k + 1}}$, suy ra $m = ${b * k}$.` };
});

topic = "Phương trình bậc hai - Viète";
T(9, topic, "easy", 12, (r) => {
	const [a, b, c] = [r.int(1, 5), r.nz(-9, 9), r.nz(-9, 9)];
	return { q: raw`Biệt thức $\Delta$ của phương trình $${poly([a, b, c])} = 0$ là:`, a: b * b - 4 * a * c, w: [b * b + 4 * a * c, b - 4 * a * c, b * b - 2 * a * c], e: raw`$\Delta = b^2 - 4ac = ${b * b - 4 * a * c}$.` };
});
T(9, topic, "easy", 12, (r) => {
	const [p, q] = [r.nz(-9, 9), r.nz(-9, 9)];
	const a = r.pick([1, 1, 2]);
	return { q: `Gọi $x_1, x_2$ là nghiệm của phương trình $${poly([a, -a * (p + q), a * p * q])} = 0$. Tổng $x_1 + x_2$ bằng:`, a: p + q, w: [-(p + q) === p + q ? p + q + 1 : -(p + q), p * q === p + q ? p + q + 2 : p * q, a * (p + q) === p + q ? p + q + 3 : a * (p + q)], e: raw`Theo Viète: $x_1 + x_2 = -\frac{b}{a} = ${p + q}$.` };
});
T(9, topic, "medium", 14, (r) => {
	const [p, q] = [r.nz(-9, 9), r.nz(-9, 9)];
	if (p === q) return null;
	return { q: `Tập nghiệm của phương trình $${poly([1, -(p + q), p * q])} = 0$ là:`, a: `$\\{${Math.min(p, q)}; ${Math.max(p, q)}\\}$`, w: [`$\\{${Math.min(-p, -q)}; ${Math.max(-p, -q)}\\}$`, `$\\{${p + q}\\}$`, "$\\varnothing$"], e: `Nhẩm nghiệm: tổng $${p + q}$, tích $${p * q}$.` };
});
T(9, topic, "medium", 12, (r) => {
	const [p, q] = [r.nz(-7, 7), r.nz(-7, 7)];
	const S = p + q, P = p * q;
	return { q: `Gọi $x_1, x_2$ là nghiệm của $${poly([1, -S, P])} = 0$. Giá trị của $x_1^2 + x_2^2$ là:`, a: S * S - 2 * P, w: [S * S + 2 * P, S * S, S * S - P], e: `$x_1^2 + x_2^2 = S^2 - 2P = ${S * S - 2 * P}$.` };
});
T(9, topic, "hard", 12, (r) => {
	const a = r.int(1, 5), b = r.int(1, 9);
	return { q: `Tìm $m$ để phương trình $${a === 1 ? "" : a}x^2 + ${b}x + m = 0$ có nghiệm kép.`, a: F(b * b, 4 * a), w: [F(-b * b, 4 * a), F(b * b, 2 * a), F(b, 4 * a) === F(b * b, 4 * a) ? F(b + 1, 4 * a) : F(b, 4 * a)], e: raw`$\Delta = ${b * b} - ${4 * a}m = 0$ nên $m = ${frac(b * b, 4 * a)}$.` };
});
T(9, topic, "hard", 10, (r) => {
	const x = r.int(5, 20), d = r.pick([2, 3, 4, 5, 6]);
	return { q: `Một mảnh đất hình chữ nhật có chiều dài hơn chiều rộng $${d}$ m và diện tích $${x * (x + d)}$ m². Chiều rộng là (m):`, a: x, w: [x + d, x - 1, x + 1 === x + d ? x + 2 : x + 1], e: `Giải $x(x + ${d}) = ${x * (x + d)}$ với $x > 0$ được $x = ${x}$.` };
});

topic = "Hàm số y = ax²";
T(9, topic, "easy", 12, (r) => {
	const [a, x] = [r.nz(-5, 5), r.nz(-6, 6)];
	return { q: `Cho hàm số $y = ${a === 1 ? "" : a === -1 ? "-" : a}x^2$. Giá trị của $y$ tại $x = ${x}$ là:`, a: a * x * x, w: [-a * x * x, a * x, a * a * x * x === a * x * x ? a * x * x + 1 : a * a * x * x], e: `$y = ${a} \\cdot (${x})^2 = ${a * x * x}$.` };
});
T(9, topic, "medium", 12, (r) => {
	const [a, x] = [r.nz(-5, 5), r.nz(-5, 5)];
	return { q: `Đồ thị hàm số $y = ax^2$ đi qua điểm $M(${x}; ${a * x * x})$. Giá trị của $a$ là:`, a, w: [-a, x * a === a ? a + 2 : x * a, a * x * x === a ? a + 1 : a * x * x], e: `$${a * x * x} = a \\cdot ${x * x}$ nên $a = ${a}$.` };
});
Q(9, topic, "easy", "Đồ thị hàm số $y = ax^2$ ($a \\neq 0$) là:", ["Một parabol", "Một đường thẳng", "Một đường tròn", "Một hypebol"], "Đồ thị là parabol đỉnh $O$, nhận trục $Oy$ làm trục đối xứng.");
Q(9, topic, "medium", "Với $a > 0$, hàm số $y = ax^2$ đồng biến khi:", ["$x > 0$", "$x < 0$", "$x \\neq 0$", "Mọi $x$"], "Với $a > 0$, hàm số đồng biến khi $x > 0$ và nghịch biến khi $x < 0$.");

topic = "Bất phương trình bậc nhất";
T(9, topic, "easy", 12, (r) => {
	const [a, b, x] = [r.int(2, 9), r.nz(-20, 20), r.int(-9, 9)];
	return { q: `Nghiệm của bất phương trình $${a}x ${sgn(b)} > ${a * x + b}$ là:`, a: `$x > ${x}$`, w: [`$x < ${x}$`, `$x > ${-x === x ? x + 1 : -x}$`, `$x \\ge ${x}$`], e: `$${a}x > ${a * x}$ nên $x > ${x}$.` };
});
T(9, topic, "medium", 12, (r) => {
	const [a, b, x] = [r.int(2, 9), r.nz(-20, 20), r.int(-9, 9)];
	return { q: `Nghiệm của bất phương trình $${-a}x ${sgn(b)} \\ge ${-a * x + b}$ là:`, a: `$x \\le ${x}$`, w: [`$x \\ge ${x}$`, `$x < ${x}$`, `$x \\le ${-x === x ? x + 2 : -x}$`], e: "Chia hai vế cho số âm thì đổi chiều bất đẳng thức." };
});
T(9, topic, "hard", 10, (r) => {
	const [a, c] = [r.int(2, 7), r.int(1, 40)];
	const x = Math.floor(c / a) + 1;
	return { q: `Số nguyên nhỏ nhất thỏa mãn $${a}x > ${c}$ là:`, a: x, w: [x - 1, x + 1, c], e: `$x > ${frac(c, a)}$ nên số nguyên nhỏ nhất là $${x}$.` };
});

topic = "Hệ thức lượng trong tam giác vuông";
T(9, topic, "easy", 12, (r) => {
	const [a, b, c] = r.pick(TRIPLES);
	return { q: raw`Tam giác $ABC$ vuông tại $A$, $AB = ${a}$, $AC = ${b}$, $BC = ${c}$. Giá trị $\sin B$ là:`, a: F(b, c), w: [F(a, c), F(b, a), F(a, b)], e: raw`$\sin B = \frac{AC}{BC}$.` };
});
T(9, topic, "easy", 12, (r) => {
	const [a, b, c] = r.pick(TRIPLES);
	return { q: raw`Tam giác $ABC$ vuông tại $A$, $AB = ${a}$, $AC = ${b}$, $BC = ${c}$. Giá trị $\tan C$ là:`, a: F(a, b), w: [F(b, a), F(a, c), F(b, c)], e: raw`$\tan C = \frac{AB}{AC}$.` };
});
T(9, topic, "medium", 10, (r) => {
	const [p, q] = r.pick([[1, 4], [1, 9], [4, 9], [2, 8], [3, 12], [4, 16], [9, 16], [1, 16], [3, 27]]), k = r.pick([1, 2]);
	const h = Math.sqrt(p * q) * k;
	return { q: `Tam giác vuông có đường cao ứng với cạnh huyền chia cạnh huyền thành hai đoạn $${p * k}$ và $${q * k}$. Độ dài đường cao là:`, a: h, w: [(p + q) * k, (p * q * k * k) / 2, h + 2], e: raw`$h^2 = b'c'$ nên $h = \sqrt{${p * k} \cdot ${q * k}} = ${h}$.` };
});
T(9, topic, "hard", 10, (r) => {
	const c = 2 * r.int(2, 20);
	return { q: `Một chiếc thang dài $${c}$ m dựa vào tường, tạo với mặt đất góc $30^\\circ$. Đỉnh thang cách mặt đất (m):`, a: c / 2, w: [c, `$${surd(c / 2, 3)}$`, c / 4], e: raw`Độ cao $= ${c} \cdot \sin 30^\circ = ${c / 2}$ m.` };
});
Q(9, topic, "easy", "Giá trị của $\\sin 30^\\circ$ là:", ["$\\frac{1}{2}$", "$\\frac{\\sqrt{3}}{2}$", "$1$", "$\\frac{\\sqrt{2}}{2}$"], "Giá trị lượng giác đặc biệt.");
Q(9, topic, "easy", "Giá trị của $\\tan 45^\\circ$ là:", ["$1$", "$0$", "$\\sqrt{3}$", "$\\frac{1}{\\sqrt{3}}$"], "Tam giác vuông cân có $\\tan 45^\\circ = 1$.");
Q(9, topic, "medium", "Với góc nhọn $\\alpha$, khẳng định nào đúng?", ["$\\sin^2\\alpha + \\cos^2\\alpha = 1$", "$\\sin\\alpha + \\cos\\alpha = 1$", "$\\tan\\alpha = \\frac{\\cos\\alpha}{\\sin\\alpha}$", "$\\sin\\alpha > 1$"], "Đây là hệ thức cơ bản giữa sin và cos.");

topic = "Đường tròn";
T(9, topic, "easy", 12, (r) => {
	const R = r.int(2, 25);
	return { q: `Đường tròn bán kính $${R}$ cm có chu vi là (cm):`, a: `$${2 * R}\\pi$`, w: [`$${R}\\pi$`, `$${R * R}\\pi$`, `$${4 * R}\\pi$`], e: raw`$C = 2\pi R$.` };
});
T(9, topic, "easy", 12, (r) => {
	const R = r.int(2, 20);
	return { q: `Hình tròn bán kính $${R}$ cm có diện tích là (cm²):`, a: `$${R * R}\\pi$`, w: [`$${2 * R}\\pi$`, `$${2 * R * R}\\pi$`, `$${R * R * R}\\pi$`], e: raw`$S = \pi R^2$.` };
});
T(9, topic, "medium", 12, (r) => {
	const R = r.int(2, 18), n = r.pick([30, 45, 60, 90, 120, 150]);
	return { q: `Cung có số đo $${n}^\\circ$ của đường tròn bán kính $${R}$ cm có độ dài là (cm):`, a: `$${piFrac(R * n, 180)}$`, w: [`$${piFrac(R * n, 360)}$`, `$${piFrac(R * R * n, 180)}$`, `$${piFrac(2 * R * n, 90)}$`], e: raw`$l = \frac{\pi R n}{180}$.` };
});
T(9, topic, "medium", 10, (r) => {
	const n = 2 * r.int(10, 80);
	return { q: "Góc ở tâm có số đo $" + n + "^\\circ$. Góc nội tiếp chắn cùng cung đó có số đo là:", a: `$${n / 2}^\\circ$`, w: [`$${n}^\\circ$`, `$${180 - n}^\\circ`.concat("$"), `$${2 * n}^\\circ$`], e: "Góc nội tiếp bằng nửa góc ở tâm cùng chắn một cung." };
});
T(9, topic, "hard", 10, (r) => {
	const [a, b, c] = r.pick(TRIPLES), k = r.int(1, 3);
	return { q: `Từ điểm $A$ cách tâm $O$ một khoảng $${c * k}$ cm kẻ tiếp tuyến $AB$ tới đường tròn $(O; ${a * k})$ với $B$ là tiếp điểm. Độ dài $AB$ là (cm):`, a: b * k, w: [(a + c) * k, (c - a) * k, b * k + 1], e: raw`Tiếp tuyến vuông góc bán kính: $AB = \sqrt{${(c * k) ** 2} - ${(a * k) ** 2}} = ${b * k}$.` };
});
T(9, topic, "hard", 10, (r) => {
	const a = r.int(40, 130);
	return { q: raw`Tứ giác $ABCD$ nội tiếp đường tròn có $\widehat{A} = ${a}^\circ$. Số đo $\widehat{C}$ là:`, a: `$${180 - a}^\\circ$`, w: [`$${a}^\\circ$`, `$${360 - a}^\\circ$`, `$${90 + (a % 45)}^\\circ$`], e: "Tổng hai góc đối của tứ giác nội tiếp bằng $180^\\circ$." };
});
Q(9, topic, "easy", "Tiếp tuyến của đường tròn:", ["Vuông góc với bán kính tại tiếp điểm", "Đi qua tâm đường tròn", "Song song với bán kính", "Cắt đường tròn tại hai điểm"], "Tính chất của tiếp tuyến.");
Q(9, topic, "medium", "Đường kính là dây:", ["Lớn nhất của đường tròn", "Nhỏ nhất của đường tròn", "Không đi qua tâm", "Bằng bán kính"], "Trong các dây của đường tròn, dây lớn nhất là đường kính.");

topic = "Hình trụ - Hình nón - Hình cầu";
T(9, topic, "easy", 12, (r) => {
	const [R, h] = [r.int(2, 10), r.int(2, 15)];
	return { q: `Hình trụ có bán kính đáy $${R}$ cm, chiều cao $${h}$ cm. Thể tích là (cm³):`, a: `$${R * R * h}\\pi$`, w: [`$${2 * R * h}\\pi$`, `$${R * h}\\pi$`, `$${piFrac(R * R * h, 3)}$`], e: raw`$V = \pi R^2 h$.` };
});
T(9, topic, "medium", 12, (r) => {
	const [R, h] = [r.int(2, 10), r.int(2, 15)];
	return { q: `Hình trụ có bán kính đáy $${R}$ cm, chiều cao $${h}$ cm. Diện tích xung quanh là (cm²):`, a: `$${2 * R * h}\\pi$`, w: [`$${R * R * h}\\pi$`, `$${R * h}\\pi$`, `$${2 * R * (R + h)}\\pi$`], e: raw`$S_{xq} = 2\pi R h$.` };
});
T(9, topic, "medium", 12, (r) => {
	const [R, h] = [r.int(2, 9), 3 * r.int(1, 6)];
	return { q: `Hình nón có bán kính đáy $${R}$ cm, chiều cao $${h}$ cm. Thể tích là (cm³):`, a: `$${(R * R * h) / 3}\\pi$`, w: [`$${R * R * h}\\pi$`, `$${R * h}\\pi$`, `$${piFrac(R * R * h, 2)}$`], e: raw`$V = \frac{1}{3}\pi R^2 h$.` };
});
T(9, topic, "medium", 10, (r) => {
	const R = r.int(2, 15);
	return { q: `Mặt cầu bán kính $${R}$ cm có diện tích là (cm²):`, a: `$${4 * R * R}\\pi$`, w: [`$${R * R}\\pi$`, `$${2 * R * R}\\pi$`, `$${piFrac(4 * R ** 3, 3)}$`], e: raw`$S = 4\pi R^2$.` };
});
T(9, topic, "hard", 10, (r) => {
	const R = 3 * r.int(1, 5);
	return { q: `Khối cầu bán kính $${R}$ cm có thể tích là (cm³):`, a: `$${(4 * R ** 3) / 3}\\pi$`, w: [`$${4 * R * R}\\pi$`, `$${R ** 3}\\pi$`, `$${(2 * R ** 3) / 3}\\pi$`], e: raw`$V = \frac{4}{3}\pi R^3$.` };
});
T(9, topic, "hard", 10, (r) => {
	const [a, b, c] = r.pick(TRIPLES), k = r.int(1, 2);
	return { q: `Hình nón có bán kính đáy $${a * k}$ cm và chiều cao $${b * k}$ cm. Diện tích xung quanh là (cm²):`, a: `$${a * c * k * k}\\pi$`, w: [`$${a * b * k * k}\\pi$`, `$${c * c * k * k}\\pi$`, `$${2 * a * c * k * k}\\pi$`], e: raw`Đường sinh $l = ${c * k}$, $S_{xq} = \pi R l$.` };
});

topic = "Thống kê - Xác suất";
T(9, topic, "easy", 10, (r) => {
	const n = r.pick([20, 25, 40, 50]), f = r.int(1, n - 1);
	return { q: `Trong mẫu dữ liệu gồm $${n}$ giá trị, một giá trị xuất hiện $${f}$ lần. Tần số tương đối của giá trị đó là:`, a: `$${fmt((f / n) * 100)}\\%$`, w: [`$${f}\\%$`, `$${fmt(((n - f) / n) * 100 + (f * 2 === n ? 10 : 0))}\\%$`, `$${fmt((f / n) * 10)}\\%$`], e: raw`$\frac{${f}}{${n}} \cdot 100\% = ${fmt((f / n) * 100)}\%$.` };
});
T(9, topic, "medium", 12, (r) => {
	const s = r.int(2, 12);
	const ways = 6 - Math.abs(7 - s);
	return { q: `Gieo đồng thời hai xúc xắc cân đối. Xác suất tổng số chấm bằng $${s}$ là:`, a: F(ways, 36), w: [F(ways + 1, 36), F(s, 36) === F(ways, 36) ? F(s + 2, 36) : F(s, 36), F(ways, 12) === F(ways, 36) ? F(ways + 2, 36) : F(ways, 12)], e: `Có $${ways}$ cặp thuận lợi trong $36$ kết quả.` };
});
T(9, topic, "medium", 10, (r) => {
	const n = r.int(4, 9);
	return { q: `Tung một đồng xu và gieo một xúc xắc. Số kết quả có thể của phép thử, nếu thực hiện thêm việc chọn một trong $${n}$ tấm thẻ, là:`, a: 12 * n, w: [8 + n, 6 * n, 2 * n], e: `Theo quy tắc nhân: $2 \\cdot 6 \\cdot ${n} = ${12 * n}$.` };
});
Q(9, topic, "easy", "Không gian mẫu của phép thử tung một đồng xu là:", ["$\\{S; N\\}$", "$\\{S\\}$", "$\\{1; 2\\}$", "$\\{S; N; SN\\}$"], "Có hai kết quả: sấp (S) và ngửa (N).");
