import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { confirmDialog } from "../../services/dialogs";
import Icon from "../../components/Icon";
import Pager from "../../components/Pager";
import { useAuth } from "../../context/AuthContext";
import useDebounced from "../../hooks/useDebounced";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import { canManage, GRADES, STUDENT_ROLES, TEACHER_ROLES } from "../../constants";
import LoadingState from "../../components/LoadingState";

const MATERIALS_PER_PAGE = 12;

const SORT_OPTIONS = [
	{ value: "-createdAt", label: "Mới nhất" },
	{ value: "createdAt", label: "Cũ nhất" },
	{ value: "title", label: "Tên A–Z" },
];

const SEMESTER_OPTIONS = [
	{ value: "", label: "Tất cả HK" },
	{ value: "1", label: "Học kỳ I" },
	{ value: "2", label: "Học kỳ II" },
];

const filterBtnStyle = (active) => ({
	padding: "0.35rem 0.75rem",
	borderRadius: "999px",
	border: active ? "1px solid #166534" : "1px solid #cbd5e1",
	background: active ? "#166534" : "#ffffff",
	color: active ? "#ffffff" : "#334155",
	fontWeight: active ? 600 : 500,
	fontSize: "0.84rem",
	cursor: "pointer",
	transition: "all 0.15s ease",
});

