import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import MathText from "../../components/MathText";
import { formatDate, formatDuration } from "../../constants";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";

const csvCell = (value) => {
	const text = String(value ?? "");
	const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
	return `"${safe.replace(/"/g, '""')}"`;
};

const downloadCsv = (exam, results) => {
	const header = [
		"Họ tên",
		"Email",
		"Điểm",
		"Số câu đúng",
		"Tổng số câu",
		"Thời gian (giây)",
		"Ngày nộp",
	];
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
	const url = URL.createObjectURL(
		new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
	);
	const link = document.createElement("a");
	link.href = url;
	link.download = `bang-diem-${exam._id}.csv`;
	link.click();
	URL.revokeObjectURL(url);
};

const getStudentKey = (result) =>
	String(
		result?.student?._id ||
			result?.student?.id ||
			result?.studentId ||
			result?.student?.email ||
			result?.student?.name ||
			result?._id,
	);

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
						{item.count} bài ({total ? Math.round((item.count / total) * 100) : 0}
						%)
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

	const bestByStudent = useMemo(() => {
		const rawResults = report?.results || [];
		const grouped = new Map();

		for (const item of rawResults) {
			const key = getStudentKey(item);
			const score = Number(item?.score ?? 0);
			const createdTime = item?.createdAt ? new Date(item.createdAt).getTime() : 0;

			if (!grouped.has(key)) {
				grouped.set(key, {
					studentKey: key,
					studentName:
						item?.student?.name ||
						item?.student?.fullName ||
						item?.student?.email ||
						"Học sinh",
					studentEmail: item?.student?.email || "",
					bestResult: item,
					bestScore: score,
					attemptCount: 1,
					latestTime: createdTime,
				});
			} else {
				const current = grouped.get(key);
				current.attemptCount += 1;
				if (
					score > current.bestScore ||
					(score === current.bestScore && createdTime >= current.latestTime)
				) {
					current.bestResult = item;
					current.bestScore = score;
					current.latestTime = createdTime;
				}
			}
		}

		return Array.from(grouped.values()).sort(
			(a, b) => b.bestScore - a.bestScore,
		);
	}, [report]);

	if (!report) return <LoadingState message="Đang tải bảng điểm..." />;

	const {
		exam,
		summary,
		results,
		questionStats,
		wrongStudentsByQuestion = [],
	} = report;

	const hardest = [...(questionStats || [])]
		.sort((a, b) => a.correctRate - b.correctRate)
		.slice(0, 5);

	const tiles = [
		["Lượt nộp bài", summary.submissions],
		["Số học sinh (điểm cao nhất)", bestByStudent.length || summary.students],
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
				{results.length > 0 && (
					<button
						type="button"
						className="tm-btn tm-btn--ghost"
						onClick={() => downloadCsv(exam, results)}>
						Xuất file CSV
					</button>
				)}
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
					{hardest.length > 0 && (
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
					)}

					<section
						className="tm-sheet"
						style={{ marginTop: "1.25rem" }}>
						<h2 className="tm-heading">
							Thống kê các câu sai theo từng học sinh (tính theo điểm cao nhất)
						</h2>
						<p
							className="tm-meta"
							style={{ marginBottom: "0.85rem" }}>
							Nếu một học sinh làm nhiều lần (2, 3, 4 lần...), hệ thống lấy lần
							có <strong>điểm cao nhất</strong> của ID đó để thống kê.
						</p>

						{wrongStudentsByQuestion.length === 0 ? (
							<p className="tm-state">
								Chưa có dữ liệu câu hỏi để thống kê học sinh sai.
							</p>
						) : (
							<div
								style={{
									display: "flex",
									flexDirection: "column",
									gap: "0.65rem",
								}}>
								{wrongStudentsByQuestion.map((qItem) => (
									<div
										key={qItem.key}
										style={{
											padding: "0.7rem 0.9rem",
											borderRadius: "10px",
											border: "1px solid #e2e8f0",
											background: "#f8fafc",
										}}>
										<div
											style={{
												display: "flex",
												flexWrap: "wrap",
												alignItems: "baseline",
												gap: "0.45rem",
											}}>
											<strong
												style={{
													color: "#0f172a",
													fontSize: "0.95rem",
												}}>
												{qItem.label}
											</strong>
											<span
												style={{
													color: "#b91c1c",
													fontWeight: 600,
													fontSize: "0.9rem",
												}}>
												({qItem.wrongStudents.length} bạn sai)
											</span>
											{qItem.content && (
												<span
													style={{
														color: "#475569",
														fontSize: "0.86rem",
													}}>
													— <MathText>{qItem.content}</MathText>
												</span>
											)}
										</div>

										<div
											style={{
												marginTop: "0.35rem",
												fontSize: "0.9rem",
												color: "#1e293b",
											}}>
											{qItem.wrongStudents.length === 0 ? (
												<span
													style={{
														color: "#15803d",
														fontWeight: 500,
													}}>
													Không có bạn nào sai ở mức điểm cao nhất.
												</span>
											) : (
												<span>
													<strong>Những bạn sai: </strong>
													{qItem.wrongStudents.map((st, index) => (
														<span key={st.studentId || `${qItem.key}-${index}`}>
															{index > 0 && ", "}
															{st.name}{" "}
															<span
																style={{
																	color: "#475569",
																	fontSize: "0.84rem",
																}}>
																(cao nhất: {st.bestScore}đ
																{st.attemptCount > 1
																	? `, ${st.attemptCount} lần làm`
																	: ""}
																)
															</span>
														</span>
													))}
												</span>
											)}
										</div>
									</div>
								))}
							</div>
						)}
					</section>

					<div
						className="tm-tablewrap"
						tabIndex={0}
						role="region"
						aria-label="Bảng điểm học sinh"
						style={{ marginTop: "1.25rem" }}>
						<table className="tm-table">
							<thead>
								<tr>
									<th>Họ tên</th>
									<th>Điểm cao nhất</th>
									<th>Số lần làm</th>
									<th>Số câu đúng</th>
									<th>Thời gian làm</th>
									<th>Ngày nộp</th>
									<th aria-label="Bài làm" />
								</tr>
							</thead>
							<tbody>
								{bestByStudent.map((entry) => {
									const r = entry.bestResult;
									return (
										<tr key={entry.studentKey}>
											<td className="tm-table__name">
												{entry.studentName}
												<div className="tm-table__sub">
													{entry.studentEmail}
												</div>
											</td>
											<td>
												<span className="tm-score">{entry.bestScore}</span>
											</td>
											<td>{entry.attemptCount} lần</td>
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
									);
								})}
							</tbody>
						</table>
					</div>
				</>
			)}
		</div>
	);
};

export default ExamResults;