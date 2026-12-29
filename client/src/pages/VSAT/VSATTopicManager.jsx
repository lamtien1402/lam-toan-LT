import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import LoadingState from "../../components/LoadingState";
import { GRADES } from "../../constants";
import axiosClient from "../../services/axiosClient";
import { confirmDialog } from "../../services/dialogs";
import { getErrorMessage } from "../../services/apiError";
import VSATTopicGradeLabel from "./VSATTopicGradeLabel";
import "./vsatTopics.css";

export default function VSATTopicManager() {
	const [topics, setTopics] = useState([]);
	const [exams, setExams] = useState([]);
	const [form, setForm] = useState(null);
	const [search, setSearch] = useState("");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		let current = true;
		Promise.all([axiosClient.get("/vsat/manage/topics"), axiosClient.get("/vsat/manage")])
			.then(([topicResponse, examResponse]) => {
				if (!current) return;
				setTopics(topicResponse.data);
				setExams(examResponse.data);
			})
			.catch((requestError) => {
				if (current) setError(getErrorMessage(requestError, "Chưa tải được danh sách chủ đề"));
			})
			.finally(() => { if (current) setLoading(false); });
		return () => { current = false; };
	}, []);

	const examIds = new Set(exams.map(({ _id }) => _id));
	const visibleExams = exams.filter(({ title }) => title.toLocaleLowerCase("vi").includes(search.trim().toLocaleLowerCase("vi")));

	function openForm(topic) {
		setSearch("");
		setForm({
			_id: topic?._id,
			title: topic?.title ?? "",
			grades: topic?.grades ?? [],
			exams: topic?.exams.filter((id) => examIds.has(id)) ?? [],
		});
	}

	async function saveTopic(event) {
		event.preventDefault();
		if (busy) return;
		const { _id, title, grades, exams: selected } = form;
		if (!title.trim()) return toast.error("Nhập tên chủ đề trước khi lưu.");
		setBusy(true);
		try {
			const payload = { title: title.trim(), grades, exams: selected };
			const { data } = _id
				? await axiosClient.put(`/vsat/manage/topics/${_id}`, payload)
				: await axiosClient.post("/vsat/manage/topics", payload);
			setTopics((prev) => _id ? prev.map((topic) => topic._id === _id ? data : topic) : [data, ...prev]);
			setForm(null);
			toast.success(_id ? "Đã lưu chủ đề." : "Đã tạo phòng chủ đề.");
		} catch (requestError) {
			toast.error(getErrorMessage(requestError, "Chưa lưu được chủ đề"));
		} finally {
			setBusy(false);
		}
	}

	async function deleteTopic(topic) {
		if (busy) return;
		setBusy(true);
		try {
			const confirmed = await confirmDialog({
				title: `Xóa phòng “${topic.title}”?`,
				text: "Các đề và kết quả thi được giữ lại. Đề không thuộc phòng nào khác sẽ chuyển sang Đề thi thử tổng hợp.",
				confirmText: "Xóa phòng", danger: true,
			});
			if (!confirmed) return;
			await axiosClient.delete(`/vsat/manage/topics/${topic._id}`);
			setTopics((prev) => prev.filter(({ _id }) => _id !== topic._id));
			toast.success("Đã xóa phòng chủ đề.");
		} catch (requestError) {
			toast.error(getErrorMessage(requestError, "Chưa xóa được chủ đề"));
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="tm-page">
			<header className="tm-pagehead">
				<h1 className="tm-title">Chủ đề luyện thi V-SAT</h1>
				<div className="tm-actions">
					<Link className="tm-btn tm-btn--ghost" to="/admin/vsat">Về quản lý đề</Link>
					<Link className="tm-btn tm-btn--ghost" to="/vsat">Xem phòng thi</Link>
					{!form && <button type="button" className="tm-btn tm-btn--primary" disabled={busy || loading || Boolean(error)}
						onClick={() => openForm()}>+ Tạo chủ đề</button>}
				</div>
			</header>
			{loading ? <LoadingState message="Đang tải chủ đề V-SAT..." /> : error ? <p role="alert" className="tm-state">{error}</p> : <>
				{form && <form className="tm-sheet tm-stack vsat-topic-form" onSubmit={saveTopic}>
					<h2 className="tm-heading">{form._id ? "Sửa phòng chủ đề" : "Tạo phòng chủ đề"}</h2>
					<label className="tm-field">
						<span className="tm-label">Tên chủ đề</span>
						<input className="tm-input" maxLength={120} required autoFocus disabled={busy}
							placeholder="Ví dụ: Hàm số và đồ thị" value={form.title}
							onChange={(event) => setForm({ ...form, title: event.target.value })} />
					</label>
					<fieldset className="vsat-topic-picker" disabled={busy}>
						<legend>Nội dung lớp (không bắt buộc)</legend>
						<div className="vsat-topic-grade-options">
							{GRADES.map((grade) => (
								<button className="vsat-topic-grade-chip" type="button" key={grade} disabled={busy}
									aria-pressed={form.grades.includes(grade)} onClick={() => setForm((current) => {
										const selected = current.grades.includes(grade);
										return {
											...current,
											grades: selected ? current.grades.filter((item) => item !== grade) : [...current.grades, grade],
										};
									})}>
									Lớp {grade}
								</button>
							))}
						</div>
					</fieldset>
					<fieldset className="vsat-topic-picker" disabled={busy}>
						<legend>Đề trong phòng ({form.exams.length} đã chọn)</legend>
						<p className="tm-meta">Một đề có thể nằm trong nhiều phòng. Học sinh chỉ thấy đề đang mở.</p>
						<input type="search" className="tm-input" aria-label="Tìm đề để thêm" placeholder="Tìm tên đề..."
							value={search} onChange={(event) => setSearch(event.target.value)} />
						<div className="vsat-topic-picker__list">
							{visibleExams.map((exam) => (
								<label className="vsat-topic-picker__choice" key={exam._id}>
									<input type="checkbox" checked={form.exams.includes(exam._id)} onChange={(event) => {
										const checked = event.target.checked;
										setForm((current) => ({
											...current,
											exams: checked ? [...current.exams, exam._id] : current.exams.filter((id) => id !== exam._id),
										}));
									}} />
									<span>{exam.title}</span>
									<small className="tm-tag">{exam.isActive ? "Đang mở" : "Nháp"}</small>
								</label>
							))}
							{!visibleExams.length && <p className="tm-meta">{exams.length ? "Không tìm thấy đề." : "Chưa có đề V-SAT để chọn."}</p>}
						</div>
					</fieldset>
					<div className="tm-actions">
						<button className="tm-btn tm-btn--primary" disabled={busy}>{busy ? "Đang lưu..." : "Lưu chủ đề"}</button>
						<button type="button" className="tm-btn tm-btn--ghost" disabled={busy} onClick={() => setForm(null)}>Hủy</button>
					</div>
				</form>}
				{topics.length ? <ul className="tm-rows">
					{topics.map((topic) => <li className="tm-row" key={topic._id}>
						<div className="tm-row__main">
							<Link className="tm-row__link tm-row__title" to={`/vsat/topics/${topic._id}`}>{topic.title}</Link>
							<div className="tm-meta">
								<span>{topic.exams.filter((id) => examIds.has(id)).length} đề đã xếp</span>
								<VSATTopicGradeLabel grades={topic.grades} />
							</div>
						</div>
						<div className="tm-actions">
							<button type="button" className="tm-btn tm-btn--ghost" disabled={busy || Boolean(form)} onClick={() => openForm(topic)}>Sửa</button>
							<button type="button" className="tm-danger" disabled={busy || Boolean(form)} onClick={() => deleteTopic(topic)}>Xóa</button>
						</div>
					</li>)}
				</ul> : !form && <p className="tm-state">Chưa có chủ đề luyện thi.</p>}
			</>}
		</div>
	);
}