const MaterialList = () => {
	const [materials, setMaterials] = useState([]);
	const [loading, setLoading] = useState(true);
	const [total, setTotal] = useState(0);
	const [totalPages, setTotalPages] = useState(1);
	const [page, setPage] = useState(1);
	const [chapterOptions, setChapterOptions] = useState([]);
	const { user } = useAuth();
	const studentGrade = user?.role === "vsat" ? 12 : user?.grade;
	const visibleGrades = STUDENT_ROLES.includes(user?.role)
		? user?.role === "vsat"
			? [12]
			: GRADES.filter((grade) => Number(grade) === Number(studentGrade))
		: GRADES;

	const [filters, setFilters] = useState({
		search: "",
		grade: "",
		semester: "",
		chapter: "",
		sort: "-createdAt",
	});
	const appliedFilters = useDebounced(filters);

	// Đổi bộ lọc thì quay về trang đầu
	const changeFilter = (key, value) => {
		setFilters((prev) => ({ ...prev, [key]: value }));
		setPage(1);
	};

	const resetAllFilters = () => {
		setFilters({
			search: "",
			grade: "",
			semester: "",
			chapter: "",
			sort: "-createdAt",
		});
		setPage(1);
	};

	const fetchMaterials = useCallback(async () => {
		setLoading(true);
		try {
			const params = new URLSearchParams({
				page,
				limit: MATERIALS_PER_PAGE,
			});
			params.append("type", "file");
			Object.entries(appliedFilters).forEach(([key, value]) => {
				if (value) params.append(key, value);
			});

			const { data } = await axiosClient.get(`/materials?${params.toString()}`);
			// Vừa xóa hết tài liệu của trang cuối thì lùi về trang trước
			if (data.materials.length === 0 && page > 1) {
				setPage(page - 1);
				return;
			}
			setMaterials(data.materials);
			setTotal(data.total);
			setTotalPages(data.totalPages || 1);
		} catch (error) {
			toast.error(getErrorMessage(error, "Lỗi tải danh sách tài liệu"));
		} finally {
			setLoading(false);
		}
	}, [appliedFilters, page]);

	useEffect(() => {
		fetchMaterials();
	}, [fetchMaterials]);

	useEffect(() => {
		let isCurrent = true;
		axiosClient
			.get("/materials/filters")
			.then(({ data }) => {
				if (isCurrent) setChapterOptions(data.chapters ?? []);
			})
			.catch((error) => {
				toast.error(getErrorMessage(error, "Không thể tải danh sách chương"));
			});
		return () => {
			isCurrent = false;
		};
	}, []);

	const handleDelete = async (id) => {
		if (
			!(await confirmDialog({
				title: "Xóa tài liệu?",
				text: "Tài liệu này sẽ bị xóa khỏi hệ thống.",
				confirmText: "Xóa tài liệu",
				danger: true,
			}))
		)
			return;
		try {
			await axiosClient.delete(`/materials/${id}`);
			toast.success("Xóa thành công");
			fetchMaterials();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể xóa tài liệu"));
		}
	};

	const hasActiveFilter = Boolean(
		filters.search.trim() ||
			filters.grade ||
			filters.semester ||
			// filters.chapter ||
			filters.sort !== "-createdAt",
	);

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<h1 className="tm-title">Kho tài liệu Toán học ({total})</h1>
				{TEACHER_ROLES.includes(user?.role) && (
					<div className="tm-actions">
						<Link
							to="/materials/upload"
							className="tm-btn tm-btn--primary">
							<Icon name="upload" />
							Tải tài liệu lên
						</Link>
					</div>
				)}
			</header>

			<div
				className="tm-sheet"
				style={{
					marginBottom: "1rem",
					display: "flex",
					flexDirection: "column",
					gap: "0.75rem",
				}}>
				<div
					style={{
						display: "flex",
						gap: "0.6rem",
						alignItems: "center",
						flexWrap: "wrap",
					}}>
					<input
						type="text"
						aria-label="Tìm theo tên tài liệu"
						placeholder="Nhập tên tài liệu..."
						className="tm-input"
						style={{ flex: "1 1 260px", margin: 0 }}
						value={filters.search}
						onChange={(e) => changeFilter("search", e.target.value)}
					/>
					{hasActiveFilter && (
						<button
							type="button"
							className="tm-btn tm-btn--ghost"
							onClick={resetAllFilters}>
							Xóa bộ lọc
						</button>
					)}
				</div>

				{/* Lọc theo lớp */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: "0.45rem",
						flexWrap: "wrap",
					}}>
					<span
						style={{
							fontSize: "0.85rem",
							fontWeight: 600,
							color: "#475569",
							marginRight: "0.2rem",
						}}>
						Lớp:
					</span>
					<button
						type="button"
						style={filterBtnStyle(filters.grade === "")}
						onClick={() => changeFilter("grade", "")}>
						Tất cả
					</button>
					{visibleGrades.map((g) => (
						<button
							key={g}
							type="button"
							style={filterBtnStyle(String(filters.grade) === String(g))}
							onClick={() => changeFilter("grade", String(g))}>
							Lớp {g}
						</button>
					))}
				</div>

				{/* Lọc theo học kỳ */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: "0.45rem",
						flexWrap: "wrap",
					}}>
					<span
						style={{
							fontSize: "0.85rem",
							fontWeight: 600,
							color: "#475569",
							marginRight: "0.2rem",
						}}>
						Học kỳ:
					</span>
					{SEMESTER_OPTIONS.map((sem) => (
						<button
							key={sem.value || "all"}
							type="button"
							style={filterBtnStyle(filters.semester === sem.value)}
							onClick={() => changeFilter("semester", sem.value)}>
							{sem.label}
						</button>
					))}
				</div>

				{/* Lọc theo chương
				{chapterOptions.length > 0 && (
					<div
						style={{
							display: "flex",
							alignItems: "center",
							gap: "0.45rem",
							flexWrap: "wrap",
						}}>
						<span
							style={{
								fontSize: "0.85rem",
								fontWeight: 600,
								color: "#475569",
								marginRight: "0.2rem",
							}}>
							Chương:
						</span>
						<button
							type="button"
							style={filterBtnStyle(filters.chapter === "")}
							onClick={() => changeFilter("chapter", "")}>
							Tất cả chương
						</button>
						{chapterOptions.map((chapter) => (
							<button
								key={chapter}
								type="button"
								style={filterBtnStyle(filters.chapter === chapter)}
								onClick={() => changeFilter("chapter", chapter)}>
								{chapter}
							</button>
						))}
					</div>
				)} */}

				{/* Sắp xếp */}
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: "0.45rem",
						flexWrap: "wrap",
					}}>
					<span
						style={{
							fontSize: "0.85rem",
							fontWeight: 600,
							color: "#475569",
							marginRight: "0.2rem",
						}}>
						Sắp xếp:
					</span>
					{SORT_OPTIONS.map((opt) => (
						<button
							key={opt.value}
							type="button"
							style={filterBtnStyle(filters.sort === opt.value)}
							onClick={() => changeFilter("sort", opt.value)}>
							{opt.label}
						</button>
					))}
				</div>
			</div>

			{loading ? (
				<LoadingState message="Đang tải danh sách tài liệu..." />
			) : materials.length === 0 ? (
				<p className="tm-state">Không tìm thấy tài liệu phù hợp.</p>
			) : (
				<div className="tm-docs">
					{materials.map((mat) => (
						<article
							key={mat._id}
							className="tm-doc">
							<div className="tm-meta">
								{mat.grade && <span className="tm-tag">Lớp {mat.grade}</span>}
								{mat.semester && (
									<span className="tm-tag">
										Học kỳ {mat.semester === "1" ? "I" : "II"}
									</span>
								)}
								{mat.chapter && <span className="tm-tag">{mat.chapter}</span>}
							</div>
							<h2
								className="tm-doc__title"
								title={mat.title}>
								{mat.title}
							</h2>
							<div className="tm-doc__actions">
								<Link
									to={`/materials/${mat._id}`}
									onClick={(event) => {
										if (
										STUDENT_ROLES.includes(user?.role) &&
											mat.grade != null &&
										Number(studentGrade) !== Number(mat.grade)
										) {
											event.preventDefault();
											toast.warning(
												studentGrade == null
													? "Tài khoản của bạn chưa được admin gán khối lớp nên chưa thể đọc tài liệu."
													: `Tài liệu này dành cho lớp ${mat.grade}; tài khoản của bạn thuộc lớp ${studentGrade} nên không thể đọc tài liệu.`,
											);
										}
									}}
									className="tm-btn tm-btn--ghost">
									Xem tài liệu
								</Link>
								{canManage(user, mat.uploadedBy?._id) && (
									<div className="tm-actions">
										<Link
											to={`/materials/${mat._id}/edit`}
											className="tm-action">
											Sửa
										</Link>
										<button
											type="button"
											onClick={() => handleDelete(mat._id)}
											className="tm-danger">
											Xóa
										</button>
									</div>
								)}
							</div>
						</article>
					))}
				</div>
			)}

			<Pager
				page={page}
				totalPages={totalPages}
				onChange={setPage}
				label="Phân trang tài liệu"
			/>
		</div>
	);
};

export default MaterialList;
