import MathEditor from "../../components/MathEditor";
import VSATImageField from "../../components/VSATImageField";
import EssayImport from "./EssayImport";

let nextId = 0;
const newStep = () => ({ key: ++nextId, text: "", points: "" });
export function loadEssayQuestions(questions) {
	if (!Array.isArray(questions)) return [];
	return questions.map((question) => ({
		...question,
		content: question?.content ?? "",
		image: question?.image ?? "",
		key: ++nextId,
		steps: Array.isArray(question?.steps) && question.steps.length
			? question.steps.map((step) => ({ ...step, key: ++nextId }))
			: [newStep()],
	}));
}

export default function EssayEditor({ questions, onChange, automaticMax }) {
	const patch = (key, fields) => onChange((previous) => previous.map((question) =>
		question.key === key ? { ...question, ...fields } : question,
	));
	const essayMax = questions.reduce((total, question) =>
		total + question.steps.reduce((sum, step) => sum + (Number(step.points) || 0), 0), 0);
	const pointsText = (points) => points.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

	return (
		<section className="tm-sheet tm-stack">
			<div className="tm-actions">
				<h2 className="tm-heading" style={{ margin: 0 }}>Tự luận</h2>
				<EssayImport remaining={Math.max(0, 30 - questions.length)} onImport={(imported) => {
					const rows = loadEssayQuestions(imported);
					onChange((previous) => [...previous, ...rows]);
				}} />
				<button type="button" className="tm-btn tm-btn--ghost" disabled={questions.length >= 30}
					onClick={() => {
						const question = { key: ++nextId, content: "", image: "", steps: [newStep()] };
						onChange((previous) => [...previous, question]);
					}}>+ Thêm câu tự luận</button>
			</div>
			{questions.length > 0 && <p className="tm-meta">
				Điểm tối đa của đề là {pointsText(automaticMax + essayMax)} điểm, gồm {pointsText(automaticMax)} điểm chấm tự động
				và {pointsText(essayMax)} điểm tự luận. Học sinh xem các bước giải sau khi nộp bài.
			</p>}
			{questions.map((question, index) => (
				<section key={question.key} className="tm-sheet tm-stack">
					<div className="tm-actions">
						<strong>Câu tự luận {index + 1}</strong>
						<button type="button" className="tm-action" onClick={() => onChange((previous) =>
							previous.filter((item) => item.key !== question.key))}>Xóa câu</button>
					</div>
					<MathEditor id={`essay-prompt-${question.key}`} label="Đề bài"
						value={question.content} onChange={(content) => patch(question.key, { content })}
						required={false} maxLength={20000} rows={3} />
					<VSATImageField label="Ảnh đề bài" value={question.image || ""}
						onChange={(image) => patch(question.key, { image })} uploadUrl="/exams/upload-solution-image" />
					{question.steps.map((step, stepIndex) => {
						const patchStep = (fields) => patch(question.key, {
							steps: question.steps.map((item) => item.key === step.key ? { ...item, ...fields } : item),
						});
						return (
							<div key={step.key} className="tm-stack">
								<MathEditor id={`essay-step-${step.key}`} label={`Lời giải bước ${stepIndex + 1}`}
									value={step.text} onChange={(text) => patchStep({ text })}
									maxLength={20000} rows={2} />
								<div className="tm-actions">
									<label className="tm-field">
										<span className="tm-label">Điểm bước {stepIndex + 1}</span>
										<input className="tm-input" type="number" min="0.01" max="100" step="0.01" required
											value={step.points} onChange={(event) => patchStep({ points: event.target.value })} />
									</label>
									{question.steps.length > 1 && <button type="button" className="tm-action"
										onClick={() => patch(question.key, { steps: question.steps.filter((item) => item.key !== step.key) })}>
										Xóa bước
									</button>}
								</div>
							</div>
						);
					})}
					<div className="tm-actions">
						<button type="button" className="tm-btn tm-btn--ghost" disabled={question.steps.length >= 30}
							onClick={() => patch(question.key, { steps: [...question.steps, newStep()] })}>+ Thêm bước giải</button>
					</div>
				</section>
			))}
		</section>
	);
}
