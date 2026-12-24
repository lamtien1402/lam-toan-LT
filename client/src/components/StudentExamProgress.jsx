import { useEffect, useRef, useState } from "react";
import axiosClient from "../services/axiosClient";
import { getErrorMessage } from "../services/apiError";
import LoadingState from "./LoadingState";
import "./studentExamProgress.css";

export default function StudentExamProgress({ studentId, onClose }) {
	const dialog = useRef(null);
	const [result, setResult] = useState(null);
	useEffect(() => {
		if (!dialog.current.open) dialog.current.showModal();
		let current = true;
		axiosClient.get(`/admin/users/${studentId}/exams`)
			.then(({ data }) => { if (current) setResult(data); })
			.catch((error) => {
				if (current) setResult({ error: getErrorMessage(error, "Không tải được danh sách đề đã thi") });
			});
		return () => { current = false; };
	}, [studentId]);

	return (
		<dialog ref={dialog} className="student-progress-dialog" onClose={onClose}
			aria-labelledby="student-progress-title">
			<header>
				<div>
					<h2 id="student-progress-title" className="tm-heading">Chi tiết đề đã thi</h2>
					{result?.student && <p className="tm-meta">{result.student.name}
						{result.student.grade && ` · Lớp ${result.student.grade}`}</p>}
				</div>
				<button type="button" className="tm-btn tm-btn--ghost" onClick={() => dialog.current.close()}>Đóng</button>
			</header>
			<div className="student-progress-body">
				{!result ? <LoadingState message="Đang tải kết quả học sinh..." />
					: result.error ? <p role="alert" className="tm-state">{result.error}</p> : <>
						<section className="tm-tiles student-progress-summary">
							<div className="tm-tile">
								<span className="tm-tile__label">Số đề đã thi</span>
								<strong className="tm-tile__value">{result.examCount + result.vsatExamCount}</strong>
								<span className="tm-meta">{result.examCount} đề thường · {result.vsatExamCount} V-SAT</span>
							</div>
							<div className="tm-tile">
								<span className="tm-tile__label">Tổng lượt đã nộp</span>
								<strong className="tm-tile__value">{result.exams.reduce((sum, exam) => sum + exam.attemptCount, 0)}</strong>
							</div>
						</section>
						{result.exams.length ? <div className="tm-tablewrap" tabIndex={0} role="region" aria-label="Các đề đã hoàn thành">
							<table className="tm-table">
								<thead><tr><th>Tên đề</th><th>Số lượt thi</th><th>Điểm cao nhất</th></tr></thead>
								<tbody>{result.exams.map((exam) => (
									<tr key={`${exam.type}-${exam.examId}`}>
										<td className="tm-table__name">{exam.title}
											<div className="tm-meta">{exam.type === "vsat" ? "V-SAT" : "Đề thường"}</div>
											<small className="tm-meta">Lần cuối {new Date(exam.lastSubmittedAt).toLocaleDateString("vi-VN")}</small>
										</td>
										<td>{exam.attemptCount}</td>
										<td><strong className="tm-score">
											{exam.bestScore}{exam.maxScore != null ? `/${exam.maxScore}` : ""}
										</strong></td>
									</tr>
								))}</tbody>
							</table>
						</div> : <p className="tm-state">Học sinh chưa hoàn thành đề thi nào.</p>}
					</>}
			</div>
		</dialog>
	);
}
