import { test } from "node:test";
import assert from "node:assert/strict";
import katex from "katex";
import { parseVSAT } from "../src/pages/VSAT/parseVSAT.js";
import { answerPatch, answerSummary, answerValue, missingAnswer, splitAnswers } from "../src/pages/VSAT/vsatAnswerKey.js";
import { appendQuestions, getParts } from "../src/pages/VSAT/vsatSections.js";

test("ghép lời giải cuối đề theo số câu và ưu tiên lời giải đã đặt trong từng câu", () => {
	const source = `Câu 1. Chọn số.
A. 1 B. 2 C. 3 D. 4
Câu 2. [TLN] Tính $2+2$.
Đáp án: 4
**Bài giải:** $2+2=4$.

BẢNG ĐÁP ÁN
1. B

## Lời giải chi tiết
Câu 1. Chọn $2$.
Câu 2. Bản giải khác.`;
	const { rows, errors, warnings } = parseVSAT(source);
	assert.deepEqual(errors, []);
	assert.deepEqual(warnings, []);
	assert.equal(rows.length, 2);
	assert.equal(rows[0].question.correctAnswer, "B");
	assert.equal(rows[0].question.explanation, "Chọn $2$.");
	assert.equal(rows[0].question.showExplanation, true);
	assert.equal(rows[1].question.explanation, "$2+2=4$.");
});

test("số câu lặp được báo riêng, không tự gán lời giải cho nhầm câu", () => {
	const source = "Câu 1. [TLN] Tính $1+1$.\nCâu 1. [TLN] Tính $2+2$.\nLỜI GIẢI CHI TIẾT\nCâu 1. Kết quả là 2.";
	const { rows, errors, warnings } = parseVSAT(source);
	assert.deepEqual(errors, []);
	assert.equal(rows.length, 2);
	assert.ok(rows.every((row) => !row.question.explanation));
	assert.match(warnings.join(" "), /Chưa ghép được lời giải câu 1/);
});

test("lời giải nhập hàng loạt giữ các dòng a–d, dòng trống và LaTeX", () => {
	const detail = [
		"a) Ta có $x=2$.",
		"  Giải thích thêm trên một dòng riêng.",
		"",
		"**b)** Tính theo công thức",
		"$$",
		"\\frac{1}{2}+\\frac{1}{2}=1",
		"$$",
		"c) Suy ra $y=1$.",
		"d) Kết luận.",
	].join("\n");
	const first = "Câu 1. [TLN] Tính $x$.\nĐáp án: 2";
	const second = "Câu 2. [TLN] Tính $y$.\nĐáp án: 1";
	const input = `${first}\nLời giải:\n${detail}\n${second}\nLời giải chi tiết\nCâu 2.\n${detail}`;
	const { rows, errors } = parseVSAT(input.replaceAll("\n", "\r\n"));
	assert.deepEqual(errors, []);
	assert.equal(rows.length, 2);
	assert.deepEqual(rows.map((row) => row.question.explanation), [detail, detail]);
	assert.doesNotThrow(() => katex.renderToString("\\frac{1}{2}+\\frac{1}{2}=1", { throwOnError: true }));
});

const sample = String.raw`**Câu 1.** Xét tính đơn điệu của các dãy số sau với \\(n\\) nguyên dương.

a) Dãy \\(u_n=\dfrac{n+3}{n+1}\\) giảm.

b) Dãy \\(u_n=\cos n\\) giảm.

c) Dãy \\(u_n=\dfrac{3^n}{n}\\) tăng.

d) Dãy \\(u_n=25-10n-n^2\\) không tăng, không giảm.`;

test("Dán câu Đúng/Sai từ ChatGPT, giữ công thức và không tự điền đáp án", () => {
	const { rows, errors } = parseVSAT(sample);
	assert.deepEqual(errors, []);
	assert.equal(rows.length, 1);
	assert.equal(rows[0].type, "trueFalse");
	const { prompt, statements } = rows[0].question;
	assert.equal(prompt, String.raw`Xét tính đơn điệu của các dãy số sau với \(n\) nguyên dương.`);
	assert.equal(statements.length, 4);
	assert.equal(statements[0].content, String.raw`Dãy \(u_n=\dfrac{n+3}{n+1}\) giảm.`);
	assert.equal(statements[1].content, String.raw`Dãy \(u_n=\cos n\) giảm.`);
	assert.equal(statements[2].content, String.raw`Dãy \(u_n=\dfrac{3^n}{n}\) tăng.`);
	assert.equal(statements[3].content, String.raw`Dãy \(u_n=25-10n-n^2\) không tăng, không giảm.`);
	for (const { content, correct } of statements) {
		assert.equal(correct, null);
		katex.renderToString(content.split("\\(")[1].split("\\)")[0], { throwOnError: true });
	}
});

