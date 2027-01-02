import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { formatDate, formatDuration, EXAM_HISTORY_ROLES } from "../../constants";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import LoadingState from "../../components/LoadingState";
import MathText from "../../components/MathText";
import ResultOverview from "../../components/ResultOverview";
import ResultReviewActions from "../../components/ResultReviewActions";
import VSATQuestion, { ExamImage } from "./VSATQuestion";
import { getParts } from "./vsatSections";
import { reviewRows } from "./vsatProgress";
import { vsatTopicLocation } from "./vsatTopicLocation";
import "./vsatRoom.css";
import "./vsatResult.css";

const labels = { right: "Đúng", wrong: "Sai", blank: "Bỏ trống" };
const formatScore = (n) => Number(n.toFixed(2)).toLocaleString("vi-VN");
const Verdict = ({ status }) => <span className={`tm-verdict tm-verdict--${status}`}>{labels[status]}</span>;

function answerText(value, type) {
	if (value == null || !String(value).trim()) return "—";
	if (type === "trueFalse") return value ? "Đúng" : "Sai";
	return Array.isArray(value) ? value.join(" hoặc ") : value;
}

function Comparison({ row, showKey }) {
	const { type, value, key, status } = row;
	const multi = type === "trueFalse" || type === "matching";
	const lines = multi ? key.map((answer, i) => {
		const selected = value?.[i];
		return {
			label: type === "trueFalse" ? "abcd"[i] + ")" : String(i + 1),
			selected, answer,
			status: selected == null || selected === "" ? "blank" : selected === answer ? "right" : "wrong",
		};
	}) : [{ label: "", selected: value, answer: key, status }];

	return (
		<div className="vsat-compare">
			<div><span>{multi && "Ý"}</span><span>Bạn chọn</span><span>{showKey && "Đáp án đúng"}</span><span>Kết quả</span></div>
			{lines.map((line) => (
				<div key={line.label}>
					<b>{line.label}</b><span>{answerText(line.selected, type)}</span>
					<strong>{showKey && answerText(line.answer, type)}</strong>
					<Verdict status={line.status} />
				</div>
			))}
		</div>
	);
}

