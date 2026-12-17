import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import LoadingState from "../../components/LoadingState";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";

const VSATList = () => {
	const [exams, setExams] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");

	useEffect(() => {
		axiosClient
			.get("/vsat")
			.then(({ data }) => setExams(Array.isArray(data) ? data : []))
			.catch((requestError) =>
				setError(
					getErrorMessage(requestError, "Chưa tải được danh sách đề VSAT"),
				),
			)
			.finally(() => setLoading(false));
	}, []);

	if (loading)
		return (
			<div className="tm-page">
				<LoadingState message="Đang tải đề thi VSAT..." />
			</div>
		);

	return (
		<div className="tm-page vsat-list-page">
			<section className="vsat-hero">
				<div className="vsat-hero__copy">
					<span className="tower-kicker">
						<span>✦</span> LUYỆN TẬP THEO CẤU TRÚC CHUẨN
					</span>
					<h1>Thi thử V-SAT</h1>
					<p>
						Làm đề Toán theo định dạng bốn phần, có đồng hồ đếm giờ và chấm điểm
						tự động theo thang 150.
					</p>
					<div className="vsat-hero__chips">
						<span>25 câu</span>
						<span>4 dạng câu hỏi</span>
						<span>90 phút</span>
						<span>150 điểm</span>
					</div>
				</div>
				<div className="vsat-hero__art" aria-hidden="true">
					<span>🍀</span>
					<i>✦</i>
					<b>150</b>
				</div>
			</section>
			<div className="vsat-structure-strip">
				<div>
					<span className="vsat-part-number">I</span>
					<strong>Đúng / Sai</strong>
					<small>9 câu · 54 điểm</small>
				</div>
				<div>
					<span className="vsat-part-number">II</span>
					<strong>Trắc nghiệm nhóm</strong>
					<small>6 câu · 36 điểm</small>
				</div>
				<div>
					<span className="vsat-part-number">III</span>
					<strong>Ghép hợp</strong>
					<small>5 câu · 30 điểm</small>
				</div>
				<div>
					<span className="vsat-part-number">IV</span>
					<strong>Trả lời ngắn</strong>
					<small>5 câu · 30 điểm</small>
				</div>
			</div>
			{error && (
				<div className="tower-error" role="alert">
					{error}
				</div>
			)}
			{exams.length ? (
				<div className="vsat-exam-grid">
					{exams.map((exam, index) => (
						<article className="vsat-exam-card" key={exam._id}>
							<div
								className={`vsat-exam-card__mark vsat-exam-card__mark--${index % 4}`}
							>
								<Icon name="exams" />
								<span>V-SAT · TOÁN</span>
							</div>
							<div className="vsat-exam-card__body">
								<div className="vsat-exam-card__meta">
									<span>ĐỀ LUYỆN TẬP</span>
									{exam.latestScore !== null && (
										<strong>Lần gần nhất {exam.latestScore}/150</strong>
									)}
								</div>
								<h2>{exam.title}</h2>
								<p>
									{exam.description ||
										"Luyện theo dạng đề V-SAT hiện hành, có đáp án và chấm điểm tự động."}
								</p>
								<div className="vsat-exam-card__stats">
									<span>
										<b>25</b> câu
									</span>
									<span>
										<b>90</b> phút
									</span>
									<span>
										<b>150</b> điểm
									</span>
								</div>
								<Link
									className="tm-btn tm-btn--primary"
									to={`/vsat/${exam._id}/take`}
								>
									{exam.latestScore === null ? "Bắt đầu làm đề" : "Làm lại đề"}
									<span aria-hidden="true">→</span>
								</Link>
							</div>
						</article>
					))}
				</div>
			) : (
				<div className="tower-empty">
					<span>📝</span>
					<h2>Chưa có đề VSAT đang mở</h2>
					<p>Quản trị viên sẽ thêm đề mới tại đây. Bạn có thể quay lại sau.</p>
				</div>
			)}
			<section className="vsat-hero"><div className="vsat-hero__copy"><span className="tower-kicker"><span>✦</span> LUYỆN TẬP THEO CẤU TRÚC V-SAT</span><h1>Thi thử V-SAT</h1><p>Làm đề Toán theo bốn dạng câu hỏi, có đồng hồ đếm giờ và chấm điểm theo cấu hình từng đề.</p><div className="vsat-hero__chips"><span>4 phần thi</span><span>Thời gian 90 phút</span><span>Tự động chấm điểm</span></div></div><div className="vsat-hero__art" aria-hidden="true"><span>V</span><i>✦</i><b>VSAT</b></div></section>
			<div className="vsat-structure-strip"><div><span className="vsat-part-number">I</span><strong>Đúng / Sai</strong><small>4 mệnh đề / câu</small></div><div><span className="vsat-part-number">II</span><strong>Trắc nghiệm nhóm</strong><small>Nhóm 2–5 câu</small></div><div><span className="vsat-part-number">III</span><strong>Ghép hợp</strong><small>4 ý / câu</small></div><div><span className="vsat-part-number">IV</span><strong>Trả lời ngắn</strong><small>Đáp án tự luận ngắn</small></div></div>
			{error && <div className="tower-error" role="alert">{error}</div>}
			{exams.length ? <div className="vsat-exam-grid">{exams.map((exam, index) => <article className="vsat-exam-card" key={exam._id}><div className={`vsat-exam-card__mark vsat-exam-card__mark--${index % 4}`}><Icon name="exams" /><span>V-SAT · TOÁN</span></div><div className="vsat-exam-card__body"><div className="vsat-exam-card__meta"><span>ĐỀ LUYỆN TẬP</span>{exam.latestScore !== null && <strong>Lần gần nhất {exam.latestScore}/{exam.maxScore ?? 150}</strong>}</div><h2>{exam.title}</h2><p>{exam.description || "Luyện theo dạng đề V-SAT hiện hành, có đáp án và chấm điểm tự động."}</p><div className="vsat-exam-card__stats"><span><b>{exam.questionCount ?? 25}</b> câu</span><span><b>{exam.durationMinutes}</b> phút</span><span><b>{exam.maxScore ?? 150}</b> điểm</span></div><Link className="tm-btn tm-btn--primary" to={`/vsat/${exam._id}/take`}>{exam.latestScore === null ? "Bắt đầu làm đề" : "Làm lại đề"}<span aria-hidden="true">→</span></Link></div></article>)}</div> : <div className="tower-empty"><span>📝</span><h2>Chưa có đề VSAT đang mở</h2><p>Quản trị viên sẽ thêm đề mới tại đây. Bạn có thể quay lại sau.</p></div>}
		</div>
	);
};

export default VSATList;