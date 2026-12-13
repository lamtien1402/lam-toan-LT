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
import { canManage, GRADES, TEACHER_ROLES } from "../../constants";
import LoadingState from "../../components/LoadingState";

const MATERIALS_PER_PAGE = 12;

const MaterialList = () => {
	const [materials, setMaterials] = useState([]);
	const [loading, setLoading] = useState(true);
	const [total, setTotal] = useState(0);
	const [totalPages, setTotalPages] = useState(1);
	const [page, setPage] = useState(1);
	const [chapterOptions, setChapterOptions] = useState([]);
	const { user } = useAuth();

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
		setFilters({ ...filters, [key]: value });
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
		// eslint-disable-next-line react-hooks/set-state-in-effect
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

			<div className="tm-filters tm-filters--five">
				<input
					type="text"
					aria-label="Tìm theo tên tài liệu"
					placeholder="Nhập tên tài liệu..."
					className="tm-input"
					value={filters.search}
					onChange={(e) => changeFilter("search", e.target.value)}
				/>
				<select
					aria-label="Lọc theo lớp"
					className="tm-input"
					value={filters.grade}
					onChange={(e) => changeFilter("grade", e.target.value)}>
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
					aria-label="Lọc theo học kỳ"
					className="tm-input"
					value={filters.semester}
					onChange={(e) => changeFilter("semester", e.target.value)}>
					<option value="">Tất cả học kỳ</option>
					<option value="1">Học kỳ I</option>
					<option value="2">Học kỳ II</option>
				</select>
				<select
					aria-label="Lọc theo chương"
					className="tm-input"
					value={filters.chapter}
					onChange={(e) => changeFilter("chapter", e.target.value)}>
					<option value="">Tất cả chương</option>
					{chapterOptions.map((chapter) => (
						<option key={chapter} value={chapter}>
							{chapter}
						</option>
					))}
				</select>
				<select
					aria-label="Sắp xếp tài liệu"
					className="tm-input"
					value={filters.sort}
					onChange={(e) => changeFilter("sort", e.target.value)}>
					<option value="-createdAt">Mới nhất trước</option>
					<option value="createdAt">Cũ nhất trước</option>
					<option value="title">Tên A-Z</option>
				</select>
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
											user?.role === "student" &&
											mat.grade != null &&
											Number(user.grade) !== Number(mat.grade)
										) {
											event.preventDefault();
											toast.warning(
												user.grade == null
													? "Tài khoản của bạn chưa được admin gán khối lớp nên chưa thể đọc tài liệu."
													: `Tài liệu này dành cho lớp ${mat.grade}; tài khoản của bạn thuộc lớp ${user.grade} nên không thể đọc tài liệu.`,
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
