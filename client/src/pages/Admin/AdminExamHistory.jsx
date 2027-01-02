import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import LoadingState from "../../components/LoadingState";
import Pager from "../../components/Pager";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";

const historyPeriods = [
	{ value: "all", label: "Tất cả lượt nộp" },
	{ value: "today", label: "Hôm nay" },
	{ value: "last-7-days", label: "7 ngày gần đây" },
	{ value: "last-30-days", label: "30 ngày gần đây" },
	{ value: "not-submitted", label: "Chưa làm bài nào" },
];
const vietnamDate = new Intl.DateTimeFormat("vi-VN", {
	day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh",
});
const vietnamTime = new Intl.DateTimeFormat("vi-VN", { timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });

function SubmissionTime({ value }) {
	if (!value) return "—";
	const date = new Date(value);
	return <time dateTime={value} style={{ whiteSpace: "nowrap" }}>
		<strong>{vietnamTime.format(date)}</strong>
		<span className="tm-table__sub">{vietnamDate.format(date)}</span>
	</time>;
}

const formatScore = (score, maxScore) => {
	if (!Number.isFinite(score)) return "—";
	const points = score.toLocaleString("vi-VN");
	return Number.isFinite(maxScore) ? `${points}/${maxScore.toLocaleString("vi-VN")}` : points;
};

