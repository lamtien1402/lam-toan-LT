import { useEffect, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ADMIN_ROLES, EXAM_HISTORY_ROLES, LEARNER_ROLES, VSAT_ROLES } from "../../constants";
import { getParts } from "./vsatSections";
import { topicCompletionPercent } from "./vsatProgress";
import LoadingState from "../../components/LoadingState";
import CardWaterDrops from "../../components/CardWaterDrops";
import DetailedSolutionBadge from "../../components/DetailedSolutionBadge";
import CompletedExamMark from "../../components/CompletedExamMark";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import VSATTopicGradeLabel from "./VSATTopicGradeLabel";
import "./vsatTopics.css";

function TopicProgress({ completed, total }) {
	const fraction = total ? completed / total : 0;
	const percent = topicCompletionPercent(completed, total);

	return (
		<div className="vsat-topic-progress" data-complete={percent === 100}>
			<div className="vsat-topic-clover" aria-hidden="true">
				{[0, 1, 3, 2].map((leaf) => (
					<span className="vsat-topic-clover__leaf" key={leaf}
						style={{ "--leaf-fill": `${Math.max(0, Math.min(1, fraction * 4 - leaf)) * 100}%` }} />
				))}
			</div>
			<div className="vsat-topic-progress__text">
				<strong>{percent}%</strong>
				<span>{percent === 100 ? "Đã hoàn thành" : completed ? "Hoàn thành" : "Chưa làm"}</span>
			</div>
		</div>
	);
}

export default function VSATList() {
	const { topicId } = useParams();
	return <TopicList key={topicId ?? "topics"} topicId={topicId} />;
}

