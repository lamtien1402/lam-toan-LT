import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import DetailedSolutionBadge from "../../components/DetailedSolutionBadge";
import { toast } from "react-toastify";
import Icon from "../../components/Icon";
import LoadingState from "../../components/LoadingState";
import VSATQuestionEditor from "./VSATQuestionEditor";
import QuestionPicker from "./QuestionPicker";
import { factories, incomplete } from "./questionDraft";
import { splitAnswers } from "./vsatAnswerKey";
import { appendQuestions, getParts } from "./vsatSections";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";

const blankExam = () => ({
	title: "", description: "", durationMinutes: 90, isActive: true,
	sections: { trueFalse: [], mcqGroups: [], matching: [], shortAnswer: [] },
});

const VSATManager = () => {
	const navigate = useNavigate();
	const [params] = useSearchParams();
	const [exams, setExams] = useState([]);
	const [form, setForm] = useState(() => params.has("new") ? blankExam() : null);
	const [selected, select] = useState(1);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		axiosClient.get("/vsat/manage")
			.then(({ data }) => setExams(Array.isArray(data) ? data : []))
			.catch((error) => toast.error(getErrorMessage(error, "Chưa tải được danh sách đề VSAT")))
			.finally(() => setLoading(false));
	}, []);

	const openForm = (exam) => {
		setForm(exam);
		select(1);
		window.scrollTo({ top: 0 });
		if (!exam && params.has("new")) navigate("/admin/vsat", { replace: true });
	};

	const editExam = async (id) => {
		try {
			const { data } = await axiosClient.get(`/vsat/manage/${id}`);
			openForm({
				...data,
				sections: {
					...data.sections,
					shortAnswer: data.sections.shortAnswer.map((q) => ({ ...q, acceptedAnswersText: q.acceptedAnswers.join("; ") })),
				},
			});
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa tải được đề VSAT"));
		}
	};

	const removeExam = async (exam) => {
		if (!window.confirm(`Xóa đề “${exam.title}” và toàn bộ kết quả làm đề?`)) return;
		try {
			await axiosClient.delete(`/vsat/${exam._id}`);
			setExams((prev) => prev.filter((item) => item._id !== exam._id));
			toast.success("Đã xóa đề VSAT.");
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa xóa được đề"));
		}
	};

	if (loading) return <div className="tm-page"><LoadingState message="Đang tải danh sách đề VSAT..." /></div>;
	if (!form) return (
		<div className="tm-page vsat-admin-page">
			<header className="tm-pagehead vsat-admin-head">
				<h1 className="tm-title">Đề thi thử VSAT</h1>
				<div className="tm-actions">
					<Link className="tm-btn tm-btn--ghost" to="/admin/vsat/history">Lịch sử làm bài</Link>
					<Link className="tm-btn tm-btn--ghost" to="/admin/vsat/topics">Quản lý chủ đề</Link>
					<button type="button" className="tm-btn tm-btn--primary" onClick={() => openForm(blankExam())}>Tạo đề VSAT</button>
				</div>
			</header>
			<section className="tm-sheet vsat-library">
				<div className="vsat-compose-bar">
					<strong>Đề đã tạo ({exams.length})</strong><Link to="/vsat">Xem trang học sinh ↗</Link>
				</div>
				{exams.map((exam) => (
					<article className="vsat-admin-list__item" key={exam._id}>
						<button type="button" onClick={() => editExam(exam._id)}>
							<span className={exam.isActive ? "vsat-admin-list__status is-open" : "vsat-admin-list__status"}>{exam.isActive ? "Đang mở" : "Chưa mở"}</span>
							<strong>{exam.title}</strong>
							{exam.hasDetailedSolutions && <DetailedSolutionBadge />}
							<small>{exam.durationMinutes} phút · {exam.questionCount} câu · {exam.maxScore} điểm · Chỉnh sửa</small>
						</button>
						<Link className="tm-btn tm-btn--ghost" to={`/admin/vsat/history?exam=${exam._id}`}>Bảng điểm</Link>
						<button type="button" className="vsat-admin-list__delete" aria-label={`Xóa ${exam.title}`} onClick={() => removeExam(exam)}>
							<Icon name="close" />
						</button>
					</article>
				))}
				{!exams.length && <p className="vsat-admin-list__empty">Chưa có đề VSAT.</p>}
			</section>
		</div>
	);

	const parts = getParts(form.sections);
	const rows = parts.flatMap((part) => part.rows);
	const active = rows[selected - 1];
	const total = Number(rows.reduce((sum, row) => sum + Number(row.question.points ?? 6), 0).toFixed(2));
	const count = (type) => parts.find((part) => part.type === type)?.rows.length ?? 0;
	const update = (patch) => setForm((prev) => ({ ...prev, ...patch }));

	function showAdded(sections, question) {
		update({ sections });
		select(getParts(sections).flatMap((part) => part.rows).find((row) => row.question === question).number);
	}

	function add(type, groupIndex) {
		const question = factories[type]();
		if (groupIndex === undefined) {
			showAdded(appendQuestions(form.sections, [{ type, question }]), question);
			return;
		}
		const mcqGroups = form.sections.mcqGroups.map((group, i) =>
			i === groupIndex ? { ...group, questions: [...group.questions, question] } : group);
		showAdded({ ...form.sections, mcqGroups }, question);
	}

	function importQuestions(imported) {
		const first = imported.find(incomplete) || imported[0];
		showAdded(appendQuestions(form.sections, imported), first.question);
		toast.success(`Đã thêm ${imported.length} câu vào đề.`);
	}

	function changeQuestion(patch, editGroup = false) {
		const { type, sectionIndex, subIndex } = active;
		const replace = (list, index) => patch === null
			? list.filter((_, i) => i !== index)
			: list.map((item, i) => i === index ? { ...item, ...patch } : item);
		setForm((prev) => {
			if (!prev || prev._id !== form._id) return prev;
			const sections = { ...prev.sections };
			if (type !== "mcq") sections[type] = replace(sections[type], sectionIndex);
			else if (editGroup) sections.mcqGroups = replace(sections.mcqGroups, sectionIndex);
			else sections.mcqGroups = sections.mcqGroups.map((group, i) => i === sectionIndex
				? { ...group, questions: replace(group.questions, subIndex) } : group
			).filter((group) => group.questions.length);
			return { ...prev, sections };
		});
	}

	async function saveExam(event) {
		event.preventDefault();
		if (saving) return;
		if (!form.title.trim()) return toast.error("Vui lòng nhập tên đề.");
		if (!rows.length || total <= 0) return toast.error("Thêm ít nhất một câu và đặt tổng điểm lớn hơn 0.");
		const invalid = rows.find(incomplete);
		if (invalid) {
			select(invalid.number);
			toast.error(`Câu ${invalid.number} ${incomplete(invalid)}.`);
			return;
		}
		const { title, description, durationMinutes, isActive } = form;
		const sections = {
			...form.sections,
			shortAnswer: form.sections.shortAnswer.map(({ acceptedAnswersText, ...question }) =>
				({ ...question, acceptedAnswers: splitAnswers(acceptedAnswersText) })),
		};
		const payload = { title, description, durationMinutes, isActive, sections };
		try {
			setSaving(true);
			const { data } = form._id
				? await axiosClient.put(`/vsat/${form._id}`, payload)
				: await axiosClient.post("/vsat", payload);
			setExams((prev) => [data, ...prev.filter((item) => item._id !== data._id)]);
			toast.success(isActive ? "Đã mở đề trên trang Thi thử V-SAT." : "Đã lưu đề nháp.");
			openForm(null);
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa lưu được đề VSAT"));
		} finally {
			setSaving(false);
		}
	}

	return (
		<div className="tm-page vsat-admin-page">
			<header className="tm-pagehead vsat-admin-head">
				<h1 className="tm-title">{form._id ? "Chỉnh sửa đề V-SAT" : "Tạo đề V-SAT"}</h1>
				<button className="tm-btn tm-btn--ghost" disabled={saving} onClick={() => {
					if (window.confirm("Quay lại danh sách và bỏ thay đổi chưa lưu?")) openForm(null);
				}}>← Danh sách đề</button>
			</header>
			<form className="vsat-admin-form" onSubmit={saveExam}>
				{!form._id && <div className="tm-actions">
					<button type="submit" className="tm-btn tm-btn--primary" disabled={saving || !rows.length}>
						{saving ? "Đang lưu…" : form.isActive ? "Tạo và mở đề" : "Lưu nháp"}
					</button>
				</div>}
				<section className="tm-sheet vsat-setup">
					<label className="tm-label">Tên đề thi
						<input id="vsat-title" className="tm-input" required maxLength={120} value={form.title}
							onChange={(e) => update({ title: e.target.value })} placeholder="Ví dụ: V-SAT Toán · Hàm số và đồ thị" />
					</label>
					<label className="tm-label">Thời gian (phút)
						<input type="number" className="tm-input" required min="1" max="180" value={form.durationMinutes}
							onChange={(e) => update({ durationMinutes: e.target.value })} />
					</label>
					<label className="tm-label">Mô tả (tùy chọn)
						<input className="tm-input" maxLength={500} value={form.description}
							onChange={(e) => update({ description: e.target.value })} placeholder="Lời nhắn cho học sinh" />
					</label>
				</section>
				<QuestionPicker rows={rows} parts={parts} selected={selected} select={select} total={total}
					count={count} add={add} importQuestions={importQuestions} saving={saving} />
				{active && (
					<VSATQuestionEditor key={selected} row={active} patch={(patch) => changeQuestion(patch)}
						patchGroup={(patch) => changeQuestion(patch, true)} canAdd={count("mcq") < 100}
						addToGroup={() => add("mcq", active.sectionIndex)}
						remove={() => {
							if (!window.confirm(`Xóa câu ${selected} khỏi đề?`)) return;
							changeQuestion(null);
							select(Math.max(1, Math.min(selected, rows.length - 1)));
						}} />
				)}
				<div className="vsat-admin-submit">
					<label className="vsat-publish-toggle">
						<input type="checkbox" checked={form.isActive} onChange={(e) => update({ isActive: e.target.checked })} />
						<strong>Mở đề cho học sinh</strong>
					</label>
					{active && <button type="button" className="tm-btn tm-btn--ghost" disabled={count(active.type) >= 100}
						onClick={() => { add(active.type); document.querySelector(".vsat-picker")?.scrollIntoView(); }}>+ Câu cùng dạng</button>}
					<button type="submit" className="tm-btn tm-btn--primary" disabled={saving || !rows.length}>
						{saving ? "Đang lưu…" : !form.isActive ? "Lưu nháp" : form._id ? "Lưu thay đổi" : "Tạo và mở đề"}
					</button>
				</div>
			</form>
		</div>
	);
};

export default VSATManager;
