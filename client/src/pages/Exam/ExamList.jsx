import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { confirmDialog } from "../../services/dialogs";
import { useAuth } from "../../context/AuthContext";
import useDebounced from "../../hooks/useDebounced";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import { canManage, EXAM_HISTORY_ROLES } from "../../constants";
import LoadingState from "../../components/LoadingState";
import ExamSignInActions from "../../components/ExamSignInActions";
import DetailedSolutionBadge from "../../components/DetailedSolutionBadge";
import CompletedExamMark from "../../components/CompletedExamMark";
import ExamFolderBrowser from "./ExamFolderBrowser";
import { MoveExamDialog } from "./ExamFolderFields";
import useExamFolders, { emptyFolder, folderLabel } from "./useExamFolders";

const GRADE_BUTTONS = [6, 7, 8, 9, 10, 11, 12];

const CATEGORY_BUTTONS = [
	{ value: "", label: "Tất cả", isAll: true },
	{ value: "gk1", label: "GK1" },
	{ value: "ck1", label: "CK1" },
	{ value: "gk2", label: "GK2" },
	{ value: "ck2", label: "CK2" },
	{ value: "chapter", label: "Đề theo chương" },
	{ value: "topic", label: "Đề theo chuyên đề" },
	{ value: "vsat", label: "Đề VSAT" },
];

