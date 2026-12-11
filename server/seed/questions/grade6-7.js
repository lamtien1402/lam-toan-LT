const { raw, M, F, gcd, lcm, frac, sgn, poly, T, Q, fmt } = require("../dsl");

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
const COMPOSITES = [4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 22, 24, 25, 26, 27, 28, 30, 33, 35, 39, 49, 51, 55, 57, 63, 65, 69, 77, 81, 87, 91, 93, 95];

// ======================= LỚP 6 =======================
let topic = "Số tự nhiên";
T(6, topic, "easy", 14, (r) => {
	const [a, b, c] = [r.int(10, 99), r.int(2, 9), r.int(2, 9)];
	return { q: raw`Giá trị của biểu thức $${a} + ${b} \cdot ${c}$ là:`, a: a + b * c, w: [(a + b) * c, a + b + c, a * b + c], e: raw`Nhân trước, cộng sau: $${b} \cdot ${c} = ${b * c}$, nên kết quả là $${a} + ${b * c} = ${a + b * c}$.` };
});
T(6, topic, "easy", 12, (r) => {
	const a = r.int(2, 9), n = r.pick([2, 3]);
	return { q: raw`Giá trị của lũy thừa $${a}^{${n}}$ bằng:`, a: a ** n, w: [a * n, a + n, a ** n + a], e: raw`$${a}^{${n}}$ là tích của ${n} thừa số ${a}, bằng $${a ** n}$.` };
});
T(6, topic, "medium", 12, (r) => {
	const [a, b, c, d] = [r.int(5, 30), r.int(5, 30), r.int(2, 9), r.int(1, 40)];
	const v = (a + b) * c - d;
	return { q: raw`Tính $(${a} + ${b}) \cdot ${c} - ${d}$.`, a: v, w: [a + b * c - d, (a + b) * (c - d), v + c], e: raw`Trong ngoặc trước: $${a + b}$; rồi $${a + b} \cdot ${c} = ${(a + b) * c}$; trừ ${d} được $${v}$.` };
});
T(6, topic, "medium", 10, (r) => {
	const [b, q, s] = [r.int(3, 12), r.int(11, 60), r.int(1, 2)];
	const rem = r.int(1, b - s);
	const n = b * q + rem;
	return { q: `Số dư của phép chia $${n}$ cho $${b}$ là:`, a: rem, w: [rem + 1, q, b - rem === rem ? rem + 2 : b - rem], e: raw`$${n} = ${b} \cdot ${q} + ${rem}$ nên số dư là $${rem}$.` };
});
T(6, topic, "hard", 8, (r) => {
	const m = r.int(2, 5), n = r.int(2, 4);
	const k = r.int(2, 3);
	const v = k ** (m + n);
	return { q: raw`Giá trị của $${k}^{${m}} \cdot ${k}^{${n}}$ là:`, a: v, w: [k ** (m * n), (k * k) ** (m + n) > 1e6 ? v + k : (k * k) ** (m + n), v * k], e: raw`$a^m \cdot a^n = a^{m+n}$ nên ta có $${k}^{${m + n}} = ${v}$.` };
});
Q(6, topic, "easy", "Số tự nhiên nhỏ nhất là:", ["$0$", "$1$", "$2$", "Không tồn tại"], "Tập số tự nhiên $\\mathbb{N} = \\{0; 1; 2; \\dots\\}$ có phần tử nhỏ nhất là $0$.");
Q(6, topic, "easy", "Số La Mã $XIV$ biểu diễn số nào?", ["$14$", "$16$", "$9$", "$11$"], "$X = 10$, $IV = 4$ nên $XIV = 14$.");

