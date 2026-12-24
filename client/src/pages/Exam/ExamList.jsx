import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { confirmDialog } from "../../services/dialogs";
import { useAuth } from "../../context/AuthContext";
import useDebounced from "../../hooks/useDebounced";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import { canManage, STUDENT_ROLES } from "../../constants";
import LoadingState from "../../components/LoadingState";
import ExamFolderBrowser from "./ExamFolderBrowser";
import { MoveExamDialog } from "./ExamFolderFields";
import useExamFolders, { emptyFolder, folderLabel } from "./useExamFolders";

const GRADE_BUTTONS = [6, 7, 8, 9, 10, 11, 12];
const HIGHLIGHT_GRADES = new Set([9, 12]);

const CATEGORY_BUTTONS = [
	{ value: "", label: "Tất cả", isAll: true },
	{ value: "gk1", label: "GK1" },
	{ value: "ck1", label: "CK1" },
	{ value: "gk2", label: "GK2" },
	{ value: "ck2", label: "CK2" },
	{ value: "chapter", label: "Đề theo chương" },
	{ value: "topic", label: "Đề theo chuyên đề" },
	{ value: "vsat", label: "Đề VSAT", highlight: true },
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

const computeCountsFromList = (list = []) => {
	const byGrade = GRADE_BUTTONS.reduce((acc, g) => {
		acc[g] = 0;
		return acc;
	}, {});

	const byCategory = CATEGORY_BUTTONS.reduce((acc, item) => {
		if (!item.isAll) acc[item.value] = 0;
		return acc;
	}, {});

	for (const exam of list) {
		const g = Number(exam.grade);
		if (Object.prototype.hasOwnProperty.call(byGrade, g)) {
			byGrade[g] += 1;
		}
		const cat = detectExamCategory(exam);
		if (cat && Object.prototype.hasOwnProperty.call(byCategory, cat)) {
			byCategory[cat] += 1;
		}
		if (exam.chapterId && cat !== "chapter") byCategory.chapter += 1;
	}

	return {
		total: list.length,
		byGrade,
		byCategory,
		vsat: byCategory.vsat ?? 0,
	};
};

const ExamList = () => {
	const [exams, setExams] = useState([]);
	const [fixedCounts, setFixedCounts] = useState(null);
	const [vsatCount, setVsatCount] = useState(null);
	const [loading, setLoading] = useState(true);
	const [resettingId, setResettingId] = useState(null);
	const folders = useExamFolders();
	const [folder, setFolder] = useState(emptyFolder);
	const [movingExam, setMovingExam] = useState(null);
	const { user } = useAuth();
	const navigate = useNavigate();
	const isStudent = STUDENT_ROLES.includes(user?.role);
	const isGuest = user?.role === "guest";
	const isLearner = isStudent || isGuest;
	const isAdmin = user?.role === "admin";
	const studentGrade = user?.role === "vsat" ? 12 : user?.grade;
	const visibleGradeButtons = GRADE_BUTTONS;

	const [filters, setFilters] = useState({
		search: "",
		grade: "",
		category: "",
		sort: "-createdAt",
		mine: "",
	});
	const appliedFilters = useDebounced(filters);

	const loadFixedCounts = useCallback(async () => {
		try {
			const { data } = await axiosClient.get("/exams");
			const list = Array.isArray(data) ? data : data.exams || [];
			setFixedCounts(computeCountsFromList(list));
		} catch {
			// Giữ fallback từ danh sách hiện tại nếu lỗi
		}
	}, []);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		loadFixedCounts();
	}, [loadFixedCounts]);

	useEffect(() => {
		let current = true;
		axiosClient.get("/vsat")
			.then(({ data }) => { if (current) setVsatCount(Array.isArray(data) ? data.length : 0); })
			.catch(() => {});
		return () => { current = false; };
	}, []);

	const fetchExams = useCallback(async () => {
		setLoading(true);
		try {
			const params = new URLSearchParams();
			Object.entries(appliedFilters).forEach(([key, value]) => {
				if (value && key !== "category") params.append(key, value);
			});
			const query = params.toString();
			const { data } = await axiosClient.get(
				query ? `/exams?${query}` : "/exams",
			);
			const list = Array.isArray(data) ? data : data.exams || [];
			setExams(list);

			const hasFilter =
				appliedFilters.grade || appliedFilters.search || appliedFilters.mine;
			if (!hasFilter) {
				setFixedCounts((prev) => prev ?? computeCountsFromList(list));
			}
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

	const baseExams = exams.filter((exam) => {
		const matchesGrade =
			!filters.grade ||
			Number(exam.grade) === Number(filters.grade);
		const matchesCategory =
			!appliedFilters.category ||
			(appliedFilters.category === "chapter" && Boolean(exam.chapterId)) ||
			detectExamCategory(exam) === appliedFilters.category;
		const matchesSearch =
			!appliedFilters.search ||
			normalizeText(`${exam.title || ""} ${exam.description || ""}`).includes(
				normalizeText(appliedFilters.search),
			);
		return matchesGrade && matchesCategory && matchesSearch;
	});
	const visibleExams = baseExams.filter((exam) =>
		(!folder.chapterId || exam.chapterId === folder.chapterId) &&
		(!folder.lessonId || exam.lessonId === folder.lessonId));

	const displayCounts = fixedCounts || computeCountsFromList(exams);

	const toggleStatus = async (exam) => {
		try {
			const { data } = await axiosClient.put(`/exams/${exam._id}/toggle-status`);
			toast.success(data.message);
			await Promise.all([fetchExams(), loadFixedCounts()]);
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
			await Promise.all([fetchExams(), loadFixedCounts()]);
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể xóa đề thi"));
		}
	};

	const setFilter = (key) => (e) =>
		setFilters({ ...filters, [key]: e.target.value });

	const handleSelectAll = () => {
		setFolder(emptyFolder());
		setFilters((prev) => ({
			...prev,
			grade: "",
			category: "",
		}));
	};

	const handleSelectGrade = (g) => {
		const target = String(g);
		setFolder(emptyFolder());
		setFilters((prev) => ({
			...prev,
			grade: prev.grade === target ? "" : target,
			category: "",
		}));
	};

	const handleSelectVsat = () => {
		navigate("/vsat");
	};

	const handleSelectCategory = (catValue) => {
		setFilters((prev) => ({
			...prev,
			category: prev.category === catValue ? "" : catValue,
		}));
	};

	const selectFolder = (next) => {
		setFolder(next);
		setFilters((prev) => ({ ...prev, category: "" }));
	};

	const movedExam = (id, location) => {
		setExams((previous) => previous.map((exam) => exam._id === id ? { ...exam, ...location } : exam));
		loadFixedCounts();
	};

	const renderStudentAction = (exam) => {
		const wrongGrade =
			studentGrade == null || Number(studentGrade) !== Number(exam.grade);
		if (wrongGrade)
			return (
				<button
					type="button"
					className="tm-btn tm-btn--ghost"
					onClick={() =>
						toast.warning(
							studentGrade == null
								? "Tài khoản của bạn chưa được admin gán khối lớp nên chưa thể làm bài thi."
								: `Đề thi này dành cho lớp ${exam.grade}; tài khoản của bạn thuộc lớp ${studentGrade} nên không thể làm bài thi.`,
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
				{isAdmin && <button type="button" className="tm-action" onClick={() => setMovingExam(exam)}>Xếp thư mục</button>}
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

	const isAllGradesActive =
		String(filters.grade) === "" && filters.category !== "vsat";
	const isVsatActive = filters.category === "vsat";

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
				role="group"
				aria-label="Chọn đề theo lớp và VSAT"
				style={{
					display: "flex",
					flexWrap: "wrap",
					alignItems: "stretch",
					gap: "0.55rem",
					padding: "0.75rem 0.95rem",
					marginBottom: "0.65rem",
					borderRadius: "14px",
					background: "#ecfdf5",
					border: "1.5px solid #6ee7b7",
				}}>
				<button
					type="button"
					onClick={handleSelectAll}
					style={{
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
						justifyContent: "center",
						minWidth: "82px",
						padding: "0.48rem 0.85rem",
						borderRadius: "12px",
						border: isAllGradesActive
							? "2px solid #064e3b"
							: "1px solid #a7f3d0",
						background: isAllGradesActive ? "#065f46" : "#ffffff",
						color: isAllGradesActive ? "#ffffff" : "#064e3b",
						cursor: "pointer",
						boxShadow: isAllGradesActive
							? "0 3px 10px rgba(6, 95, 70, 0.28)"
							: "0 1px 2px rgba(0, 0, 0, 0.04)",
						transition: "all 0.15s ease",
					}}>
					<span style={{ fontWeight: 700, fontSize: "0.9rem", lineHeight: 1.2 }}>
						Tất cả
					</span>
					<span
						style={{
							fontSize: "0.75rem",
							fontWeight: 600,
							marginTop: "0.18rem",
							opacity: isAllGradesActive ? 0.92 : 0.78,
						}}>
						{displayCounts.total} đề
					</span>
				</button>

				{visibleGradeButtons.map((g) => {
					const active = String(filters.grade) === String(g);
					const isFeatured = HIGHLIGHT_GRADES.has(g);

					return (
						<button
							key={g}
							type="button"
							onClick={() => handleSelectGrade(g)}
							style={{
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								justifyContent: "center",
								minWidth: isFeatured ? "96px" : "80px",
								padding: isFeatured ? "0.62rem 1.05rem" : "0.46rem 0.8rem",
								borderRadius: "12px",
								border: active
									? isFeatured
										? "2.5px solid #022c22"
										: "2px solid #064e3b"
									: isFeatured
										? "2px solid #047857"
										: "1px solid #cbd5e1",
								background: active
									? isFeatured
										? "#022c22"
										: "#065f46"
									: isFeatured
										? "#d1fae5"
										: "#ffffff",
								color: active
									? "#ffffff"
									: isFeatured
										? "#022c22"
										: "#1e293b",
								cursor: "pointer",
								boxShadow: active
									? "0 4px 12px rgba(2, 44, 34, 0.34)"
									: isFeatured
										? "0 2px 8px rgba(4, 120, 87, 0.22)"
										: "none",
								transition: "all 0.15s ease",
							}}>
							<span
								style={{
									fontWeight: isFeatured ? 800 : 700,
									fontSize: isFeatured ? "1.02rem" : "0.88rem",
									lineHeight: 1.2,
								}}>
								Lớp {g}
							</span>
							<span
								style={{
									fontSize: isFeatured ? "0.78rem" : "0.74rem",
									fontWeight: isFeatured ? 700 : 600,
									marginTop: "0.2rem",
									opacity: active ? 0.95 : 0.82,
								}}>
								{displayCounts.byGrade[g] ?? 0} đề
							</span>
						</button>
					);
				})}

				<button
					type="button"
					onClick={handleSelectVsat}
					style={{
						display: "flex",
						flexDirection: "column",
						alignItems: "center",
						justifyContent: "center",
						minWidth: "102px",
						padding: "0.62rem 1.1rem",
						borderRadius: "12px",
						border: isVsatActive
							? "2.5px solid #450a0a"
							: "2px solid #b91c1c",
						background: isVsatActive ? "#991b1b" : "#fee2e2",
						color: isVsatActive ? "#ffffff" : "#7f1d1d",
						cursor: "pointer",
						boxShadow: isVsatActive
							? "0 4px 12px rgba(153, 27, 27, 0.35)"
							: "0 2px 8px rgba(185, 28, 28, 0.22)",
						transition: "all 0.15s ease",
					}}>
					<span
						style={{
							fontWeight: 800,
							fontSize: "1.02rem",
							lineHeight: 1.2,
							letterSpacing: "0.02em",
						}}>
						VSAT
					</span>
					<span
						style={{
							fontSize: "0.78rem",
							fontWeight: 700,
							marginTop: "0.2rem",
							opacity: isVsatActive ? 0.95 : 0.85,
						}}>
						{vsatCount ?? "—"} đề
					</span>
				</button>
			</div>

			{filters.grade ? <ExamFolderBrowser key={filters.grade} grade={filters.grade} folders={folders}
				selection={folder} selectFolder={selectFolder} exams={baseExams} isAdmin={isAdmin} />
				: filters.category === "chapter" && <p className="tm-state">Chọn một lớp ở trên để xem thư mục chương và bài.</p>}

			<details className={`exam-folder-filters${folder.chapterId ? " is-in-folder" : ""}`}
				open={!folder.chapterId || Boolean(filters.search || filters.category || filters.mine)}>
			<summary>Bộ lọc đề trong thư mục</summary>
			<div
				role="group"
				aria-label="Chọn đề theo thể loại"
				style={{
					display: "flex",
					flexWrap: "wrap",
					alignItems: "stretch",
					gap: "0.5rem",
					padding: "0.65rem 0.9rem",
					marginBottom: "0.9rem",
					borderRadius: "14px",
					background: "#f8fafc",
					border: "1px solid #cbd5e1",
				}}>
				{CATEGORY_BUTTONS.map((cat) => {
					const active = filters.category === cat.value;
					const countValue = cat.value === "vsat" ? (vsatCount ?? "—") : cat.isAll
						? displayCounts.total
						: (displayCounts.byCategory[cat.value] ?? 0);

					return (
						<button
							key={cat.value || "all-categories"}
							type="button"
							onClick={() => cat.value === "vsat" ? handleSelectVsat() : handleSelectCategory(cat.value)}
							style={{
								display: "flex",
								flexDirection: "column",
								alignItems: "center",
								justifyContent: "center",
								minWidth: "88px",
								padding: "0.42rem 0.8rem",
								borderRadius: "11px",
								border: active
									? "2px solid #064e3b"
									: cat.highlight
										? "1.5px solid #dc2626"
										: "1px solid #cbd5e1",
								background: active
									? "#065f46"
									: cat.highlight
										? "#fef2f2"
										: "#ffffff",
								color: active
									? "#ffffff"
									: cat.highlight
										? "#991b1b"
										: "#1e293b",
								cursor: "pointer",
								boxShadow: active
									? "0 2px 8px rgba(6, 95, 70, 0.24)"
									: "none",
								transition: "all 0.15s ease",
							}}>
							<span
								style={{
									fontWeight: 700,
									fontSize: "0.86rem",
									lineHeight: 1.2,
								}}>
								{cat.label}
							</span>
							<span
								style={{
									fontSize: "0.73rem",
									fontWeight: 600,
									marginTop: "0.16rem",
									opacity: active ? 0.92 : 0.78,
								}}>
								{countValue} đề
							</span>
						</button>
					);
				})}
			</div>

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
			</details>

			{filters.grade && !loading && <h2 className="tm-heading">
				{folder.chapterId ? (folderLabel(folders.chapters, folder) || "Đề trong thư mục") : `Đề thi lớp ${filters.grade}`}
				{" "}({visibleExams.length} đề)
			</h2>}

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
						const location = folderLabel(folders.chapters, exam);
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
										{location && <span className="tm-tag">{location}</span>}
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
			{movingExam && <MoveExamDialog exam={movingExam} key={movingExam._id} folders={folders}
				onClose={() => setMovingExam(null)} onSaved={movedExam} />}
		</div>
	);
};

export default ExamList;
