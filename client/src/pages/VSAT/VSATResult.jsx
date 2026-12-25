import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { formatDuration, VSAT_ROLES } from "../../constants";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import LoadingState from "../../components/LoadingState";
import MathText from "../../components/MathText";
import VSATQuestion, { ExamImage } from "./VSATQuestion";
import { getParts } from "./vsatSections";
import { reviewRows } from "./vsatProgress";
import "./vsatRoom.css";
import "./vsatResult.css";

const labels = { all: "Tất cả", right: "Đúng", wrong: "Sai", blank: "Bỏ trống" };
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

function Review({ result, management, historyPath }) {
	const [filter, setFilter] = useState("all");
	const [showKey, setShowKey] = useState(management);
	const { user } = useAuth();
	const { exam, breakdown, rawScore, maxScore, totalQuestions, correctCount } = result;
	const parts = exam ? getParts(exam.sections) : [];
	const rows = reviewRows(parts, result);
	const visible = rows.filter((r) => filter === "all" || filter === r.status);
	const count = (key) => key === "all" ? rows.length : rows.filter((r) => r.status === key).length;
	return (
		<div className="tm-page vsat-review">
			<header className="tm-pagehead">
				<div>
					<span className="tower-kicker">KẾT QUẢ V-SAT</span>
					<h1 className="tm-title">{exam?.title || result.title || "Đề thi V-SAT"}</h1>
					{management && <strong>{result.studentName}</strong>}
					<p className="tm-meta">Nộp lúc {new Date(result.submittedAt).toLocaleString("vi-VN")} · {formatDuration(result.timeTaken)}</p>
				</div>
				<div className="vsat-review-actions">
					{management ? <Link className="tm-btn tm-btn--ghost" to={historyPath}>Về lịch sử thi</Link>
						: <Link className="tm-btn tm-btn--ghost" to="/vsat">Danh sách đề</Link>}
					{VSAT_ROLES.includes(user.role) && <Link className="tm-btn tm-btn--ghost" to="/my-results">Lịch sử điểm</Link>}
					{exam && !management && <Link className="tm-btn tm-btn--primary" to={`/vsat/${exam._id}/take`}>Làm lại đề</Link>}
				</div>
			</header>
			<section className="tm-tiles">
				<div className="tm-tile">
					<span className="tm-tile__label">Tổng điểm</span>
					<strong className="tm-tile__value">{formatScore(rawScore)} / {formatScore(maxScore)}</strong>
				</div>
				<div className="tm-tile">
					<span className="tm-tile__label">Số câu đúng hoàn toàn</span>
					<strong className="tm-tile__value">{correctCount} / {totalQuestions}</strong>
					{exam && <span className="tm-meta">Sai {count("wrong")} · Bỏ trống {count("blank")}</span>}
				</div>
			</section>
			{!exam ? <p className="tm-sheet">Đề đã thay đổi sau khi bạn nộp bài. Lượt thi này chỉ còn thông tin điểm.</p> : <>
				<div className="vsat-score-parts">
					{parts.map(({ type, roman, label }) => (
						<div key={type}><span>{roman}. {label}</span>
							<strong>{formatScore(breakdown[type].score)} / {formatScore(breakdown[type].maxScore)} điểm</strong>
						</div>
					))}
				</div>
				<details className="tm-sheet tm-stack tm-result-compare" open={management || undefined}>
					<summary>Bảng đối chiếu đáp án từng câu</summary>
					<div className="vsat-review-head">
						<button className="tm-textlink" type="button" aria-pressed={showKey} onClick={() => setShowKey(!showKey)}>
							{showKey ? "Ẩn đáp án đúng" : "Hiện đáp án đúng"}
						</button>
					</div>
					<div className="vsat-review-actions" aria-label="Lọc câu hỏi">
						{Object.entries(labels).map(([key, label]) => (
							<button type="button" key={key} aria-pressed={filter === key}
								className={`tm-btn tm-btn--${filter === key ? "primary" : "ghost"}`}
								onClick={() => setFilter(key)}>{label} ({count(key)})</button>
						))}
					</div>
					{visible.length ? <div className="vsat-review-grid">
						{visible.map(({ number, status, item }) => (
							<a key={number} href={`#vsat-review-${number}`}>
								<strong>Câu {number}</strong><Verdict status={status} />
								<small>{formatScore(item.score)}/{formatScore(item.maxScore)} đ</small>
							</a>
						))}
					</div> : <p>Không có câu nào trong nhóm này.</p>}
				</details>
				{visible.map((row) => (
					<section className="tm-sheet vsat-review-item" id={`vsat-review-${row.number}`} key={row.number}>
						<VSATQuestion row={row} value={row.value} review={showKey} actions={<div className="vsat-review-question-actions">
							<Verdict status={row.status} />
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
	const historyPath = "/admin/vsat/history" + search;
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
	if (state.error) return <div className="tm-state"><p>{state.error}</p><Link to={management ? historyPath : "/vsat"} className="tm-textlink">Quay lại danh sách</Link></div>;
	return <Review result={state.data} key={url} management={management} historyPath={historyPath} />;
}
