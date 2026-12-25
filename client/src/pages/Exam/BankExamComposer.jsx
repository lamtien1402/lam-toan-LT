import { useState } from "react";
import { toast } from "react-toastify";
import { DIFFICULTY_OPTIONS } from "../../constants";
import QuestionChapter from "../../components/QuestionChapter";
import QuestionPicker from "../VSAT/QuestionPicker";
import VSATQuestionEditor from "../VSAT/VSATQuestionEditor";
import { questionTypes } from "../VSAT/vsatSections";
import BankBrowser from "./BankBrowser";
import { bankError, bankTotal, fromBank, needsCopy, newBankRow } from "./bankDraft";
import "./bankComposer.css";

// Thứ tự mặc định riêng cho đề thủ công. Thứ tự các phần trong VSAT
// vẫn dùng cấu hình gốc ở vsatSections.js.
const manualOrder = ["mcq", "trueFalse", "matching", "shortAnswer"];
const unit = { mcq: "câu", trueFalse: "ý", matching: "cặp", shortAnswer: "câu" };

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
	grade, rows, setRows, selected, select, scoringMode, setScoringMode, saving, isEdit,
}) {
	const [browse, setBrowse] = useState(false);
	const [saveNew, setSaveNew] = useState(true);
	const numbered = rows.map((row, i) => ({ ...row, number: i + 1, label: questionTypes.find((info) => info.type === row.type).label }));
	const parts = questionTypes.map((info) => ({
		...info, rows: numbered.filter((row) => row.type === info.type),
	})).filter((part) => part.rows.length);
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
		// Không thay thứ tự câu của đề đã lưu khi chỉnh sửa.
		if (!isEdit) next.sort((a, b) => manualOrder.indexOf(a.type) - manualOrder.indexOf(b.type));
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

	return (
		<div className="vsat-admin-page vsat-admin-form bank-composer">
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
					<select className="tm-input" aria-label="Cách chấm điểm" value={scoringMode} onChange={(e) => setScoringMode(e.target.value)}>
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
