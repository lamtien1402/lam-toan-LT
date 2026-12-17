import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { confirmDialog } from "../../services/dialogs";
import { useAuth } from "../../context/AuthContext";
import useDebounced from "../../hooks/useDebounced";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import { canManage, GRADES } from "../../constants";
import LoadingState from "../../components/LoadingState";

const EXAM_CATEGORY_FILTERS = [
	{ value: "", label: "Tất cả thể loại đề" },
	{ value: "gk1", label: "GK1" },
	{ value: "ck1", label: "CK1" },
	{ value: "gk2", label: "GK2" },
	{ value: "ck2", label: "CK2" },
	{ value: "chapter", label: "Đề theo chương" },
	{ value: "topic", label: "Đề theo chuyên đề" },
	{ value: "vsat", label: "Đề VSAT" },
];

const normalizeText = (str = "") =>
	str
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/đ/g, "d");

const detectExamCategory = (exam) => {
	if (exam?.category) return exam.category;

	const text = normalizeText(`${exam?.title || ""} ${exam?.description || ""}`);
	if (/\bvsat\b/.test(text)) return "vsat";
	if (/\b(cuoi ki 1|cuoi ky 1|ck1)\b/.test(text)) return "ck1";
	if (/\b(giua ki 1|giua ky 1|gk1)\b/.test(text)) return "gk1";
	if (/\b(cuoi ki 2|cuoi ky 2|ck2)\b/.test(text)) return "ck2";
	if (/\b(giua ki 2|giua ky 2|gk2)\b/.test(text)) return "gk2";
	if (/\b(theo chuong|chuong [0-9ivx]+)\b/.test(text)) return "chapter";
	if (/\b(chuyen de|on theo chuyen de|toan thuc te)\b/.test(text)) return "topic";

	return "";
};

const getExamStructureText = (exam) => {
	let mcq = 0;
	let tf = 0;
	let shortAns = 0;

	if (Array.isArray(exam?.answerKey) && exam.answerKey.length > 0) {
		for (const item of exam.answerKey) {
			if (item.type === "mcq") mcq++;
			else if (item.type === "tf") tf++;
			else if (item.type === "short") shortAns++;
		}
	} else if (
		exam?.mcqCount != null ||
		exam?.tfCount != null ||
		exam?.shortCount != null
	) {
		mcq = Number(exam.mcqCount) || 0;
		tf = Number(exam.tfCount) || 0;
		shortAns = Number(exam.shortCount) || 0;
	} else if (Array.isArray(exam?.questions) && exam.questions.length > 0) {
		for (const q of exam.questions) {
			const t = q?.type || q?.questionType;
			if (t === "mcq") mcq++;
			else if (t === "tf") tf++;
			else if (t === "short") shortAns++;
		}
	}

	const parts = [];
	if (mcq > 0) parts.push(`Phần I: Trắc nghiệm ${mcq} câu`);
	if (tf > 0) parts.push(`Phần II: Đúng / Sai ${tf} câu`);
	if (shortAns > 0) parts.push(`Phần III: Trả lời ngắn ${shortAns} câu`);

	return parts.join(" · ");
};

