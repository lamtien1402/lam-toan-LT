import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { canManage, formatDate } from "../../constants";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";
import LoadingState from "../../components/LoadingState";

const MaterialDetail = () => {
	const { id } = useParams();
	const navigate = useNavigate();
	const { user } = useAuth();
	const [material, setMaterial] = useState(null);
	const [loadError, setLoadError] = useState("");

	useEffect(() => {
		if (user?.role === "guest") return;
		axiosClient
			.get(`/materials/${id}`)
			.then(({ data }) => {
				if (data.type !== "file") {
					navigate("/materials", { replace: true });
					return;
				}
				setMaterial(data);
			})
			.catch((error) => {
				setLoadError(getErrorMessage(error, "Không thể tải tài liệu"));
			});
	}, [id, navigate, user?.role]);

	if (user?.role === "guest")
		return (
			<div className="tm-state" role="alert">
				Vai trò không thích hợp
			</div>
		);

	if (loadError)
		return (
			<div className="tm-state" role="alert">
				<p>{loadError}</p>
				<button className="tm-btn tm-btn--ghost" onClick={() => navigate("/materials")}>
					Về kho tài liệu
				</button>
			</div>
		);

	if (!material) return <LoadingState message="Đang tải tài liệu..." />;

	const isPdf = /\.pdf($|\?)/i.test(material.fileUrl ?? "");

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<div>
					<h1 className="tm-title">{material.title}</h1>
					<p className="tm-meta">
						{material.grade && (
							<span className="tm-tag">Lớp {material.grade}</span>
						)}
						{material.semester && (
							<span className="tm-tag">
								Học kỳ {material.semester === "1" ? "I" : "II"}
							</span>
						)}
						{material.chapter && <span className="tm-tag">{material.chapter}</span>}
						{material.uploadedBy?.name && (
							<span>{material.uploadedBy.name}</span>
						)}
						<span>{formatDate(material.createdAt)}</span>
					</p>
				</div>
				<div className="tm-actions">
					<Link
						to="/materials"
						className="tm-btn tm-btn--ghost">
						Về kho tài liệu
					</Link>
					{canManage(user, material.uploadedBy?._id) && (
						<Link
							to={`/materials/${id}/edit`}
							className="tm-btn tm-btn--ghost">
							Sửa
						</Link>
					)}
				</div>
			</header>

			{material.description && (
				<p className="tm-subtitle">{material.description}</p>
			)}

			<section className="tm-sheet tm-stack">
				<a
					href={material.fileUrl}
					target="_blank"
					rel="noreferrer"
					className="tm-btn tm-btn--primary">
					Mở hoặc tải file
				</a>
				{isPdf && (
					<iframe
						className="tm-pdf"
						src={material.fileUrl}
						title={material.title}
					/>
				)}
			</section>
		</div>
	);
};

export default MaterialDetail;
