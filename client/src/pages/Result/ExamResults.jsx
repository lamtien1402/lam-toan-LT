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
		"Số câu sai",
		"Các câu sai",
		"Tổng số câu",
		"Thời gian (giây)",
		"Ngày nộp",
	];
	const rows = results.map((r) => {
		const total = Number(r.totalQuestions ?? 0);
		const correct = Number(r.correctCount ?? 0);
		const wrong = Math.max(0, total - correct);
		const wrongList = Array.isArray(r.wrongQuestions)
			? r.wrongQuestions.map((n) => `Câu ${n}`).join(", ")
			: "";
		return [
			r.student?.name,
			r.student?.email,
			r.score,
			correct,
			wrong,
			wrongList,
			total,
			r.timeTaken,
			formatDate(r.createdAt),
		];
	});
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
	const [hiddenStudentKeys, setHiddenStudentKeys] = useState(() => {
		try {
			const saved = localStorage.getItem(`hidden-students-${id}`);
			return saved ? JSON.parse(saved) : [];
		} catch {
			return [];
		}
	});

	useEffect(() => {
		try {
			localStorage.setItem(
				`hidden-students-${id}`,
				JSON.stringify(hiddenStudentKeys),
			);
		} catch {
			// Bỏ qua lỗi lưu trữ trình duyệt nếu có
		}
	}, [id, hiddenStudentKeys]);

	const toggleHideStudent = (studentKey) => {
		setHiddenStudentKeys((prev) =>
			prev.includes(studentKey)
				? prev.filter((k) => k !== studentKey)
				: [...prev, studentKey],
		);
	};

	useEffect(() => {
		axiosClient
			.get(`/results/exam/${id}`)
			.then(({ data }) => setReport(data))
			.catch((error) => {
				toast.error(getErrorMessage(error, "Không thể tải bảng điểm"));
				navigate("/exams");
			});
	}, [id, navigate]);

	const hiddenSet = useMemo(
		() => new Set(hiddenStudentKeys),
		[hiddenStudentKeys],
	);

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

	const activeBestStudents = useMemo(
		() => bestByStudent.filter((entry) => !hiddenSet.has(entry.studentKey)),
		[bestByStudent, hiddenSet],
	);

	const wrongSummaryByQuestion = useMemo(() => {
		if (!report || activeBestStudents.length === 0) return [];

		const totalQ = Number(report.exam?.questionCount ?? 0);
		const mapByQ = new Map();

		for (let q = 1; q <= totalQ; q += 1) {
			mapByQ.set(q, { questionNumber: q, wrongStudents: [] });
		}

		for (const entry of activeBestStudents) {
			const wrongNums = Array.isArray(entry.bestResult?.wrongQuestions)
				? entry.bestResult.wrongQuestions
				: [];
			for (const rawNum of wrongNums) {
				const qNum = Number(rawNum);
				if (!Number.isFinite(qNum) || qNum <= 0) continue;
				if (!mapByQ.has(qNum)) {
					mapByQ.set(qNum, { questionNumber: qNum, wrongStudents: [] });
				}
				mapByQ.get(qNum).wrongStudents.push({
					studentKey: entry.studentKey,
					name: entry.studentName,
					bestScore: entry.bestScore,
				});
			}
		}

		return Array.from(mapByQ.values()).sort(
			(a, b) => a.questionNumber - b.questionNumber,
		);
	}, [report, activeBestStudents]);

	if (!report) return <LoadingState message="Đang tải bảng điểm..." />;

	const { exam, summary, results, questionStats } = report;

	const hardest = [...(questionStats || [])]
		.sort((a, b) => a.correctRate - b.correctRate)
		.slice(0, 5);

	const tiles = [
		["Lượt nộp bài", summary.submissions],
		[
			"Số học sinh tính thống kê",
			`${activeBestStudents.length} / ${bestByStudent.length || summary.students}`,
		],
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
				<div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
					{hiddenStudentKeys.length > 0 && (
						<button
							type="button"
							className="tm-btn tm-btn--ghost"
							onClick={() => setHiddenStudentKeys([])}>
							Hiện lại tất cả ({hiddenStudentKeys.length} đang ẩn)
						</button>
					)}
					{results.length > 0 && (
						<button
							type="button"
							className="tm-btn tm-btn--ghost"
							onClick={() => downloadCsv(exam, results)}>
							Xuất file CSV
						</button>
					)}
				</div>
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

					{wrongSummaryByQuestion.length > 0 && (
						<section
							className="tm-sheet"
							style={{ marginTop: "1.25rem" }}>
							<h2 className="tm-heading">
								Thống kê chung theo từng câu (tính theo điểm cao nhất của từng bạn)
							</h2>
							<div
								style={{
									display: "grid",
									gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
									gap: "0.6rem",
								}}>
								{wrongSummaryByQuestion.map((q) => (
									<div
										key={q.questionNumber}
										style={{
											padding: "0.6rem 0.75rem",
											borderRadius: "8px",
											border: "1px solid #e2e8f0",
											background: "#f8fafc",
										}}>
										<div
											style={{
												display: "flex",
												justifyContent: "space-between",
												alignItems: "center",
												marginBottom: "0.25rem",
											}}>
											<strong>Câu {q.questionNumber}</strong>
											<span
												style={{
													fontSize: "0.82rem",
													fontWeight: 600,
													color:
														q.wrongStudents.length > 0 ? "#b91c1c" : "#15803d",
												}}>
												{q.wrongStudents.length > 0
													? `${q.wrongStudents.length} bạn sai`
													: "0 bạn sai"}
											</span>
										</div>
										<div
											style={{
												fontSize: "0.84rem",
												color: "#334155",
												lineHeight: 1.4,
											}}>
											{q.wrongStudents.length > 0
												? q.wrongStudents.map((s) => s.name).join(", ")
												: "Tất cả đều đúng ở lần điểm cao nhất"}
										</div>
									</div>
								))}
							</div>
						</section>
					)}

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
									<th>Thống kê</th>
									<th aria-label="Bài làm" />
								</tr>
							</thead>
							<tbody>
								{bestByStudent.map((entry) => {
									const r = entry.bestResult;
									const isHidden = hiddenSet.has(entry.studentKey);
									const correctCount = Number(r.correctCount ?? 0);
									const totalQuestions = Number(
										r.totalQuestions ?? exam.questionCount ?? 0,
									);
									const wrongQuestions = Array.isArray(r.wrongQuestions)
										? r.wrongQuestions
										: [];
									const wrongCount =
										wrongQuestions.length > 0
											? wrongQuestions.length
											: Math.max(0, totalQuestions - correctCount);
									const wrongDetailText =
										wrongQuestions.length > 0
											? wrongQuestions.map((n) => `Câu ${n}`).join(", ")
											: "";

									return (
										<tr
											key={entry.studentKey}
											style={{
												opacity: isHidden ? 0.5 : 1,
												background: isHidden ? "#f8fafc" : undefined,
											}}>
											<td className="tm-table__name">
												{entry.studentName}
												<div
													style={{
														marginTop: "0.2rem",
														fontSize: "0.82rem",
														fontWeight: 600,
														color: wrongCount > 0 ? "#b91c1c" : "#15803d",
													}}>
													Sai: {wrongCount} câu
													{wrongDetailText ? ` (${wrongDetailText})` : ""}
												</div>
												{entry.studentEmail && (
													<div className="tm-table__sub">
														{entry.studentEmail}
													</div>
												)}
												{isHidden && (
													<div
														style={{
															marginTop: "0.2rem",
															fontSize: "0.78rem",
															fontWeight: 600,
															color: "#64748b",
														}}>
														Đã ẩn khỏi thống kê chung
													</div>
												)}
											</td>
											<td>
												<span className="tm-score">{entry.bestScore}</span>
											</td>
											<td>{entry.attemptCount} lần</td>
											<td>
												{correctCount} / {totalQuestions}
											</td>
											<td>{formatDuration(r.timeTaken)}</td>
											<td>{formatDate(r.createdAt)}</td>
											<td>
												<button
													type="button"
													className="tm-btn tm-btn--ghost"
													style={{
														padding: "0.25rem 0.55rem",
														fontSize: "0.8rem",
													}}
													onClick={() => toggleHideStudent(entry.studentKey)}>
													{isHidden ? "Hiện lại" : "Ẩn thống kê"}
												</button>
											</td>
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