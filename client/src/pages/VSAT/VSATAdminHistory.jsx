import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import LoadingState from "../../components/LoadingState";
import Pager from "../../components/Pager";

export default function VSATAdminHistory() {
	const [params, setParams] = useSearchParams();
	const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
	const examId = params.get("exam") || "";
	const [result, setResult] = useState(null);
	const queryForPage = (number) => ({
		...(examId && { exam: examId }),
		page: String(number),
	});
	useEffect(() => {
		let current = true;
		axiosClient.get("/vsat/manage/results", { params: { page, ...(examId && { exam: examId }) } })
			.then(({ data }) => { if (current) setResult({ page, examId, ...data }); })
			.catch((err) => { if (current) setResult({ page, examId, error: getErrorMessage(err, "Chưa tải được lịch sử thi") }); });
		return () => { current = false; };
	}, [page, examId]);
	const loading = result?.page !== page || result?.examId !== examId;

	return <div className="tm-page">
		<header className="tm-pagehead">
			<div>
				<h1 className="tm-title">{examId ? "Bảng điểm VSAT" : "Lịch sử thi V-SAT của học sinh"}</h1>
				{!loading && result.exam && <p className="tm-meta">{result.exam.title}</p>}
			</div>
			<div className="tm-actions">
				{examId && <Link className="tm-btn tm-btn--ghost" to="/admin/vsat/history">Tất cả lượt nộp</Link>}
				<Link className="tm-btn tm-btn--ghost" to="/admin/vsat">Quản lý đề V-SAT</Link>
			</div>
		</header>
		{loading ? <LoadingState message="Đang tải điểm thi..." />
			: result.error ? <p className="tm-state" role="alert">{result.error}</p> : <>
				{result.attempts.length ? <div className="tm-tablewrap" tabIndex={0} role="region" aria-label="Bảng điểm V-SAT">
					<table className="tm-table">
						<thead><tr><th>Học sinh</th>{examId
							? <><th>Điểm cao nhất</th><th>Số lần làm</th></>
							: <><th>Đề thi</th><th>Điểm</th></>}
							<th>Thời gian nộp</th><th>Chi tiết</th></tr></thead>
						<tbody>{result.attempts.map((a) => <tr key={a._id}>
							<td>{a.studentName}</td>{!examId && <td>{a.title}</td>}
							<td><strong className="tm-score">{a.rawScore}/{a.maxScore}</strong></td>
							{examId && <td>{a.attemptCount} lần</td>}
							<td>{new Date(a.submittedAt).toLocaleString("vi-VN")}</td>
							<td><Link className="tm-textlink" to={`/admin/vsat/history/${a._id}?${new URLSearchParams(queryForPage(page))}`}>Xem bài làm</Link></td>
						</tr>)}</tbody>
					</table>
				</div> : <p className="tm-state">Chưa có lượt thi đã nộp trên trang này.</p>}
				<Pager page={page} totalPages={result.totalPages} onChange={(next) => setParams(queryForPage(next))} />
				{page > result.totalPages && page > 1 && <Link className="tm-textlink"
					to={`/admin/vsat/history?${new URLSearchParams(queryForPage(1))}`}>Về trang đầu</Link>}
			</>}
	</div>;
}
