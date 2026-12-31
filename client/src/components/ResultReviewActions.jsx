export default function ResultReviewActions({ mode, onChange, disabled = false, pending = false }) {
	return (
		<div className="tm-result-review-actions">
			<button type="button" className={`tm-btn tm-btn--${mode === "all" ? "ghost" : "primary"}`}
				aria-pressed={mode === "wrong"} disabled={disabled || pending} onClick={() => onChange("wrong")}>
				{pending ? "Đang chốt Elo..." : "XEM CÁC CÂU SAI"}
			</button>
			<button type="button" className={`tm-btn tm-btn--${mode === "all" ? "primary" : "ghost"}`}
				aria-pressed={mode === "all"} disabled={disabled || pending} onClick={() => onChange("all")}>
				XEM TẤT CẢ
			</button>
		</div>
	);
}
