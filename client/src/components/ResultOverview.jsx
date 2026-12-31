export default function ResultOverview({ title, metadata, stats, reviewActions, actions, score, scoreLabel = "ĐIỂM", scale }) {
	return (
		<header className="tm-sheet tm-result-overview">
			<div className="tm-result-overview__main">
				<div>
					<h1 className="tm-title">{title}</h1>
					<p className="tm-meta">{metadata}</p>
				</div>
				{stats && <div className="tm-result-stats">{stats}</div>}
				{reviewActions}
				{actions}
			</div>
			<div className={scale == null ? "tm-result-score" : "tm-result-score tm-result-score--scaled"}>
				<span className="tm-tile__label">{scoreLabel}</span>
				<strong className="tm-tile__value">{score}</strong>
				{scale != null && <small className="tm-meta">Tối đa {scale} điểm</small>}
			</div>
		</header>
	);
}