const ExamList = () => {
	const [exams, setExams] = useState([]);
	const [loading, setLoading] = useState(true);
	const [resettingId, setResettingId] = useState(null);
	const { user } = useAuth();
	const navigate = useNavigate();
	const isStudent = user?.role === "student";
	const isGuest = user?.role === "guest";
	const isLearner = isStudent || isGuest;

	const [filters, setFilters] = useState({
		search: "",
		grade: "",
		category: "",
		sort: "-createdAt",
		mine: "",
	});
	const appliedFilters = useDebounced(filters);

	const fetchExams = useCallback(async () => {
		setLoading(true);
		try {
			const params = new URLSearchParams();
			Object.entries(appliedFilters).forEach(([key, value]) => {
				if (value && key !== "category") params.append(key, value);
			});
			const { data } = await axiosClient.get(`/exams?${params.toString()}`);
			setExams(Array.isArray(data) ? data : data.exams || []);
		} catch (error) {
			toast.error(getErrorMessage(error, "Lỗi tải danh sách đề thi"));
		} finally {
			setLoading(false);
		}
	}, [appliedFilters]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		fetchExams();
	}, [fetchExams]);

	const visibleExams = appliedFilters.category
		? exams.filter((exam) => detectExamCategory(exam) === appliedFilters.category)
		: exams;

	const toggleStatus = async (exam) => {
		try {
			const { data } = await axiosClient.put(`/exams/${exam._id}/toggle-status`);
			toast.success(data.message);
			fetchExams();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể đổi trạng thái"));
		}
	};

	const handleResetExam = async (exam) => {
		if (resettingId) return;

		const ok = await confirmDialog({
			title: "Reset lại đề thi?",
			text: `Toàn bộ bài làm, lượt đang thi và phần Elo từ đề "${exam.title}" của học sinh sẽ bị xóa/hoàn lại. Đề thi vẫn được giữ nguyên.`,
			confirmText: "Reset đề",
			danger: true,
		});
		if (!ok) return;

		setResettingId(exam._id);
		try {
			const { data } = await axiosClient.post(`/exams/${exam._id}/reset`);
			toast.success(
				data?.message ||
					`Đã reset ${data?.deletedResultsCount ?? 0} bài làm và cập nhật Elo cho ${data?.eloResetStudents ?? 0} học sinh`,
			);
			fetchExams();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể reset đề thi"));
		} finally {
			setResettingId(null);
		}
	};

	const deleteExam = async (exam) => {
		if (
			!(await confirmDialog({
				title: "Xóa đề thi?",
				text: `Đề "${exam.title}" và toàn bộ kết quả của đề sẽ bị xóa.`,
				confirmText: "Xóa đề thi",
				danger: true,
			}))
		)
			return;
		try {
			await axiosClient.delete(`/exams/${exam._id}`);
			toast.success("Đã xóa đề thi");
			fetchExams();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể xóa đề thi"));
		}
	};

	const setFilter = (key) => (e) =>
		setFilters({ ...filters, [key]: e.target.value });

	const renderStudentAction = (exam) => {
		const wrongGrade =
			user?.grade == null || Number(user.grade) !== Number(exam.grade);
		if (wrongGrade)
			return (
				<button
					type="button"
					className="tm-btn tm-btn--ghost"
					onClick={() =>
						toast.warning(
							user?.grade == null
								? "Tài khoản của bạn chưa được admin gán khối lớp nên chưa thể làm bài thi."
								: `Đề thi này dành cho lớp ${exam.grade}; tài khoản của bạn thuộc lớp ${user.grade} nên không thể làm bài thi.`,
						)
					}>
					Khác khối lớp
				</button>
			);
		if (!exam.isActive)
			return (
				<button type="button" disabled className="tm-btn tm-btn--ghost">
					Chưa mở
				</button>
			);
		const exhausted =
			exam.maxAttempts > 0 && exam.attemptCount >= exam.maxAttempts;
		if (exhausted) return <span className="tm-status">Đã hết lượt làm</span>;
		return (
			<button
				onClick={() => navigate(`/exams/${exam._id}/take`)}
				className="tm-btn tm-btn--primary">
				{exam.attemptCount > 0 ? "Làm lại" : "Vào thi"}
			</button>
		);
	};

	const renderGuestAction = (exam) => {
		if (!exam.isActive)
			return (
				<button type="button" disabled className="tm-btn tm-btn--ghost">
					Chưa mở
				</button>
			);
		if (exam.guestTrialStatus === "available")
			return (
				<button
					type="button"
					onClick={() => navigate(`/exams/${exam._id}/take`)}
					className="tm-btn tm-btn--primary">
					Thi thử
				</button>
			);
		if (exam.guestTrialStatus === "resume")
			return (
				<button
					type="button"
					onClick={() => navigate(`/exams/${exam._id}/take`)}
					className="tm-btn tm-btn--primary">
					Tiếp tục thi
				</button>
			);

		return (
			<span className="tm-status">
				Đã dùng lượt tuần này
				{exam.guestTrialNextAt && (
					<> · mở lại {new Date(exam.guestTrialNextAt).toLocaleDateString("vi-VN")}</>
				)}
			</span>
		);
	};

	const renderTeacherActions = (exam) => {
		if (!canManage(user, exam.createdBy?._id)) return null;
		const isResetting = resettingId === exam._id;
		return (
			<div className="tm-actions">
				<Link
					to={`/exams/${exam._id}/results`}
					className="tm-btn tm-btn--ghost">
					Bảng điểm
				</Link>
				<Link
					to={`/exams/${exam._id}/edit`}
					className="tm-action">
					Sửa
				</Link>
				<button
					type="button"
					className="tm-action"
					onClick={() => toggleStatus(exam)}>
					{exam.isActive ? "Đóng đề" : "Mở đề"}
				</button>
				<button
					type="button"
					className="tm-action"
					disabled={isResetting}
					onClick={() => handleResetExam(exam)}>
					{isResetting ? "Đang reset..." : "Reset đề"}
				</button>
				<button
					type="button"
					className="tm-danger"
					onClick={() => deleteExam(exam)}>
					Xóa
				</button>
			</div>
		);
	};

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<h1 className="tm-title">Hệ thống đề kiểm tra</h1>
				{!isLearner && (
					<Link
						to="/exams/create"
						className="tm-btn tm-btn--primary">
						Tạo đề thi
					</Link>
				)}
			</header>

			<div
				className={
					isLearner
						? "tm-filters tm-filters--exam"
						: "tm-filters tm-filters--four"
				}
				style={{ flexWrap: "wrap" }}>
				<input
					type="text"
					aria-label="Tìm kiếm tên đề thi"
					placeholder="Tìm kiếm tên đề thi..."
					className="tm-input"
					value={filters.search}
					onChange={setFilter("search")}
				/>
				<select
					aria-label="Lọc theo lớp"
					className="tm-input"
					value={filters.grade}
					onChange={setFilter("grade")}>
					<option value="">Tất cả các lớp</option>
					{GRADES.map((g) => (
						<option
							key={g}
							value={g}>
							Lớp {g}
						</option>
					))}
				</select>
				<select
					aria-label="Lọc theo thể loại đề"
					className="tm-input"
					value={filters.category}
					onChange={setFilter("category")}>
					{EXAM_CATEGORY_FILTERS.map((opt) => (
						<option
							key={opt.value}
							value={opt.value}>
							{opt.label}
						</option>
					))}
				</select>
				<select
					aria-label="Sắp xếp đề thi"
					className="tm-input"
					value={filters.sort}
					onChange={setFilter("sort")}>
					<option value="-createdAt">Mới tạo nhất</option>
					<option value="-duration">
						Thời gian làm bài (dài xuống ngắn)
					</option>
					<option value="duration">
						Thời gian làm bài (ngắn xuống dài)
					</option>
				</select>
				{!isLearner && (
					<select
						aria-label="Lọc theo người tạo"
						className="tm-input"
						value={filters.mine}
						onChange={setFilter("mine")}>
						<option value="">Tất cả đề thi</option>
						<option value="true">Đề của tôi</option>
					</select>
				)}
			</div>

			{loading ? (
				<LoadingState message="Đang tải danh sách đề thi..." />
			) : visibleExams.length === 0 ? (
				<p className="tm-state">
					Chưa có đề thi nào trong danh mục này.
				</p>
			) : (
				<ul className="tm-rows">
					{visibleExams.map((exam) => {
						const structureText = getExamStructureText(exam);
						return (
							<li
								key={exam._id}
								className="tm-row">
								<div className="tm-row__main">
									<h2 className="tm-row__title">
										{isLearner ? (
											exam.title
										) : (
											<Link
												to={`/exams/${exam._id}`}
												className="tm-row__link">
												{exam.title}
											</Link>
										)}
									</h2>
									{exam.description && (
										<p className="tm-row__description">{exam.description}</p>
									)}
									{structureText && (
										<p
											className="tm-meta"
											style={{
												margin: "0.25rem 0 0",
												fontSize: "0.85rem",
												color: "#334155",
											}}>
											{structureText}
										</p>
									)}
									<div className="tm-meta">
										<span className="tm-tag">Lớp {exam.grade}</span>
										<span>{exam.duration} phút</span>
										<span>{exam.questionCount} câu</span>
										{exam.maxAttempts > 0 && (
											<span>Tối đa {exam.maxAttempts} lượt</span>
										)}
										{isStudent && exam.attemptCount > 0 && (
											<span>
												Đã làm {exam.attemptCount} lần, cao nhất{" "}
												<strong>{exam.bestScore}</strong> điểm
											</span>
										)}
										{!isLearner && exam.createdBy?.name && (
											<span>{exam.createdBy.name}</span>
										)}
										<span
											className={
												exam.isActive
													? "tm-badge tm-badge--open"
													: "tm-badge"
											}>
											{exam.isActive
												? "Đang mở"
												: isLearner
													? "Chưa mở"
													: "Đã đóng"}
										</span>
									</div>
								</div>
								{isGuest
									? renderGuestAction(exam)
									: isStudent
										? renderStudentAction(exam)
										: renderTeacherActions(exam)}
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
};

export default ExamList;