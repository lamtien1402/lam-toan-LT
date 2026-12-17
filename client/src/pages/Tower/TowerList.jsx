import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../components/Icon";
import LoadingState from "../../components/LoadingState";
import TowerPyramid from "../../components/TowerPyramid";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";

const GRADES = [6, 7, 8, 9, 10, 11, 12];
const COLORS = ["#e69c4b", "#36a39a", "#e27d65", "#8979c5", "#5792c9", "#d69b42"];

const TowerList = () => {
	const [towers, setTowers] = useState([]);
	const [filter, setFilter] = useState("all");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");

	useEffect(() => {
		axiosClient.get("/towers")
			.then(({ data }) => setTowers(Array.isArray(data) ? data : []))
			.catch((requestError) => setError(getErrorMessage(requestError, "Chưa tải được danh sách tháp")))
			.finally(() => setLoading(false));
	}, []);

	const visibleTowers = useMemo(() => towers.filter((tower) => {
		if (filter === "all") return true;
		if (filter === "vsat") return tower.groupType === "vsat";
		return tower.groupType === "grade" && Number(tower.grade) === Number(filter);
	}), [filter, towers]);

	const completed = towers.filter((tower) => tower.floorCount > 0 && tower.passedFloors === tower.floorCount).length;

	if (loading) return <div className="tm-page"><LoadingState message="Đang mở bản đồ lộ trình..." /></div>;

	return (
		<div className="tm-page tm-towers-page">
			<section className="tower-hero">
				<div className="tower-hero__copy">
					<span className="tower-kicker"><span>✦</span> HỌC MỖI NGÀY, TIẾN MỖI TẦNG</span>
					<h1>Tháp lộ trình</h1>
					<p>Chọn một ngọn tháp, chinh phục từng thử thách và tiến gần hơn tới đỉnh cao kiến thức.</p>
					<div className="tower-hero__stats">
						<span><strong>{towers.length}</strong> lộ trình</span>
						<span className="tower-hero__dot" />
						<span><strong>{completed}</strong> tháp đã chinh phục</span>
					</div>
				</div>
				<div className="tower-hero__art" aria-hidden="true">
					<span className="tower-hero__star tower-hero__star--one">✦</span>
					<span className="tower-hero__star tower-hero__star--two">✧</span>
					<TowerPyramid floors={5} passed={3} accent="#f0b251" large />
				</div>
			</section>

			<section className="tower-filterbar" aria-label="Lọc tháp theo khối lớp">
				<div className="tower-filterbar__heading">
					<div><span className="tower-filterbar__eyebrow">BẢN ĐỒ CỦA BẠN</span><h2>Chọn hành trình</h2></div>
					<span className="tower-filterbar__total">{visibleTowers.length} tháp</span>
				</div>
				<div className="tower-filters">
					<button type="button" className={filter === "all" ? "tower-filter is-active" : "tower-filter"} onClick={() => setFilter("all")}>Tất cả <span>{towers.length}</span></button>
					{GRADES.map((grade) => {
						const count = towers.filter((tower) => tower.groupType === "grade" && tower.grade === grade).length;
						return <button key={grade} type="button" className={filter === String(grade) ? "tower-filter is-active" : "tower-filter"} onClick={() => setFilter(String(grade))}>Lớp {grade}<span>{count}</span></button>;
					})}
					<button type="button" className={`tower-filter tower-filter--vsat${filter === "vsat" ? " is-active" : ""}`} onClick={() => setFilter("vsat")}>VSAT<span>{towers.filter((tower) => tower.groupType === "vsat").length}</span></button>
				</div>
			</section>

			{error && <div className="tower-error" role="alert">{error}</div>}
			{visibleTowers.length ? (
				<div className="tower-grid">
					{visibleTowers.map((tower, index) => (
						<Link key={tower._id} to={`/towers/${tower._id}`} className="tower-card" style={{ "--tower-accent": COLORS[index % COLORS.length] }}>
							<div className="tower-card__art"><span className="tower-card__tag">{tower.groupType === "vsat" ? "VSAT" : `KHỐI ${tower.grade}`}</span><TowerPyramid floors={tower.floorCount || 1} passed={tower.passedFloors} accent={COLORS[index % COLORS.length]} /><span className="tower-card__spark tower-card__spark--a">✦</span><span className="tower-card__spark tower-card__spark--b">✧</span></div>
							<div className="tower-card__body">
								<div className="tower-card__titleline"><h3>{tower.title}</h3><span className="tower-card__arrow" aria-hidden="true">↗</span></div>
								<p>{tower.description || (tower.groupType === "vsat" ? "Thử sức với lộ trình VSAT." : `Lộ trình kiến thức dành cho học sinh lớp ${tower.grade}.`)}</p>
								<div className="tower-card__progress"><div className="tower-card__progressmeta"><span>{tower.passedFloors} / {tower.floorCount} tầng</span><strong>{tower.progressPercent}%</strong></div><div className="tower-progress"><span style={{ width: `${tower.progressPercent}%` }} /></div></div>
								<div className="tower-card__footer"><span><Icon name="tower" /> {tower.floorCount} tầng</span><span>{tower.passedFloors === tower.floorCount && tower.floorCount ? "Đã chinh phục ✨" : "Tiếp tục hành trình"}</span></div>
							</div>
						</Link>
					))}
				</div>
			) : (
				<div className="tower-empty"><span>⛰️</span><h2>Chưa có tháp ở bộ lọc này</h2><p>Hãy chọn khối khác hoặc quay lại sau khi quản trị viên thêm lộ trình mới.</p><button className="tm-btn tm-btn--ghost" type="button" onClick={() => setFilter("all")}>Xem tất cả tháp</button></div>
			)}
		</div>
	);
};

export default TowerList;
