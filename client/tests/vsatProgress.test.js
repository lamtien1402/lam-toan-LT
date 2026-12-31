import { test } from "node:test";
import assert from "node:assert/strict";
import { getParts } from "../src/pages/VSAT/vsatSections.js";
import { answerProgress, changeAnswer, newAnswers, readAnswer, reviewRows } from "../src/pages/VSAT/vsatProgress.js";

test("Đúng/Sai và nối cột chỉ hoàn tất sau khi điền đủ từng ý", () => {
	const tf = { type: "trueFalse", sectionIndex: 0, question: { statements: [{}, {}, {}, {}] } };
	const match = { type: "matching", sectionIndex: 0, question: { leftItems: [{}, {}, {}, {}] } };
	let answers = newAnswers();
	for (const [row, choices] of [[tf, [false, true, false, false]], [match, [..."EFAB"]]]) {
		assert.equal(answerProgress(row, readAnswer(row, answers)).empty, true);
		choices.forEach((choice, index) => {
			answers = changeAnswer(answers, row, choice, index);
			const progress = answerProgress(row, readAnswer(row, answers));
			assert.equal(progress.complete, index === 3);
			assert.equal(progress.empty, false);
		});
	}
	assert.deepEqual(readAnswer(tf, answers), [false, true, false, false]);
	assert.deepEqual(answerProgress(tf, readAnswer(tf, answers)), { complete: true, empty: false });
	const cleared = changeAnswer(answers, match, null, 2);
	assert.equal(answerProgress(match, readAnswer(match, cleared)).complete, false);
	assert.equal(readAnswer(match, answers)[2], "A");
});

test("lịch sử giữ đúng chỉ số câu trong nhóm, phân biệt sai, bỏ trống và đáp án tương đương", () => {
	const parts = getParts({
		mcqGroups: [{ questions: [{}] }, { questions: [{}, {}] }], shortAnswer: [{}],
	});
	const result = {
		answers: { mcq: [["D"], ["B", null]], shortAnswer: ["0,5"] },
		correctAnswers: { mcq: [["A"], ["B", "A"]], shortAnswer: [["1/2"]] },
		breakdown: {
			mcq: { items: [{ correct: false }, { correct: true }, { correct: false }] },
			shortAnswer: { items: [{ correct: true }] },
		},
	};
	const rows = reviewRows(parts, result);
	assert.deepEqual(rows.map((r) => r.status), ["wrong", "right", "blank", "right"]);
	assert.deepEqual(rows.map((r) => r.number), [1, 2, 3, 4]);
	const changed = changeAnswer(result.answers, rows[2], "C");
	assert.equal(readAnswer(rows[1], changed), "B");
	assert.equal(readAnswer(rows[2], changed), "C");
});
