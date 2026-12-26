import { useState } from "react";
import MathText from "../../components/MathText";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";

const pointsText = (value) => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

export default function EssayReview({ resultId, essay, canGrade, onSaved }) {
	const [value, setValue] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");

	async function saveScore(event) {
		event.preventDefault();
		setSaving(true);
		setError("");
		try {
			const { data } = await axiosClient.post(`/results/${resultId}/essay-score`, {
				essayScore: Number(value.replace(",", ".")),
			});
			onSaved(data);
		} catch (requestError) {
			setError(getErrorMessage(requestError, "Chưa lưu được điểm tự luận."));
		} finally {
			setSaving(false);
		}
	}

	return (
		<section className="tm-sheet tm-stack">
			<h2 className="tm-heading">Tự chấm phần tự luận</h2>
			<p className="tm-meta">
				Điểm chấm tự động <strong>{pointsText(essay.automaticScore)}</strong>
				{" · "}Điểm tự luận <strong>{essay.score == null ? "Chưa tự chấm" : pointsText(essay.score)} / {pointsText(essay.maxScore)}</strong>
			</p>
			{essay.questions.map((question, index) => (
				<details key={index} className="tm-sheet" open={index === 0 || undefined}>
					<summary>Câu tự luận {index + 1} · {pointsText(question.steps.reduce((sum, step) => sum + step.points, 0))} điểm</summary>
					<div className="tm-solution-text"><MathText>{question.content}</MathText></div>
					{question.image && <img src={question.image} alt={`Hình câu tự luận ${index + 1}`} style={{ maxWidth: "100%" }} />}
					<ol className="tm-stack">
						{question.steps.map((step, stepIndex) => (
							<li key={stepIndex}>
								<strong>{pointsText(step.points)} điểm</strong>
								<div className="tm-solution-text"><MathText>{step.text}</MathText></div>
							</li>
						))}
					</ol>
				</details>
			))}
			{canGrade && essay.score == null && (
				<form className="tm-stack" onSubmit={saveScore}>
					<p className="tm-meta">Cộng điểm các bước bạn làm đúng, rồi nhập tổng điểm tự luận. Bạn chỉ lưu được một lần cho mỗi lượt thi.</p>
					<div className="tm-actions">
						<label className="tm-field">
							<span className="tm-label">Điểm tự luận của bạn</span>
							<input className="tm-input" type="number" inputMode="decimal" required min="0"
								max={essay.maxScore} step="0.01" value={value} onChange={(event) => setValue(event.target.value)} />
						</label>
						<button className="tm-btn tm-btn--primary" disabled={saving || !value.trim()}>
							{saving ? "Đang lưu…" : "Lưu điểm tự chấm"}
						</button>
					</div>
					{error && <p role="alert">{error}</p>}
				</form>
			)}
		</section>
	);
}
