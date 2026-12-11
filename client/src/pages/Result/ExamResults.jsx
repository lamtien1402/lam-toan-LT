import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import MathText from "../../components/MathText";
import { formatDate, formatDuration } from "../../constants";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";

// Thêm dấu ' trước ký tự công thức để Excel không thực thi tên do người dùng nhập
const csvCell = (value) => {
	const text = String(value ?? "");
	const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
	return `"${safe.replace(/"/g, '""')}"`;
};

const downloadCsv = (exam, results) => {
	const header = ["Họ tên", "Email", "Điểm", "Số câu đúng", "Tổng số câu", "Thời gian (giây)", "Ngày nộp"];
	const rows = results.map((r) => [
		r.student?.name,
		r.student?.email,
		r.score,
		r.correctCount,
		r.totalQuestions,
		r.timeTaken,
		formatDate(r.createdAt),
	]);
	const csv = [header, ...rows]
		.map((row) => row.map(csvCell).join(","))
		.join("\r\n");
	// BOM giúp Excel đọc đúng tiếng Việt
	const url = URL.createObjectURL(
		new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }),
	);
	const link = document.createElement("a");
	link.href = url;
	link.download = `bang-diem-${exam._id}.csv`;
	link.click();
	URL.revokeObjectURL(url);
};

const Distribution = ({ items }) => {
	const max = Math.max(...items.map((item) => item.count), 1);
	const total = items.reduce((sum, item) => sum + item.count, 0);
	return (
		<div
			className="tm-bars"
			role="img"
			aria-label={items.map((i) => `${i.label}: ${i.count} bài`).join(", ")}>
			{items.map((item) => (
				<div
					key={item.label}
					className="tm-bars__col">
					<span className="tm-bars__tip">
						{item.count} bài ({total ? Math.round((item.count / total) * 100) : 0}%)
					</span>
					<span className="tm-bars__value">{item.count}</span>
					<div className="tm-bars__track">
						<div
							className="tm-bars__bar"
							style={{ height: `${(item.count / max) * 100}%` }}
						/>
					</div>
					<span className="tm-bars__label">{item.label}</span>
				</div>
			))}
		</div>
	);
};

const ExamResults = () => {
	const { id } = useParams();
	const navigate = useNavigate();
	const [report, setReport] = useState(null);

	useEffect(() => {
		axiosClient
			.get(`/results/exam/${id}`)
			.then(({ data }) => setReport(data))
			.catch((error) => {
				toast.error(getErrorMessage(error, "Không thể tải bảng điểm"));
				navigate("/exams");
			});
	}, [id, navigate]);

	if (!report) return <LoadingState message="Đang tải bảng điểm..." />;

	const { exam, summary, results, questionStats } = report;
	const hardest = [...questionStats]
		.sort((a, b) => a.correctRate - b.correctRate)
		.slice(0, 5);

	const tiles = [
		["Lượt nộp bài", summary.submissions],
		["Số học sinh", summary.students],
		["Điểm trung bình", summary.average],
		["Cao nhất / Thấp nhất", `${summary.highest} / ${summary.lowest}`],
		["Tỉ lệ đạt (từ 5 điểm)", `${summary.passRate}%`],
	];

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">Bảng điểm: {exam.title}</h1>
					<p className="tm-meta">
						<span className="tm-tag">Lớp {exam.grade}</span>
						<span>{exam.duration} phút</span>
						<span>{exam.questionCount} câu</span>
					</p>
				</div>
				{/* {results.length > 0 && (
					<button
						type="button"
						className="tm-btn tm-btn--primary"
						onClick={() => downloadCsv(exam, results)}>
						Xuất file CSV
					</button>
				)} */}
			</header>

			<section className="tm-tiles">
				{tiles.map(([label, value]) => (
					<div
						key={label}
						className="tm-tile">
						<span className="tm-tile__label">{label}</span>
						<span className="tm-tile__value">{value}</span>
					</div>
				))}
			</section>

			{results.length === 0 ? (
				<p className="tm-state">Chưa có học sinh nào nộp bài.</p>
			) : (
				<>
					<div className="tm-split tm-split--even">
						<section className="tm-sheet">
							<h2 className="tm-heading">Phân bố điểm</h2>
							<Distribution items={summary.distribution} />
						</section>
						<section className="tm-sheet">
							<h2 className="tm-heading">5 câu có tỉ lệ đúng thấp nhất</h2>
							<ol className="tm-hardest">
								{hardest.map((question) => (
									<li key={question._id}>
										<span className="tm-hardest__text">
											<MathText>{question.content}</MathText>
										</span>
										<strong>{question.correctRate}%</strong>
									</li>
								))}
							</ol>
						</section>
					</div>

					<div
						className="tm-tablewrap"
						tabIndex={0}
						role="region"
						aria-label="Bảng điểm học sinh">
						<table className="tm-table">
							<thead>
								<tr>
									<th>Họ tên</th>
									<th>Điểm</th>
									<th>Số câu đúng</th>
									<th>Thời gian làm</th>
									<th>Ngày nộp</th>
									<th aria-label="Bài làm" />
								</tr>
							</thead>
							<tbody>
								{results.map((r) => (
									<tr key={r._id}>
										<td className="tm-table__name">
											{r.student?.name}
											<div className="tm-table__sub">{r.student?.email}</div>
										</td>
										<td>
											<span className="tm-score">{r.score}</span>
										</td>
										<td>
											{r.correctCount} / {r.totalQuestions}
										</td>
										<td>{formatDuration(r.timeTaken)}</td>
										<td>{formatDate(r.createdAt)}</td>
										<td>
											<Link
												to={`/results/${r._id}`}
												className="tm-textlink">
												Xem bài
											</Link>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</>
			)}
		</div>
	);
};

export default ExamResults;
