// Mẫu nội dung cho trang soạn tài liệu. Phần trong [ ] là chỗ giáo viên điền
const raw = String.raw;

export const MATERIAL_TEMPLATES = [
	{
		id: "theory",
		label: "Tóm tắt lý thuyết",
		description: "Định nghĩa, công thức và lưu ý của một chuyên đề",
		content: raw`# [Tên chuyên đề]

## 1. Khái niệm
[Nêu định nghĩa ngắn gọn.] Ví dụ: phương trình bậc hai một ẩn có dạng $ax^2 + bx + c = 0$ với $a \neq 0$.

## 2. Công thức cần nhớ
- Biệt thức: $\Delta = b^2 - 4ac$
- [Công thức 2]
- [Công thức 3]

$$x = \frac{-b \pm \sqrt{\Delta}}{2a}$$

## 3. Tính chất
- [Tính chất 1]
- [Tính chất 2]

## 4. Lưu ý và lỗi thường gặp
- [Lỗi học sinh hay mắc phải]
- [Điều kiện cần kiểm tra]`,
	},
	{
		id: "lesson",
		label: "Bài giảng",
		description: "Mục tiêu, khởi động, kiến thức mới, luyện tập, dặn dò",
		content: raw`# Bài: [Tên bài học]

**Lớp:** [Lớp]   **Thời lượng:** [Số tiết]

## Mục tiêu bài học
- Kiến thức: [Học sinh nắm được gì]
- Kỹ năng: [Học sinh làm được gì]

## Khởi động
[Câu hỏi hoặc tình huống dẫn vào bài.]

## Kiến thức mới
**Định nghĩa.** [Nội dung định nghĩa.]

**Định lý.** [Nội dung định lý.] Ví dụ: trong tam giác vuông, $a^2 = b^2 + c^2$ với $a$ là cạnh huyền.

## Ví dụ minh họa
**Ví dụ.** Tam giác vuông có hai cạnh góc vuông bằng $3$ và $4$. Tính cạnh huyền.

**Lời giải.** $a = \sqrt{3^2 + 4^2} = \sqrt{25} = 5$.

## Luyện tập
- **Bài 1.** [Đề bài]
- **Bài 2.** [Đề bài]

## Củng cố và dặn dò
- [Nội dung cần ghi nhớ]
- Bài tập về nhà: [Số bài, trang]`,
	},
	{
		id: "examples",
		label: "Ví dụ có lời giải",
		description: "Phương pháp giải và các ví dụ từ dễ đến khó",
		content: raw`# Ví dụ có lời giải: [Tên dạng toán]

## Phương pháp giải
- Bước 1: [Mô tả bước 1]
- Bước 2: [Mô tả bước 2]
- Bước 3: Kết luận.

## Ví dụ 1 (Nhận biết)
Giải phương trình $x^2 - 5x + 6 = 0$.

**Lời giải.** Ta có $\Delta = (-5)^2 - 4 \cdot 1 \cdot 6 = 1$, suy ra:

$$x_1 = \frac{5 + 1}{2} = 3, \quad x_2 = \frac{5 - 1}{2} = 2$$

Vậy phương trình có hai nghiệm $x = 2$ và $x = 3$.

## Ví dụ 2 (Thông hiểu)
[Đề bài]

**Lời giải.** [Trình bày lời giải]

## Ví dụ 3 (Vận dụng)
[Đề bài]

**Lời giải.** [Trình bày lời giải]`,
	},
	{
		id: "worksheet",
		label: "Phiếu bài tập",
		description: "Trắc nghiệm, tự luận và đáp án",
		content: raw`# Phiếu bài tập: [Tên chuyên đề]

**Lớp:** [Lớp]   **Thời gian:** [Số phút]

## Phần I. Trắc nghiệm
**Câu 1.** Kết quả của $\frac{1}{2} + \frac{1}{3}$ là:
- A. $\frac{2}{5}$
- B. $\frac{5}{6}$
- C. $\frac{1}{6}$
- D. $\frac{3}{5}$

**Câu 2.** [Đề bài]
- A. [Đáp án A]
- B. [Đáp án B]
- C. [Đáp án C]
- D. [Đáp án D]

## Phần II. Tự luận
**Bài 1.** Giải phương trình $2x + 3 = 7$.

**Bài 2.** [Đề bài]

## Đáp án
- Câu 1: B. Câu 2: [Đáp án]
- Bài 1: $2x = 4$ nên $x = 2$.
- Bài 2: [Lời giải]`,
	},
	{
		id: "review",
		label: "Đề cương ôn tập",
		description: "Phạm vi, kiến thức trọng tâm và dạng bài theo kỳ thi",
		content: raw`# Đề cương ôn tập [Giữa kỳ / Cuối kỳ] - Toán [Lớp]

## Phạm vi ôn tập
- [Chương hoặc chuyên đề 1]
- [Chương hoặc chuyên đề 2]

## Kiến thức trọng tâm
**[Chuyên đề 1]**
- [Công thức hoặc định lý cần nhớ]
- Ví dụ: $(a + b)^2 = a^2 + 2ab + b^2$

**[Chuyên đề 2]**
- [Công thức hoặc định lý cần nhớ]

## Các dạng bài thường gặp
- Dạng 1: [Tên dạng và cách làm]
- Dạng 2: [Tên dạng và cách làm]

## Bài tập tự luyện
- **Bài 1.** [Đề bài]
- **Bài 2.** [Đề bài]

## Cấu trúc đề thi
- Trắc nghiệm: [Số câu], [Điểm]
- Tự luận: [Số câu], [Điểm]
- Thời gian làm bài: [Số phút]`,
	},
];