function Review({ result, management, historyPath, listPath, topicQuery }) {
	const [filter, setFilter] = useState(management ? "all" : null);
	const [showKey, setShowKey] = useState(management);
	const { user } = useAuth();
	const { exam, breakdown, rawScore, maxScore, totalQuestions, correctCount } = result;
	const parts = exam ? getParts(exam.sections) : [];
	const rows = reviewRows(parts, result);
	const visible = filter ? rows.filter((row) => filter === "all" || row.status !== "right") : [];

	const openReview = (mode) => {
		setFilter(mode);
		setShowKey(true);
	};

	return (
		<div className="tm-page tm-result-detail vsat-review">
			<ResultOverview title={exam?.title || result.title || "Đề thi V-SAT"} score={formatScore(rawScore)}
				reviewActions={exam && <ResultReviewActions mode={filter} onChange={openReview} />}
				scale={formatScore(maxScore)} metadata={<>
					<span className="tm-tag">V-SAT</span>
					{management && <span>{result.studentName}</span>}
					<span>Nộp ngày {formatDate(result.submittedAt)}</span>
					<span>Thời gian làm: {formatDuration(result.timeTaken)}</span>
				</>} actions={<div className="tm-result-toolbar">
					{exam && !management && <Link className="tm-btn tm-btn--primary" to={`/vsat/${exam._id}/take${topicQuery}`}>Làm lại đề</Link>}
					{exam && <button className="tm-btn tm-btn--ghost" type="button" aria-pressed={showKey}
						onClick={() => showKey ? setShowKey(false) : openReview(filter || "all")}>
						{showKey ? "Ẩn đáp án đúng" : "Hiện đáp án đúng"}
					</button>}
					<Link className="tm-btn tm-btn--ghost" to={management ? historyPath : listPath}>
						{management ? "Về lịch sử thi" : "Danh sách đề"}
					</Link>
					{!management && EXAM_HISTORY_ROLES.includes(user.role) && <Link className="tm-btn tm-btn--ghost" to="/my-results">Về lịch sử làm bài</Link>}
				</div>}
				stats={parts.length ? parts.map(({ type, label }) => {
					const part = breakdown[type];
					const correctField = type === "trueFalse" ? "correctStatements" : type === "matching" ? "correctPairs" : "correct";
					const totalField = type === "trueFalse" ? "totalStatements" : type === "matching" ? "totalPairs" : null;
					const correct = part.items.reduce((sum, item) => sum + Number(item[correctField]), 0);
					const total = totalField ? part.items.reduce((sum, item) => sum + item[totalField], 0) : part.items.length;
					return <div className="tm-tile" key={type}>
						<span className="tm-tile__label">{label}</span>
						<strong className="tm-tile__value">{correct}/{total} {totalField ? "ý" : "câu"} đúng</strong>
						<span className="tm-meta">{formatScore(part.score)}/{formatScore(part.maxScore)} điểm</span>
					</div>;
				}) : <div className="tm-tile">
					<span className="tm-tile__label">Số câu đúng hoàn toàn</span>
					<strong className="tm-tile__value">{correctCount}/{totalQuestions}</strong>
				</div>} />
			{!exam ? <p className="tm-sheet">Đề đã thay đổi sau khi bạn nộp bài. Lượt thi này chỉ còn thông tin điểm.</p> : <>
				{filter && (
				<section className="tm-sheet tm-result-review-bar">
					{visible.length ? <nav className="tm-result-wrong-links" aria-label="Đi đến câu hỏi">
						{visible.map(({ number, status }) => (
							<a key={number} href={`#result-q-${number}`}
								className={`tm-result-jump${status === "blank" ? " tm-result-jump--blank" : status === "right" ? " vsat-jump-right" : ""}`}>
								Câu {number}{status === "blank" && <Verdict status={status} />}
							</a>
						))}
					</nav> : <p className="tm-result-review-empty">Không có câu sai hoặc bỏ trống.</p>}
				</section>
				)}
				{visible.map((row) => (
					<section className="tm-sheet vsat-review-item" data-type={row.type} id={`result-q-${row.number}`} tabIndex={-1} key={row.number}>
						<VSATQuestion row={row} value={row.value} review={showKey} actions={<div className="vsat-review-question-actions">
							{row.type === "trueFalse" && row.status !== "blank"
								? <span className={`tm-verdict tm-verdict--${row.status === "wrong" && row.item.correctStatements > 0 ? "partial" : row.status}`}>
									{row.item.correctStatements}/{row.item.totalStatements} ý đúng
								</span>
								: <Verdict status={row.status} />}
							<strong>{formatScore(row.item.score)}/{formatScore(row.item.maxScore)} điểm</strong>
						</div>} />
						{(!management || showKey) && (row.question.explanation || row.question.explanationImageUrl) && (
							<details className="tm-solution-disclosure tm-result-solution">
								<summary>Hiện lời giải chi tiết</summary>
								<div className="tm-solution-disclosure__body">
									<MathText className="tm-solution-text">{row.question.explanation}</MathText>
									<ExamImage src={row.question.explanationImageUrl} alt={`Lời giải câu ${row.number}`} />
								</div>
							</details>
						)}
						<details className="tm-result-compare" open={management || undefined}>
							<summary>Đối chiếu câu {row.number}</summary>
							<Comparison row={row} showKey={showKey} />
						</details>
					</section>
				))}
			</>}
		</div>
	);
}

export default function VSATResult({ management = false }) {
	const { id } = useParams();
	const { search } = useLocation();
	const { listPath, topicQuery } = vsatTopicLocation(search);
	const historyParams = new URLSearchParams(search);
	const fromRecentHistory = historyParams.get("from") === "recent";
	historyParams.delete("from");
	const historyQuery = historyParams.toString();
	const historyPath = (fromRecentHistory ? "/admin/exam-history" : "/admin/vsat/history") +
		(historyQuery ? `?${historyQuery}` : "");
	const url = `/vsat/${management ? "manage/" : ""}results/${id}`;
	const [state, setState] = useState(null);
	useEffect(() => {
		let current = true;
		window.scrollTo(0, 0);
		axiosClient.get(url)
			.then(({ data }) => { if (current) setState({ url, data }); })
			.catch((error) => { if (current) setState({ url, error: getErrorMessage(error, "Chưa tải được kết quả V-SAT") }); });
		return () => { current = false; };
	}, [url]);
	if (state?.url !== url) return <LoadingState message="Đang tải kết quả V-SAT..." />;
	if (state.error) return <div className="tm-state"><p>{state.error}</p><Link to={management ? historyPath : listPath} className="tm-textlink">Quay lại danh sách</Link></div>;
	return <Review result={state.data} key={url} management={management} historyPath={historyPath} listPath={listPath} topicQuery={topicQuery} />;
}