const mixed = `Câu 12: [TLN] Tính $1/2$.
Đáp số: 0,5; 1/2
**Câu 13**. Chọn đáp án.
A. 10
B. 12
C. 14
D. 16
**Đáp án:** B
**Lời giải:**
a) Dòng đầu.
b) Dòng sau.
Câu 14. Nối các cặp.
Cột 1:
1) Một
2) Hai
3) Ba
4) Bốn
Cột 2:
A) 1
B) 2
C) 3
D) 4
E) 5
F) 6
Đáp án: A B C D
Câu 15. Xét các mệnh đề.
- **a)** Ý 1
tiếp ý 1
- **b)** Ý 2
- **c)** Ý 3
- **d)** Ý 4
Đáp án: Đúng, Sai, Đúng, Sai`;

test("Tách nhiều dạng, tách riêng đáp án và lời giải, nhận Markdown và xuống dòng Windows", () => {
	const { rows, errors } = parseVSAT(mixed.replaceAll("\n", "\r\n"));
	assert.deepEqual(errors, []);
	assert.deepEqual(rows.map((r) => r.number), [12, 13, 14, 15]);
	const [short, mcq, matching, tf] = rows.map((r) => r.question);
	assert.equal(short.acceptedAnswersText, "0,5; 1/2");
	assert.equal(mcq.correctAnswer, "B");
	assert.equal(mcq.options[3].text, "16");
	assert.equal(mcq.explanation, "a) Dòng đầu.\nb) Dòng sau.");
	assert.equal(mcq.showExplanation, true);
	assert.equal(matching.leftItems[3].correctOption, "D");
	assert.equal(matching.rightOptions[5].text, "6");
	assert.equal(tf.statements[0].content, "Ý 1\ntiếp ý 1");
	assert.deepEqual(tf.statements.map((s) => s.correct), [true, false, true, false]);
});

test("Ghép vào đề có sẵn mà không thay nhóm dữ kiện, đánh số theo thứ tự V-SAT", () => {
	const previous = { trueFalse: [], matching: [], shortAnswer: [],
		mcqGroups: [{ passage: "Dữ kiện cũ", questions: [{ prompt: "Câu cũ" }] }] };
	const { rows } = parseVSAT(mixed);
	const next = appendQuestions(previous, rows);
	assert.equal(previous.mcqGroups.length, 1);
	assert.equal(next.mcqGroups[0], previous.mcqGroups[0]);
	assert.equal(next.mcqGroups[1].questions[0].correctAnswer, "B");
	const parts = getParts(next);
	assert.deepEqual(parts.map((p) => p.type), ["trueFalse", "matching", "mcq", "shortAnswer"]);
	assert.deepEqual(parts.flatMap((p) => p.rows.map((r) => r.number)), [1, 2, 3, 4, 5]);
});

test("Báo đúng câu thiếu, trùng, đảo thứ tự, thiếu nội dung hoặc sai đáp án", () => {
	for (const input of [
		sample.replace("c)", ""), sample.replace("b)", "a)"),
		sample.replace("b)", "temp)").replace("c)", "b)").replace("temp)", "c)"),
		sample.replace(/b\).*/, "b)"), sample + "\nĐáp án: Đ S Đ", sample + "\nĐáp án: A",
	]) {
		const result = parseVSAT(input.replace("Câu 1", "Câu 7"));
		assert.equal(result.rows.length, 0);
		assert.match(result.errors[0], /Câu 7/);
	}
});

