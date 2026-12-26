import { useState } from "react";
import { toast } from "react-toastify";
import { DIFFICULTY_OPTIONS } from "../../constants";
import QuestionChapter from "../../components/QuestionChapter";
import QuestionPicker from "../VSAT/QuestionPicker";
import VSATQuestionEditor from "../VSAT/VSATQuestionEditor";
import { questionTypes } from "../VSAT/vsatSections";
import BankBrowser from "./BankBrowser";
import { bankError, bankTotal, fromBank, manualOrder, needsCopy, newBankRow } from "./bankDraft";
import "./bankComposer.css";

const unit = { mcq: "câu", trueFalse: "ý", matching: "cặp", shortAnswer: "câu" };

function parseBulkAnswer(row, rawAnswer) {
	const answer = String(rawAnswer || "").trim();
	if (row.type === "mcq") {
		const label = answer.toUpperCase();
		return row.question.options?.some((option) => option.label === label)
			? { correctAnswer: label }
			: null;
	}
	if (row.type === "trueFalse") {
		const normalized = answer.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
		const compact = normalized.replace(/[\s,;|=-]+/g, "");
		const tokens = /^[dstf]+$/.test(compact)
			? compact.split("")
			: normalized.split(/[\s,;|=-]+/).filter(Boolean);
		if (tokens.length !== row.question.statements.length) return null;
		const answers = tokens.map((token) => {
			if (["d", "dung", "true", "t"].includes(token)) return true;
			if (["s", "sai", "false", "f"].includes(token)) return false;
			return null;
		});
		if (answers.some((value) => value === null)) return null;
		return {
			statements: row.question.statements.map((statement, index) => ({ ...statement, correct: answers[index] })),
		};
	}
	if (row.type === "matching") {
		const labels = answer.toUpperCase().split(/[\s,;|=-]+/).filter(Boolean);
		const validLabels = new Set(row.question.rightOptions.map((option) => option.label));
		if (labels.length !== row.question.leftItems.length || labels.some((label) => !validLabels.has(label))) return null;
		return {
			leftItems: row.question.leftItems.map((item, index) => ({ ...item, correctOption: labels[index] })),
		};
	}
	const shortAnswer = answer.replace(/\s+/g, "").toUpperCase();
	return shortAnswer && shortAnswer.length <= 4 && !shortAnswer.includes(";")
		? { acceptedAnswersText: shortAnswer }
		: null;
}

function parseBulkAnswerLines(text, rows) {
	const updates = new Map();
	const errors = [];
	let nextSequentialIndex = 0;
	const lines = String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
	for (const line of lines) {
		const numbered = line.match(/^(?:câu\s*)?(\d+)\s*[:=)]\s*(.+)$/i) ||
			line.match(/^(?:câu\s*)?(\d+)[.-]\s+(.+)$/i) ||
			line.match(/^câu\s*(\d+)\s+(.+)$/i);
		const rowIndex = numbered ? Number(numbered[1]) - 1 : nextSequentialIndex++;
		const answer = numbered ? numbered[2].trim() : line;
		if (!Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= rows.length) {
			errors.push(`Câu ${rowIndex + 1} không tồn tại trong đề.`);
			continue;
		}
		if (updates.has(rowIndex)) {
			errors.push(`Câu ${rowIndex + 1} bị nhập đáp án hai lần.`);
			continue;
		}
		const update = parseBulkAnswer(rows[rowIndex], answer);
		if (!update) {
			errors.push(`Đáp án câu ${rowIndex + 1} không đúng định dạng của dạng câu này.`);
			continue;
		}
		updates.set(rowIndex, update);
		if (numbered) nextSequentialIndex = Math.max(nextSequentialIndex, rowIndex + 1);
	}
	return { updates, errors };
}