topic = "Chia hết - ƯCLN - BCNN";
T(6, topic, "easy", 12, (r) => {
	const d = r.pick([3, 9, 5, 2]);
	const a = d * r.int(12, 111);
	const bad = () => { let x; do { x = r.int(100, 999); } while (x % d === 0); return x; };
	return { q: `Trong các số sau, số nào chia hết cho $${d}$?`, a: M(a), w: [M(bad()), M(bad()), M(bad())], e: `$${a} = ${d} \\cdot ${a / d}$ nên chia hết cho $${d}$.` };
});
T(6, topic, "easy", 10, (r) => {
	const p = r.pick(PRIMES);
	return { q: "Số nào sau đây là số nguyên tố?", a: M(p), w: [M(r.pick(COMPOSITES)), M(r.pick(COMPOSITES)), M(r.pick(COMPOSITES)), M(r.pick(COMPOSITES))], e: `$${p}$ chỉ có hai ước là $1$ và chính nó.` };
});
T(6, topic, "medium", 14, (r) => {
	const g = r.int(2, 18); let m, n;
	do { m = r.int(2, 9); n = r.int(2, 9); } while (gcd(m, n) !== 1 || m === n);
	const [a, b] = [g * m, g * n];
	return { q: raw`$\text{ƯCLN}(${a}, ${b})$ bằng:`, a: g, w: [lcm(a, b), g * 2, 1], e: `$${a} = ${g} \\cdot ${m}$, $${b} = ${g} \\cdot ${n}$ và $${m}, ${n}$ nguyên tố cùng nhau nên ƯCLN là $${g}$.` };
});
T(6, topic, "medium", 14, (r) => {
	const g = r.int(2, 9); let m, n;
	do { m = r.int(2, 8); n = r.int(2, 8); } while (gcd(m, n) !== 1 || m === n);
	const [a, b] = [g * m, g * n];
	return { q: raw`$\text{BCNN}(${a}, ${b})$ bằng:`, a: lcm(a, b), w: [g, a * b, lcm(a, b) * 2], e: raw`$\text{BCNN}(a,b) = \frac{a \cdot b}{\text{ƯCLN}(a,b)} = \frac{${a} \cdot ${b}}{${g}} = ${lcm(a, b)}$.` };
});
T(6, topic, "hard", 10, (r) => {
	const a = r.pick([12, 15, 18, 20, 24, 30]), b = r.pick([16, 25, 36, 40, 45]);
	const v = lcm(a, b);
	return { q: `Hai đèn báo nhấp nháy cùng lúc, đèn thứ nhất cứ $${a}$ giây nháy một lần, đèn thứ hai cứ $${b}$ giây nháy một lần. Sau ít nhất bao nhiêu giây hai đèn lại cùng nháy?`, a: v, w: [a + b, a * b === v ? v * 2 : a * b, gcd(a, b)], e: raw`Thời gian cần tìm là $\text{BCNN}(${a}, ${b}) = ${v}$ giây.` };
});
T(6, topic, "hard", 8, (r) => {
	const g = r.pick([6, 8, 9, 12, 15]);
	const [m, n] = r.pick([[2, 3], [3, 4], [3, 5], [4, 5], [5, 6]]);
	const [boys, girls] = [g * m, g * n];
	return { q: `Một lớp có $${boys}$ học sinh nam và $${girls}$ học sinh nữ, chia đều vào các tổ sao cho số nam và số nữ mỗi tổ bằng nhau. Số tổ nhiều nhất có thể chia là:`, a: g, w: [m + n, boys + girls, m * n * 2], e: raw`Số tổ nhiều nhất là $\text{ƯCLN}(${boys}, ${girls}) = ${g}$.` };
});
Q(6, topic, "easy", "Một số chia hết cho cả $2$ và $5$ thì có chữ số tận cùng là:", ["$0$", "$5$", "$2$", "$2$ hoặc $5$"], "Chia hết cho $2$ và $5$ tương đương chia hết cho $10$, tận cùng bằng $0$.");
Q(6, topic, "medium", "Số $1$ có phải là số nguyên tố không?", ["Không, vì $1$ chỉ có một ước", "Có, vì $1$ chia hết cho chính nó", "Có, vì $1$ là số lẻ", "Không, vì $1$ là hợp số"], "Số nguyên tố phải lớn hơn $1$ và có đúng hai ước. Số $1$ không là số nguyên tố cũng không là hợp số.");

topic = "Phân số";
T(6, topic, "easy", 14, (r) => {
	const k = r.int(2, 9); let p, q;
	do { p = r.int(1, 9); q = r.int(2, 12); } while (gcd(p, q) !== 1);
	return { q: raw`Rút gọn phân số $\frac{${k * p}}{${k * q}}$ về tối giản ta được:`, a: F(p, q), w: [F(q, p), F(p + 1, q), F(p, q + 1)], e: `Chia cả tử và mẫu cho $${k}$.` };
});
T(6, topic, "easy", 12, (r) => {
	const d = r.int(5, 15), a = r.int(1, 6), b = r.int(1, 6);
	return { q: raw`Kết quả của phép tính $\frac{${a}}{${d}} + \frac{${b}}{${d}}$ là:`, a: F(a + b, d), w: [F(a + b, 2 * d), F(a * b, d), F(a + b + 1, d)], e: `Cùng mẫu: cộng tử, giữ nguyên mẫu.` };
});
T(6, topic, "medium", 14, (r) => {
	const [a, b, c, d] = [r.int(1, 5), r.int(2, 7), r.int(1, 5), r.int(2, 9)];
	if (b === d) return null;
	return { q: raw`Kết quả của phép tính $\frac{${a}}{${b}} + \frac{${c}}{${d}}$ là:`, a: F(a * d + c * b, b * d), w: [F(a + c, b + d), F(a * c, b * d), F(a * d + c * b + 1, b * d)], e: raw`Quy đồng: $\frac{${a * d} + ${c * b}}{${b * d}}$ rồi rút gọn.` };
});
T(6, topic, "medium", 12, (r) => {
	const [a, b, c, d] = [r.int(1, 7), r.int(2, 9), r.int(1, 7), r.int(2, 9)];
	return { q: raw`Tích $\frac{${a}}{${b}} \cdot \frac{${c}}{${d}}$ bằng:`, a: F(a * c, b * d), w: [F(a * d, b * c), F(a + c, b + d), F(a * c + 1, b * d)], e: "Nhân tử với tử, mẫu với mẫu rồi rút gọn." };
});
T(6, topic, "medium", 10, (r) => {
	const d = r.pick([3, 4, 5, 6, 8]), a = r.int(1, d - 1), k = r.int(4, 30);
	const n = d * k;
	return { q: raw`$\frac{${a}}{${d}}$ của $${n}$ bằng:`, a: a * k, w: [k, n - a * k === a * k ? a * k + d : n - a * k, n * a], e: raw`$${n} \cdot \frac{${a}}{${d}} = ${a * k}$.` };
});
T(6, topic, "hard", 12, (r) => {
	const [a, b, c, d] = [r.int(1, 4), r.int(2, 6), r.int(3, 9), r.int(2, 6)];
	const num = c * b - a * d, den = b * d;
	if (num <= 0 || b === d) return null;
	return { q: raw`Tìm $x$ biết $x + \frac{${a}}{${b}} = \frac{${c}}{${d}}$.`, a: F(num, den), w: [F(c * b + a * d, den), F(c - a, d - b === 0 ? 1 : Math.abs(d - b)), F(num + 1, den)], e: raw`$x = \frac{${c}}{${d}} - \frac{${a}}{${b}} = ${frac(num, den)}$.` };
});
Q(6, topic, "easy", "Phân số nào sau đây bằng $\\frac{1}{2}$?", ["$\\frac{4}{8}$", "$\\frac{2}{3}$", "$\\frac{3}{4}$", "$\\frac{5}{8}$"], "$\\frac{4}{8}$ rút gọn cho $4$ được $\\frac{1}{2}$.");