function TopicList({ topicId }) {
	const { user } = useAuth();
	const isAnonymous = !user;
	const isGuest = user?.role === "guest";
	const modesLocked = isAnonymous || isGuest;
	const ModeCard = modesLocked ? "div" : Link;
	const modeCardProps = (variant, to) => ({
		className: `vsat-mode-card vsat-mode-card--${variant}`,
		...(modesLocked ? {} : { to }),
	});
	const registrationAction = (
		<div className="vsat-mode-card__cta">
			<Link className="tm-btn tm-btn--primary vsat-mode-card__registration" to="/enrollment">
				Xem thông tin đăng ký học
			</Link>
		</div>
	);
	const isAdmin = ADMIN_ROLES.includes(user?.role);
	const canTake = VSAT_ROLES.includes(user?.role);
	const canFilter = LEARNER_ROLES.includes(user?.role);
	const [params, setParams] = useSearchParams();
	const viewTopics = !topicId && params.get("view") === "topics";
	const underHalf = canFilter && params.get("progress") === "under-50";
	const [data, setData] = useState(null);
	const [loading, setLoading] = useState(() => Boolean(topicId || viewTopics));
	const [error, setError] = useState("");
	const [retryCount, setRetryCount] = useState(0);
	const [onlyUnattempted, setOnlyUnattempted] = useState(false);

	useEffect(() => {
		if (modesLocked || (!topicId && !viewTopics)) {
			setData(null);
			setError("");
			setLoading(false);
			return undefined;
		}
		setLoading(true);
		setError("");
		const request = new AbortController();
		axiosClient
			.get(topicId ? `/vsat/topics/${encodeURIComponent(topicId)}` : "/vsat/topics", {
				signal: request.signal,
				timeout: 15000,
			})
			.then(({ data }) => {
				if (request.signal.aborted) return;
				const list = topicId ? data?.exams : data;
				if (Array.isArray(list)) setData(data);
				else setError("Máy chủ chưa trả về danh sách V-SAT hợp lệ.");
			})
			.catch((requestError) => {
				if (!request.signal.aborted) {
					setError(getErrorMessage(requestError, "Chưa kết nối được máy chủ để tải danh sách V-SAT."));
				}
			})
			.finally(() => { if (!request.signal.aborted) setLoading(false); });
		return () => request.abort();
	}, [modesLocked, topicId, retryCount, viewTopics]);

	const retry = () => {
		setError("");
		setLoading(true);
		setRetryCount((count) => count + 1);
	};

	const topics = !topicId && Array.isArray(data) ? data.filter(({ _id }) => _id !== "general") : [];
	const exams = data?.exams ?? [];
	const visibleExams = canTake && onlyUnattempted ? exams.filter((exam) => !exam.latestAttemptId) : exams;
	const visibleTopics = topics.filter(({ examCount, completedCount = 0 }) =>
		!underHalf || (examCount > 0 && completedCount * 2 < examCount),
	);

	const filterByProgress = (enabled) => {
		const next = new URLSearchParams(params);
		if (enabled) next.set("progress", "under-50");
		else next.delete("progress");
		setParams(next, { preventScrollReset: true });
	};

	if (modesLocked && (topicId || viewTopics)) return <Navigate to="/vsat" replace />;

	if (!topicId && !viewTopics && !error) return (
		<div className="tm-page tm-exam-room vsat-mode-picker">
			<div className="vsat-mode-picker__glow" aria-hidden="true" />
			<header className="vsat-mode-picker__intro">
				<span className="vsat-mode-picker__eyebrow">PHÒNG THI THỬ V-SAT</span>
				<h1 className="tm-title">Hôm nay bạn muốn luyện theo cách nào?</h1>
				{isAnonymous ? <>
					<p>Phải đăng ký và được cấp quyền VSAT để chọn chế độ.</p>
					<Link className="tm-textlink" to="/register" state={{ from: "/vsat" }}>Đăng ký miễn phí</Link>
				</> : <p>{isGuest ? "Học sinh vãng lai chỉ có thể xem phòng VSAT." : "Chọn một phòng để bắt đầu hành trình ôn luyện."}</p>}
			</header>
			<div className="vsat-mode-picker__cards">
				<ModeCard {...modeCardProps("topics", "/vsat?view=topics")}>
					<CardWaterDrops />
					<span className="vsat-mode-card__icon" aria-hidden="true">🍀</span>
					<span className="vsat-mode-card__kicker">ÔN THEO TỪNG PHẦN</span>
					<h2>Rèn luyện theo chủ đề</h2>
					<p>Chọn chủ đề muốn củng cố, làm từng đề và theo dõi tiến độ hoàn thành.</p>
					{modesLocked ? registrationAction : <strong className="vsat-mode-card__cta">Chọn chủ đề <span aria-hidden="true">→</span></strong>}
				</ModeCard>
				<ModeCard {...modeCardProps("general", "/vsat/topics/general")}>
					<CardWaterDrops />
					<span className="vsat-mode-card__icon" aria-hidden="true">🍀</span>
					<span className="vsat-mode-card__kicker">THỬ SỨC TOÀN DIỆN</span>
					<h2>Làm đề thi thử tổng hợp</h2>
					<p>Vào phòng đề tổng hợp để luyện tập theo cấu trúc bài thi V-SAT.</p>
					{modesLocked ? registrationAction : <strong className="vsat-mode-card__cta">Vào phòng thi <span aria-hidden="true">→</span></strong>}
				</ModeCard>
			</div>
		</div>
	);

	if (loading || (viewTopics && !data && !error))
		return (
			<div className="tm-page">
				<LoadingState message={topicId ? "Đang tải đề thi V-SAT..." : "Đang tải chủ đề V-SAT..."} />
			</div>
		);

	return (
		<div className="tm-page tm-exam-room">
			<header className="tm-pagehead">
				<div>
					{(topicId || viewTopics) && <Link className="tm-textlink" to="/vsat">← Chọn chế độ thi thử V-SAT</Link>}
					<h1 className="tm-title">{topicId ? data?.title || "Chủ đề V-SAT" : "Phòng thi thử V-SAT"}</h1>
					{topicId && <VSATTopicGradeLabel grades={data?.grades} />}
				</div>
				<div className="tm-actions">
					{topicId && canTake && exams.length > 0 && (
						<button type="button" className="tm-exam-filter tm-exam-filter--unattempted" aria-pressed={onlyUnattempted}
							onClick={() => setOnlyUnattempted((value) => !value)}>
							Các đề chưa làm
						</button>
					)}
					{EXAM_HISTORY_ROLES.includes(user?.role) && (
						<Link to="/vsat/my-progress" className="tm-btn tm-btn--primary">Tiến độ của tôi</Link>
					)}
					{topicId && topicId !== "general" && (
						<Link to="/vsat/topics/general" className="tm-btn vsat-general-link">
							Đề thi thử tổng hợp <span aria-hidden="true">→</span>
						</Link>
					)}
					{isAdmin && <>
						<Link to="/admin/vsat/topics" className="tm-btn tm-btn--ghost">Quản lý chủ đề</Link>
						<Link to={topicId && data && !error
							? `/admin/vsat?new=1&topic=${encodeURIComponent(topicId)}`
							: "/admin/vsat?new=1"} className="tm-btn tm-btn--primary">
							{topicId && data && !error ? "+ Tạo đề trong phòng này" : "+ Tạo đề V-SAT"}
						</Link>
					</>}
				</div>
			</header>
			{error ? <div className="tm-state">
				<p role="alert">{error}</p>
				<button type="button" className="tm-btn tm-btn--primary" onClick={retry}>Thử lại</button>
			</div> : !topicId && viewTopics ? (
				<section className="tm-stack vsat-topics">
					<div className="tm-pagehead">
						<div className="tm-actions">
							<h2 className="tm-heading">Rèn luyện theo chủ đề</h2>
							{canFilter && topics.length > 0 && <div className="tm-actions" role="group" aria-label="Lọc theo tiến độ">
								<button type="button" className={`tm-btn tm-btn--${underHalf ? "ghost" : "primary"}`}
									aria-pressed={!underHalf} onClick={() => filterByProgress(false)}>Tất cả</button>
								<button type="button" className={`tm-btn tm-btn--${underHalf ? "primary" : "ghost"}`}
									aria-pressed={underHalf} onClick={() => filterByProgress(true)}>Hoàn thành dưới 50%</button>
							</div>}
						</div>
						<Link to="/vsat/topics/general" className="tm-btn vsat-general-link">
							Đề thi thử tổng hợp <span aria-hidden="true">→</span>
						</Link>
					</div>
					{visibleTopics.length ? <ul className="vsat-topic-grid">
						{visibleTopics.map(({ _id, title, grades, examCount, completedCount = 0 }) => (
							<li key={_id}>
								<Link className="vsat-topic-card" data-unstarted={completedCount === 0} to={`/vsat/topics/${_id}`}>
									<h3 className="vsat-topic-card__title">{title}</h3>
									<VSATTopicGradeLabel grades={grades} />
									<div className="vsat-topic-art">
										<span aria-hidden="true">π</span>
										<TopicProgress completed={completedCount} total={examCount} />
										<span aria-hidden="true">∫</span>
									</div>
									<div className="vsat-topic-card__body">
										<div>
									<span className="vsat-topic-card__counts">
										<strong>{examCount} đề</strong>
										<small>Đã nộp {completedCount}/{examCount}</small>
									</span>
											<strong>Vào phòng <span aria-hidden="true">→</span></strong>
										</div>
									</div>
								</Link>
							</li>
						))}
					</ul> : <p className="tm-state" role="status">
						{underHalf && topics.length ? "Không có chủ đề nào hoàn thành dưới 50%." : "Chưa có phòng luyện tập V-SAT."}
					</p>}
				</section>
			) : visibleExams.length ? (
				<ul className="tm-exam-grid">
					{visibleExams.map((exam) => {
						const topicQuery = `?topic=${encodeURIComponent(topicId)}`;
						const featured = exam._id === exams[0]._id;
						const parts = exam.sections ? getParts(exam.sections) : [];
						return (
							<li key={exam._id} data-exam-status="open"
								className={`tm-exam-card${canTake ? (exam.latestAttemptId ? " tm-exam-card--completed" : " tm-exam-card--unattempted") : ""}`}>
								<h2 className="tm-exam-card__title"><span className="tm-exam-card__clover" aria-hidden="true">🍀</span>{exam.title}</h2>
								<div className="tm-exam-card__info">
									{exam.hasDetailedSolutions && <DetailedSolutionBadge />}
									<div className="tm-meta tm-exam-card__meta">
										{featured && <strong className="tm-exam-card__status">Đề mới nhất</strong>}
										<span>{exam.questionCount} câu</span>
										<span>{exam.durationMinutes} phút</span>
										<span>{exam.maxScore} điểm</span>
									</div>
									{exam.description && <p className="tm-exam-card__description">{exam.description}</p>}
									<div className="tm-meta tm-exam-card__meta">
										{parts.map((part) => <span className="tm-tag" key={part.type}>{part.label} · {part.rows.length}</span>)}
									</div>
									{canTake && exam.latestAttemptId && (
										<CompletedExamMark score={exam.bestScore} scale={exam.bestScoreScale} />
									)}
								</div>
								<div className="tm-exam-card__actions">
									{canTake && exam.latestAttemptId && (
										<Link className="tm-btn tm-exam-card__history-link" to={`/vsat/results/${exam.latestAttemptId}${topicQuery}`}>Xem bài lần trước</Link>
									)}
									{isAdmin ? (
										<Link className="tm-btn tm-btn--ghost" to={`/admin/vsat/history?exam=${exam._id}`}>Bảng điểm</Link>
									) : canTake ? (
										<Link className={`tm-btn tm-exam-card__${exam.latestAttemptId ? "retry" : "start"}`} to={`/vsat/${exam._id}/take${topicQuery}`}>
											{exam.latestAttemptId ? "Làm bài thi lại" : "Vào Thi Ngay"}
										</Link>
									) : <small>Bạn cần được cấp quyền V-SAT để làm bài.</small>}
								</div>
							</li>
						);
					})}
				</ul>
			) : exams.length > 0 ? (
				<p className="tm-state" role="status">Bạn đã nộp bài cho tất cả đề đang mở trong mục này.</p>
			) : (
				<div className="tower-empty">
					<h2>{topicId === "general" ? "Chưa có đề tổng hợp đang mở" : "Chủ đề này chưa có đề đang mở"}</h2>
					<Link className="tm-textlink" to="/vsat">Chọn chủ đề khác</Link>
				</div>
			)}
		</div>
	);
}