export default function AdminExamHistory() {
	const [params, setParams] = useSearchParams();
	const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
	const nameQuery = params.get("name") || "";
	const grade = params.get("grade") || "";
	const period = historyPeriods.find(({ value }) => value === params.get("period"))?.value ?? "all";
	const showUnsubmitted = period === "not-submitted";
	const vsatTopic = showUnsubmitted ? "" : params.get("vsatTopic") || "";
	const [topics, setTopics] = useState([]);
	const [topicsError, setTopicsError] = useState("");
	const [result, setResult] = useState(null);
	const [nameInput, setNameInput] = useState(nameQuery);
	const [retryKey, setRetryKey] = useState(0);

	useEffect(() => setNameInput(nameQuery), [nameQuery]);

	useEffect(() => {
		const request = new AbortController();
		setTopicsError("");
		axiosClient.get("/vsat/manage/topics", { signal: request.signal })
			.then(({ data }) => { if (!request.signal.aborted) setTopics(data); })
			.catch((error) => {
				if (!request.signal.aborted) setTopicsError(getErrorMessage(error, "Chưa tải được các chủ đề VSAT."));
			});
		return () => request.abort();
	}, [retryKey]);

	useEffect(() => {
		let current = true;
		const filters = { page, name: nameQuery, grade, period, vsatTopic };
		axiosClient.get("/results/admin-history", { params: filters })
			.then(({ data }) => { if (current) setResult({ ...data, ...filters, retryKey }); })
			.catch((error) => {
				if (current) setResult({ ...filters, retryKey, error: getErrorMessage(error, "Chưa tải được lịch sử làm bài") });
			});
		return () => { current = false; };
	}, [page, nameQuery, grade, period, vsatTopic, retryKey]);

	const updateFilters = (nextPage, nextName, nextPeriod, nextGrade = grade, nextVSATTopic = vsatTopic) => setParams({
		page: String(nextPage),
		...(nextName && { name: nextName }),
		...(nextGrade && { grade: nextGrade }),
		...(nextPeriod !== "all" && { period: nextPeriod }),
		...(nextPeriod !== "not-submitted" && nextVSATTopic && { vsatTopic: nextVSATTopic }),
	});
	const submitFilter = (event) => {
		event.preventDefault();
		updateFilters(1, nameInput.trim(), period, grade);
	};
	const changePage = (nextPage) => updateFilters(nextPage, nameQuery, period, grade);
	const loading = result?.page !== page || result.name !== nameQuery || result.grade !== grade ||
		result.period !== period || result.vsatTopic !== vsatTopic || result.retryKey !== retryKey;
	const students = result?.students ?? [];
	const submissions = result?.results ?? [];
	const reviewParams = new URLSearchParams(params);
	reviewParams.set("from", "recent");

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">Lịch sử làm bài gần đây</h1>
					<p className="tm-subtitle">{showUnsubmitted
						? "Học sinh chưa có lượt nộp ở cả Phòng thi thử và Phòng thi thử VSAT"
						: "Các lượt thi đã nộp gần nhất, theo giờ Việt Nam"}</p>
				</div>
				<Link className="tm-btn tm-btn--ghost" to="/admin/users">Quản lý tài khoản</Link>
			</header>

			<form className="tm-filters tm-filters--four" onSubmit={submitFilter} style={{ marginBottom: "1rem", alignItems: "end" }}>
				<label className="tm-field">
					<span className="tm-label">Lọc theo tên học sinh</span>
					<input className="tm-input" type="search" value={nameInput} onChange={(event) => setNameInput(event.target.value)} placeholder="Nhập tên học sinh..." />
				</label>
				<label className="tm-field">
					<span className="tm-label">Khối lớp</span>
					<select className="tm-input" value={grade}
						onChange={(event) => updateFilters(1, nameInput.trim(), period, event.target.value)}>
						<option value="">Tất cả khối lớp</option>
						{[12, 11, 10, 9, 8, 7, 6].map((value) => <option key={value} value={String(value)}>Lớp {value}</option>)}
						<option value="unassigned">Chưa xếp lớp</option>
					</select>
				</label>
				<label className="tm-field">
					<span className="tm-label">Thời gian nộp bài</span>
					<select className="tm-input" value={period}
						onChange={(event) => updateFilters(1, nameInput.trim(), event.target.value, grade)}>
						{historyPeriods.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
					</select>
				</label>
				<label className="tm-field">
					<span className="tm-label">Loại đề và chủ đề VSAT</span>
					<select className="tm-input" value={vsatTopic} disabled={showUnsubmitted}
						onChange={(event) => updateFilters(1, nameInput.trim(), period, grade, event.target.value)}>
						<option value="">Đề thi thường</option>
						<option value="all">Tất cả đề VSAT</option>
						<option value="general">VSAT · Đề thi thử tổng hợp</option>
						{vsatTopic && !["all", "general"].includes(vsatTopic) && !topics.some(({ _id }) => _id === vsatTopic) &&
							<option value={vsatTopic}>Chủ đề đã chọn</option>}
						{topics.map(({ _id, title }) => <option key={_id} value={_id}>VSAT · {title}</option>)}
					</select>
				</label>
				{topicsError && <div role="status" className="tm-meta">{topicsError} <button type="button"
					className="tm-textlink" onClick={() => setRetryKey((key) => key + 1)}>Tải lại</button></div>}
				<button className="tm-btn tm-btn--primary" type="submit">Áp dụng bộ lọc</button>
				{(nameQuery || grade || period !== "all" || vsatTopic) && <button className="tm-btn tm-btn--ghost" type="button" onClick={() => {
					setNameInput("");
					updateFilters(1, "", "all", "", "");
				}}>Xóa lọc</button>}
			</form>

			{loading ? <LoadingState message="Đang tải lịch sử làm bài..." />
				: result.error ? <div className="tm-state" role="alert">
					<p>{result.error}</p>
					<button className="tm-btn tm-btn--ghost" type="button" onClick={() => setRetryKey((key) => key + 1)}>Tải lại</button>
				</div>
					: <>
						{showUnsubmitted ? (
							students.length ? (
								<div className="tm-stack">
									<p className="tm-meta">{result.total} học sinh chưa nộp bài</p>
									<div className="tm-tablewrap" tabIndex={0} role="region" aria-label="Học sinh chưa nộp bài">
										<table className="tm-table">
											<thead><tr><th>Học sinh</th><th>Khối lớp</th><th>Ngày tạo tài khoản</th></tr></thead>
											<tbody>{students.map((student) => (
												<tr key={student._id}>
											<td><strong>{student.name}</strong>{student.role === "vsat" && <span className="tm-admin-history-grade">VSAT</span>}</td>
											<td><span className="tm-admin-history-grade">{student.role === "vsat" ? "Lớp 12" : student.grade ? `Lớp ${student.grade}` : "Chưa xếp lớp"}</span></td>
													<td>{student.createdAt ? vietnamDate.format(new Date(student.createdAt)) : "—"}</td>
												</tr>
											))}</tbody>
										</table>
									</div>
								</div>
							) : <p className="tm-state">Không tìm thấy học sinh chưa nộp bài theo bộ lọc.</p>
						) : submissions.length ? (
							<div className="tm-tablewrap" tabIndex={0} role="region" aria-label="Lịch sử làm đề gần đây">
								<table className="tm-table">
									<thead><tr><th>Học sinh</th><th>Đề thi</th><th>Lần làm</th><th>Điểm</th><th>Thời gian nộp</th><th>Chi tiết</th></tr></thead>
									<tbody>{submissions.map((item) => (
										<tr key={item._id}>
										<td>
											<strong>{item.studentName}</strong>
											<span className="tm-admin-history-grade">{item.studentRole === "vsat" ? "Lớp 12 · VSAT" : item.studentGrade ? `Lớp ${item.studentGrade}` : "Chưa xếp lớp"}</span>
										</td>
											<td>{item.examTitle}</td>
											<td style={{ whiteSpace: "nowrap" }}>{item.attemptNumber ? `Lần ${item.attemptNumber}` : "—"}</td>
											<td>
												<span className="tm-score">{formatScore(item.score, item.maxScore)}</span>
												{item.essayPending && <small className="tm-table__sub">Chờ tự chấm</small>}
												{item.essayScore != null && <small className="tm-table__sub">
													Tự luận: {item.essayScore.toLocaleString("vi-VN")}
												</small>}
											</td>
											<td><SubmissionTime value={item.createdAt} /></td>
											<td><Link className="tm-textlink" to={item.vsat
												? `/admin/vsat/history/${item._id}?${reviewParams}`
												: `/results/${item._id}`}>Xem bài làm</Link></td>
										</tr>
									))}</tbody>
								</table>
							</div>
						) : <p className="tm-state">Không tìm thấy lượt nộp bài theo bộ lọc.</p>}
						<Pager page={page} totalPages={result.totalPages} onChange={changePage} />
					</>}
		</div>
	);
}