topic = "Số nguyên";
T(6, topic, "easy", 14, (r) => {
	const a = r.int(-30, 30), b = r.int(-30, -1);
	return { q: `Tính $${a} + (${b})$.`, a: a + b, w: [a - b, -(a + b) === a + b ? a + b + 2 : -(a + b), Math.abs(a) + Math.abs(b)], e: `Kết quả là $${a + b}$.` };
});
T(6, topic, "medium", 14, (r) => {
	const a = r.int(-20, 20), b = r.int(2, 9), c = r.int(-9, -2);
	return { q: raw`Tính $${a} - ${b} \cdot (${c})$.`, a: a - b * c, w: [a + b * c, (a - b) * c, a - b - c], e: raw`Nhân trước: $${b} \cdot (${c}) = ${b * c}$. Khi đó $${a} - (${b * c}) = ${a - b * c}$.` };
});
T(6, topic, "medium", 12, (r) => {
	const a = r.int(-25, 25), x = r.int(-30, 30);
	return { q: `Tìm số nguyên $x$ biết $x ${sgn(a)} = ${x + a}$.`, a: x, w: [x + 2 * a, -x, x + a], e: `$x = ${x + a} ${sgn(-a)} = ${x}$.` };
});
T(6, topic, "hard", 10, (r) => {
	const a = r.int(3, 15), b = r.int(a + 2, 25);
	let sum = 0;
	for (let i = -a; i <= b; i++) sum += i;
	return { q: `Tổng tất cả các số nguyên $x$ thỏa mãn $-${a} \\le x \\le ${b}$ là:`, a: sum, w: [0, sum + a, b - a === sum ? sum + 1 : b - a], e: `Các số đối nhau từ $-${a}$ đến $${a}$ triệt tiêu, còn lại tổng từ $${a + 1}$ đến $${b}$ bằng $${sum}$.` };
});

topic = "Số thập phân - Tỉ số phần trăm";
T(6, topic, "easy", 12, (r) => {
	const p = r.pick([5, 10, 20, 25, 40, 50, 75]), n = 20 * r.int(1, 25);
	const v = (n * p) / 100;
	return { q: `$${p}\\%$ của $${n}$ bằng:`, a: v, w: [n - v === v ? v + 5 : n - v, p, v * 10], e: `$${n} \\cdot ${p} : 100 = ${v}$.` };
});
T(6, topic, "easy", 12, (r) => {
	const [a, b] = [r.int(11, 99) / 10, r.int(11, 99) / 10];
	return { q: `Tính $${fmt(a)} + ${fmt(b)}$.`, a: a + b, w: [a + b + 1, a + b + 0.1, a + b - 0.1], e: `Đặt thẳng dấu phẩy rồi cộng, được $${fmt(a + b)}$.` };
});
T(6, topic, "medium", 12, (r) => {
	const total = r.pick([20, 25, 40, 50]), part = r.int(1, total - 1);
	const v = (part / total) * 100;
	return { q: `Một lớp có $${total}$ học sinh, trong đó $${part}$ học sinh đạt loại giỏi. Tỉ số phần trăm học sinh giỏi là:`, a: `$${fmt(v)}\\%$`, w: [`$${fmt(v + 5)}\\%$`, `$${fmt(100 - v === v ? v + 10 : 100 - v)}\\%$`, `$${part}\\%$`], e: raw`$\frac{${part}}{${total}} \cdot 100\% = ${fmt(v)}\%$.` };
});
T(6, topic, "medium", 10, (r) => {
	const p = r.pick([10, 20, 25, 30, 50]), price = 100 * r.int(2, 20);
	const v = (price * (100 + p)) / 100;
	return { q: `Một món hàng giá $${price}$ nghìn đồng được tăng giá $${p}\\%$. Giá mới của món hàng là (nghìn đồng):`, a: v, w: [(price * (100 - p)) / 100, price + p, v + 10], e: `Giá mới bằng $${100 + p}\\%$ giá cũ, tức $${v}$ nghìn đồng.` };
});
T(6, topic, "hard", 10, (r) => {
	const a = r.pick([10, 20, 25, 50]), b = r.pick([10, 20, 25]), price = 400 * r.int(1, 10);
	const v = (price * (100 - a) * (100 - b)) / 10000;
	return { q: `Một chiếc áo giá $${price}$ nghìn đồng được giảm $${a}\\%$, sau đó giảm tiếp $${b}\\%$ trên giá đã giảm. Giá cuối cùng là (nghìn đồng):`, a: v, w: [(price * (100 - a - b)) / 100, price - a - b, v + 40], e: `$${price} \\cdot ${(100 - a) / 100} \\cdot ${(100 - b) / 100}$ tính ra $${v}$.`.replace(/(\d)\.(\d)/g, "$1{,}$2") };
});

