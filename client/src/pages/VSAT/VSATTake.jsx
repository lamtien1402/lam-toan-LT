import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import LoadingState from "../../components/LoadingState";
import MathText from "../../components/MathText";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";

const newAnswers = () => ({ trueFalse: {}, mcq: {}, matching: {}, shortAnswer: {} });
const mcqLetters = ["A", "B", "C", "D"];

const formatTimer = (value) => {
	const seconds = Math.max(0, value || 0);
	return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
};

const ExamImage = ({ src, alt }) => src ? <img className="vsat-question-image" src={src} alt={alt || "Hình minh họa câu hỏi"} loading="lazy" /> : null;

const SolutionReview = ({ exam }) => {
	let number = 0;
	const questions = [
		...(exam.sections.trueFalse || []).map((question) => ({ question, section: "Phần I · Đúng / Sai", number: ++number })),
		...(exam.sections.mcqGroups || []).flatMap((group) => group.questions.map((question) => ({ question, section: "Phần II · Trắc nghiệm", number: ++number }))),
		...(exam.sections.matching || []).map((question) => ({ question, section: "Phần III · Ghép hợp", number: ++number })),
		...(exam.sections.shortAnswer || []).map((question) => ({ question, section: "Phần IV · Trả lời ngắn", number: ++number })),
	].filter(({ question }) => question.explanation || question.explanationImageUrl);
	if (!questions.length) return null;
	return (
		<section className="vsat-solution-review">
			<header><span>SAU KHI HOÀN THÀNH</span><h2>Lời giải chi tiết</h2><p>Mở từng câu để xem lời giải và hình minh họa.</p></header>
			<div>{questions.map(({ question, section, number: questionNumber }) => (
				<details className="vsat-solution-review__item" key={`${section}-${questionNumber}`}>
					<summary><span><small>{section}</small><strong>Câu {questionNumber}</strong></span><b className="vsat-solution-review__closed">Xem lời giải</b><b className="vsat-solution-review__open">Thu lời giải</b></summary>
					<div className="vsat-solution-review__body">{question.explanation && <MathText>{question.explanation}</MathText>}<ExamImage src={question.explanationImageUrl} alt={`Hình lời giải câu ${questionNumber}`} /></div>
				</details>
			))}</div>
		</section>
	);
};

const AnswerResult = ({ result }) => (
	<section className="vsat-result-card" role="status">
		<div className="vsat-result-card__score"><span>ĐIỂM THÔ</span><strong>{result.rawScore}<small>/{result.maxScore ?? 150}</small></strong><em>{Math.round((result.rawScore / (result.maxScore || 1)) * 100)}% tổng điểm</em></div>
		<div className="vsat-result-card__detail"><div><span className="vsat-part-number">I</span><span><strong>Đúng / Sai</strong><small>{result.breakdown.trueFalse.score}/{result.breakdown.trueFalse.maxScore} điểm</small></span></div><div><span className="vsat-part-number">II</span><span><strong>Trắc nghiệm nhóm</strong><small>{result.breakdown.mcq.score}/{result.breakdown.mcq.maxScore} điểm</small></span></div><div><span className="vsat-part-number">III</span><span><strong>Ghép hợp</strong><small>{result.breakdown.matching.score}/{result.breakdown.matching.maxScore} điểm</small></span></div><div><span className="vsat-part-number">IV</span><span><strong>Trả lời ngắn</strong><small>{result.breakdown.shortAnswer.score}/{result.breakdown.shortAnswer.maxScore} điểm</small></span></div></div>
	</section>
);

