import { useRef } from "react";
import MathEditor from "../../components/MathEditor";
import VSATImageField from "../../components/VSATImageField";
import { TF_SUB_LABELS } from "../../constants";
import VSATQuestion from "./VSATQuestion";

const PointSetting = ({ value, onChange, unit, max }) => (
	<label className="vsat-point-setting">
		<span>{unit}</span>
		<input className="tm-input" type="number" min="0" max={max} step="any" value={value ?? 6} onChange={(event) => onChange(Number(event.target.value))} />
	</label>
);

export const SolutionFields = ({ id, question, onChange, uploadUrl, showImageField = true, onUploadingChange }) => {
	const enabled = Boolean(question.showExplanation ?? (question.explanation || question.explanationImageUrl));
	return (
		<div className="vsat-solution-editor">
			<label className="vsat-solution-editor__toggle">
				<input type="checkbox" checked={enabled} onChange={(event) => onChange({ showExplanation: event.target.checked })} />
				<span><strong>Thêm lời giải chi tiết</strong><small>Chỉ hiện cho học sinh sau khi nộp bài.</small></span>
			</label>
			{enabled && <div className="vsat-solution-editor__fields">
				<MathEditor id={`${id}-text`} label="Lời giải" value={question.explanation || ""} onChange={(explanation) => onChange({ explanation })}
					previewTextClassName="tm-solution-text" required={false} maxLength={20000} rows={2} />
				{showImageField && <VSATImageField uploadUrl={uploadUrl} label="Ảnh lời giải (không bắt buộc)" value={question.explanationImageUrl || ""}
					onUploadingChange={onUploadingChange} onChange={(explanationImageUrl) => onChange({ explanationImageUrl })} />}
			</div>}
		</div>
	);
};

function Choice({ label, value, choices, onChange }) {
	return (
		<label className="vsat-choice">
			{label}
			<select className="tm-input" value={value} onChange={(event) => onChange(event.target.value)}>
				{!value && <option value="" disabled>Chọn</option>}
				{choices.map((choice) => <option key={choice}>{choice}</option>)}
			</select>
		</label>
	);
}

export default function VSATQuestionEditor({ row, patch, patchGroup, addToGroup, remove, canAdd, bankMode = false,
	inline = false, onUploadingChange, children }) {
	const preview = useRef(null);
	const editor = useRef(null);
	const { question, group, number, label, type } = row;
	const options = question.options || question.rightOptions;
	const items = question.statements || question.leftItems;
	const uploadUrl = bankMode ? "/exams/upload-solution-image" : undefined;
	const unit = !bankMode || !items ? "Điểm tối đa" : type === "matching" ? "Điểm / cặp" : "Điểm / ý";
	const previewRow = bankMode && items
		? { ...row, question: { ...question, points: Number((question.points * items.length).toFixed(2)) } }
		: row;
	const updateItem = (key, index, fields) => patch({
		[key]: question[key].map((item, i) => i === index ? { ...item, ...fields } : item),
	});
	return (
		<div className="vsat-compose">
			<section ref={editor} className="vsat-admin-question">
				<div className="vsat-compose-bar">
					<strong>Câu {number} · {label}</strong>
					<button className="vsat-preview-jump" type="button" onClick={() => preview.current.scrollIntoView()}>Xem trước ↓</button>
					{!inline && <>
						<PointSetting unit={unit} max={bankMode ? 100 : 1000} value={question.points} onChange={(points) => patch({ points })} />
						<button type="button" className="tower-remove" onClick={remove}>Xóa câu</button>
					</>}
				</div>
				{children}
				{group && (
					<details className="vsat-group-input" open={group.questions.length > 1 || undefined}>
						<summary>Dữ kiện chung (tùy chọn) · {group.questions.length} câu</summary>
						<MathEditor id="group-text" label="Phần dẫn cho cả nhóm" showPreview={false} required={false}
							value={group.passage} onChange={(passage) => patchGroup({ passage })} />
						<VSATImageField uploadUrl={uploadUrl} label="Ảnh dữ kiện" value={group.imageUrl} onChange={(imageUrl) => patchGroup({ imageUrl })} />
						<button type="button" className="tm-btn tm-btn--ghost" onClick={addToGroup}
							disabled={!canAdd || group.questions.length >= 5}>+ Thêm câu cùng nhóm</button>
					</details>
				)}
				<MathEditor id="vsat-prompt" label="Nội dung câu hỏi" showPreview={false}
					placeholder="Dán nội dung, ví dụ: Tính $\int_0^1 x^2 dx$."
					value={question.prompt} onChange={(prompt) => patch({ prompt })} />
				<VSATImageField uploadUrl={uploadUrl} value={question.imageUrl} onUploadingChange={onUploadingChange}
					onChange={(imageUrl) => patch({ imageUrl })} />
				{items?.map((item, i) => {
					const key = type === "trueFalse" ? "statements" : "leftItems";
					return (
						<div className="vsat-compose-item" key={i}>
							<MathEditor id={`statement-${i}`} label={type === "trueFalse" ? `${TF_SUB_LABELS[i]})` : `Cột 1 · Ý ${i + 1}`}
								rows={1} showPreview={false} value={item.content} onChange={(content) => updateItem(key, i, { content })} />
							{type === "trueFalse"
								? <Choice label="Đáp án" choices={["Đúng", "Sai"]} value={item.correct == null ? "" : item.correct ? "Đúng" : "Sai"}
									onChange={(choice) => updateItem(key, i, { correct: choice === "Đúng" })} />
								: <Choice label="Nối với" choices={options.map((o) => o.label)} value={item.correctOption}
									onChange={(correctOption) => updateItem(key, i, { correctOption })} />}
						</div>
					);
				})}
				{options?.map((option, i) => (
					<MathEditor key={option.label} id={`option-${option.label}`} showPreview={false} rows={1}
						label={`${question.options ? "Phương án" : "Cột 2 ·"} ${option.label}`} value={option.text}
						onChange={(text) => updateItem(question.options ? "options" : "rightOptions", i, { text })} />
				))}
				{question.options && <Choice label="Đáp án đúng" choices={options.map((o) => o.label)}
					value={question.correctAnswer} onChange={(correctAnswer) => patch({ correctAnswer })} />}
				{type === "shortAnswer" && (
					<label className="tm-label">{bankMode ? "Đáp án duy nhất (tối đa 4 ký tự)" : "Đáp án chấp nhận (ngăn cách bằng dấu chấm phẩy)"}
						<input className="tm-input" required placeholder={bankMode ? "Ví dụ: 0,5" : "Ví dụ: 0,5; 1/2"} value={question.acceptedAnswersText}
							onChange={(event) => patch({ acceptedAnswersText: event.target.value })} />
					</label>
				)}
				{!inline && <SolutionFields uploadUrl={uploadUrl} id="vsat-solution" question={question} onChange={patch} />}
			</section>
			<aside ref={preview} className="vsat-preview-panel">
				<div className="vsat-compose-bar"><strong>Xem trước câu {number}</strong><small>Đặt đáp án ngay bên dưới</small>
					<button className="vsat-preview-jump" type="button" onClick={() => editor.current.scrollIntoView()}>Sửa câu ↑</button></div>
				<VSATQuestion row={previewRow} bankMode={bankMode} onEditKey={patch} />
			</aside>
		</div>
	);
}