topic = "Hình học trực quan";
T(6, topic, "easy", 12, (r) => {
	const a = r.int(5, 30), b = r.int(2, a - 1);
	return { q: `Hình chữ nhật có chiều dài $${a}$ cm, chiều rộng $${b}$ cm thì có diện tích là (cm²):`, a: a * b, w: [2 * (a + b), a + b, a * b * 2], e: `$S = ${a} \\cdot ${b} = ${a * b}$ cm².` };
});
T(6, topic, "easy", 12, (r) => {
	const a = r.int(5, 40), b = r.int(2, a - 1);
	return { q: `Chu vi hình chữ nhật có hai cạnh $${a}$ cm và $${b}$ cm là (cm):`, a: 2 * (a + b), w: [a * b, a + b, 2 * a + b], e: `$C = 2(${a} + ${b}) = ${2 * (a + b)}$ cm.` };
});
T(6, topic, "medium", 12, (r) => {
	const d1 = 2 * r.int(3, 15), d2 = r.int(4, 20);
	return { q: `Hình thoi có hai đường chéo dài $${d1}$ cm và $${d2}$ cm. Diện tích hình thoi là (cm²):`, a: (d1 * d2) / 2, w: [d1 * d2, d1 + d2, (d1 + d2) * 2], e: raw`$S = \frac{d_1 d_2}{2} = ${(d1 * d2) / 2}$ cm².` };
});
T(6, topic, "medium", 12, (r) => {
	const a = r.int(6, 20), b = r.int(2, a - 2), h = 2 * r.int(2, 8);
	return { q: `Hình thang có hai đáy $${a}$ cm và $${b}$ cm, chiều cao $${h}$ cm. Diện tích hình thang là (cm²):`, a: ((a + b) * h) / 2, w: [(a + b) * h, a * b * h, a + b + h], e: raw`$S = \frac{(a+b)h}{2} = ${((a + b) * h) / 2}$ cm².` };
});
T(6, topic, "hard", 10, (r) => {
	const b = r.int(4, 20), ratio = r.int(2, 4);
	const a = b * ratio, p = 2 * (a + b);
	return { q: `Một mảnh vườn hình chữ nhật có chiều dài gấp $${ratio}$ lần chiều rộng và chu vi $${p}$ m. Diện tích mảnh vườn là (m²):`, a: a * b, w: [p, a + b, a * b * 2], e: `Nửa chu vi là $${p / 2}$ m ứng với $${ratio + 1}$ phần, nên rộng $${b}$ m, dài $${a}$ m và diện tích $${a * b}$ m².` };
});
Q(6, topic, "easy", "Hình vuông có bao nhiêu trục đối xứng?", ["$4$", "$2$", "$1$", "$0$"], "Hình vuông có 2 trục qua trung điểm các cạnh đối và 2 trục là đường chéo.");
Q(6, topic, "easy", "Hình nào sau đây có tâm đối xứng?", ["Hình bình hành", "Tam giác đều", "Hình thang cân", "Tam giác cân"], "Giao điểm hai đường chéo là tâm đối xứng của hình bình hành.");
Q(6, topic, "medium", "Hình lục giác đều có mấy trục đối xứng?", ["$6$", "$3$", "$12$", "$4$"], "Lục giác đều có 3 trục qua đỉnh đối diện và 3 trục qua trung điểm cạnh đối diện.");

topic = "Đoạn thẳng - Góc";
T(6, topic, "easy", 10, (r) => {
	const a = 2 * r.int(2, 30);
	return { q: `Cho đoạn thẳng $AB = ${a}$ cm, $M$ là trung điểm của $AB$. Độ dài đoạn $AM$ là (cm):`, a: a / 2, w: [a, 2 * a, a / 2 + 1], e: `$AM = \\frac{AB}{2} = ${a / 2}$ cm.` };
});
T(6, topic, "medium", 10, (r) => {
	const a = r.int(3, 20), b = r.int(3, 20);
	return { q: `Ba điểm $A, B, C$ thẳng hàng, $B$ nằm giữa $A$ và $C$. Biết $AB = ${a}$ cm, $BC = ${b}$ cm. Độ dài $AC$ là (cm):`, a: a + b, w: [Math.abs(a - b), a * b, a + b + 2], e: `$AC = AB + BC = ${a + b}$ cm.` };
});
T(6, topic, "easy", 10, (r) => {
	const d = r.int(1, 179);
	if (d === 90) return null;
	const correct = d < 90 ? "Góc nhọn" : "Góc tù";
	return { q: `Góc có số đo $${d}^\\circ$ là:`, a: correct, w: [d < 90 ? "Góc tù" : "Góc nhọn", "Góc vuông", "Góc bẹt"], e: "Góc nhọn nhỏ hơn $90^\\circ$, góc tù lớn hơn $90^\\circ$ và nhỏ hơn $180^\\circ$." };
});
Q(6, topic, "easy", "Qua hai điểm phân biệt có bao nhiêu đường thẳng?", ["Đúng một", "Hai", "Vô số", "Không có"], "Có một và chỉ một đường thẳng đi qua hai điểm phân biệt.");
Q(6, topic, "medium", "Góc bẹt có số đo bằng:", ["$180^\\circ$", "$90^\\circ$", "$360^\\circ$", "$0^\\circ$"], "Hai tia của góc bẹt là hai tia đối nhau, số đo $180^\\circ$.");

