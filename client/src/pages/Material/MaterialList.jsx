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
import { canManage, GRADES } from "../../constants";
import LoadingState from "../../components/LoadingState";

const MATERIALS_PER_PAGE = 12;

const MaterialList = () => {
	const [materials, setMaterials] = useState([]);
	const [loading, setLoading] = useState(true);
	const [total, setTotal] = useState(0);
	const [totalPages, setTotalPages] = useState(1);
	const [page, setPage] = useState(1);
	const { user } = useAuth();

	const [filters, setFilters] = useState({
		search: "",
		grade: "",
		topic: "",
		type: "",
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
				{["teacher", "admin"].includes(user?.role) && (
					<div className="tm-actions">
						{/* <Link
							to="/materials/new"
							className="tm-btn tm-btn--ghost">
							<Icon name="edit" />
							Soạn tài liệu
						</Link> */}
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
				<input
					type="text"
					aria-label="Lọc theo chủ đề"
					placeholder="Chủ đề (VD: Tích phân)"
					className="tm-input"
					value={filters.topic}
					onChange={(e) => changeFilter("topic", e.target.value)}
				/>
				<select
					aria-label="Lọc theo loại tài liệu"
					className="tm-input"
					value={filters.type}
					onChange={(e) => changeFilter("type", e.target.value)}>
					<option value="">Mọi loại</option>
					<option value="article">Bài soạn trên web</option>
					<option value="file">File tải lên</option>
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
								<span>{mat.type === "article" ? "Bài soạn" : "File"}</span>
							</div>
							<h2
								className="tm-doc__title"
								title={mat.title}>
								{mat.title}
							</h2>
							<p className="tm-doc__topic">{mat.topic}</p>
							<div className="tm-doc__actions">
								<Link
									to={`/materials/${mat._id}`}
									className="tm-btn tm-btn--ghost">
									{mat.type === "article" ? "Đọc bài" : "Xem tài liệu"}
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