test("Một câu không cần số, công thức ma trận không bị mất dấu xuống dòng", () => {
	const { rows, errors } = parseVSAT(String.raw`Chọn **ma trận**.
A. $\begin{pmatrix}1&2\\3&4\end{pmatrix}$
B. $b$
C. $c$
D. $d$`);
	assert.deepEqual(errors, []);
	assert.equal(rows[0].question.prompt, "Chọn **ma trận**.");
	assert.equal(rows[0].question.options[0].text, String.raw`$\begin{pmatrix}1&2\\3&4\end{pmatrix}$`);
	assert.equal(rows[0].question.correctAnswer, "");
});

test("Không có đáp án thì câu nối cột và trả lời ngắn còn trống", () => {
	const { rows, errors } = parseVSAT(mixed.replace("Đáp án: A B C D", "").replace("Đáp số: 0,5; 1/2", ""));
	assert.deepEqual(errors, []);
	assert.equal(rows[0].question.acceptedAnswersText, "");
	assert.deepEqual(rows[2].question.leftItems.map((item) => item.correctOption), ["", "", "", ""]);
});

test("Giữ dấu trừ trong công thức nhiều dòng và đọc đáp án ngắn dạng số", () => {
	const text = "Câu 1. [TLN] Tính\n$$\n- 3 + 3,5\n$$\nĐáp án: $0,5$; \\(\\frac{1}{2}\\)";
	const { rows, errors } = parseVSAT(text);
	assert.deepEqual(errors, []);
	assert.equal(rows[0].question.prompt, "Tính\n$$\n- 3 + 3,5\n$$");
	assert.equal(rows[0].question.acceptedAnswersText, "0,5; 1/2");
});

test("Đặt đáp án ngay trên câu vừa dán, phân biệt Sai với chưa chọn", () => {
	const [row] = parseVSAT(sample).rows;
	let question = row.question;
	const set = (i, value) => {
		question = { ...question, ...answerPatch(question, value, i) };
	};
	set(0, false);
	assert.equal(answerSummary(question), "a) Sai · b) — · c) — · d) —");
	assert.ok(missingAnswer(question));
	set(0, true);
	set(1, false);
	set(2, true);
	set(3, false);
	assert.equal(missingAnswer(question), "");
	assert.deepEqual(answerValue(question), [true, false, true, false]);
	assert.deepEqual(answerValue(row.question), [null, null, null, null]);
	const next = appendQuestions({ trueFalse: [], mcqGroups: [], matching: [], shortAnswer: [] }, [{ ...row, question }]);
	assert.deepEqual(next.trueFalse[0].statements.map((s) => s.correct), [true, false, true, false]);
});

test("Đổi đáp án từ văn bản dán, bỏ và chọn lại cặp nối, giữ nhiều đáp án ngắn", () => {
	const [short, mcq, matching] = parseVSAT(mixed).rows.map((row) => row.question);
	const edit = (q, value, index) => ({ ...q, ...answerPatch(q, value, index) });
	const changed = edit(mcq, "D");
	assert.equal(answerValue(changed), "D");
	assert.equal(changed.explanation, mcq.explanation);
	const cleared = edit(matching, null, 2);
	assert.ok(missingAnswer(cleared));
	const paired = edit(cleared, "F", 2);
	assert.deepEqual(answerValue(paired), ["A", "B", "F", "D"]);
	assert.equal(missingAnswer(paired), "");
	assert.ok(missingAnswer(edit(short, "; ")));
	assert.deepEqual(splitAnswers(answerValue(edit(short, "1/3; 0,333"))), ["1/3", "0,333"]);
});

test("tách 40 câu trắc nghiệm từ văn bản có phương án nằm cùng dòng", () => {
	const source = Array.from({ length: 40 }, (_, i) =>
		`**Câu ${i + 1}.** Tính $x_${i+1}$?\n**A.** $1$    B) $2$\t(C) $3$    **D**. $4$`
	).join("\r\n");
	const { rows, errors } = parseVSAT(source);
	assert.deepEqual(errors, []);
	assert.equal(rows.length, 40);
	for (const [index, row] of rows.entries()) {
		assert.equal(row.type, "mcq");
		assert.equal(row.number, index + 1);
		assert.equal(row.question.prompt, `Tính $x_${index+1}$?`);
		assert.deepEqual(row.question.options.map((o) => o.text), ["$1$", "$2$", "$3$", "$4$"]);
		assert.equal(row.question.correctAnswer, "");
	}
	const flattened = Array.from({ length: 40 }, (_, i) =>
		`Câu ${i + 1}. Chọn số A. 1 B. 2 C. 3 D. 4`
	).join(" ");
	const result = parseVSAT(flattened);
	assert.deepEqual(result.errors, []);
	assert.equal(result.rows.length, 40);
	assert.equal(result.rows.at(-1).question.options[3].text, "4");
	const inlineKey = parseVSAT("Câu 1. $x=1$ A.$1$ B.$2$ C.$3$ D.$4$ **Đáp án:** A Lời giải: $x=1$");
	assert.deepEqual(inlineKey.errors, []);
	assert.equal(inlineKey.rows[0].question.options[3].text, "$4$");
	assert.equal(inlineKey.rows[0].question.correctAnswer, "A");
	assert.equal(inlineKey.rows[0].question.explanation, "$x=1$");
});

