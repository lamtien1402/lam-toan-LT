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

const ExamList = () => {
	const [exams, setExams] = useState([]);
	const [loading, setLoading] = useState(true);
	const { user } = useAuth();
	const navigate = useNavigate();
	const isStudent = user?.role === "student";
	const isGuest = user?.role === "guest";
	const isLearner = isStudent || isGuest;

	const [filters, setFilters] = useState({
		search: "",
		grade: "",
		sort: "-createdAt",
		mine: "",
	});
	const appliedFilters = useDebounced(filters);

	const fetchExams = useCallback(async () => {
		setLoading(true);
		try {
			const params = new URLSearchParams();
			Object.entries(appliedFilters).forEach(([key, value]) => {
				if (value) params.append(key, value);
			});
			const { data } = await axiosClient.get(`/exams?${params.toString()}`);
			setExams(data);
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

	const toggleStatus = async (exam) => {
		try {
			const { data } = await axiosClient.put(`/exams/${exam._id}/toggle-status`);
			toast.success(data.message);
			fetchExams();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể đổi trạng thái"));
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
				}>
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
			) : exams.length === 0 ? (
				<p className="tm-state">
					Chưa có đề thi nào trong danh mục này.
				</p>
			) : (
				<ul className="tm-rows">
					{exams.map((exam) => (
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
					))}
				</ul>
			)}
		</div>
	);
};

export default ExamList;
