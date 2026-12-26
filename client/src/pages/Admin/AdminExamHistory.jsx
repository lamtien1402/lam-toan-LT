import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import LoadingState from "../../components/LoadingState";
import Pager from "../../components/Pager";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";

const formatDateTime = (value) => value
	? new Date(value).toLocaleString("vi-VN", { dateStyle: "medium", timeStyle: "short" })
	: "—";

export default function AdminExamHistory() {
	const [params, setParams] = useSearchParams();
	const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
	const [result, setResult] = useState(null);

	useEffect(() => {
		let current = true;
		axiosClient.get("/results/admin-history", { params: { page } })
			.then(({ data }) => { if (current) setResult({ page, ...data }); })
			.catch((error) => {
				if (current) setResult({ page, error: getErrorMessage(error, "Chưa tải được lịch sử làm bài") });
			});
		return () => { current = false; };
	}, [page]);

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">Lịch sử làm bài gần đây</h1>
					<p className="tm-subtitle">Các lượt thi đã nộp gần nhất của học sinh</p>
				</div>
				<Link className="tm-btn tm-btn--ghost" to="/admin/users">Quản lý tài khoản</Link>
			</header>

			{result?.page !== page ? <LoadingState message="Đang tải lịch sử làm bài..." />
				: result.error ? <p className="tm-state" role="alert">{result.error}</p>
					: <>
						{result.results.length ? (
							<div className="tm-tablewrap" tabIndex={0} role="region" aria-label="Lịch sử làm đề gần đây">
								<table className="tm-table">
									<thead><tr><th>Học sinh</th><th>Đề thi</th><th>Thời gian nộp</th><th>Chi tiết</th></tr></thead>
									<tbody>{result.results.map((item) => (
										<tr key={item._id}>
											<td><strong>{item.studentName}</strong></td>
											<td>{item.examTitle}</td>
											<td>{formatDateTime(item.createdAt)}</td>
											<td><Link className="tm-textlink" to={`/results/${item._id}`}>Xem bài làm</Link></td>
										</tr>
									))}</tbody>
								</table>
							</div>
						) : <p className="tm-state">Chưa có lượt thi nào được nộp.</p>}
						<Pager page={page} totalPages={result.totalPages} onChange={(next) => setParams({ page: String(next) })} />
					</>}
		</div>
	);
}