const ExamFilterButton = ({ label, count, active, onClick }) => (
	<button type="button" className="tm-exam-filter" aria-pressed={active} onClick={onClick}>
		<span>{label}</span>
		<small>{count} đề</small>
	</button>
);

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
		if (exam.allGrades === true) {
			for (const grade of GRADE_BUTTONS) byGrade[grade] += 1;
		} else if (Object.prototype.hasOwnProperty.call(byGrade, g)) {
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
	const [listError, setListError] = useState("");
	const listRequest = useRef(null);
	const [resettingId, setResettingId] = useState(null);
	const [folder, setFolder] = useState(emptyFolder);
	const [movingExam, setMovingExam] = useState(null);
	const [exportingExam, setExportingExam] = useState(null);
	const { user } = useAuth();
	const isAnonymous = !user;
	const folders = useExamFolders(!isAnonymous);
	const catalogEndpoint = isAnonymous ? "/exams/catalog" : "/exams";
	const navigate = useNavigate();
	const isStudent = EXAM_HISTORY_ROLES.includes(user?.role);
	const isTester = user?.role === "test";
	const isGuest = user?.role === "guest";
	const isLearner = isStudent || isGuest || isAnonymous;
	const [pausedExams, setPausedExams] = useState([]);
	const isAdmin = user?.role === "admin";
	const studentGrade = user?.role === "vsat" ? 12 : user?.grade;
	const [onlyUnattempted, setOnlyUnattempted] = useState(false);
	const matchesStudentGrade = (exam) =>
		isTester || exam.allGrades === true || (studentGrade != null && Number(studentGrade) === Number(exam.grade));
	const canPracticeExam = (exam) => isGuest ? exam.isPublic === true : isStudent && matchesStudentGrade(exam);

	const [filters, setFilters] = useState({
		search: "",
		grade: "",
		category: "",
		sort: "-createdAt",
		mine: "",
	});
	const appliedFilters = useDebounced(filters);

	useEffect(() => {
		if (!isLearner || isAnonymous) return undefined;
		const controller = new AbortController();
		axiosClient.get("/exams/paused", { signal: controller.signal })
			.then(({ data }) => {
				if (!controller.signal.aborted) setPausedExams(data);
			})
			.catch(() => {});
		return () => controller.abort();
	}, [isAnonymous, isLearner, user?._id]);

	const loadFixedCounts = useCallback(async () => {
		try {
			const { data } = await axiosClient.get(catalogEndpoint);
			const list = Array.isArray(data) ? data : data.exams || [];
			setFixedCounts(computeCountsFromList(list));
		} catch {
			// Giữ fallback từ danh sách hiện tại nếu lỗi
		}
	}, [catalogEndpoint]);

	useEffect(() => {
		let current = true;
		axiosClient.get(isAnonymous ? "/vsat/catalog" : "/vsat")
			.then(({ data }) => { if (current) setVsatCount(Array.isArray(data) ? data.length : 0); })
			.catch(() => {});
		return () => { current = false; };
	}, [isAnonymous]);

	const fetchExams = useCallback(async () => {
		listRequest.current?.abort();
		const request = new AbortController();
		listRequest.current = request;
		setLoading(true);
		setListError("");
		try {
			const params = new URLSearchParams();
			Object.entries(appliedFilters).forEach(([key, value]) => {
				if (value && key !== "category") params.append(key, value);
			});
			const query = params.toString();
			const { data } = await axiosClient.get(query ? `${catalogEndpoint}?${query}` : catalogEndpoint, {
				signal: request.signal,
				timeout: 15000,
			});
			if (request.signal.aborted) return;
			const list = Array.isArray(data) ? data : data?.exams;
			if (!Array.isArray(list)) {
				setListError("Máy chủ chưa trả về danh sách đề thi hợp lệ.");
				return;
			}
			setExams(list);

			const hasServerFilter =
				appliedFilters.grade || appliedFilters.search || appliedFilters.mine;
			if (!hasServerFilter) {
				setFixedCounts(computeCountsFromList(list));
			}
		} catch (error) {
			if (!request.signal.aborted) {
				setListError(getErrorMessage(error, "Chưa kết nối được máy chủ để tải danh sách đề thi."));
			}
		} finally {
			if (!request.signal.aborted) setLoading(false);
		}
	}, [appliedFilters, catalogEndpoint]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		fetchExams();
		return () => listRequest.current?.abort();
	}, [fetchExams]);

	const baseExams = exams.filter((exam) => {
		const matchesGrade =
			!filters.grade ||
			exam.allGrades === true ||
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
	const visibleExams = baseExams
		.filter((exam) =>
			(!folder.chapterId || exam.chapterId === folder.chapterId) &&
			(!folder.lessonId || exam.lessonId === folder.lessonId) &&
			(!onlyUnattempted || (canPracticeExam(exam) && exam.isActive && !(exam.attemptCount > 0))))
		.sort((a, b) => Number(Boolean(b.isActive)) - Number(Boolean(a.isActive)));

	const displayCounts = fixedCounts || computeCountsFromList(exams);

	const toggleStatus = async (exam) => {
		try {
			const { data } = await axiosClient.put(`/exams/${exam._id}/toggle-status`);
			toast.success(data.message);
			await fetchExams();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể đổi trạng thái"));
		}
	};

	const togglePublicAccess = async (exam) => {
		try {
			const { data } = await axiosClient.put(`/exams/${exam._id}/toggle-public`);
			toast.success(data.message);
			await fetchExams();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể đổi quyền thi công khai"));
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
			await fetchExams();
			if (appliedFilters.grade || appliedFilters.search || appliedFilters.mine) {
				await loadFixedCounts();
			}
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

	const renderLearnerAction = (exam, isPerfect) => {
		if (isAnonymous)
			return <ExamSignInActions takePath={`/exams/${exam._id}/take`} catalogPath="/exams" />;
		if (isGuest && exam.isPublic !== true)
			return (
				<div className="tm-exam-card__restricted">
					<span>Dành cho học sinh đăng ký</span>
					<Link className="tm-btn tm-btn--primary" to="/enrollment">Thông tin đăng ký</Link>
				</div>
			);
		if (isStudent && !matchesStudentGrade(exam))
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
			!isGuest && !isTester && exam.maxAttempts > 0 && exam.attemptCount >= exam.maxAttempts;
		if (exhausted) return <span className="tm-status">Đã hết lượt làm</span>;
		const hasAttempt = exam.attemptCount > 0;
		const text = isPerfect ? "Thi lại" : hasAttempt ? "Làm bài thi lại" : "Vào Thi Ngay";
		const style = isPerfect ? "perfect-retry" : hasAttempt ? "retry" : "start";
		return (
			<Link to={`/exams/${exam._id}/take`}
				aria-label={`${text} — ${exam.title}`}
				className={`tm-btn tm-exam-card__${style}`}>
				{text}
			</Link>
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
				{isAdmin && exam.examType !== "pdf" && (
					<button type="button" className="tm-action" onClick={() => setExportingExam(exam)}>
						Xuất PDF
					</button>
				)}
				{isAdmin && (
					<button type="button" className="tm-action" onClick={() => togglePublicAccess(exam)}>
						{exam.isPublic ? "Ẩn khỏi khách" : "Công khai cho khách"}
					</button>
				)}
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

	return (
		<div className={isLearner ? "tm-page tm-exam-room" : "tm-page"}>
			<header className="tm-pagehead">
				<h1 className="tm-title">{isLearner ? "Phòng thi thử" : "Hệ thống đề kiểm tra"}</h1>
				{!isLearner && (
					<Link
						to="/exams/create"
						className="tm-btn tm-btn--primary">
						Tạo đề thi
					</Link>
				)}
			</header>

			{isLearner && pausedExams.length > 0 && (
				<section className="tm-sheet tm-exam-paused" aria-label="Đề đang tạm dừng">
					<h2 className="tm-heading">Đề đang tạm dừng</h2>
					<ul>
						{pausedExams.map(({ _id, title }) => (
							<li key={_id}>
								<span>{title}</span>
								<Link className="tm-btn tm-btn--primary" to={`/exams/${_id}/take`}>Thi tiếp</Link>
							</li>
						))}
					</ul>
				</section>
			)}

			<div className="tm-exam-filters tm-exam-filters--grades" role="group" aria-label="Chọn đề theo lớp và VSAT">
				<ExamFilterButton label="Tất cả" count={displayCounts.total}
					active={filters.grade === ""} onClick={handleSelectAll} />
				{GRADE_BUTTONS.map((grade) => (
					<ExamFilterButton key={grade} label={`Lớp ${grade}`} count={displayCounts.byGrade[grade] ?? 0}
						active={filters.grade === String(grade)} onClick={() => handleSelectGrade(grade)} />
				))}
				<ExamFilterButton label="VSAT" count={vsatCount ?? "—"} onClick={handleSelectVsat} />
			</div>

			{!isAnonymous && (filters.grade ? <ExamFolderBrowser key={filters.grade} grade={filters.grade} folders={folders}
				selection={folder} selectFolder={selectFolder} exams={baseExams} isAdmin={isAdmin} />
				: filters.category === "chapter" && <p className="tm-state">Chọn một lớp ở trên để xem thư mục chương và bài.</p>)}

			<details className={`exam-folder-filters${folder.chapterId ? " is-in-folder" : ""}`}
				open={!folder.chapterId || Boolean(filters.search || filters.category || filters.mine)}>
			<summary>Bộ lọc đề trong thư mục</summary>
			<div className="tm-exam-filter-controls">
			<div className="tm-exam-filters tm-exam-filters--categories" role="group" aria-label="Chọn đề theo thể loại">
				{CATEGORY_BUTTONS.map(({ value, label, isAll }) => {
					const count = isAll ? displayCounts.total : (displayCounts.byCategory[value] ?? 0);
					return value === "vsat"
						? <ExamFilterButton key={value} label={label} count={vsatCount ?? "—"} onClick={handleSelectVsat} />
						: <ExamFilterButton key={value} label={label} count={count}
							active={filters.category === value} onClick={() => handleSelectCategory(value)} />;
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
				{(isStudent || isGuest) && <button type="button" className="tm-exam-filter tm-exam-filter--unattempted"
					aria-pressed={onlyUnattempted} onClick={() => setOnlyUnattempted((value) => !value)}>
					Các đề chưa làm
				</button>}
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
			</div>
			</details>

			{filters.grade && !loading && !listError && <h2 className="tm-heading">
				{folder.chapterId ? (folderLabel(folders.chapters, folder) || "Đề trong thư mục") : `Đề thi lớp ${filters.grade}`}
				{" "}({visibleExams.length} đề)
			</h2>}

			{loading ? (
				<LoadingState message="Đang tải danh sách đề thi..." />
			) : listError ? (
				<div className="tm-state">
					<p role="alert">{listError}</p>
					<button type="button" className="tm-btn tm-btn--primary" onClick={fetchExams}>Thử lại</button>
				</div>
			) : visibleExams.length === 0 ? (
				<p className="tm-state">
					{onlyUnattempted ? "Không có đề đang mở và chưa nộp bài trong danh mục này." : "Chưa có đề thi nào trong danh mục này."}
				</p>
			) : (
				<ul className={isLearner ? "tm-exam-grid tm-exam-grid--spotlight" : "tm-exam-grid"}>
					{visibleExams.map((exam) => {
						const structureText = getExamStructureText(exam);
						const location = folderLabel(folders.chapters, exam);
						const hasAttempt = isLearner && exam.attemptCount > 0;
						const showUnattempted = canPracticeExam(exam) && !hasAttempt && exam.isActive;
						const showAttemptLimit = !isGuest && !isTester && exam.maxAttempts > 0;
						const isPerfect = hasAttempt && Number(exam.bestScore) === 10;
						const description = exam.description?.trim();
						const showStatus = !isLearner || !exam.isActive;
						return (
							<li key={exam._id} className={`tm-exam-card${hasAttempt ? " tm-exam-card--completed" : showUnattempted ? " tm-exam-card--unattempted" : ""}`}
								data-exam-status={isAdmin || isLearner ? (exam.isActive ? "open" : "closed") : undefined}>
								<h2 className="tm-exam-card__title">
									{isLearner && <span className="tm-exam-card__clover" aria-hidden="true">🍀</span>}
									{isLearner ? <span>{exam.title}</span> : (
										<Link to={`/exams/${exam._id}`} className="tm-row__link">{exam.title}</Link>
									)}
								</h2>
								<div className="tm-exam-card__info">
									{exam.hasDetailedSolutions && <DetailedSolutionBadge />}
									<div className="tm-meta tm-exam-card__meta">
										{showUnattempted && <span className="tm-exam-card__unattempted-label">Chưa làm</span>}
										<span className="tm-tag">{exam.allGrades ? "Tất cả khối" : `Lớp ${exam.grade}`}</span>
										<span>{exam.duration} phút</span>
										<span>{exam.questionCount} câu</span>
										{showStatus && <span className={isAdmin || isLearner ? "tm-exam-card__status" : exam.isActive ? "tm-badge tm-badge--open" : "tm-badge"}>
											{exam.isActive ? "Đang mở" : isLearner ? "Chưa mở" : "Đã đóng"}
										</span>}
										{(isAdmin || (isGuest && exam.isPublic)) && (
											<span className={exam.isPublic ? "tm-badge tm-badge--open" : "tm-badge"}>
												{exam.isPublic ? "Công khai" : "Chỉ học sinh"}
											</span>
										)}
										{isAdmin && Number.isInteger(exam.submittedStudentCount) && (
											<strong className="tm-tag tm-exam-card__submitted-count">
												{exam.submittedStudentCount.toLocaleString("vi-VN")} học sinh đã nộp
											</strong>
										)}
										{isLearner && location && <span className="tm-tag tm-exam-card__folder">{location}</span>}
										{isLearner && showAttemptLimit && <span>Tối đa {exam.maxAttempts} lượt</span>}
									</div>
									{!isLearner && (location || showAttemptLimit || exam.createdBy?.name) && (
										<div className="tm-meta tm-exam-card__meta">
											{location && <span className="tm-tag">{location}</span>}
											{showAttemptLimit && <span>Tối đa {exam.maxAttempts} lượt</span>}
											{exam.createdBy?.name && <span>{exam.createdBy.name}</span>}
										</div>
									)}
									{description && <p className="tm-exam-card__description">{description}</p>}
									{structureText && structureText !== description && (
										<p className="tm-exam-card__structure">{structureText}</p>
									)}
									{hasAttempt && (
										<p className="tm-exam-card__history">{exam.attemptCount} lượt đã làm</p>
									)}
									{hasAttempt && <CompletedExamMark score={exam.bestScore} />}
									{isPerfect && <span className="tm-exam-card__perfect">Bạn đạt điểm tuyệt đối đề này</span>}
								</div>
								<div className="tm-exam-card__actions">
									{isStudent && hasAttempt && (
										<Link className="tm-btn tm-exam-card__history-link" to={`/my-results?exam=${encodeURIComponent(exam._id)}`}>
											Xem lịch sử điểm
										</Link>
									)}
									{isLearner ? renderLearnerAction(exam, isPerfect) : renderTeacherActions(exam)}
								</div>
							</li>
						);
					})}
				</ul>
			)}
			{movingExam && <MoveExamDialog exam={movingExam} key={movingExam._id} folders={folders}
				onClose={() => setMovingExam(null)} onSaved={movedExam} />}
			{exportingExam && (
				<div className="tm-pdf-export-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setExportingExam(null); }}>
					<section className="tm-pdf-export-dialog" role="dialog" aria-modal="true" aria-labelledby="tm-pdf-export-title">
						<button type="button" className="tm-pdf-export-close" aria-label="Đóng" onClick={() => setExportingExam(null)}>×</button>
						<h2 id="tm-pdf-export-title" className="tm-heading">Xuất đề thành PDF</h2>
						<p className="tm-meta">{exportingExam.title}</p>
						<div className="tm-pdf-export-options">
							<Link className="tm-btn tm-btn--primary" to={`/exams/${exportingExam._id}?exportPdf=1&includeAnswers=1`} onClick={() => setExportingExam(null)}>
								Đề kèm đáp án và lời giải
							</Link>
							<Link className="tm-btn tm-btn--ghost" to={`/exams/${exportingExam._id}?exportPdf=1&includeAnswers=0`} onClick={() => setExportingExam(null)}>
								Chỉ đề và hình câu hỏi
							</Link>
						</div>
					</section>
				</div>
			)}
		</div>
	);
};

export default ExamList;
