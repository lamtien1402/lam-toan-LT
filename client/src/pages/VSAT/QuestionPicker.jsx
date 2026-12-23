import VSATImport from "./VSATImport.jsx";
import { questionTypes } from "./vsatSections";
import { incomplete } from "./questionDraft";
import "./vsatEditor.css";

export default function QuestionPicker({
	rows, parts, selected, select, total, count, add, importQuestions, saving,
	bankMode = false, validate = incomplete, children,
}) {
	return (
		<section className="tm-sheet vsat-picker">
			<div className="vsat-compose-bar">
				<strong>Thêm câu hỏi</strong>
				<span>{rows.length} câu · {parts.length} phần · {total} điểm</span>
				<VSATImport count={count} onImport={importQuestions} disabled={saving} bankMode={bankMode} validate={validate} />
			</div>
			<div className="vsat-types">
				{questionTypes.map(({ type, label, hint }) => (
					<button type="button" key={type} disabled={count(type) >= 100} onClick={() => add(type)}>
						<strong>+ {label}</strong><small>{hint} · Đã thêm {count(type)}</small>
					</button>
				))}
			</div>
			{children}
			{!rows.length && <p>Chọn một dạng để soạn câu đầu tiên. Bạn có thể chỉ dùng một dạng cho cả đề.</p>}
			{parts.map((part) => (
				<div key={part.type} className="vsat-picker-row">
					<strong>{part.roman && `${part.roman}. `}{part.label}</strong>
					{part.rows.map((row) => (
						<button type="button" key={row.number} aria-pressed={row.number === selected}
							title={validate(row) || row.question.prompt} onClick={() => select(row.number)}
							className={validate(row) ? "is-incomplete" : ""}>{row.number}</button>
					))}
				</div>
			))}
		</section>
	);
}