topic = "Thống kê - Xác suất thực nghiệm";
T(6, topic, "easy", 10, (r) => {
	const n = r.pick([20, 40, 50, 100]), k = r.int(1, n - 1);
	return { q: `Tung một đồng xu $${n}$ lần có $${k}$ lần xuất hiện mặt ngửa. Xác suất thực nghiệm xuất hiện mặt ngửa là:`, a: F(k, n), w: [F(n - k, n) === F(k, n) ? F(k + 1, n) : F(n - k, n), F(k, n + k), F(1, n)], e: raw`Xác suất thực nghiệm $= \frac{\text{số lần ngửa}}{\text{số lần tung}} = ${frac(k, n)}$.` };
});
T(6, topic, "medium", 10, (r) => {
	const vals = Array.from({ length: 5 }, () => r.int(4, 10));
	const sum = vals.reduce((a, b) => a + b, 0);
	if (sum % 5 !== 0) return null;
	return { q: `Điểm kiểm tra của một nhóm 5 bạn là: $${vals.join("; ")}$. Điểm trung bình của nhóm là:`, a: sum / 5, w: [Math.max(...vals), sum, sum / 5 + 1], e: `$(${vals.join(" + ")}) : 5 = ${sum / 5}$.` };
});
T(6, topic, "medium", 8, (r) => {
	const n = r.pick([30, 60, 90]), k = n / r.pick([2, 3, 5]), bad = r.int(1, 5);
	return { q: `Gieo một xúc xắc $${n}$ lần thấy mặt $6$ chấm xuất hiện $${k}$ lần. Số lần không xuất hiện mặt $6$ chấm là:`, a: n - k, w: [k, n, n - k + bad], e: `$${n} - ${k} = ${n - k}$.` };
});
Q(6, topic, "easy", "Biểu đồ nào thường dùng để so sánh số liệu giữa các nhóm?", ["Biểu đồ cột", "Biểu đồ Venn", "Sơ đồ cây", "Lược đồ Euler"], "Biểu đồ cột giúp so sánh độ lớn giữa các nhóm.");

// ======================= LỚP 7 =======================
topic = "Số hữu tỉ";
T(7, topic, "easy", 12, (r) => {
	const d = r.int(3, 11), a = r.int(-9, -1), b = r.int(1, 9);
	return { q: raw`Tính $\frac{${a}}{${d}} + \frac{${b}}{${d}}$.`, a: F(a + b, d), w: [F(a - b, d), F(a + b, 2 * d), F(b - a, d)], e: "Cộng tử, giữ nguyên mẫu rồi rút gọn." };
});
T(7, topic, "medium", 12, (r) => {
	const [a, b] = [r.nz(-6, 6), r.int(2, 7)];
	if (gcd(a, b) !== 1) return null;
	return { q: raw`Giá trị của $\left(\frac{${a}}{${b}}\right)^2$ là:`, a: F(a * a, b * b), w: [F(-a * a, b * b), F(2 * a, 2 * b + 1), F(a * a, b)], e: raw`$\left(\frac{a}{b}\right)^2 = \frac{a^2}{b^2}$.` };
});
T(7, topic, "medium", 12, (r) => {
	const [a, b, c, d] = [r.int(1, 7), r.int(2, 9), r.nz(-7, 7), r.int(2, 9)];
	return { q: raw`Tìm $x$ biết $\frac{${a}}{${b}} \cdot x = \frac{${c}}{${d}}$.`, a: F(c * b, d * a), w: [F(c * a, d * b), F(-c * b, d * a), F(c * b + 1, d * a)], e: raw`$x = \frac{${c}}{${d}} : \frac{${a}}{${b}} = ${frac(c * b, d * a)}$.` };
});
T(7, topic, "easy", 12, (r) => {
	const [a, m, n] = [r.int(2, 9), r.int(2, 6), r.int(2, 6)];
	return { q: raw`Viết tích $${a}^{${m}} \cdot ${a}^{${n}}$ dưới dạng một lũy thừa:`, a: raw`$${a}^{${m + n}}$`, w: [raw`$${a}^{${m * n}}$`, raw`$${a * a}^{${m + n}}$`, raw`$${a}^{${m + n + 1}}$`], e: raw`$a^m \cdot a^n = a^{m+n}$.` };
});
T(7, topic, "hard", 10, (r) => {
	const [a, m, n] = [r.int(2, 5), r.int(2, 4), r.int(2, 3)];
	const q = m + n, p = r.int(1, 3);
	return { q: raw`Tính gọn $\frac{(${a}^{${m}})^{${n}} \cdot ${a}^{${p}}}{${a}^{${m * n}}}$.`, a: a ** p, w: [a ** (p + 1), a ** q, a], e: raw`Tử bằng $${a}^{${m * n + p}}$, chia cho $${a}^{${m * n}}$ còn $${a}^{${p}} = ${a ** p}$.` };
});
Q(7, topic, "easy", "Số nào sau đây **không** phải là số hữu tỉ?", ["$\\sqrt{2}$", "$-\\frac{3}{5}$", "$0$", "$1{,}25$"], "$\\sqrt{2}$ là số vô tỉ.");