test("tách 40 câu đúng sai đánh số thường, nhận chữ hoa khi đã chọn dạng", () => {
	const source = Array.from({ length: 40 }, (_, i) =>
		`${i + 1}) Xét mệnh đề ${i + 1}.\nA) Ý một B) Ý hai C) Ý ba D) Ý bốn`
	).join("\n\n");
	const { rows, errors } = parseVSAT(source, "trueFalse");
	assert.deepEqual(errors, []);
	assert.equal(rows.length, 40);
	for (const row of rows) {
		assert.equal(row.type, "trueFalse");
		assert.deepEqual(row.question.statements.map((item) => item.correct), [null, null, null, null]);
		assert.equal(row.question.statements[3].content, "Ý bốn");
	}
});

test("tách 40 câu trả lời ngắn không có [TLN] và giữ công thức nhiều dòng", () => {
	const source = Array.from({ length: 40 }, (_, i) =>
		`${i + 1}. Tính biểu thức\n$$\n1.5 + ${i + 1}\n$$`
	).join("\n");
	for (const mode of ["", "shortAnswer"]) {
		const { rows, errors } = parseVSAT(source, mode);
		assert.deepEqual(errors, []);
		assert.equal(rows.length, 40);
		assert.equal(rows.at(-1).question.prompt, "Tính biểu thức\n$$\n1.5 + 40\n$$");
		assert.ok(rows.every((r) => r.type === "shortAnswer" && r.question.acceptedAnswersText === ""));
	}
});

test("tách đề có tiêu đề từng phần, số câu lặp lại và giữ đúng dạng câu", () => {
	const source = `ĐỀ THI THỬ
PHẦN I. Trắc nghiệm 4 phương án
Câu 1. Tính $A. B.$ và chọn.
A. 1 B. 2 C. 3 D. 4
PHẦN II. Trắc nghiệm đúng/sai
Câu 1. Xét các ý.
a) Một b) Hai c) Ba d) Bốn
PHẦN III. Trả lời ngắn
Câu 1. Tính $2+2$.
Câu 2. Tính $3+3$.
--- HẾT ---`;
	const { rows, errors } = parseVSAT(source);
	assert.deepEqual(errors, []);
	assert.deepEqual(rows.map((r) => r.type), ["mcq", "trueFalse", "shortAnswer", "shortAnswer"]);
	assert.equal(rows[0].question.prompt, "Tính $A. B.$ và chọn.");
	assert.equal(rows[3].question.prompt, "Tính $3+3$.");
});

test("giữ câu lỗi riêng khi tách phần hợp lệ, nhận nối cột không có số câu", () => {
	const source = "Câu 1. Chọn.\nA. 1 B. 2 C. 3 D. 4\nCâu 2. Chọn.\nA. 1 B. 2 C. 3";
	const result = parseVSAT(source, "mcq");
	assert.equal(result.rows.length, 1);
	assert.equal(result.errors.length, 1);
	assert.match(result.rejected[0], /^Câu 2\./);
	assert.equal(parseVSAT(result.rejected[0] + " D. 4", "mcq").rows.length, 1);
	const matching = parseVSAT("Nối cặp.\n1) Một\n2) Hai\n3) Ba\n4) Bốn\nA) 1\nB) 2\nC) 3\nD) 4\nE) 5\nF) 6");
	assert.deepEqual(matching.errors, []);
	assert.equal(matching.rows[0].type, "matching");
});
