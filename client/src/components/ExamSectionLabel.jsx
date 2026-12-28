export default function ExamSectionLabel({ as: Tag = "div", type, part, title, count, compact = false }) {
	return (
		<Tag className={`tm-exam-section${compact ? " tm-exam-section--compact" : ""}`} data-type={type}>
			<span className="tm-exam-section__part">{part}</span>
			<span className="tm-exam-section__title">{title}</span>
			{count != null && <span className="tm-exam-section__count">{count} câu</span>}
		</Tag>
	);
}