topic = "Số thực";
T(7, topic, "easy", 12, (r) => {
	const a = r.int(2, 25);
	return { q: raw`Giá trị của $\sqrt{${a * a}}$ là:`, a, w: [-a, a * a, 2 * a], e: raw`$${a}^2 = ${a * a}$ và $${a} > 0$.` };
});
T(7, topic, "medium", 12, (r) => {
	const a = r.int(1, 15), b = r.int(1, 20);
	return { q: `Tập hợp các số $x$ thỏa mãn $|x - ${a}| = ${b}$ là:`, a: `$\\{${a - b}; ${a + b}\\}$`, w: [`$\\{${a + b}\\}$`, `$\\{${b - a}; ${a + b}\\}$`, `$\\{${-a - b}; ${a + b}\\}$`], e: `$x - ${a} = \\pm ${b}$ nên $x = ${a + b}$ hoặc $x = ${a - b}$.` };
});
T(7, topic, "medium", 12, (r) => {
	let X;
	do { X = r.int(1001, 99999); } while (X % 10 === 0 || X % 10 === 5);
	const up = X % 10 > 5, v = Math.round(X / 10) / 100;
	const other = (up ? Math.floor(X / 10) : Math.ceil(X / 10)) / 100;
	return { q: `Làm tròn số $${fmt(X / 1000)}$ đến hàng phần trăm ta được:`, a: v, w: [other, Math.round(X / 100) / 10 === v ? v + 0.1 : Math.round(X / 100) / 10, X / 1000], e: `Chữ số hàng phần nghìn là $${X % 10}$ nên ${up ? "làm tròn lên" : "giữ nguyên chữ số hàng phần trăm"}.` };
});
T(7, topic, "hard", 10, (r) => {
	const a = r.int(2, 15), b = r.int(1, 20), c = r.int(2, 9);
	const v = c * a - b;
	return { q: raw`Giá trị của $${c}\sqrt{${a * a}} - \sqrt{${b * b}}$ là:`, a: v, w: [c * a + b, (c - 1) * (a - b) === v ? v + 1 : (c - 1) * (a - b), c * a * a - b * b], e: raw`$${c} \cdot ${a} - ${b} = ${v}$.` };
});
Q(7, topic, "easy", "Số $\\pi$ là số:", ["Vô tỉ", "Tự nhiên", "Nguyên", "Hữu tỉ"], "$\\pi$ là số thập phân vô hạn không tuần hoàn.");
Q(7, topic, "medium", "Khẳng định nào đúng?", ["Mọi số vô tỉ đều là số thực", "Mọi số thực đều là số hữu tỉ", "$\\sqrt{9}$ là số vô tỉ", "$-5$ không phải số thực"], "Tập số thực gồm số hữu tỉ và số vô tỉ.");

topic = "Tỉ lệ thức - Đại lượng tỉ lệ";
T(7, topic, "easy", 12, (r) => {
	const b = r.int(2, 12), c = r.int(2, 12), k = r.int(2, 9);
	const a = b * k;
	return { q: raw`Tìm $x$ biết $\frac{x}{${c}} = \frac{${a}}{${b}}$.`, a: c * k, w: [a, k, (c * k) / 2 + 1], e: raw`$x = \frac{${c} \cdot ${a}}{${b}} = ${c * k}$.` };
});
T(7, topic, "medium", 14, (r) => {
	const [a, b, k] = [r.int(2, 7), r.int(2, 9), r.int(2, 12)];
	if (a === b) return null;
	const S = (a + b) * k;
	return { q: raw`Cho $\frac{x}{${a}} = \frac{y}{${b}}$ và $x + y = ${S}$. Giá trị của $x$ là:`, a: a * k, w: [b * k, k, S - k], e: raw`Dãy tỉ số bằng nhau: $\frac{x}{${a}} = \frac{y}{${b}} = \frac{${S}}{${a + b}} = ${k}$ nên $x = ${a * k}$.` };
});
T(7, topic, "medium", 10, (r) => {
	const k = r.int(2, 9), x1 = r.int(2, 9), x2 = r.int(2, 15);
	return { q: `Cho $y$ tỉ lệ thuận với $x$, khi $x = ${x1}$ thì $y = ${k * x1}$. Khi $x = ${x2}$ thì $y$ bằng:`, a: k * x2, w: [k + x2, x2, (k * x1 * x1) / x2 === k * x2 ? k * x2 + 1 : k * x2 + k], e: `Hệ số tỉ lệ $k = ${k}$ nên $y = ${k} \\cdot ${x2} = ${k * x2}$.` };
});
T(7, topic, "hard", 12, (r) => {
	const w1 = r.pick([6, 8, 10, 12, 15]), d1 = r.pick([4, 6, 8, 10, 12]);
	const total = w1 * d1;
	const w2 = r.pick([2, 3, 4, 5, 6, 8, 16, 20, 24].filter((v) => total % v === 0 && v !== w1));
	if (!w2) return null;
	return { q: `$${w1}$ công nhân hoàn thành một công việc trong $${d1}$ ngày. Với năng suất như nhau, $${w2}$ công nhân hoàn thành công việc đó trong bao nhiêu ngày?`, a: total / w2, w: [d1, (d1 * w2) / w1 === total / w2 ? total / w2 + 2 : (d1 * w2) / w1, d1 + w2], e: `Số công nhân và số ngày tỉ lệ nghịch: $${w1} \\cdot ${d1} : ${w2} = ${total / w2}$ ngày.` };
});
Q(7, topic, "easy", "Nếu $\\frac{a}{b} = \\frac{c}{d}$ thì:", ["$ad = bc$", "$ac = bd$", "$ab = cd$", "$a + d = b + c$"], "Tính chất cơ bản của tỉ lệ thức: tích trung tỉ bằng tích ngoại tỉ.");

