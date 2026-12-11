// Tóm tắt lý thuyết theo chuyên đề, viết bằng Markdown đơn giản kèm LaTeX
const raw = String.raw;

module.exports = {
	"6|Số tự nhiên": raw`## Kiến thức cần nhớ
- Tập số tự nhiên: $\mathbb{N} = \{0; 1; 2; 3; \dots\}$.
- Thứ tự thực hiện phép tính: lũy thừa, rồi nhân chia, sau cùng cộng trừ; trong ngoặc làm trước.
- Lũy thừa: $a^n = a \cdot a \cdots a$ ($n$ thừa số).
- Nhân, chia hai lũy thừa cùng cơ số: $a^m \cdot a^n = a^{m+n}$, $a^m : a^n = a^{m-n}$.
- Phép chia có dư: $a = b \cdot q + r$ với $0 \le r < b$.`,
	"6|Chia hết - ƯCLN - BCNN": raw`## Dấu hiệu chia hết
- Chia hết cho $2$: chữ số tận cùng chẵn. Chia hết cho $5$: tận cùng $0$ hoặc $5$.
- Chia hết cho $3$ (hoặc $9$): tổng các chữ số chia hết cho $3$ (hoặc $9$).

## Ước chung lớn nhất, bội chung nhỏ nhất
- Phân tích ra thừa số nguyên tố. ƯCLN lấy thừa số chung với số mũ nhỏ nhất.
- BCNN lấy tất cả thừa số với số mũ lớn nhất.
- Công thức: $\text{ƯCLN}(a,b) \cdot \text{BCNN}(a,b) = a \cdot b$.`,
	"6|Phân số": raw`## Các phép toán
- Rút gọn: chia cả tử và mẫu cho ước chung.
- Cộng: $\frac{a}{m} + \frac{b}{m} = \frac{a+b}{m}$; khác mẫu thì quy đồng trước.
- Nhân: $\frac{a}{b} \cdot \frac{c}{d} = \frac{ac}{bd}$. Chia: $\frac{a}{b} : \frac{c}{d} = \frac{a}{b} \cdot \frac{d}{c}$.
- Giá trị phân số của một số: $\frac{m}{n}$ của $b$ bằng $b \cdot \frac{m}{n}$.`,
	"6|Số nguyên": raw`## Quy tắc dấu
- Cộng hai số cùng dấu: cộng phần số, giữ dấu chung.
- Cộng hai số khác dấu: lấy hiệu phần số, giữ dấu của số có phần số lớn hơn.
- Trừ: $a - b = a + (-b)$.
- Nhân: cùng dấu cho kết quả dương, khác dấu cho kết quả âm.`,
	"6|Số thập phân - Tỉ số phần trăm": raw`## Tỉ số phần trăm
- $p\%$ của $b$ bằng $b \cdot \frac{p}{100}$.
- Tỉ số phần trăm của $a$ và $b$: $\frac{a}{b} \cdot 100\%$.
- Tăng $p\%$: nhân với $(1 + \frac{p}{100})$. Giảm $p\%$: nhân với $(1 - \frac{p}{100})$.`,
	"6|Hình học trực quan": raw`## Chu vi và diện tích
- Hình chữ nhật: $C = 2(a+b)$, $S = ab$.
- Hình vuông: $C = 4a$, $S = a^2$.
- Hình thoi: $S = \frac{d_1 d_2}{2}$.
- Hình bình hành: $S = a \cdot h$.
- Hình thang: $S = \frac{(a+b)h}{2}$.`,
	"6|Đoạn thẳng - Góc": raw`## Điểm và đoạn thẳng
- Điểm $B$ nằm giữa $A$ và $C$ thì $AB + BC = AC$.
- $M$ là trung điểm $AB$ thì $AM = MB = \frac{AB}{2}$.

## Các loại góc
- Góc nhọn nhỏ hơn $90^\circ$, góc vuông bằng $90^\circ$.
- Góc tù lớn hơn $90^\circ$ và nhỏ hơn $180^\circ$, góc bẹt bằng $180^\circ$.`,
	"6|Thống kê - Xác suất thực nghiệm": raw`## Xác suất thực nghiệm
- Xác suất thực nghiệm của sự kiện $A$ $= \frac{\text{số lần } A \text{ xảy ra}}{\text{tổng số lần thực hiện}}$.
- Số trung bình cộng bằng tổng các giá trị chia cho số giá trị.`,

	"7|Số hữu tỉ": raw`## Số hữu tỉ
- Số hữu tỉ có dạng $\frac{a}{b}$ với $a, b \in \mathbb{Z}$, $b \neq 0$.
- $\left(\frac{a}{b}\right)^n = \frac{a^n}{b^n}$.
- $(a^m)^n = a^{m \cdot n}$; $(ab)^n = a^n b^n$.`,
	"7|Số thực": raw`## Căn bậc hai số học
- $\sqrt{a} = x$ khi $x \ge 0$ và $x^2 = a$.
- Giá trị tuyệt đối: $|x| = x$ nếu $x \ge 0$, $|x| = -x$ nếu $x < 0$.
- $|x - a| = b$ ($b > 0$) tương đương $x = a + b$ hoặc $x = a - b$.
- Làm tròn: chữ số bỏ đi từ $5$ trở lên thì tăng chữ số cuối giữ lại thêm $1$.`,
	"7|Tỉ lệ thức - Đại lượng tỉ lệ": raw`## Tỉ lệ thức
- $\frac{a}{b} = \frac{c}{d} \Rightarrow ad = bc$.
- Dãy tỉ số bằng nhau: $\frac{a}{b} = \frac{c}{d} = \frac{a+c}{b+d}$.

## Đại lượng tỉ lệ
- Tỉ lệ thuận: $y = kx$. Tỉ lệ nghịch: $xy = a$.`,
	"7|Biểu thức đại số": raw`## Đa thức một biến
- Bậc của đa thức là số mũ lớn nhất sau khi thu gọn.
- Cộng đơn thức đồng dạng: cộng các hệ số, giữ nguyên phần biến.
- $x = a$ là nghiệm của $P(x)$ nếu $P(a) = 0$.`,
	"7|Tam giác": raw`## Tính chất
- Tổng ba góc bằng $180^\circ$. Góc ngoài bằng tổng hai góc trong không kề.
- Bất đẳng thức tam giác: tổng hai cạnh lớn hơn cạnh còn lại.
- Tam giác cân có hai góc đáy bằng nhau.
- Trọng tâm cách đỉnh $\frac{2}{3}$ độ dài trung tuyến.`,
	"7|Hình khối thực tiễn": raw`## Công thức
- Hình hộp chữ nhật: $V = abc$, $S_{xq} = 2(a+b)c$.
- Hình lập phương: $V = a^3$, $S_{tp} = 6a^2$.
- Lăng trụ đứng: $V = S_{đáy} \cdot h$.`,
	"7|Thống kê - Biến cố": raw`## Biến cố
- Biến cố chắc chắn có xác suất $1$, biến cố không thể có xác suất $0$.
- Khi các kết quả đồng khả năng: $P(A) = \frac{\text{số kết quả thuận lợi}}{\text{số kết quả có thể}}$.`,

	"8|Đa thức": raw`## Nhân đa thức
- $A(B + C) = AB + AC$.
- $(A + B)(C + D) = AC + AD + BC + BD$.
- Thu gọn bằng cách cộng các hạng tử đồng dạng.`,
	"8|Hằng đẳng thức": raw`## Bảy hằng đẳng thức đáng nhớ
- $(A+B)^2 = A^2 + 2AB + B^2$
- $(A-B)^2 = A^2 - 2AB + B^2$
- $A^2 - B^2 = (A-B)(A+B)$
- $(A+B)^3 = A^3 + 3A^2B + 3AB^2 + B^3$
- $(A-B)^3 = A^3 - 3A^2B + 3AB^2 - B^3$
- $A^3 + B^3 = (A+B)(A^2 - AB + B^2)$
- $A^3 - B^3 = (A-B)(A^2 + AB + B^2)$`,
	"8|Phân tích đa thức thành nhân tử": raw`## Phương pháp
- Đặt nhân tử chung.
- Dùng hằng đẳng thức.
- Nhóm hạng tử.
- Tam thức: $x^2 + (p+q)x + pq = (x+p)(x+q)$.`,
	"8|Phân thức đại số": raw`## Phân thức
- Điều kiện xác định: mẫu thức khác $0$.
- Rút gọn: phân tích tử và mẫu thành nhân tử rồi chia cho nhân tử chung.
- Phân thức bằng $0$ khi tử bằng $0$ và mẫu khác $0$.`,
	"8|Phương trình bậc nhất": raw`## Phương trình $ax + b = 0$ ($a \neq 0$)
- Nghiệm duy nhất: $x = -\frac{b}{a}$.
- Phương trình tích: $A \cdot B = 0 \Leftrightarrow A = 0$ hoặc $B = 0$.
- Giải bài toán bằng cách lập phương trình: chọn ẩn, lập phương trình, giải, kết luận.`,
	"8|Hàm số bậc nhất": raw`## Hàm số $y = ax + b$ ($a \neq 0$)
- $a$ là hệ số góc, $b$ là tung độ gốc.
- Hai đường thẳng song song khi $a = a'$ và $b \neq b'$.
- Hai đường thẳng vuông góc khi $a \cdot a' = -1$.`,
	"8|Định lý Pythagore": raw`## Định lý
- Tam giác vuông: $a^2 = b^2 + c^2$ với $a$ là cạnh huyền.
- Đường chéo hình vuông cạnh $a$: $d = a\sqrt{2}$.
- Đường cao ứng với cạnh huyền: $h = \frac{bc}{a}$.`,
	"8|Tứ giác": raw`## Các tứ giác đặc biệt
- Tổng bốn góc của tứ giác bằng $360^\circ$.
- Hình bình hành: các cạnh đối song song và bằng nhau; hai đường chéo cắt nhau tại trung điểm mỗi đường.
- Hình chữ nhật: hai đường chéo bằng nhau.
- Hình thoi: hai đường chéo vuông góc.`,
	"8|Định lý Thalès - Tam giác đồng dạng": raw`## Định lý Thalès
- $MN \parallel BC$ thì $\frac{AM}{AB} = \frac{AN}{AC}$.
- Đường trung bình bằng nửa cạnh thứ ba.

## Tam giác đồng dạng
- Tỉ số chu vi bằng $k$, tỉ số diện tích bằng $k^2$.`,
	"8|Hình chóp đều": raw`## Công thức
- Thể tích: $V = \frac{1}{3} S_{đáy} \cdot h$.
- Diện tích xung quanh: $S_{xq} = p \cdot d$ với $p$ là nửa chu vi đáy, $d$ là trung đoạn.`,
	"8|Xác suất của biến cố": raw`## Xác suất
- $P(A) = \frac{\text{số kết quả thuận lợi}}{\text{tổng số kết quả}}$.
- $0 \le P(A) \le 1$.`,

	"9|Căn thức bậc hai": raw`## Công thức biến đổi
- $\sqrt{A}$ xác định khi $A \ge 0$.
- $\sqrt{A^2} = |A|$; $\sqrt{AB} = \sqrt{A}\sqrt{B}$ với $A, B \ge 0$.
- Đưa thừa số ra ngoài: $\sqrt{A^2 B} = |A|\sqrt{B}$.
- Trục căn: $\frac{C}{A - \sqrt{B}} = \frac{C(A + \sqrt{B})}{A^2 - B}$.`,
	"9|Hệ phương trình bậc nhất hai ẩn": raw`## Phương pháp giải
- Phương pháp thế: rút một ẩn rồi thế vào phương trình còn lại.
- Phương pháp cộng đại số: khử một ẩn.
- Hệ $ax + by = c$, $a'x + b'y = c'$ vô nghiệm khi $\frac{a}{a'} = \frac{b}{b'} \neq \frac{c}{c'}$.`,
	"9|Phương trình bậc hai - Viète": raw`## Công thức nghiệm
- $\Delta = b^2 - 4ac$; $x = \frac{-b \pm \sqrt{\Delta}}{2a}$ khi $\Delta \ge 0$.

## Định lý Viète
- $x_1 + x_2 = -\frac{b}{a}$, $x_1 x_2 = \frac{c}{a}$.
- $x_1^2 + x_2^2 = (x_1 + x_2)^2 - 2x_1 x_2$.`,
	"9|Hàm số y = ax²": raw`## Tính chất
- Đồ thị là parabol đỉnh $O(0;0)$, đối xứng qua $Oy$.
- $a > 0$: đồng biến khi $x > 0$, nghịch biến khi $x < 0$.
- $a < 0$: đồng biến khi $x < 0$, nghịch biến khi $x > 0$.`,
	"9|Bất phương trình bậc nhất": raw`## Quy tắc
- Chuyển vế phải đổi dấu hạng tử.
- Nhân hoặc chia hai vế cho số âm thì **đổi chiều** bất đẳng thức.`,
	"9|Hệ thức lượng trong tam giác vuông": raw`## Hệ thức
- $h^2 = b'c'$, $b^2 = a b'$, $ah = bc$.
- $\sin = \frac{\text{đối}}{\text{huyền}}$, $\cos = \frac{\text{kề}}{\text{huyền}}$, $\tan = \frac{\text{đối}}{\text{kề}}$.
- $\sin^2\alpha + \cos^2\alpha = 1$.`,
	"9|Đường tròn": raw`## Công thức
- Chu vi $C = 2\pi R$; diện tích $S = \pi R^2$.
- Độ dài cung $l = \frac{\pi R n}{180}$; quạt tròn $S = \frac{\pi R^2 n}{360}$.
- Góc nội tiếp bằng nửa góc ở tâm cùng chắn một cung.
- Tứ giác nội tiếp có tổng hai góc đối bằng $180^\circ$.`,
	"9|Hình trụ - Hình nón - Hình cầu": raw`## Công thức
- Trụ: $S_{xq} = 2\pi Rh$, $V = \pi R^2 h$.
- Nón: $S_{xq} = \pi Rl$, $V = \frac{1}{3}\pi R^2 h$.
- Cầu: $S = 4\pi R^2$, $V = \frac{4}{3}\pi R^3$.`,
	"9|Thống kê - Xác suất": raw`## Kiến thức
- Tần số tương đối $= \frac{\text{tần số}}{\text{cỡ mẫu}} \cdot 100\%$.
- Gieo hai xúc xắc có $36$ kết quả đồng khả năng.`,

	"10|Mệnh đề - Tập hợp": raw`## Tập hợp
- $A \cap B$: phần tử thuộc cả hai tập. $A \cup B$: thuộc ít nhất một tập.
- $A \setminus B$: thuộc $A$ nhưng không thuộc $B$.
- Tập $n$ phần tử có $2^n$ tập con.
- $|A \cup B| = |A| + |B| - |A \cap B|$.`,
	"10|Bất phương trình bậc nhất hai ẩn": raw`## Miền nghiệm
- Vẽ đường thẳng $ax + by = c$, thử một điểm để chọn nửa mặt phẳng.
- Giá trị lớn nhất, nhỏ nhất của $F = px + qy$ đạt tại đỉnh của miền nghiệm.`,
	"10|Hàm số bậc hai": raw`## Parabol $y = ax^2 + bx + c$
- Đỉnh $I\left(-\frac{b}{2a}; -\frac{\Delta}{4a}\right)$, trục đối xứng $x = -\frac{b}{2a}$.
- $a > 0$: bề lõm hướng lên, có giá trị nhỏ nhất tại đỉnh.`,
	"10|Dấu của tam thức bậc hai": raw`## Định lý về dấu
- $\Delta < 0$: $f(x)$ cùng dấu với $a$ với mọi $x$.
- $\Delta > 0$: trong khoảng hai nghiệm trái dấu $a$, ngoài khoảng cùng dấu $a$.`,
	"10|Hệ thức lượng trong tam giác": raw`## Công thức
- Định lý cosin: $a^2 = b^2 + c^2 - 2bc\cos A$.
- Định lý sin: $\frac{a}{\sin A} = 2R$.
- Diện tích: $S = \frac{1}{2}bc\sin A = \sqrt{p(p-a)(p-b)(p-c)}$.`,
	"10|Vectơ": raw`## Vectơ
- Quy tắc ba điểm: $\overrightarrow{AB} + \overrightarrow{BC} = \overrightarrow{AC}$.
- Tích vô hướng: $\vec{a} \cdot \vec{b} = x_1 x_2 + y_1 y_2$.
- $\vec{a} \perp \vec{b} \Leftrightarrow \vec{a} \cdot \vec{b} = 0$.`,
	"10|Tọa độ trong mặt phẳng": raw`## Công thức
- Khoảng cách: $AB = \sqrt{(x_B - x_A)^2 + (y_B - y_A)^2}$.
- Từ điểm đến đường thẳng: $d = \frac{|ax_0 + by_0 + c|}{\sqrt{a^2 + b^2}}$.
- Đường tròn: $(x-a)^2 + (y-b)^2 = R^2$.`,
	"10|Thống kê": raw`## Các số đặc trưng
- Số trung bình, trung vị, mốt.
- Khoảng biến thiên $R = x_{max} - x_{min}$.
- Trung vị là giá trị chính giữa của mẫu đã sắp xếp.`,
	"10|Đại số tổ hợp": raw`## Công thức
- Hoán vị: $P_n = n!$.
- Chỉnh hợp: $A_n^k = \frac{n!}{(n-k)!}$.
- Tổ hợp: $C_n^k = \frac{n!}{k!(n-k)!}$.
- Nhị thức: $(a+b)^n = \sum_{k=0}^{n} C_n^k a^{n-k} b^k$.`,
	"10|Xác suất": raw`## Định nghĩa cổ điển
- $P(A) = \frac{n(A)}{n(\Omega)}$.
- Biến cố đối: $P(\bar{A}) = 1 - P(A)$.`,

	"11|Lượng giác": raw`## Công thức cơ bản
- $\sin^2 x + \cos^2 x = 1$.
- Nhân đôi: $\sin 2x = 2\sin x\cos x$, $\cos 2x = \cos^2 x - \sin^2 x$.
- Chu kỳ: $y = \sin(ax)$ có $T = \frac{2\pi}{|a|}$; $y = \tan(ax)$ có $T = \frac{\pi}{|a|}$.`,
	"11|Dãy số - Cấp số cộng": raw`## Cấp số cộng
- $u_n = u_1 + (n-1)d$.
- $S_n = \frac{n(u_1 + u_n)}{2} = \frac{n(2u_1 + (n-1)d)}{2}$.`,
	"11|Cấp số nhân": raw`## Cấp số nhân
- $u_n = u_1 q^{n-1}$.
- $S_n = u_1 \frac{q^n - 1}{q - 1}$ với $q \neq 1$.
- Lùi vô hạn ($|q| < 1$): $S = \frac{u_1}{1 - q}$.`,
	"11|Giới hạn": raw`## Giới hạn cơ bản
- $\lim \frac{1}{n} = 0$; $\lim q^n = 0$ khi $|q| < 1$.
- Dạng $\frac{0}{0}$: phân tích nhân tử hoặc nhân liên hợp.`,
	"11|Đạo hàm": raw`## Quy tắc
- $(x^n)' = nx^{n-1}$; $(\sin x)' = \cos x$; $(\cos x)' = -\sin x$.
- $(uv)' = u'v + uv'$; $\left(\frac{u}{v}\right)' = \frac{u'v - uv'}{v^2}$.
- Tiếp tuyến tại $x_0$ có hệ số góc $f'(x_0)$.`,
	"11|Mũ - Logarit": raw`## Công thức
- $\log_a a^n = n$; $a^{\log_a b} = b$.
- $\log_a(xy) = \log_a x + \log_a y$.
- Hàm số đồng biến khi $a > 1$, nghịch biến khi $0 < a < 1$.`,
	"11|Quan hệ song song - vuông góc": raw`## Kiến thức trọng tâm
- Đường thẳng vuông góc với mặt phẳng khi vuông góc với hai đường cắt nhau trong mặt phẳng.
- Hai đường thẳng chéo nhau: không đồng phẳng.
- Đường chéo hình lập phương: $d = a\sqrt{3}$.`,
	"11|Xác suất nâng cao": raw`## Quy tắc
- Cộng (xung khắc): $P(A \cup B) = P(A) + P(B)$.
- Nhân (độc lập): $P(AB) = P(A)P(B)$.`,
	"11|Thống kê ghép nhóm": raw`## Mẫu số liệu ghép nhóm
- Giá trị đại diện của nhóm $[a; b)$ là $\frac{a+b}{2}$.
- Nhóm chứa mốt là nhóm có tần số lớn nhất.`,

	"12|Ứng dụng đạo hàm": raw`## Khảo sát hàm số
- $f' > 0$: đồng biến; $f' < 0$: nghịch biến.
- Cực trị tại điểm $f'$ đổi dấu.
- Hàm $y = \frac{ax+b}{cx+d}$: tiệm cận đứng $x = -\frac{d}{c}$, tiệm cận ngang $y = \frac{a}{c}$.`,
	"12|Nguyên hàm": raw`## Bảng nguyên hàm
- $\int x^n dx = \frac{x^{n+1}}{n+1} + C$.
- $\int \frac{1}{x} dx = \ln|x| + C$; $\int e^x dx = e^x + C$.
- $\int \cos x\, dx = \sin x + C$; $\int \sin x\, dx = -\cos x + C$.`,
	"12|Tích phân": raw`## Tích phân
- $\int_a^b f(x)dx = F(b) - F(a)$.
- $\int_a^b f + \int_b^c f = \int_a^c f$.
- Diện tích: $S = \int_a^b |f(x)| dx$; thể tích: $V = \pi \int_a^b f^2(x) dx$.`,
	"12|Hình học Oxyz": raw`## Công thức
- $|\vec{u}| = \sqrt{x^2 + y^2 + z^2}$.
- Mặt phẳng $Ax + By + Cz + D = 0$ có vectơ pháp tuyến $(A; B; C)$.
- Khoảng cách: $d = \frac{|Ax_0 + By_0 + Cz_0 + D|}{\sqrt{A^2 + B^2 + C^2}}$.`,
	"12|Số phức": raw`## Số phức $z = a + bi$
- $i^2 = -1$; $\bar{z} = a - bi$; $|z| = \sqrt{a^2 + b^2}$.`,
	"12|Khối đa diện": raw`## Thể tích
- Khối chóp: $V = \frac{1}{3}Bh$. Khối lăng trụ: $V = Bh$.
- Đồng dạng tỉ số $k$: thể tích tăng $k^3$ lần.`,
	"12|Khối tròn xoay": raw`## Công thức
- Trụ: $V = \pi R^2 h$. Nón: $V = \frac{1}{3}\pi R^2 h$, $l^2 = R^2 + h^2$.
- Mặt cầu ngoại tiếp hộp chữ nhật: $R = \frac{\sqrt{a^2 + b^2 + c^2}}{2}$.`,
	"12|Xác suất có điều kiện": raw`## Công thức
- $P(A \mid B) = \frac{P(A \cap B)}{P(B)}$.
- Toàn phần: $P(A) = P(B)P(A \mid B) + P(\bar{B})P(A \mid \bar{B})$.`,
	"12|Thống kê - Độ phân tán": raw`## Số đo độ phân tán
- Khoảng tứ phân vị: $\Delta_Q = Q_3 - Q_1$.
- Phương sai $s^2 = \frac{1}{n}\sum (x_i - \bar{x})^2$; độ lệch chuẩn $s = \sqrt{s^2}$.`,
};
