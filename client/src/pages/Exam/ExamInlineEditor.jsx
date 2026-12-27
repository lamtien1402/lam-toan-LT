import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import MathEditor from "../../components/MathEditor";
import VSATImageField from "../../components/VSATImageField";
import VSATQuestionEditor, { SolutionFields } from "../VSAT/VSATQuestionEditor";
import { questionTypes } from "../VSAT/vsatSections";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import { bankError, fromBank, questionPayload } from "./bankDraft";
import "../VSAT/vsatEditor.css";

const uploadUrl = "/exams/upload-solution-image";

export default function ExamInlineEditor({ examId, updatedAt, item, index, mode, essay, points, onSaved, onClose }) {
	const form = useRef(null);
	useEffect(() => { form.current?.focus(); }, []);
	const [row, setRow] = useState(() => {
		if (essay) return { question: item };
		const draft = fromBank(item, points, item);
		return {
			...draft,
			question: {
				...draft.question,
				...(mode === "solution" && !item.explanation && !item.explanationImageUrl && { showExplanation: true }),
			},
			number: index + 1,
			label: questionTypes.find(({ type }) => type === draft.type)?.label,
		};
	});
	const [saving, setSaving] = useState(false);
	const [uploading, setUploading] = useState(false);
	const [error, setError] = useState("");
	const { question } = row;
	const patch = (fields) => setRow((current) => ({ ...current, question: { ...current.question, ...fields } }));

	async function save(event) {
		event.preventDefault();
		if (saving || uploading) return;
		setError("");
		let payload;
		if (essay) {
			payload = {
				essayIndex: index,
				essayQuestion: { ...question, steps: question.steps.map((step) => ({ ...step, points: Number(step.points) })) },
			};
		} else if (mode === "solution") {
			const { showExplanation, explanation, explanationImageUrl } = question;
			if (showExplanation && !explanation.trim() && !explanationImageUrl) {
				setError("Hãy nhập lời giải hoặc thêm ảnh lời giải.");
				return;
			}
			payload = { questionId: item._id, solution: { showExplanation, explanation, explanationImageUrl } };
		} else {
			const issue = bankError({ ...row, question: { ...question, showExplanation: false } });
			if (issue) {
				setError(`Câu ${index + 1} ${issue}.`);
				return;
			}
			payload = { questionId: item._id, question: questionPayload(row) };
		}
		setSaving(true);
		try {
			const { data } = await axiosClient.patch(`/exams/${examId}/content`, { ...payload, updatedAt });
			onSaved(data);
			if (data.regradedCount > 0) {
				toast.success(`Đã lưu câu hỏi, chấm lại ${data.regradedCount} bài và xét lại Elo.`);
			} else {
				toast.success(mode === "solution" ? "Đã lưu lời giải." : "Đã lưu câu hỏi.");
			}
		} catch (requestError) {
			setError(getErrorMessage(requestError, "Chưa lưu được thay đổi."));
		} finally {
			setSaving(false);
		}
	}

	return (
		<form ref={form} tabIndex={-1} className="tm-no-print tm-sheet tm-stack" onSubmit={save}>
			<h3 className="tm-heading">
				{mode === "solution" ? "Sửa lời giải" : "Sửa đề bài"} · {essay ? "Câu tự luận" : "Câu"} {index + 1}
			</h3>
			<fieldset disabled={saving} className="tm-stack" style={{ minWidth: 0, border: 0, padding: 0, margin: 0 }}>
				{essay ? (
					mode === "question" ? (
						<>
							<MathEditor id="inline-essay-prompt" label="Đề bài" value={question.content} required={false}
								maxLength={20000} onChange={(content) => patch({ content })} />
							<VSATImageField label="Ảnh đề bài" uploadUrl={uploadUrl} value={question.image}
								onUploadingChange={setUploading} onChange={(image) => patch({ image })} />
						</>
					) : (
						<>
							{question.steps.map((step, stepIndex) => {
								const changeStep = (fields) => patch({
									steps: question.steps.map((item, i) => i === stepIndex ? { ...item, ...fields } : item),
								});
								return (
									<div key={stepIndex} className="tm-stack">
										<MathEditor id={`inline-essay-step-${stepIndex}`} label={`Lời giải bước ${stepIndex + 1}`}
											maxLength={20000} value={step.text} onChange={(text) => changeStep({ text })} />
										<div className="tm-actions">
											<label className="tm-field">
												<span className="tm-label">Điểm bước {stepIndex + 1}</span>
												<input className="tm-input" type="number" min="0.01" max="100" step="0.01" required
													value={step.points} onChange={(event) => changeStep({ points: event.target.value })} />
											</label>
											{question.steps.length > 1 && <button type="button" className="tm-action" onClick={() =>
												patch({ steps: question.steps.filter((_, i) => i !== stepIndex) })}>Xóa bước</button>}
										</div>
									</div>
								);
							})}
							<div className="tm-actions">
								<button type="button" className="tm-btn tm-btn--ghost" disabled={question.steps.length >= 30}
									onClick={() => patch({ steps: [...question.steps, { text: "", points: "" }] })}>+ Thêm bước</button>
							</div>
						</>
					)
				) : mode === "solution" ? (
					<SolutionFields id="inline-solution" question={question} onChange={patch} uploadUrl={uploadUrl}
						onUploadingChange={setUploading} />
				) : (
					<VSATQuestionEditor row={row} patch={patch} bankMode inline onUploadingChange={setUploading} />
				)}
			</fieldset>
			{error && <p role="alert">{error}</p>}
			{!essay && mode === "question" && <p className="tm-meta">
				Khi đổi đáp án, hệ thống sẽ chấm lại bài đã nộp và xét lại Elo.
			</p>}
			<div className="tm-actions">
				<button type="button" className="tm-btn tm-btn--ghost" disabled={uploading || saving} onClick={onClose}>Hủy</button>
				<button type="submit" className="tm-btn tm-btn--primary" disabled={uploading || saving}>
					{saving ? "Đang lưu…" : uploading ? "Đang tải ảnh…" : "Lưu thay đổi"}
				</button>
			</div>
		</form>
	);
}