topic = "Biểu thức đại số";
T(7, topic, "easy", 14, (r) => {
	const [a, b, x] = [r.nz(-6, 6), r.int(-9, 9), r.int(-5, 5)];
	return { q: `Giá trị của biểu thức $${poly([a, b])}$ tại $x = ${x}$ là:`, a: a * x + b, w: [a + x + b, a * x - b === a * x + b ? a * x + b + 1 : a * x - b, -(a * x) + b === a * x + b ? a * x + b + 2 : -(a * x) + b], e: `Thay $x = ${x}$ được $${a * x + b}$.` };
});
T(7, topic, "easy", 12, (r) => {
	const [d, c, e0] = [r.int(2, 8), r.nz(2, 9), r.int(1, 9)];
	const coefs = Array(d + 1).fill(0); coefs[0] = c; coefs[d] = e0; coefs[d - 1] = r.int(1, 5);
	return { q: `Bậc của đa thức $${poly(coefs)}$ là:`, a: d, w: [d + 1, c === d ? d + 2 : c, 1], e: `Hạng tử có bậc cao nhất là bậc $${d}$.` };
});
T(7, topic, "medium", 12, (r) => {
	const [a, b] = [r.nz(-9, 9), r.nz(-9, 9)];
	if (a + b === 0) return null;
	const n = r.int(2, 4);
	return { q: `Thu gọn $${poly([a, ...Array(n).fill(0)])} ${b < 0 ? "-" : "+"} ${poly([Math.abs(b), ...Array(n).fill(0)])}$ ta được:`, a: `$${poly([a + b, ...Array(n).fill(0)])}$`, w: [`$${poly([a * b, ...Array(n).fill(0)])}$`, `$${poly([a + b, ...Array(2 * n).fill(0)])}$`, `$${poly([a - b, ...Array(n).fill(0)])}$`], e: "Cộng các hệ số của đơn thức đồng dạng." };
});
T(7, topic, "medium", 12, (r) => {
	const [a, b, c, d] = [r.int(1, 5), r.nz(-7, 7), r.int(1, 5), r.nz(-7, 7)];
	return { q: `Tích $(${poly([a, b])})(${poly([c, d])})$ có hệ số của $x$ bằng:`, a: a * d + b * c, w: [a * c, b * d, a * d - b * c], e: `Hệ số của $x$ là $${a} \\cdot ${d} + ${b} \\cdot ${c} = ${a * d + b * c}$.` };
});
T(7, topic, "hard", 12, (r) => {
	const a = r.int(2, 9), x0 = r.nz(-9, 9);
	const b = -a * x0;
	return { q: `Nghiệm của đa thức $${poly([a, b])}$ là:`, a: x0, w: [-x0, a, b === x0 ? x0 + 2 : b], e: `$${poly([a, b])} = 0 \\Rightarrow x = ${x0}$.` };
});

topic = "Tam giác";
T(7, topic, "easy", 12, (r) => {
	const a = r.int(20, 90), b = r.int(20, 160 - a);
	return { q: raw`Tam giác $ABC$ có $\widehat{A} = ${a}^\circ$, $\widehat{B} = ${b}^\circ$. Số đo $\widehat{C}$ là:`, a: `$${180 - a - b}^\\circ$`, w: [`$${a + b}^\\circ$`, `$${180 - a}^\\circ$`, `$${180 - b}^\\circ$`], e: `Tổng ba góc của tam giác bằng $180^\\circ$.` };
});
T(7, topic, "medium", 12, (r) => {
	const a = r.int(30, 80), b = r.int(30, 80);
	return { q: raw`Tam giác $ABC$ có $\widehat{A} = ${a}^\circ$, $\widehat{B} = ${b}^\circ$. Góc ngoài tại đỉnh $C$ có số đo là:`, a: `$${a + b}^\\circ$`, w: [`$${180 - a - b}^\\circ$`, `$${Math.abs(a - b) + 10}^\\circ$`, `$${180 - a}^\\circ$`], e: `Góc ngoài bằng tổng hai góc trong không kề với nó: $${a + b}^\\circ$.` };
});
T(7, topic, "medium", 12, (r) => {
	const apex = 2 * r.int(10, 70);
	const base = (180 - apex) / 2;
	return { q: raw`Tam giác $ABC$ cân tại $A$ có $\widehat{A} = ${apex}^\circ$. Số đo $\widehat{B}$ là:`, a: `$${base}^\\circ$`, w: [`$${apex}^\\circ$`, `$${180 - apex}^\\circ`.concat("$"), `$${base + 10}^\\circ$`], e: `Hai góc đáy bằng nhau và bằng $(180^\\circ - ${apex}^\\circ) : 2 = ${base}^\\circ$.` };
});
T(7, topic, "hard", 12, (r) => {
	const a = r.int(3, 12), b = r.int(a, 14), c = r.int(b, a + b - 1);
	return { q: "Bộ ba độ dài nào sau đây có thể là ba cạnh của một tam giác?", a: `$${a}; ${b}; ${c}$`, w: [`$${a}; ${b}; ${a + b}$`, `$${a}; ${b}; ${a + b + 2}$`, `$${a}; ${b}; ${a + b + 5}$`], e: `Tổng hai cạnh nhỏ phải lớn hơn cạnh lớn nhất: $${a} + ${b} > ${c}$.` };
});
Q(7, topic, "easy", "Giao điểm ba đường trung tuyến của tam giác gọi là:", ["Trọng tâm", "Trực tâm", "Tâm đường tròn nội tiếp", "Tâm đường tròn ngoại tiếp"], "Ba đường trung tuyến đồng quy tại trọng tâm.");
Q(7, topic, "medium", "Trọng tâm chia đường trung tuyến theo tỉ lệ nào tính từ đỉnh?", ["$\\frac{2}{3}$ độ dài trung tuyến", "$\\frac{1}{2}$ độ dài trung tuyến", "$\\frac{1}{3}$ độ dài trung tuyến", "$\\frac{3}{4}$ độ dài trung tuyến"], "Khoảng cách từ đỉnh đến trọng tâm bằng $\\frac{2}{3}$ trung tuyến.");
Q(7, topic, "medium", "Hai tam giác có các cặp cạnh tương ứng bằng nhau thì bằng nhau theo trường hợp:", ["Cạnh - cạnh - cạnh", "Cạnh - góc - cạnh", "Góc - cạnh - góc", "Góc - góc - góc"], "Đây là trường hợp bằng nhau cạnh - cạnh - cạnh.");
Q(7, topic, "hard", "Trong một tam giác, đối diện với cạnh lớn hơn là:", ["Góc lớn hơn", "Góc nhỏ hơn", "Góc bằng $90^\\circ$", "Góc bằng $60^\\circ$"], "Quan hệ giữa góc và cạnh đối diện trong tam giác.");

