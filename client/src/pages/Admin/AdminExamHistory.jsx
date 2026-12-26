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
	const nameQuery = params.get("name") || "";
	const [result, setResult] = useState(null);
	const [nameInput, setNameInput] = useState(nameQuery);

	useEffect(() => setNameInput(nameQuery), [nameQuery]);

	useEffect(() => {
		let current = true;
		axiosClient.get("/results/admin-history", { params: { page, name: nameQuery } })
			.then(({ data }) => { if (current) setResult({ page, name: nameQuery, ...data }); })
			.catch((error) => {
				if (current) setResult({ page, error: getErrorMessage(error, "Chưa tải được lịch sử làm bài") });
			});
		return () => { current = false; };
	}, [page, nameQuery]);

	const submitFilter = (event) => {
		event.preventDefault();
		const nextName = nameInput.trim();
		setParams(nextName ? { page: "1", name: nextName } : { page: "1" });
	};
	const changePage = (nextPage) => setParams({ page: String(nextPage), ...(nameQuery ? { name: nameQuery } : {}) });

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">Lịch sử làm bài gần đây</h1>
					<p className="tm-subtitle">Các lượt thi đã nộp gần nhất của học sinh</p>
				</div>
				<Link className="tm-btn tm-btn--ghost" to="/admin/users">Quản lý tài khoản</Link>
			</header>

			<form className="tm-filters" onSubmit={submitFilter} style={{ marginBottom: "1rem" }}>
				<label className="tm-field" style={{ flex: "1 1 18rem" }}>
					<span className="tm-label">Lọc theo tên học sinh</span>
					<input className="tm-input" type="search" value={nameInput} onChange={(event) => setNameInput(event.target.value)} placeholder="Nhập tên học sinh..." />
				</label>
				<button className="tm-btn tm-btn--primary" type="submit">Tìm học sinh</button>
				{nameQuery && <button className="tm-btn tm-btn--ghost" type="button" onClick={() => { setNameInput(""); setParams({ page: "1" }); }}>Xóa lọc</button>}
			</form>

			{result?.page !== page || result?.name !== nameQuery ? <LoadingState message="Đang tải lịch sử làm bài..." />
				: result.error ? <p className="tm-state" role="alert">{result.error}</p>
					: <>
						{result.results.length ? (
							<div className="tm-tablewrap" tabIndex={0} role="region" aria-label="Lịch sử làm đề gần đây">
								<table className="tm-table">
									<thead><tr><th>Học sinh</th><th>Đề thi</th><th>Điểm</th><th>Thời gian nộp</th><th>Chi tiết</th></tr></thead>
									<tbody>{result.results.map((item) => (
										<tr key={item._id}>
											<td><strong>{item.studentName}</strong></td>
											<td>{item.examTitle}</td>
											<td>
												<span className="tm-score">{Number.isFinite(item.score) ? item.score.toLocaleString("vi-VN") : "—"}</span>
												{item.essayPending && <small className="tm-table__sub">Chờ tự chấm</small>}
												{item.essayScore != null && <small className="tm-table__sub">
													Tự luận: {item.essayScore.toLocaleString("vi-VN")}
												</small>}
											</td>
											<td>{formatDateTime(item.createdAt)}</td>
											<td><Link className="tm-textlink" to={`/results/${item._id}`}>Xem bài làm</Link></td>
										</tr>
									))}</tbody>
								</table>
							</div>
						) : <p className="tm-state">{nameQuery ? "Không tìm thấy lượt thi của học sinh này." : "Chưa có lượt thi nào được nộp."}</p>}
						<Pager page={page} totalPages={result.totalPages} onChange={changePage} />
					</>}
		</div>
	);
}
