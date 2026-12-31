import "./vsatQuestion.css";
import { useId } from "react";
import MathText from "../../components/MathText";
import { TF_SUB_LABELS } from "../../constants";
import { answerPatch, answerValue } from "./vsatAnswerKey";

export const ExamImage = ({ src, alt }) => src ? (
	<img className="vsat-question-image" src={src} alt={alt || "Hình minh họa câu hỏi"} loading="lazy" decoding="async"
		onLoad={({ currentTarget: image }) => {
			const { naturalWidth, naturalHeight } = image;
			const ratio = naturalWidth / naturalHeight;
			image.dataset.shape = ratio >= 2 ? "wide" : ratio <= 0.5 ? "tall" : "standard";
		}} />
) : null;

export default function VSATQuestion({ row, value: studentValue, onAnswer, onFocus, onEditKey, bankMode, actions, single, onNext, review, roundTrueFalse = false }) {
	const { question, group, subIndex, label, number, type } = row;
	const radioGroup = useId();
	const preview = !onAnswer;
	const value = onEditKey ? answerValue(question) : studentValue;
	const choose = onEditKey
		? (choice, index) => onEditKey(answerPatch(question, choice, index))
		: onAnswer;
	function checkChoice(choice, index) {
		if (!review) return;
		const expected = index == null ? row.key : row.key[index];
		const selected = index == null ? value : value?.[index];
		if (choice === expected) return "right";
		if (choice === selected && choice != null) return "wrong";
	}
	function renderMatchingSelect(index, placeholder) {
		return (
			<select aria-label={`Câu ${number}, ý ${index + 1} nối với chữ nào ở cột 2?`} disabled={!choose}
				data-selected={Boolean(value?.[index])}
				data-check={checkChoice(value?.[index], index)}
				value={value?.[index] || ""} onChange={(event) => choose(event.target.value || null, index)}>
				<option value="">{placeholder}</option>
				{question.rightOptions.map(({ label }) => <option key={label}>{label}</option>)}
			</select>
		);
	}
	return (
		<>
			{group && (preview || single || subIndex === 0) && (group.passage || group.imageUrl) && (
				<div className="vsat-live-group__passage">
					<span>{group.questions.length > 1 ? `DỮ KIỆN CHUNG · ${group.questions.length} CÂU` : "DỮ KIỆN"}</span>
					<MathText>{group.passage}</MathText>
					<ExamImage src={group.imageUrl} />
				</div>
			)}
			<article id={preview ? undefined : `vsat-q-${number}`} className="vsat-live-question" onPointerDown={onFocus} onFocus={onFocus}>
				<div className="vsat-live-question__title">
					<b>{number}</b><span>{label}</span><small>Tối đa {question.points ?? 6} điểm</small>
					{actions}
				</div>
				<div className="vsat-live-question__prompt">
					<MathText>{question.prompt || "Nội dung câu hỏi sẽ xuất hiện ở đây."}</MathText>
					<ExamImage src={question.imageUrl} />
				</div>
				{type === "trueFalse" && (
					<div className={`vsat-truefalse-table${roundTrueFalse ? " vsat-truefalse-table--round" : ""}`}>
						{roundTrueFalse && <div className="vsat-truefalse-round-head" aria-hidden="true">
							<span>Đúng</span><span>Sai</span><span>Mệnh đề</span>
						</div>}
						{question.statements.map((statement, i) => {
							const choices = [true, false].map((choice) => (
								<label className={value?.[i] === choice ? "is-selected" : ""} key={String(choice)} data-tf-value={String(choice)}
									data-check={checkChoice(choice, i)}>
									<input type="radio" name={`${radioGroup}-${i}`} disabled={!choose}
										aria-label={`Câu ${number}, ý ${TF_SUB_LABELS[i]}, ${choice ? "Đúng" : "Sai"}`}
										checked={value?.[i] === choice} onChange={() => choose(choice, i)} />
									{roundTrueFalse ? <span className="vsat-truefalse-circle" aria-hidden="true" /> : <span>{choice ? "Đúng" : "Sai"}</span>}
								</label>
							));
							return (
								<div className="vsat-truefalse-row" key={i}>
									{roundTrueFalse ? <>
										{choices}
										<div><strong>{TF_SUB_LABELS[i]}) </strong><MathText>{statement.content}</MathText></div>
									</> : <>
										<span>{TF_SUB_LABELS[i]})</span><div><MathText>{statement.content}</MathText></div>
										{choices}
									</>}
								</div>
							);
						})}
					</div>
				)}
				{type === "matching" && (
					<>
					<div className={`vsat-match-table${preview ? "" : " vsat-match-table--reference"}`}>
						<div className="vsat-match-table__column">
							<strong className="vsat-match-table__head">Cột 1</strong>
							{question.leftItems.map((item, i) => (
								<div className="vsat-match-live-row" key={i}>
									<b>{i + 1}.</b>
									<MathText>{item.content}</MathText>
									{preview && renderMatchingSelect(i, "—")}
								</div>
							))}
						</div>
						<div className="vsat-match-table__column">
							<strong className="vsat-match-table__head">Cột 2</strong>
							{question.rightOptions.map((option) => (
								<div className="vsat-match-live-row" key={option.label}>
									<b>{option.label}.</b>
									<MathText>{option.text}</MathText>
								</div>
							))}
						</div>
					</div>
					{!preview && (
						<fieldset className="vsat-match-answer-list">
							<legend>Đáp án</legend>
							<div className="vsat-match-answer-options">
								{question.leftItems.map((_, index) => (
									<label className="vsat-match-answer-row" key={index}>
										<span>Ý {index + 1}:</span>
										{renderMatchingSelect(index, "Chọn đáp án")}
									</label>
								))}
							</div>
						</fieldset>
					)}
					</>
				)}
				{type === "mcq" && (
					<div className="vsat-mcq-options">
						{question.options.map((option) => (
							<label className={value === option.label ? "is-selected" : ""} key={option.label}
								data-check={checkChoice(option.label)}>
								<input type="radio" name={radioGroup} disabled={!choose}
									checked={value === option.label} onChange={() => choose(option.label)} />
								<b>{option.label}</b><MathText>{option.text}</MathText>
							</label>
						))}
					</div>
				)}
				{type === "shortAnswer" && (
					<div className="vsat-short-answer">
						<span>{bankMode ? "Đáp án duy nhất (tối đa 4 ký tự)" : onEditKey ? "Đáp án chấp nhận (ngăn cách bằng dấu chấm phẩy)" : !onAnswer ? "Đáp số của bạn" : onNext ? "Nhập đáp số rồi nhấn Enter để qua câu" : "Nhập đáp số (chấp nhận số thập phân, phân số, số âm)"}</span>
						<input type="text" disabled={!choose} value={value || ""} maxLength={onEditKey ? undefined : 200}
							data-selected={Boolean(value?.trim())}
							data-check={review ? row.status : undefined}
							enterKeyHint={onNext ? "next" : undefined}
							onKeyDown={(e) => {
								if (e.key === "Enter" && !e.nativeEvent.isComposing && value?.trim()) onNext?.();
							}}
							aria-label={onEditKey ? "Đáp án chấp nhận" : "Đáp số"}
							onChange={(event) => choose(event.target.value)} placeholder={!choose ? "Bỏ trống" : bankMode ? "Ví dụ: 0,5" : onEditKey ? "Ví dụ: 0,5; 1/2" : "Ví dụ: 3, 1/3 hoặc -2.5"} />
					</div>
				)}
			</article>
		</>
	);
}
