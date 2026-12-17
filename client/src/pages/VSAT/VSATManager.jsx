import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import Icon from "../../components/Icon";
import LoadingState from "../../components/LoadingState";
import MathEditor from "../../components/MathEditor";
import VSATImageField from "../../components/VSATImageField";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";

const ABCD = ["A", "B", "C", "D"];
const ABCDEF = ["A", "B", "C", "D", "E", "F"];
const blankStatement = () => ({ content: "", correct: true });
const blankTF = () => ({ prompt: "", imageUrl: "", statements: Array.from({ length: 4 }, blankStatement) });
const blankMCQ = () => ({ prompt: "", imageUrl: "", options: ABCD.map((label) => ({ label, text: "" })), correctAnswer: "A" });
const blankGroup = () => ({ passage: "", imageUrl: "", questions: Array.from({ length: 3 }, blankMCQ) });
const blankMatch = () => ({ prompt: "", imageUrl: "", leftItems: Array.from({ length: 4 }, () => ({ content: "", correctOption: "A" })), rightOptions: ABCDEF.map((label) => ({ label, text: "" })) });
const blankShort = () => ({ prompt: "", imageUrl: "", acceptedAnswersText: "", explanation: "" });
const blankExam = () => ({ title: "", description: "", isActive: true, sections: { trueFalse: Array.from({ length: 9 }, blankTF), mcqGroups: [blankGroup(), blankGroup()], matching: Array.from({ length: 5 }, blankMatch), shortAnswer: Array.from({ length: 5 }, blankShort) } });

const toEditableExam = (exam) => ({
	title: exam.title || "",
	description: exam.description || "",
	isActive: exam.isActive !== false,
	sections: {
		trueFalse: (exam.sections?.trueFalse || []).map((question) => ({ ...question, statements: question.statements.map((statement) => ({ ...statement })) })),
		mcqGroups: (exam.sections?.mcqGroups || []).map((group) => ({ ...group, questions: group.questions.map((question) => ({ ...question, options: question.options.map((option) => ({ ...option })) })) })),
		matching: (exam.sections?.matching || []).map((question) => ({ ...question, leftItems: question.leftItems.map((item) => ({ ...item })), rightOptions: question.rightOptions.map((option) => ({ ...option })) })),
		shortAnswer: (exam.sections?.shortAnswer || []).map((question) => ({ ...question, acceptedAnswersText: question.acceptedAnswers.join("; ") })),
	},
});

const splitAnswers = (value) => value.split(/[;\n]+/).map((answer) => answer.trim()).filter(Boolean);