const VSATTake = () => {
	const { id } = useParams();
	const [data, setData] = useState(null);
	const [answers, setAnswers] = useState(newAnswers);
	const [loading, setLoading] = useState(true);
	const [starting, setStarting] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [secondsLeft, setSecondsLeft] = useState(null);
	const [saveState, setSaveState] = useState("saved");
	const [activeQuestion, setActiveQuestion] = useState(1);
	const hydratedRef = useRef(false);
	const submittingRef = useRef(false);
	const submitRef = useRef(null);

	useEffect(() => {
		let current = true;
		axiosClient.get(`/vsat/${id}/take`)
			.then(({ data: response }) => {
				if (!current) return;
				setData(response);
				if (response.activeAttempt?.answers) setAnswers({ ...newAnswers(), ...response.activeAttempt.answers });
				hydratedRef.current = true;
			})
			.catch((error) => { if (current) toast.error(getErrorMessage(error, "Chưa tải được đề thi VSAT")); })
			.finally(() => { if (current) setLoading(false); });
		return () => { current = false; };
	}, [id]);

	const submitExam = useCallback(async (automatic = false) => {
		if (!data?.activeAttempt || submittingRef.current) return;
		if (!automatic && !window.confirm("Bạn đã sẵn sàng nộp bài và xem kết quả chưa?")) return;
		submittingRef.current = true;
		setSubmitting(true);
		try {
			const { data: result } = await axiosClient.post(`/vsat/${id}/submit`, { answers });
			setData((current) => ({ ...current, exam: result.exam || current.exam, activeAttempt: null, latestResult: result }));
			setSaveState("saved");
			toast.success("Đã nộp bài thi VSAT.");
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa nộp được bài thi"));
		} finally {
			submittingRef.current = false;
			setSubmitting(false);
		}
	}, [answers, data?.activeAttempt, id]);

	useEffect(() => { submitRef.current = submitExam; }, [submitExam]);

	useEffect(() => {
		const attempt = data?.activeAttempt;
		if (!attempt) { setSecondsLeft(null); return undefined; }
		const deadline = new Date(attempt.startedAt).getTime() + data.exam.durationMinutes * 60_000;
		const update = () => {
			const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
			setSecondsLeft(remaining);
			if (remaining === 0) submitRef.current?.(true);
		};
		update();
		const timer = window.setInterval(update, 1000);
		return () => window.clearInterval(timer);
	}, [data?.activeAttempt, data?.exam.durationMinutes]);

	useEffect(() => {
		if (!data?.activeAttempt || !hydratedRef.current) return undefined;
		setSaveState("saving");
		const timer = window.setTimeout(async () => {
			try {
				await axiosClient.put(`/vsat/${id}/attempt`, { answers });
				setSaveState("saved");
			} catch (error) {
				if (error.response?.status !== 409) toast.error(getErrorMessage(error, "Chưa lưu được đáp án"));
				setSaveState("error");
			}
		}, 450);
		return () => window.clearTimeout(timer);
	}, [answers, data?.activeAttempt, id]);

	const startAttempt = async () => {
		try {
			setStarting(true);
			const { data: attempt } = await axiosClient.post(`/vsat/${id}/start`);
			setAnswers({ ...newAnswers(), ...attempt.answers });
			hydratedRef.current = true;
			setData((current) => ({ ...current, activeAttempt: attempt }));
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa bắt đầu được bài thi"));
		} finally {
			setStarting(false);
		}
	};

	const setTrueFalse = (questionIndex, statementIndex, value) => setAnswers((current) => {
		const values = [...(current.trueFalse[questionIndex] || Array(4).fill(null))];
		values[statementIndex] = value;
		return { ...current, trueFalse: { ...current.trueFalse, [questionIndex]: values } };
	});
	const setMCQ = (groupIndex, questionIndex, value) => setAnswers((current) => ({ ...current, mcq: { ...current.mcq, [groupIndex]: { ...(current.mcq[groupIndex] || {}), [questionIndex]: value } } }));
	const setMatch = (questionIndex, itemIndex, value) => setAnswers((current) => ({ ...current, matching: { ...current.matching, [questionIndex]: { ...(current.matching[questionIndex] || {}), [itemIndex]: value } } }));
	const setShort = (questionIndex, value) => setAnswers((current) => ({ ...current, shortAnswer: { ...current.shortAnswer, [questionIndex]: value } }));

	const jumpTo = (number) => {
		setActiveQuestion(number);
		document.getElementById(`vsat-q-${number}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
	};
	const isAnswered = (question) => {
		if (question.type === "trueFalse") return (answers.trueFalse[question.sectionIndex] || []).filter((answer) => answer !== null && answer !== undefined).length === 4;
		if (question.type === "mcq") return Boolean(answers.mcq[question.sectionIndex]?.[question.subIndex]);
		if (question.type === "matching") return Object.values(answers.matching[question.sectionIndex] || {}).filter(Boolean).length === 4;
		return Boolean(String(answers.shortAnswer[question.sectionIndex] || "").trim());
	};

	if (loading) return <div className="tm-page"><LoadingState message="Đang mở phòng thi VSAT..." /></div>;
	if (!data?.exam) return <div className="tm-page"><div className="tm-state"><p>Không tìm thấy đề VSAT.</p><Link to="/vsat" className="tm-btn tm-btn--primary">Về danh sách đề</Link></div></div>;

	const { exam, activeAttempt, latestResult } = data;
	const result = latestResult && !activeAttempt ? latestResult : null;
	const counts = {
		trueFalse: exam.sections.trueFalse.length,
		mcq: exam.sections.mcqGroups.reduce((total, group) => total + group.questions.length, 0),
		matching: exam.sections.matching.length,
		short: exam.sections.shortAnswer.length,
	};
	counts.total = counts.trueFalse + counts.mcq + counts.matching + counts.short;
	const questionNavigation = [];
	exam.sections.trueFalse.forEach((_, sectionIndex) => questionNavigation.push({ type: "trueFalse", sectionIndex }));
	exam.sections.mcqGroups.forEach((group, sectionIndex) => group.questions.forEach((_, subIndex) => questionNavigation.push({ type: "mcq", sectionIndex, subIndex })));
	exam.sections.matching.forEach((_, sectionIndex) => questionNavigation.push({ type: "matching", sectionIndex }));
	exam.sections.shortAnswer.forEach((_, sectionIndex) => questionNavigation.push({ type: "shortAnswer", sectionIndex }));
	questionNavigation.forEach((question, index) => { question.number = index + 1; });
	let mcqNumber = counts.trueFalse + 1;
	let matchingNumber = counts.trueFalse + counts.mcq + 1;
	let shortNumber = counts.trueFalse + counts.mcq + counts.matching + 1;

	return (
		<div className="tm-page vsat-take-page">
			{activeAttempt && <div className="vsat-exam-toolbar"><Link to="/vsat" className="vsat-exam-toolbar__back">← Đề thi</Link><div className="vsat-exam-toolbar__title"><span>V-SAT · TOÁN</span><strong>{exam.title}</strong></div><span className={`vsat-save-indicator is-${saveState}`}><i />{saveState === "saving" ? "Đang lưu" : saveState === "error" ? "Chưa đồng bộ" : "Đã lưu"}</span><div className={`vsat-timer${secondsLeft <= 300 ? " is-warning" : ""}`}><span>THỜI GIAN CÒN LẠI</span><strong>{formatTimer(secondsLeft)}</strong></div><button type="button" className="tm-btn tm-btn--primary" disabled={submitting} onClick={() => submitExam(false)}>{submitting ? "Đang nộp..." : "Nộp bài"}</button></div>}
			{activeAttempt ? (
				<div className="vsat-taking-layout">
					<aside className="vsat-question-nav"><strong>Điều hướng câu hỏi</strong><div>{questionNavigation.map((question) => { const number = question.number; const answered = isAnswered(question); return <button type="button" key={number} className={`${activeQuestion === number ? "is-active " : ""}${answered ? "is-done" : ""}`} onClick={() => jumpTo(number)}>{number}</button>; })}</div><div className="vsat-question-nav__legend"><span><i className="is-done" />Đã làm</span><span><i />Chưa làm</span></div></aside>
					<main className="vsat-paper">
						<header className="vsat-paper__intro"><span>ĐỀ THI THỬ V-SAT · MÔN TOÁN</span><h1>{exam.title}</h1><p>{exam.description || `Bài thi gồm 4 phần, ${counts.total} câu hỏi lớn. Tổng điểm tối đa ${exam.maxScore ?? 150}.`}</p></header>
						<section className="vsat-paper-section"><header><span>PHẦN I</span><h2>TRẮC NGHIỆM ĐÚNG / SAI</h2><small>{counts.trueFalse} câu · 4 mệnh đề mỗi câu</small></header>{exam.sections.trueFalse.map((question, index) => { const number = index + 1; const values = answers.trueFalse[index] || Array(4).fill(null); return <article id={`vsat-q-${number}`} className="vsat-live-question" key={index} onMouseEnter={() => setActiveQuestion(number)}><div className="vsat-live-question__title"><b>{number}</b><span>Đúng / Sai</span><small>Tối đa {question.points ?? 6} điểm</small></div><div className="vsat-live-question__prompt"><MathText>{question.prompt}</MathText><ExamImage src={question.imageUrl} /></div><div className="vsat-truefalse-table">{question.statements.map((statement, statementIndex) => <div className="vsat-truefalse-row" key={statementIndex}><span>{statementIndex + 1}.</span><div><MathText>{statement.content}</MathText></div>{[true, false].map((value) => <label className={values[statementIndex] === value ? "is-selected" : ""} key={String(value)}><input type="radio" name={`tf-${index}-${statementIndex}`} checked={values[statementIndex] === value} onChange={() => setTrueFalse(index, statementIndex, value)} /><span>{value ? "Đúng" : "Sai"}</span></label>)}</div>)}</div></article>; })}</section>

						<section className="vsat-paper-section"><header><span>PHẦN II</span><h2>TRẮC NGHIỆM NHIỀU LỰA CHỌN</h2><small>{counts.mcq} câu · mỗi câu chọn 1 đáp án</small></header>{exam.sections.mcqGroups.map((group, groupIndex) => <div className="vsat-live-group" key={groupIndex}><div className="vsat-live-group__passage"><span>NHÓM CÂU HỎI · ĐỌC DỮ KIỆN CHUNG</span><MathText>{group.passage}</MathText><ExamImage src={group.imageUrl} /></div>{group.questions.map((question, questionIndex) => { const number = mcqNumber++; return <article id={`vsat-q-${number}`} className="vsat-live-question" key={questionIndex} onMouseEnter={() => setActiveQuestion(number)}><div className="vsat-live-question__title"><b>{number}</b><span>Trắc nghiệm</span><small>{question.points ?? 6} điểm</small></div><div className="vsat-live-question__prompt"><MathText>{question.prompt}</MathText><ExamImage src={question.imageUrl} /></div><div className="vsat-mcq-options">{question.options.map((option) => <label className={answers.mcq[groupIndex]?.[questionIndex] === option.label ? "is-selected" : ""} key={option.label}><input type="radio" name={`mcq-${groupIndex}-${questionIndex}`} checked={answers.mcq[groupIndex]?.[questionIndex] === option.label} onChange={() => setMCQ(groupIndex, questionIndex, option.label)} /><b>{option.label}</b><span><MathText>{option.text}</MathText></span></label>)}</div></article>; })}</div>)}</section>

						<section className="vsat-paper-section"><header><span>PHẦN III</span><h2>GHÉP HỢP</h2><small>{counts.matching} câu · 4 cặp mỗi câu</small></header>{exam.sections.matching.map((question, index) => { const number = matchingNumber++; return <article id={`vsat-q-${number}`} className="vsat-live-question" key={index} onMouseEnter={() => setActiveQuestion(number)}><div className="vsat-live-question__title"><b>{number}</b><span>Ghép hợp</span><small>{question.points ?? 6} điểm</small></div><div className="vsat-live-question__prompt"><MathText>{question.prompt}</MathText><ExamImage src={question.imageUrl} /></div><div className="vsat-match-table"><div className="vsat-match-table__head"><strong>Cột 1</strong><strong>Cột 2</strong></div><div className="vsat-match-table__options">{question.rightOptions.map((option) => <div key={option.label}><b>{option.label})</b><MathText>{option.text}</MathText></div>)}</div>{question.leftItems.map((item, itemIndex) => <div className="vsat-match-live-row" key={itemIndex}><span>{itemIndex + 1}.</span><div><MathText>{item.content}</MathText></div><select aria-label={`Câu ${number}, ý ${itemIndex + 1}`} value={answers.matching[index]?.[itemIndex] || ""} onChange={(event) => setMatch(index, itemIndex, event.target.value || null)}><option value="">—</option>{question.rightOptions.map((option) => <option key={option.label} value={option.label}>{option.label}</option>)}</select></div>)}</div></article>; })}</section>

						<section className="vsat-paper-section"><header><span>PHẦN IV</span><h2>TRẢ LỜI NGẮN</h2><small>{counts.short} câu · điểm theo từng câu</small></header>{exam.sections.shortAnswer.map((question, index) => { const number = shortNumber++; return <article id={`vsat-q-${number}`} className="vsat-live-question" key={index} onMouseEnter={() => setActiveQuestion(number)}><div className="vsat-live-question__title"><b>{number}</b><span>Trả lời ngắn</span><small>{question.points ?? 6} điểm</small></div><div className="vsat-live-question__prompt"><MathText>{question.prompt}</MathText><ExamImage src={question.imageUrl} /></div><div className="vsat-short-answer"><span>Nhập đáp số (chấp nhận số thập phân, phân số, số âm)</span><input type="text" inputMode="decimal" value={answers.shortAnswer[index] || ""} onChange={(event) => setShort(index, event.target.value)} placeholder="Ví dụ: 3, 1/3 hoặc -2.5" /></div></article>; })}</section>
						<footer className="vsat-paper__footer"><span>{saveState === "saved" ? "Đáp án được tự động lưu trong quá trình làm bài." : saveState === "saving" ? "Đang lưu đáp án..." : "Chưa đồng bộ được đáp án gần nhất."}</span><button type="button" className="tm-btn tm-btn--primary" disabled={submitting} onClick={() => submitExam(false)}>{submitting ? "Đang nộp bài..." : "Nộp bài và xem điểm"}</button></footer>
					</main>
				</div>
			) : (
				<div className="vsat-exam-entry"><div className="vsat-exam-entry__icon">V</div><span className="tower-kicker"><span>✦</span> ĐỀ THI THỬ · MÔN TOÁN</span><h1>{exam.title}</h1><p>{exam.description || "Bài thi theo cấu trúc V-SAT hiện hành."}</p>{result ? <><AnswerResult result={result} /><SolutionReview exam={exam} /></> : <div className="vsat-exam-rules"><div><strong>{counts.total} câu hỏi</strong><span>4 phần thi</span></div><div><strong>{exam.durationMinutes} phút</strong><span>Thời gian làm bài</span></div><div><strong>{exam.maxScore ?? 150} điểm</strong><span>Điểm tối đa</span></div></div>}<ul className="vsat-exam-entry__notes"><li>Đề gồm Đúng/Sai, trắc nghiệm theo nhóm, Ghép hợp và Trả lời ngắn.</li><li>Đáp án được lưu tự động; đồng hồ tiếp tục chạy nếu tải lại trang.</li><li>Nộp bài để xem điểm theo từng phần. Bài thi được chấm tự động theo điểm từng câu do admin thiết lập.</li></ul><button type="button" className="tm-btn tm-btn--primary" disabled={starting} onClick={startAttempt}>{starting ? "Đang mở đề..." : result ? "Làm lại đề" : "Bắt đầu làm bài"}<span aria-hidden="true">→</span></button><Link to="/vsat" className="vsat-exam-entry__back">← Danh sách đề</Link></div>
			)}
		</div>
	);
};

export default VSATTake;
