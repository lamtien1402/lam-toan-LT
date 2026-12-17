import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import LoadingState from "../../components/LoadingState";
import MathText from "../../components/MathText";
import TowerPyramid from "../../components/TowerPyramid";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";

const LETTERS = ["A", "B", "C", "D"];

const TowerDetail = () => {
	const { id } = useParams();
	const [tower, setTower] = useState(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [floorIndex, setFloorIndex] = useState(0);
	const [answers, setAnswers] = useState({});
	const [submitting, setSubmitting] = useState(false);
	const [attemptResult, setAttemptResult] = useState(null);

	const loadTower = useCallback(async () => {
		const { data } = await axiosClient.get(`/towers/${id}`);
		setTower(data);
		setFloorIndex((current) => Math.min(data.passedFloors || 0, Math.max((data.floors?.length || 1) - 1, 0)));
	}, [id]);

	useEffect(() => {
		let active = true;
		axiosClient.get(`/towers/${id}`)
			.then(({ data }) => { if (active) { setTower(data); setFloorIndex(Math.min(data.passedFloors || 0, Math.max((data.floors?.length || 1) - 1, 0))); } })
			.catch((requestError) => { if (active) setError(getErrorMessage(requestError, "Chưa tải được tháp lộ trình")); })
			.finally(() => { if (active) setLoading(false); });
		return () => { active = false; };
	}, [id]);

	const floor = tower?.floors?.[floorIndex];
	const isPassed = Boolean(floor?.progress?.passed);
	const isUnlocked = Boolean(tower && floorIndex <= (tower.passedFloors || 0));
	const questions = floor?.quizMode === "pdf" ? (floor.answerKey || []) : (floor?.questions || []);
	const allAnswered = useMemo(() => questions.length > 0 && questions.every((question) => answers[String(question.number ?? question._id)]), [answers, questions]);

	const chooseFloor = (index) => {
		if (index > (tower?.passedFloors || 0)) return;
		setFloorIndex(index);
		setAnswers({});
		setAttemptResult(null);
	};

	const markTheoryPassed = async () => {
		try {
			setSubmitting(true);
			await axiosClient.post(`/towers/${id}/floors/${floorIndex}/pass`);
			await loadTower();
			toast.success("Đã mở khóa tầng tiếp theo!");
			setAnswers({});
			setAttemptResult(null);
			if (floorIndex + 1 < (tower?.floors?.length || 0)) setFloorIndex(floorIndex + 1);
		} catch (requestError) {
			toast.error(getErrorMessage(requestError, "Chưa thể hoàn thành tầng này"));
		} finally {
			setSubmitting(false);
		}
	};

	const submitQuiz = async (event) => {
		event.preventDefault();
		if (!allAnswered) return toast.info("Hãy chọn đáp án cho tất cả câu hỏi trước khi nộp.");
		const payload = floor.quizMode === "pdf"
			? questions.map((question) => ({ number: question.number, answer: answers[String(question.number)] }))
			: questions.map((question) => ({ questionId: question._id, answer: answers[String(question._id)] }));
		try {
			setSubmitting(true);
			const { data } = await axiosClient.post(`/towers/${id}/floors/${floorIndex}/submit`, { answers: payload });
			setAttemptResult(data);
			await loadTower();
			if (data.passed) {
				toast.success("Xuất sắc! Bạn đã vượt qua tầng này.");
				if (floorIndex + 1 < (tower?.floors?.length || 0)) {
					setFloorIndex(floorIndex + 1);
					setAnswers({});
					setAttemptResult(null);
				}
			}
			else toast.info("Chưa đạt mức điểm yêu cầu. Ôn lại rồi thử lại nhé!");
		} catch (requestError) {
			toast.error(getErrorMessage(requestError, "Chưa nộp được bài kiểm tra"));
		} finally {
			setSubmitting(false);
		}
	};

	if (loading) return <div className="tm-page"><LoadingState message="Đang dựng tháp lộ trình..." /></div>;
	if (error || !tower) return <div className="tm-page"><div className="tm-state" role="alert"><p>{error || "Không tìm thấy tháp lộ trình."}</p><Link className="tm-btn tm-btn--primary" to="/towers">Về danh sách tháp</Link></div></div>;

	return (
		<div className="tm-page tm-tower-detail">
			<Link to="/towers" className="tower-backlink"><span aria-hidden="true">←</span> Danh sách tháp</Link>
			<header className="tower-detail__hero">
				<div><span className="tower-kicker"><span>✦</span> {tower.groupType === "vsat" ? "THỬ THÁCH VSAT" : `LỘ TRÌNH KHỐI ${tower.grade}`}</span><h1>{tower.title}</h1><p>{tower.description}</p>
					<div className="tower-detail__summary"><span><strong>{tower.passedFloors || 0}</strong> / {tower.floors.length} tầng đã qua</span><div className="tower-detail__meter"><span style={{ width: `${tower.progressPercent || 0}%` }} /></div><strong>{tower.progressPercent || 0}%</strong></div>
				</div>
				<div className="tower-detail__emblem"><TowerPyramid floors={tower.floors.length} passed={tower.passedFloors || 0} accent="#f1b24e" large /><span>✦</span></div>
			</header>

			<div className="tower-climb-layout">
				<section className="tower-climb" aria-label="Các tầng trong tháp">
					<div className="tower-climb__top"><span>ĐỈNH CAO ĐANG CHỜ BẠN</span><span>{tower.floors.length} TẦNG</span></div>
					<div className="tower-climb__sky"><span className="tower-cloud tower-cloud--one" /><span className="tower-cloud tower-cloud--two" /><span className="tower-climb__summit">✦</span></div>
					<div className="tower-steps">
						{tower.floors.map((item, index) => index).reverse().map((index) => {
							const item = tower.floors[index];
							const unlocked = index <= (tower.passedFloors || 0);
							const passed = item.progress?.passed;
							const selected = floorIndex === index;
							const maxIndex = Math.max(tower.floors.length - 1, 1);
							const width = 58 + (index / maxIndex) * 42;
							return <button key={item._id || index} className={`tower-step${passed ? " is-passed" : ""}${selected ? " is-selected" : ""}${unlocked ? "" : " is-locked"}`} style={{ width: `${width}%`, "--step-index": index }} type="button" disabled={!unlocked} onClick={() => chooseFloor(index)}>
								<span className="tower-step__number">{passed ? "✓" : unlocked ? String(index + 1).padStart(2, "0") : "⌑"}</span><span className="tower-step__name"><strong>{item.title}</strong><small>{item.behavior === "theory" ? "Đọc lý thuyết" : "Bài kiểm tra"}</small></span><span className="tower-step__status">{passed ? "Hoàn thành" : unlocked ? "Bắt đầu" : "Đang khóa"}</span>
							</button>;
						})}
					</div>
					<div className="tower-climb__base"><span>✧</span> NỀN TẢNG VỮNG CHẮC <span>✧</span></div>
					<div className="tower-climb__legend"><span><i className="tower-legend-dot tower-legend-dot--done" /> Đã hoàn thành</span><span><i className="tower-legend-dot tower-legend-dot--current" /> Tầng tiếp theo</span><span><i className="tower-legend-dot tower-legend-dot--locked" /> Chưa mở khóa</span></div>
				</section>

				{floor ? <section className="tower-floor-panel" aria-live="polite">
					<div className="tower-floor-panel__header"><div><span className="tower-floor-panel__eyebrow">TẦNG {String(floorIndex + 1).padStart(2, "0")}</span><h2>{floor.title}</h2></div><span className={`tower-behavior tower-behavior--${floor.behavior}`}>{floor.behavior === "theory" ? "✎ Lý thuyết" : "◎ Trắc nghiệm"}</span></div>
					{floor.description && <p className="tower-floor-panel__description">{floor.description}</p>}
					{!isUnlocked && <div className="tower-lock-note">Hoàn thành tầng trước để mở khóa nội dung này.</div>}
					{floor.behavior === "theory" ? <>
						<div className="tower-pdf-frame"><iframe title={`Lý thuyết: ${floor.title}`} src={floor.theoryPdfUrl} loading="lazy" /></div>
						<div className="tower-selfpass"><div><strong>Đã xem xong tài liệu?</strong><span>Bạn có thể tự xác nhận để tiếp tục lên tầng.</span></div><button type="button" className="tm-btn tm-btn--primary" disabled={!isUnlocked || isPassed || submitting} onClick={markTheoryPassed}>{isPassed ? "✓ Đã hoàn thành" : submitting ? "Đang lưu..." : "Tự đánh dấu hoàn thành"}</button></div>
					</> : <>
						{floor.quizMode === "pdf" && <div className="tower-pdf-frame tower-pdf-frame--quiz"><iframe title={`Đề kiểm tra: ${floor.title}`} src={floor.quizPdfUrl} loading="lazy" /></div>}
						<form onSubmit={submitQuiz} className="tower-quiz-form">
							{questions.map((question, index) => {
								const answerId = String(question.number ?? question._id);
								return <fieldset key={answerId} className="tower-question" disabled={!isUnlocked || isPassed || submitting}><legend><span>{floor.quizMode === "pdf" ? `Câu ${question.number}` : `Câu ${index + 1}`}</span>{floor.quizMode !== "pdf" && <span><MathText>{question.content}</MathText></span>}</legend>
									<div className="tower-options">{LETTERS.map((letter) => {
										const option = question.options?.find((entry) => entry.label === letter);
										return <label key={letter} className={`tower-option${answers[answerId] === letter ? " is-chosen" : ""}`}><input type="radio" name={`question-${answerId}`} value={letter} checked={answers[answerId] === letter} onChange={() => setAnswers((current) => ({ ...current, [answerId]: letter }))} /><span className="tower-option__letter">{letter}</span><span><MathText>{option?.text || `Chọn ${letter}`}</MathText></span></label>;
									})}</div>
								</fieldset>;
							})}
							<div className="tower-quiz-footer"><div><strong>Điều kiện qua tầng: {floor.passingPercent}%</strong><span>{floor.questionCount || questions.length} câu hỏi · Có thể làm lại nếu chưa đạt</span></div><button type="submit" className="tm-btn tm-btn--primary" disabled={!isUnlocked || isPassed || submitting}>{submitting ? "Đang chấm bài..." : isPassed ? "✓ Đã qua tầng" : "Nộp bài kiểm tra"}</button></div>
							{attemptResult && <div className={`tower-result${attemptResult.passed ? " is-passed" : " is-failed"}`} role="status"><span className="tower-result__icon">{attemptResult.passed ? "✦" : "↻"}</span><div><strong>{attemptResult.passed ? "Tuyệt vời, bạn đã vượt qua!" : "Chưa đủ điểm để lên tầng"}</strong><span>Bạn đúng {attemptResult.correct}/{attemptResult.total} câu, đạt {attemptResult.score}%. Cần ít nhất {attemptResult.passingPercent}%.</span></div></div>}
						</form>
					</>}
				</section> : <div className="tower-floor-panel tower-state">Tháp này chưa có tầng nào. Hãy quay lại sau nhé.</div>}
			</div>
		</div>
	);
};

export default TowerDetail;
