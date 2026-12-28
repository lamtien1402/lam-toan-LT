export default function VSATTopicGradeLabel({ grades }) {
	return grades?.length ? <span className="tm-tag vsat-topic-grade-label">Nội dung lớp {grades.join(", ")}</span> : null;
}
