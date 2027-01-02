const scoreFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

export default function CompletedExamMark({ score, scale, scoreLabel = "Điểm cao nhất" }) {
	return (
		<div className="tm-exam-completed">
			<strong className="tm-exam-completed__stamp">Đã Làm</strong>
			{score != null && <div className="tm-exam-completed__score">
				<span>{scoreLabel}</span>
				<strong>{scoreFormat.format(score)}{scale != null && <small>/{scoreFormat.format(scale)}</small>}</strong>
			</div>}
		</div>
	);
}