function MatchingSize({ question, patch }) {
	const { leftItems, rightOptions } = question;
	function resize(left, delta) {
		const next = [...(left ? leftItems : rightOptions)];
		if (delta < 0) {
			if ((next.at(-1).text || next.at(-1).content) && !window.confirm("Xóa mục cuối của cột này?")) return;
			next.pop();
		} else {
			next.push(left ? { content: "", correctOption: "" } : { label: "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[next.length], text: "" });
		}
		if (left) patch({ leftItems: next });
		else patch({ rightOptions: next, leftItems: leftItems.map((item) =>
			next.some((opt) => opt.label === item.correctOption) ? item : { ...item, correctOption: "" }) });
	}
	return (
		<div className="vsat-compose-bar">
			{[leftItems, rightOptions].map((items, i) => (
				<div key={i} className="bank-size">
					Cột {i + 1}
					<button type="button" disabled={items.length <= 2} aria-label={`Bớt mục cột ${i + 1}`} onClick={() => resize(!i, -1)}>−</button>
					{items.length}
					<button type="button" disabled={items.length >= 26} aria-label={`Thêm mục cột ${i + 1}`} onClick={() => resize(!i, 1)}>+</button>
				</div>
			))}
		</div>
	);
}

export default function BankExamComposer({
	grade, rows, setRows, selected, select, scoringMode, setScoringMode, saving, isEdit, hasEssay,
}) {
	const [browse, setBrowse] = useState(false);
	const [saveNew, setSaveNew] = useState(true);
	const [bulkAnswerText, setBulkAnswerText] = useState("");
	const numbered = rows.map((row, i) => ({ ...row, number: i + 1, label: questionTypes.find((info) => info.type === row.type).label }));
	const parts = manualOrder
		.map((type) => questionTypes.find((info) => info.type === type))
		.map((info) => ({ ...info, rows: numbered.filter((row) => row.type === info.type) }))
		.filter((part) => part.rows.length);
	const active = numbered[selected - 1];
	const count = (type) => parts.find((part) => part.type === type)?.rows.length || 0;
	const selectedIds = new Set(rows.map((row) => row.sourceId).filter(Boolean));
	const total = bankTotal(rows);

	function append(added) {
		const next = [...rows, ...added];
		if (questionTypes.some(({ type }) => next.filter((row) => row.type === type).length > 100)) {
			toast.error("Mỗi dạng được thêm tối đa 100 câu.");
			return;
		}
		// Giữ thứ tự từng câu trong cùng dạng, đồng thời chuẩn hóa thứ tự các dạng.
		next.sort((a, b) => manualOrder.indexOf(a.type) - manualOrder.indexOf(b.type));
		setRows(next);
		select(next.indexOf(added.find(bankError) || added[0]) + 1);
	}
	function importQuestions(items) {
		append(items.map(({ type, question }) => ({ ...newBankRow(type, question), saveToBank: saveNew })));
	}
	function remove(index) {
		if (index < 0 || !window.confirm(`Bỏ câu ${index + 1} khỏi đề?`)) return;
		setRows(rows.filter((_, i) => i !== index));
		select(Math.max(1, selected - (index + 1 < selected || selected === rows.length ? 1 : 0)));
	}
	function change(fields, patch) {
		const current = rows[selected - 1];
		setRows((prev) => prev.map((item) => item.key === current.key
			? { ...item, ...fields, question: patch ? { ...item.question, ...patch } : item.question }
			: item));
	}
	const patch = (updates) => change({}, updates);
	function applyBulkAnswers() {
		const { updates, errors } = parseBulkAnswerLines(bulkAnswerText, rows);
		if (errors.length) {
			toast.error(errors.slice(0, 3).join(" "));
			return;
		}
		if (!updates.size) {
			toast.error("Chưa có đáp án hợp lệ để áp dụng.");
			return;
		}
		setRows((previous) => previous.map((row, index) => updates.has(index)
			? { ...row, question: { ...row.question, ...updates.get(index) } }
			: row));
		toast.success(`Đã áp dụng ${updates.size} đáp án. Hãy lưu đề để cập nhật.`);
		setBulkAnswerText("");
	}

	return (
		<div className="vsat-admin-page vsat-admin-form bank-composer">
			{isEdit && (
				<details className="tm-sheet bank-bulk-answer">
					<summary>Dán đáp án hàng loạt</summary>
					<p className="tm-meta">Mỗi dòng một đáp án theo thứ tự câu trong đề, hoặc ghi số câu. Ví dụ: <strong>Câu 1: A</strong>, <strong>Câu 2: Đ-S-Đ-S</strong>, <strong>Câu 3: B-A-D-C</strong>, <strong>Câu 4: 0,5</strong>. Đúng/Sai nhập đủ các ý; Nối cột nhập chữ ghép theo thứ tự cột 1.</p>
					<textarea className="tm-input" aria-label="Bảng đáp án hàng loạt" rows={6} value={bulkAnswerText}
						placeholder={"Câu 1: A\nCâu 2: Đ-S-Đ-S\nCâu 3: B-A-D-C\nCâu 4: 0,5"}
						onChange={(event) => setBulkAnswerText(event.target.value)} />
					<div className="tm-actions" style={{ justifyContent: "flex-end", marginTop: "0.65rem" }}>
						<button type="button" className="tm-btn tm-btn--primary" onClick={applyBulkAnswers}>
							Áp dụng đáp án
						</button>
					</div>
				</details>
			)}
			<QuestionPicker bankMode rows={numbered} parts={parts} selected={selected} select={select} total={total}
				count={count} add={(type) => importQuestions([{ type }])} importQuestions={importQuestions}
				saving={saving} validate={bankError}>
				<div className="vsat-compose-bar">
					<button type="button" className="tm-btn tm-btn--ghost" aria-expanded={browse} onClick={() => setBrowse(!browse)}>
						{browse ? "Thu gọn ngân hàng" : "+ Chọn từ ngân hàng câu hỏi"}
					</button>
					<label><input type="checkbox" checked={saveNew} onChange={(e) => setSaveNew(e.target.checked)} /> Lưu các câu soạn hoặc dán tiếp theo vào ngân hàng</label>
				</div>
				{browse && <BankBrowser key={grade} grade={grade} selectedIds={selectedIds}
					onAdd={(list) => append(list.map((q) => fromBank(q)))}
					onRemove={(id) => remove(rows.findIndex((row) => row.sourceId === id))} />}
			</QuestionPicker>
			<section className="tm-sheet bank-scoring">
				<div className="vsat-compose-bar">
					<strong>Chấm điểm</strong>
					<select className="tm-input" aria-label="Cách chấm điểm" value={scoringMode} disabled={hasEssay} onChange={(e) => setScoringMode(e.target.value)}>
						<option value="auto10">Quy đổi về thang 10</option>
						<option value="manual">Giữ điểm cấu hình · {total} điểm</option>
					</select>
				</div>
				{parts.length > 0 && <details>
					<summary>Đặt nhanh điểm cho tất cả câu cùng dạng</summary>
					<div className="tm-filters tm-filters--four">
						{parts.map(({ type, label }) => (
							<label className="tm-label" key={type}>{label} · điểm / {unit[type]}
								<input type="number" className="tm-input" min={0} max={100} step="any" placeholder="Nhập điểm"
									onChange={(e) => {
										if (!e.target.value) return;
										const points = Number(e.target.value);
										setRows((prev) => prev.map((item) => item.type === type
											? { ...item, question: { ...item.question, points } } : item));
									}} />
							</label>
						))}
					</div>
				</details>}
			</section>
			{active && (
				<VSATQuestionEditor key={active.key} row={active} bankMode patch={patch} remove={() => remove(selected - 1)}>
					{active.sourceId && <p className="vsat-section-note">
						{needsCopy(active) ? "Đã chỉnh sửa bản riêng của đề. Câu gốc trong ngân hàng không thay đổi."
							: active.private ? "Câu riêng của đề." : "Câu từ ngân hàng. Sửa nội dung hoặc đáp án sẽ tạo bản riêng cho đề."}
					</p>}
					{needsCopy(active) && <>
						<label><input type="checkbox" checked={active.saveToBank} onChange={(e) => change({ saveToBank: e.target.checked })} /> Lưu câu này vào ngân hàng lớp {grade}</label>
						{active.saveToBank && <div className="bank-metadata">
							<label className="tm-label">Chương (không bắt buộc)
								<QuestionChapter grade={grade} value={active.chapter} onChange={(e) => change({ chapter: e.target.value })} />
							</label>
							<label className="tm-label">Độ khó
								<select className="tm-input" value={active.difficulty} onChange={(e) => change({ difficulty: e.target.value })}>
									{DIFFICULTY_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
								</select>
							</label>
						</div>}
					</>}
					{active.type === "matching" && <MatchingSize question={active.question} patch={patch} />}
					{bankError(active) && <small className="bank-warning">Câu {selected} {bankError(active)}.</small>}
				</VSATQuestionEditor>
			)}
			{active && <button type="button" className="tm-btn tm-btn--ghost" disabled={count(active.type) >= 100}
				onClick={() => { importQuestions([{ type: active.type }]); document.querySelector(".vsat-picker")?.scrollIntoView(); }}>
				+ Thêm câu cùng dạng
			</button>}
		</div>
	);
}