topic = "Hình khối thực tiễn";
T(7, topic, "easy", 12, (r) => {
	const [a, b, c] = [r.int(3, 15), r.int(2, 12), r.int(2, 10)];
	return { q: `Hình hộp chữ nhật có ba kích thước $${a}$ cm, $${b}$ cm, $${c}$ cm. Thể tích là (cm³):`, a: a * b * c, w: [2 * (a + b) * c, a + b + c, a * b], e: `$V = ${a} \\cdot ${b} \\cdot ${c} = ${a * b * c}$ cm³.` };
});
T(7, topic, "easy", 10, (r) => {
	const a = r.int(2, 15);
	return { q: `Hình lập phương cạnh $${a}$ cm có thể tích là (cm³):`, a: a ** 3, w: [6 * a * a, a * a, 3 * a], e: `$V = ${a}^3 = ${a ** 3}$ cm³.` };
});
T(7, topic, "medium", 12, (r) => {
	const [a, b, h] = [r.int(2, 12), 2 * r.int(2, 8), r.int(3, 15)];
	return { q: `Lăng trụ đứng đáy là tam giác vuông có hai cạnh góc vuông $${a}$ cm và $${b}$ cm, chiều cao lăng trụ $${h}$ cm. Thể tích là (cm³):`, a: (a * b * h) / 2, w: [a * b * h, a * b + h, (a + b) * h], e: raw`$V = S_{đáy} \cdot h = \frac{${a} \cdot ${b}}{2} \cdot ${h} = ${(a * b * h) / 2}$ cm³.` };
});
T(7, topic, "medium", 12, (r) => {
	const [a, b, h] = [r.int(3, 15), r.int(2, 12), r.int(2, 10)];
	return { q: `Diện tích xung quanh hình hộp chữ nhật có đáy $${a}$ cm × $${b}$ cm và chiều cao $${h}$ cm là (cm²):`, a: 2 * (a + b) * h, w: [a * b * h, 2 * (a * b + a * h + b * h), (a + b) * h], e: `$S_{xq} = 2(${a} + ${b}) \\cdot ${h} = ${2 * (a + b) * h}$ cm².` };
});
T(7, topic, "hard", 8, (r) => {
	const a = r.int(2, 10), k = r.pick([2, 3]);
	return { q: `Nếu cạnh hình lập phương tăng gấp $${k}$ lần (từ $${a}$ cm) thì thể tích tăng thêm bao nhiêu cm³?`, a: (k * a) ** 3 - a ** 3, w: [(k * a) ** 3, a ** 3 * k, k ** 3], e: `Thể tích mới $${(k * a) ** 3}$, cũ $${a ** 3}$, tăng $${(k * a) ** 3 - a ** 3}$ cm³.` };
});

topic = "Thống kê - Biến cố";
T(7, topic, "easy", 12, (r) => {
	const n = r.int(8, 30), k = r.int(1, 7);
	return { q: `Một hộp có $${n}$ thẻ đánh số từ $1$ đến $${n}$. Rút ngẫu nhiên một thẻ. Xác suất rút được thẻ có số không vượt quá $${k}$ là:`, a: F(k, n), w: [F(1, n), F(n - k, n) === F(k, n) ? F(k + 1, n) : F(n - k, n), F(k, n + 1)], e: `Có $${k}$ kết quả thuận lợi trong $${n}$ kết quả có thể.` };
});
T(7, topic, "medium", 10, (r) => {
	const [red, blue] = [r.int(2, 9), r.int(2, 9)];
	const green = r.int(1, 9), n = red + blue + green;
	return { q: `Túi có $${red}$ bi đỏ, $${blue}$ bi xanh và $${green}$ bi vàng. Lấy ngẫu nhiên một viên. Xác suất lấy được bi không phải màu đỏ là:`, a: F(blue + green, n), w: [F(red, n), F(blue, n) === F(blue + green, n) ? F(1, 2) : F(blue, n), F(green, n + 1)], e: `Có $${blue + green}$ viên không đỏ trên tổng $${n}$ viên.` };
});
Q(7, topic, "easy", "Biến cố \"Gieo xúc xắc được mặt 7 chấm\" là biến cố:", ["Không thể", "Chắc chắn", "Ngẫu nhiên", "Đồng khả năng"], "Xúc xắc chỉ có từ 1 đến 6 chấm.");
Q(7, topic, "easy", "Biến cố chắc chắn có xác suất bằng:", ["$1$", "$0$", "$\\frac{1}{2}$", "$100$"], "Xác suất của biến cố chắc chắn là $1$.");
Q(7, topic, "medium", "Biểu đồ quạt tròn dùng để biểu diễn:", ["Tỉ lệ các phần trong tổng thể", "Sự thay đổi theo thời gian", "Tọa độ điểm trên mặt phẳng", "Nghiệm của phương trình"], "Biểu đồ quạt tròn thể hiện tỉ lệ phần trăm của các thành phần.");