const VSATManager = () => {
	const [exams, setExams] = useState([]);
	const [form, setForm] = useState(blankExam);
	const [editingId, setEditingId] = useState("");
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);

	const loadExams = useCallback(async () => {
		const { data } = await axiosClient.get("/vsat/manage");
		setExams(Array.isArray(data) ? data : []);
	}, []);

	useEffect(() => {
		loadExams().catch((error) => toast.error(getErrorMessage(error, "Chưa tải được danh sách đề VSAT"))).finally(() => setLoading(false));
	}, [loadExams]);

	const resetForm = () => { setEditingId(""); setForm(blankExam()); };
	const updateTF = (index, patch) => setForm((current) => ({ ...current, sections: { ...current.sections, trueFalse: current.sections.trueFalse.map((question, itemIndex) => itemIndex === index ? { ...question, ...patch } : question) } }));
	const updateStatement = (questionIndex, statementIndex, patch) => setForm((current) => ({ ...current, sections: { ...current.sections, trueFalse: current.sections.trueFalse.map((question, index) => index === questionIndex ? { ...question, statements: question.statements.map((statement, subIndex) => subIndex === statementIndex ? { ...statement, ...patch } : statement) } : question) } }));
	const updateGroup = (groupIndex, patch) => setForm((current) => ({ ...current, sections: { ...current.sections, mcqGroups: current.sections.mcqGroups.map((group, index) => index === groupIndex ? { ...group, ...patch } : group) } }));
	const updateGroupQuestion = (groupIndex, questionIndex, patch) => setForm((current) => ({ ...current, sections: { ...current.sections, mcqGroups: current.sections.mcqGroups.map((group, index) => index === groupIndex ? { ...group, questions: group.questions.map((question, qIndex) => qIndex === questionIndex ? { ...question, ...patch } : question) } : group) } }));
	const updateMCQOption = (groupIndex, questionIndex, label, value) => setForm((current) => ({ ...current, sections: { ...current.sections, mcqGroups: current.sections.mcqGroups.map((group, index) => index === groupIndex ? { ...group, questions: group.questions.map((question, qIndex) => qIndex === questionIndex ? { ...question, options: question.options.map((option) => option.label === label ? { ...option, text: value } : option) } : question) } : group) } }));
	const updateMatch = (questionIndex, patch) => setForm((current) => ({ ...current, sections: { ...current.sections, matching: current.sections.matching.map((question, index) => index === questionIndex ? { ...question, ...patch } : question) } }));
	const updateMatchItem = (questionIndex, itemIndex, patch) => setForm((current) => ({ ...current, sections: { ...current.sections, matching: current.sections.matching.map((question, index) => index === questionIndex ? { ...question, leftItems: question.leftItems.map((item, subIndex) => subIndex === itemIndex ? { ...item, ...patch } : item) } : question) } }));
	const updateMatchOption = (questionIndex, label, value) => setForm((current) => ({ ...current, sections: { ...current.sections, matching: current.sections.matching.map((question, index) => index === questionIndex ? { ...question, rightOptions: question.rightOptions.map((option) => option.label === label ? { ...option, text: value } : option) } : question) } }));
	const updateShort = (index, patch) => setForm((current) => ({ ...current, sections: { ...current.sections, shortAnswer: current.sections.shortAnswer.map((question, itemIndex) => itemIndex === index ? { ...question, ...patch } : question) } }));

	const editExam = async (id) => {
		try {
			const { data } = await axiosClient.get(`/vsat/manage/${id}`);
			setEditingId(id);
			setForm(toEditableExam(data));
			window.scrollTo({ top: 0, behavior: "smooth" });
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa tải được đề VSAT"));
		}
	};

	const questionCounts = {
		trueFalse: form.sections.trueFalse.length,
		mcq: form.sections.mcqGroups.reduce((sum, group) => sum + group.questions.length, 0),
		matching: form.sections.matching.length,
		short: form.sections.shortAnswer.length,
	};
	const structureReady = questionCounts.trueFalse === 9 && questionCounts.mcq === 6 && questionCounts.matching === 5 && questionCounts.short === 5 && form.sections.mcqGroups.length > 0 && form.sections.mcqGroups.every((group) => group.questions.length >= 2 && group.questions.length <= 5);

	const saveExam = async (event) => {
		event.preventDefault();
		if (!structureReady) {
			toast.error("Cấu trúc cần đủ 9 Đúng/Sai, 6 trắc nghiệm nhóm (mỗi nhóm 2–5 câu), 5 Ghép hợp và 5 Trả lời ngắn.");
			return;
		}
		const sections = {
			...form.sections,
			shortAnswer: form.sections.shortAnswer.map(({ acceptedAnswersText, ...question }) => ({ ...question, acceptedAnswers: splitAnswers(acceptedAnswersText) })),
		};
		try {
			setSaving(true);
			const payload = { title: form.title, description: form.description, isActive: form.isActive, sections };
			if (editingId) await axiosClient.put(`/vsat/${editingId}`, payload);
			else await axiosClient.post("/vsat", payload);
			await loadExams();
			resetForm();
			toast.success(editingId ? "Đã cập nhật đề VSAT." : "Đã tạo đề VSAT.");
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa lưu được đề VSAT"));
		} finally {
			setSaving(false);
		}
	};

	const removeExam = async (exam) => {
		if (!window.confirm(`Xóa đề “${exam.title}” và toàn bộ kết quả làm đề?`)) return;
		try {
			await axiosClient.delete(`/vsat/${exam._id}`);
			if (editingId === exam._id) resetForm();
			await loadExams();
			toast.success("Đã xóa đề VSAT.");
		} catch (error) {
			toast.error(getErrorMessage(error, "Chưa xóa được đề"));
		}
	};

	if (loading) return <div className="tm-page"><LoadingState message="Đang tải danh sách đề VSAT..." /></div>;

	return (
		<div className="tm-page vsat-admin-page">
			<header className="tm-pagehead vsat-admin-head"><div><span className="tower-kicker"><span>✦</span> QUẢN TRỊ ĐỀ THI</span><h1 className="tm-title">Đề thi thử V-SAT</h1><p>Tạo đề Toán thủ công theo cấu trúc V-SAT hiện hành, hỗ trợ công thức LaTeX và hình minh họa.</p></div><Link to="/vsat" className="tm-btn tm-btn--ghost">Xem trang học sinh ↗</Link></header>
			<div className="vsat-standard-banner"><span className="vsat-standard-banner__icon">25</span><div><strong>Cấu trúc Toán V-SAT · 150 điểm · 90 phút</strong><span>9 Đúng/Sai · 6 trắc nghiệm theo nhóm · 5 Ghép hợp · 5 Trả lời ngắn</span></div><span className={structureReady ? "vsat-structure-status is-ready" : "vsat-structure-status"}>{structureReady ? "✓ Đủ cấu trúc" : "Đang hoàn thiện"}</span></div>

			<div className="vsat-admin-layout">
				<form onSubmit={saveExam} className="vsat-admin-form">
					<section className="tm-sheet vsat-admin-info"><div className="vsat-admin-info__heading"><span className="tower-admin-section__icon">01</span><div><h2>Thông tin đề</h2><p>Đề được lưu ở trạng thái mở hoặc nháp theo lựa chọn của bạn.</p></div></div><div className="tm-field"><label className="tm-label" htmlFor="vsat-title">Tên đề thi</label><input id="vsat-title" className="tm-input" required maxLength={120} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="Ví dụ: Đề luyện tập V-SAT Toán số 01" /></div><div className="tm-field"><label className="tm-label" htmlFor="vsat-description">Mô tả</label><textarea id="vsat-description" className="tm-input" rows={2} maxLength={500} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Chuyên đề hoặc ghi chú cho học sinh" /></div><label className="vsat-publish-toggle"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} /><span><strong>Mở đề cho học sinh</strong><small>Chỉ đề đang mở mới xuất hiện trong danh sách làm bài.</small></span></label></section>

					<details className="tm-sheet vsat-admin-section" open>
						<summary><span className="vsat-part-number">I</span><span><strong>Trắc nghiệm Đúng / Sai</strong><small>{questionCounts.trueFalse} / 9 câu · mỗi câu 4 mệnh đề</small></span><b>{questionCounts.trueFalse}/9</b></summary>
						<div className="vsat-section-body">{form.sections.trueFalse.map((question, index) => <article className="vsat-admin-question" key={index}>
							<div className="vsat-admin-question__heading"><span className="vsat-question-number">{index + 1}</span><strong>Câu {index + 1}</strong><small>Điểm tối đa 6</small></div>
							<MathEditor id={`vsat-tf-${index}`} label="Phần dẫn / tình huống" value={question.prompt} onChange={(value) => updateTF(index, { prompt: value })} rows={2} />
							<VSATImageField value={question.imageUrl} onChange={(imageUrl) => updateTF(index, { imageUrl })} />
							<div className="vsat-subitems">{question.statements.map((statement, statementIndex) => <div className="vsat-subitem" key={statementIndex}><span className="vsat-subitem__number">{String.fromCharCode(97 + statementIndex)}</span><MathEditor id={`vsat-tf-${index}-${statementIndex}`} label={`Mệnh đề ${String.fromCharCode(97 + statementIndex)}`} value={statement.content} onChange={(value) => updateStatement(index, statementIndex, { content: value })} rows={2} /><label className="vsat-correct-select"><span>Kết quả</span><select className="tm-input" value={String(statement.correct)} onChange={(event) => updateStatement(index, statementIndex, { correct: event.target.value === "true" })}><option value="true">Đúng</option><option value="false">Sai</option></select></label></div>)}</div>
						</article>)}</div>
					</details>

					<details className="tm-sheet vsat-admin-section">
						<summary><span className="vsat-part-number">II</span><span><strong>Trắc nghiệm 4 lựa chọn theo nhóm</strong><small>{questionCounts.mcq} / 6 câu · mỗi nhóm dùng chung phần dẫn</small></span><b>{questionCounts.mcq}/6</b></summary>
						<div className="vsat-section-body"><p className="vsat-section-note">Mỗi nhóm có từ 2–5 câu hỏi liên quan cùng văn bản, bảng, đồ thị hoặc tình huống.</p>
							{form.sections.mcqGroups.map((group, groupIndex) => <article className="vsat-admin-group" key={groupIndex}><div className="vsat-admin-group__heading"><span>NHÓM {groupIndex + 1}</span><strong>{group.questions.length} câu</strong>{form.sections.mcqGroups.length > 1 && <button type="button" className="tower-remove" onClick={() => setForm((current) => ({ ...current, sections: { ...current.sections, mcqGroups: current.sections.mcqGroups.filter((_, index) => index !== groupIndex) } }))}>Xóa nhóm</button>}</div><MathEditor id={`vsat-mcq-group-${groupIndex}`} label="Văn bản / dữ kiện chung" value={group.passage} onChange={(value) => updateGroup(groupIndex, { passage: value })} rows={3} /><VSATImageField value={group.imageUrl} onChange={(imageUrl) => updateGroup(groupIndex, { imageUrl })} />
								{group.questions.map((question, questionIndex) => <div className="vsat-admin-mcq" key={questionIndex}><div className="vsat-admin-question__heading"><span className="vsat-question-number">{10 + form.sections.mcqGroups.slice(0, groupIndex).reduce((sum, item) => sum + item.questions.length, 0) + questionIndex}</span><strong>Câu trắc nghiệm {questionIndex + 1}</strong><small>6 điểm</small>{group.questions.length > 2 && <button type="button" className="tower-remove" onClick={() => updateGroup(groupIndex, { questions: group.questions.filter((_, index) => index !== questionIndex) })}>Xóa câu</button>}</div><MathEditor id={`vsat-mcq-${groupIndex}-${questionIndex}`} label="Câu hỏi" value={question.prompt} onChange={(value) => updateGroupQuestion(groupIndex, questionIndex, { prompt: value })} rows={2} /><VSATImageField value={question.imageUrl} onChange={(imageUrl) => updateGroupQuestion(groupIndex, questionIndex, { imageUrl })} /><div className="vsat-admin-options">{ABCD.map((label) => <div className="vsat-admin-option" key={label}><span>{label}</span><MathEditor id={`vsat-mcq-opt-${groupIndex}-${questionIndex}-${label}`} label={`Phương án ${label}`} value={question.options.find((option) => option.label === label)?.text || ""} onChange={(value) => updateMCQOption(groupIndex, questionIndex, label, value)} rows={1} /></div>)}</div><label className="vsat-correct-select"><span>Đáp án đúng</span><select className="tm-input" value={question.correctAnswer} onChange={(event) => updateGroupQuestion(groupIndex, questionIndex, { correctAnswer: event.target.value })}>{ABCD.map((label) => <option key={label}>{label}</option>)}</select></label></div>)}
								<div className="vsat-admin-group__actions"><button type="button" className="tm-btn tm-btn--ghost" disabled={questionCounts.mcq >= 6 || group.questions.length >= 5} onClick={() => updateGroup(groupIndex, { questions: [...group.questions, blankMCQ()] })}>＋ Thêm câu vào nhóm</button></div>
							</article>)}
							<button type="button" className="tm-btn tm-btn--ghost" disabled={questionCounts.mcq >= 6} onClick={() => setForm((current) => ({ ...current, sections: { ...current.sections, mcqGroups: [...current.sections.mcqGroups, blankGroup()] } }))}>＋ Thêm nhóm câu hỏi</button>
						</div>
					</details>

					<details className="tm-sheet vsat-admin-section">
						<summary><span className="vsat-part-number">III</span><span><strong>Trắc nghiệm Ghép hợp</strong><small>{questionCounts.matching} / 5 câu · 4 cặp ghép / câu</small></span><b>{questionCounts.matching}/5</b></summary>
						<div className="vsat-section-body">{form.sections.matching.map((question, index) => <article className="vsat-admin-question" key={index}><div className="vsat-admin-question__heading"><span className="vsat-question-number">{16 + index}</span><strong>Câu Ghép hợp {index + 1}</strong><small>4 cặp · tối đa 6 điểm</small></div><MathEditor id={`vsat-match-${index}`} label="Phần dẫn / yêu cầu ghép" value={question.prompt} onChange={(value) => updateMatch(index, { prompt: value })} rows={2} /><VSATImageField value={question.imageUrl} onChange={(imageUrl) => updateMatch(index, { imageUrl })} /><div className="vsat-match-columns"><div><h3>Cột 1 · Nội dung cần ghép</h3>{question.leftItems.map((item, itemIndex) => <div className="vsat-match-row" key={itemIndex}><span>{itemIndex + 1}</span><MathEditor id={`vsat-match-left-${index}-${itemIndex}`} label={`Ý ${itemIndex + 1}`} value={item.content} onChange={(value) => updateMatchItem(index, itemIndex, { content: value })} rows={2} /><label className="vsat-correct-select"><span>Nối với</span><select className="tm-input" value={item.correctOption} onChange={(event) => updateMatchItem(index, itemIndex, { correctOption: event.target.value })}>{ABCDEF.map((label) => <option key={label}>{label}</option>)}</select></label></div>)}</div><div><h3>Cột 2 · Phương án A–F</h3>{question.rightOptions.map((option) => <div className="vsat-match-option" key={option.label}><span>{option.label}</span><MathEditor id={`vsat-match-right-${index}-${option.label}`} label={`Phương án ${option.label}`} value={option.text} onChange={(value) => updateMatchOption(index, option.label, value)} rows={2} /></div>)}</div></div></article>)}</div>
					</details>

					<details className="tm-sheet vsat-admin-section">
						<summary><span className="vsat-part-number">IV</span><span><strong>Trắc nghiệm Trả lời ngắn</strong><small>{questionCounts.short} / 5 câu · chấp nhận số thập phân, phân số hoặc số âm</small></span><b>{questionCounts.short}/5</b></summary>
						<div className="vsat-section-body">{form.sections.shortAnswer.map((question, index) => <article className="vsat-admin-question" key={index}><div className="vsat-admin-question__heading"><span className="vsat-question-number">{21 + index}</span><strong>Câu Trả lời ngắn {index + 1}</strong><small>6 điểm</small></div><MathEditor id={`vsat-short-${index}`} label="Câu hỏi" value={question.prompt} onChange={(value) => updateShort(index, { prompt: value })} rows={3} /><VSATImageField value={question.imageUrl} onChange={(imageUrl) => updateShort(index, { imageUrl })} /><div className="tm-field"><label className="tm-label" htmlFor={`vsat-answer-${index}`}>Đáp án chấp nhận</label><textarea id={`vsat-answer-${index}`} className="tm-input" required rows={2} value={question.acceptedAnswersText} onChange={(event) => updateShort(index, { acceptedAnswersText: event.target.value })} placeholder="Ví dụ: 3; 3.0; 6/2 (phân cách bằng dấu ; hoặc xuống dòng)" /><small>Hệ thống tự chuẩn hóa dấu phẩy thập phân và phân số tương đương.</small></div><div className="tm-field"><label className="tm-label" htmlFor={`vsat-explanation-${index}`}>Lời giải / ghi chú (không bắt buộc)</label><textarea id={`vsat-explanation-${index}`} className="tm-input" rows={2} value={question.explanation || ""} onChange={(event) => updateShort(index, { explanation: event.target.value })} /></div></article>)}</div>
					</details>

					<div className="vsat-admin-submit"><button type="button" className="tm-btn tm-btn--ghost" onClick={resetForm}>Tạo đề mới</button><button type="submit" className="tm-btn tm-btn--primary" disabled={saving || !structureReady}>{saving ? "Đang lưu đề..." : editingId ? "Lưu thay đổi" : "Tạo đề V-SAT"}</button></div>
				</form>

				<aside className="tm-sheet vsat-admin-list"><div className="vsat-admin-list__head"><div><h2>Đề đã tạo</h2><p>{exams.length} đề VSAT</p></div><span>{exams.length}</span></div>{exams.map((exam) => <article className="vsat-admin-list__item" key={exam._id}><button type="button" onClick={() => editExam(exam._id)}><span className={exam.isActive ? "vsat-admin-list__status is-open" : "vsat-admin-list__status"}>{exam.isActive ? "Mở" : "Nháp"}</span><strong>{exam.title}</strong><small>Toán · 90 phút · 150 điểm</small></button><button type="button" className="vsat-admin-list__delete" aria-label={`Xóa ${exam.title}`} onClick={() => removeExam(exam)}><Icon name="close" /></button></article>)}{!exams.length && <p className="vsat-admin-list__empty">Chưa có đề. Tạo đề đầu tiên tại biểu mẫu.</p>}</aside>
			</div>
		</div>
	);
};

export default VSATManager;
