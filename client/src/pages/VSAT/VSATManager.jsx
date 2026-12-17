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
const blankMCQ = () => ({ prompt: "", imageUrl: "", points: 6, options: ABCD.map((label) => ({ label, text: "" })), correctAnswer: "A" });
const blankGroup = (count = 3) => ({ passage: "", imageUrl: "", questions: Array.from({ length: count }, blankMCQ) });
const blankMatch = () => ({ prompt: "", imageUrl: "", points: 6, leftItems: Array.from({ length: 4 }, () => ({ content: "", correctOption: "A" })), rightOptions: ABCDEF.map((label) => ({ label, text: "" })) });
const blankShort = () => ({ prompt: "", imageUrl: "", points: 6, acceptedAnswersText: "", explanation: "" });
const blankExam = () => ({ title: "", description: "", isActive: true, sections: { trueFalse: Array.from({ length: 9 }, blankTrueFalse), mcqGroups: [blankGroup(), blankGroup()], matching: Array.from({ length: 5 }, blankMatch), shortAnswer: Array.from({ length: 5 }, blankShort) } });

const blankTrueFalse = () => ({ ...blankTF(), points: 6 });

const resizeQuestions = (items, count, factory) => {
	const next = [...items];
	while (next.length < count) next.push(factory());
	return next.slice(0, count);
};

const resizeMCQGroups = (groups, count) => {
	if (!Number.isInteger(count) || count < 2 || count > 100) return groups;
	const questions = groups.flatMap((group) => group.questions);
	while (questions.length < count) questions.push(blankMCQ());
	questions.length = count;
	let sourceOffset = 0;
	const sourceRanges = groups.map((group) => {
		const start = sourceOffset;
		sourceOffset += group.questions.length;
		return { ...group, start, end: sourceOffset };
	});
	const groupCount = Math.ceil(count / 5);
	const baseSize = Math.floor(count / groupCount);
	const extraQuestions = count % groupCount;
	let offset = 0;
	return Array.from({ length: groupCount }, (_, index) => {
		const size = baseSize + (index < extraQuestions ? 1 : 0);
		const contributors = sourceRanges.filter((group) => group.start < offset + size && group.end > offset);
		const source = contributors[0] || groups[index] || { passage: "", imageUrl: "" };
		const passage = [...new Set(contributors.map((group) => group.passage).filter(Boolean))]
			.map((item, passageIndex) => contributors.length > 1 ? `Dữ kiện ${passageIndex + 1}:\n${item}` : item)
			.join("\n\n");
		const nextGroup = {
			passage: passage || source.passage || "",
			imageUrl: contributors.length > 1 ? contributors.find((group) => group.imageUrl)?.imageUrl || "" : source.imageUrl || "",
			questions: questions.slice(offset, offset + size),
		};
		offset += size;
		return nextGroup;
	});
};

const CountSetting = ({ label, value, min, max, onChange }) => {
	const [draft, setDraft] = useState(String(value));
	useEffect(() => setDraft(String(value)), [value]);
	return (
		<label className="vsat-count-setting" onClick={(event) => event.stopPropagation()}>
			<span>{label}</span>
			<input
				className="tm-input"
				type="number"
				min={min}
				max={max}
				step="1"
				value={draft}
				onChange={(event) => setDraft(event.target.value)}
				onBlur={() => {
					const count = Number(draft);
					if (Number.isInteger(count) && count >= min && count <= max) onChange(count);
					else setDraft(String(value));
				}}
				onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
			/>
		</label>
	);
};

const PointSetting = ({ value, onChange }) => (
	<label className="vsat-point-setting">
		<span>Điểm tối đa</span>
	<input className="tm-input" type="number" min="0" max="1000" step="any" value={value ?? 6} onChange={(event) => onChange(Number(event.target.value))} />
	</label>
);

const SolutionFields = ({ id, question, onChange }) => {
	const enabled = Boolean(question.showExplanation ?? (question.explanation || question.explanationImageUrl));
	return (
		<div className="vsat-solution-editor">
			<label className="vsat-solution-editor__toggle">
				<input type="checkbox" checked={enabled} onChange={(event) => onChange({ showExplanation: event.target.checked })} />
				<span><strong>Thêm lời giải chi tiết</strong><small>Chỉ hiện cho học sinh sau khi nộp bài.</small></span>
			</label>
			{enabled && <div className="vsat-solution-editor__fields">
				<MathEditor id={`${id}-text`} label="Lời giải" value={question.explanation || ""} onChange={(explanation) => onChange({ explanation })} required={false} maxLength={20000} rows={2} />
				<VSATImageField label="Ảnh lời giải (không bắt buộc)" value={question.explanationImageUrl || ""} onChange={(explanationImageUrl) => onChange({ explanationImageUrl })} />
			</div>}
		</div>
	);
};

const toEditableExam = (exam) => ({
	title: exam.title || "",
	description: exam.description || "",
	isActive: exam.isActive !== false,
	sections: {
		trueFalse: (exam.sections?.trueFalse || []).map((question) => ({ ...question, points: question.points ?? 6, statements: question.statements.map((statement) => ({ ...statement })) })),
		mcqGroups: (exam.sections?.mcqGroups || []).map((group) => ({ ...group, questions: group.questions.map((question) => ({ ...question, points: question.points ?? 6, options: question.options.map((option) => ({ ...option })) })) })),
		matching: (exam.sections?.matching || []).map((question) => ({ ...question, points: question.points ?? 6, leftItems: question.leftItems.map((item) => ({ ...item })), rightOptions: question.rightOptions.map((option) => ({ ...option })) })),
		shortAnswer: (exam.sections?.shortAnswer || []).map((question) => ({ ...question, points: question.points ?? 6, acceptedAnswersText: question.acceptedAnswers.join("; ") })),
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
	questionCounts.total = questionCounts.trueFalse + questionCounts.mcq + questionCounts.matching + questionCounts.short;
	const questionStarts = {
		mcq: questionCounts.trueFalse + 1,
		matching: questionCounts.trueFalse + questionCounts.mcq + 1,
		short: questionCounts.trueFalse + questionCounts.mcq + questionCounts.matching + 1,
	};
	const solutionRows = [
		...form.sections.trueFalse.map((question, index) => ({ id: `tf-${index}`, label: `Phần I · Câu ${index + 1}`, question, update: (patch) => updateTF(index, patch) })),
		...form.sections.mcqGroups.flatMap((group, groupIndex) => group.questions.map((question, questionIndex) => ({ id: `mcq-${groupIndex}-${questionIndex}`, label: `Phần II · Câu ${questionStarts.mcq + form.sections.mcqGroups.slice(0, groupIndex).reduce((sum, item) => sum + item.questions.length, 0) + questionIndex}`, question, update: (patch) => updateGroupQuestion(groupIndex, questionIndex, patch) }))),
		...form.sections.matching.map((question, index) => ({ id: `matching-${index}`, label: `Phần III · Câu ${questionStarts.matching + index}`, question, update: (patch) => updateMatch(index, patch) })),
		...form.sections.shortAnswer.map((question, index) => ({ id: `short-${index}`, label: `Phần IV · Câu ${questionStarts.short + index}`, question, update: (patch) => updateShort(index, patch) })),
	];
	const maxScore = [
		...form.sections.trueFalse,
		...form.sections.mcqGroups.flatMap((group) => group.questions),
		...form.sections.matching,
		...form.sections.shortAnswer,
	].reduce((total, question) => total + (Number(question.points) || 0), 0);
	const structureReady = questionCounts.trueFalse > 0 && questionCounts.mcq >= 2 && questionCounts.mcq <= 100 && questionCounts.matching > 0 && questionCounts.short > 0 && maxScore > 0 && form.sections.mcqGroups.length > 0 && form.sections.mcqGroups.every((group) => group.questions.length >= 2 && group.questions.length <= 5);
	const resizeTF = (count) => setForm((current) => ({ ...current, sections: { ...current.sections, trueFalse: resizeQuestions(current.sections.trueFalse, count, blankTrueFalse) } }));
	const resizeMCQ = (count) => setForm((current) => ({ ...current, sections: { ...current.sections, mcqGroups: resizeMCQGroups(current.sections.mcqGroups, count) } }));
	const resizeMatching = (count) => setForm((current) => ({ ...current, sections: { ...current.sections, matching: resizeQuestions(current.sections.matching, count, blankMatch) } }));
	const resizeShort = (count) => setForm((current) => ({ ...current, sections: { ...current.sections, shortAnswer: resizeQuestions(current.sections.shortAnswer, count, blankShort) } }));

	const saveExam = async (event) => {
		event.preventDefault();
		if (!structureReady) {
			toast.error("Mỗi phần cần có ít nhất một câu; phần trắc nghiệm nhóm cần ít nhất 2 câu và mỗi nhóm từ 2–5 câu. Tổng điểm phải lớn hơn 0.");
			return;
		}
		const incompleteSolution = solutionRows.find(({ question }) => question.showExplanation && !String(question.explanation || "").trim() && !question.explanationImageUrl);
		if (incompleteSolution) {
			toast.error(`Vui lòng nhập nội dung hoặc thêm ảnh cho ${incompleteSolution.label}.`);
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
			<div className="vsat-standard-banner"><span className="vsat-standard-banner__icon">{questionCounts.total}</span><div><strong>Đề Toán V-SAT · {maxScore} điểm · 90 phút</strong><span>{questionCounts.trueFalse} Đúng/Sai · {questionCounts.mcq} trắc nghiệm nhóm · {questionCounts.matching} Ghép hợp · {questionCounts.short} Trả lời ngắn</span></div><span className={structureReady ? "vsat-structure-status is-ready" : "vsat-structure-status"}>{structureReady ? "✓ Đủ cấu trúc" : "Đang hoàn thiện"}</span></div>

			<div className="vsat-admin-layout">
				<form onSubmit={saveExam} className="vsat-admin-form">
					<section className="tm-sheet vsat-admin-info"><div className="vsat-admin-info__heading"><span className="tower-admin-section__icon">01</span><div><h2>Thông tin đề</h2><p>Đề được lưu ở trạng thái mở hoặc nháp theo lựa chọn của bạn.</p></div></div><div className="tm-field"><label className="tm-label" htmlFor="vsat-title">Tên đề thi</label><input id="vsat-title" className="tm-input" required maxLength={120} value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="Ví dụ: Đề luyện tập V-SAT Toán số 01" /></div><div className="tm-field"><label className="tm-label" htmlFor="vsat-description">Mô tả</label><textarea id="vsat-description" className="tm-input" rows={2} maxLength={500} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Chuyên đề hoặc ghi chú cho học sinh" /></div><label className="vsat-publish-toggle"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} /><span><strong>Mở đề cho học sinh</strong><small>Chỉ đề đang mở mới xuất hiện trong danh sách làm bài.</small></span></label></section>

					<details className="tm-sheet vsat-admin-section" open>
						<summary><span className="vsat-part-number">I</span><span><strong>Trắc nghiệm Đúng / Sai</strong><small>{questionCounts.trueFalse} câu · mỗi câu 4 mệnh đề</small></span><CountSetting label="Số câu" value={questionCounts.trueFalse} min={1} max={100} onChange={resizeTF} /></summary>
						<div className="vsat-section-body">{form.sections.trueFalse.map((question, index) => <article className="vsat-admin-question" key={index}>
							<div className="vsat-admin-question__heading"><span className="vsat-question-number">{index + 1}</span><strong>Câu {index + 1}</strong><PointSetting value={question.points} onChange={(points) => updateTF(index, { points })} />{form.sections.trueFalse.length > 1 && <button type="button" className="tower-remove" onClick={() => resizeTF(form.sections.trueFalse.length - 1)}>Xóa câu</button>}</div>
							<MathEditor id={`vsat-tf-${index}`} label="Phần dẫn / tình huống" value={question.prompt} onChange={(value) => updateTF(index, { prompt: value })} rows={2} />
							<VSATImageField value={question.imageUrl} onChange={(imageUrl) => updateTF(index, { imageUrl })} />
							<div className="vsat-subitems">{question.statements.map((statement, statementIndex) => <div className="vsat-subitem" key={statementIndex}><span className="vsat-subitem__number">{String.fromCharCode(97 + statementIndex)}</span><MathEditor id={`vsat-tf-${index}-${statementIndex}`} label={`Mệnh đề ${String.fromCharCode(97 + statementIndex)}`} value={statement.content} onChange={(value) => updateStatement(index, statementIndex, { content: value })} rows={2} /><label className="vsat-correct-select"><span>Kết quả</span><select className="tm-input" value={String(statement.correct)} onChange={(event) => updateStatement(index, statementIndex, { correct: event.target.value === "true" })}><option value="true">Đúng</option><option value="false">Sai</option></select></label></div>)}</div>
						</article>)}<button type="button" className="tm-btn tm-btn--ghost vsat-add-question" disabled={questionCounts.trueFalse >= 100} onClick={() => resizeTF(questionCounts.trueFalse + 1)}>＋ Thêm câu Đúng / Sai</button></div>
					</details>

					<details className="tm-sheet vsat-admin-section">
						<summary><span className="vsat-part-number">II</span><span><strong>Trắc nghiệm 4 lựa chọn theo nhóm</strong><small>{questionCounts.mcq} câu · mỗi nhóm dùng chung phần dẫn</small></span><CountSetting label="Số câu" value={questionCounts.mcq} min={2} max={100} onChange={resizeMCQ} /></summary>
		<div className="vsat-section-body"><p className="vsat-section-note">Mỗi nhóm có từ 2–5 câu hỏi cùng phần dẫn. Khi đổi số câu, hãy kiểm tra lại dữ kiện và hình minh họa được ghép vào từng nhóm.</p>
							{form.sections.mcqGroups.map((group, groupIndex) => <article className="vsat-admin-group" key={groupIndex}><div className="vsat-admin-group__heading"><span>NHÓM {groupIndex + 1}</span><strong>{group.questions.length} câu</strong>{form.sections.mcqGroups.length > 1 && <button type="button" className="tower-remove" onClick={() => setForm((current) => ({ ...current, sections: { ...current.sections, mcqGroups: current.sections.mcqGroups.filter((_, index) => index !== groupIndex) } }))}>Xóa nhóm</button>}</div><MathEditor id={`vsat-mcq-group-${groupIndex}`} label="Văn bản / dữ kiện chung" value={group.passage} onChange={(value) => updateGroup(groupIndex, { passage: value })} rows={3} /><VSATImageField value={group.imageUrl} onChange={(imageUrl) => updateGroup(groupIndex, { imageUrl })} />
								{group.questions.map((question, questionIndex) => <div className="vsat-admin-mcq" key={questionIndex}><div className="vsat-admin-question__heading"><span className="vsat-question-number">{questionStarts.mcq + form.sections.mcqGroups.slice(0, groupIndex).reduce((sum, item) => sum + item.questions.length, 0) + questionIndex}</span><strong>Câu trắc nghiệm {questionIndex + 1}</strong><PointSetting value={question.points} onChange={(points) => updateGroupQuestion(groupIndex, questionIndex, { points })} />{group.questions.length > 2 && <button type="button" className="tower-remove" onClick={() => updateGroup(groupIndex, { questions: group.questions.filter((_, index) => index !== questionIndex) })}>Xóa câu</button>}</div><MathEditor id={`vsat-mcq-${groupIndex}-${questionIndex}`} label="Câu hỏi" value={question.prompt} onChange={(value) => updateGroupQuestion(groupIndex, questionIndex, { prompt: value })} rows={2} /><VSATImageField value={question.imageUrl} onChange={(imageUrl) => updateGroupQuestion(groupIndex, questionIndex, { imageUrl })} /><div className="vsat-admin-options">{ABCD.map((label) => <div className="vsat-admin-option" key={label}><span>{label}</span><MathEditor id={`vsat-mcq-opt-${groupIndex}-${questionIndex}-${label}`} label={`Phương án ${label}`} value={question.options.find((option) => option.label === label)?.text || ""} onChange={(value) => updateMCQOption(groupIndex, questionIndex, label, value)} rows={1} /></div>)}</div><label className="vsat-correct-select"><span>Đáp án đúng</span><select className="tm-input" value={question.correctAnswer} onChange={(event) => updateGroupQuestion(groupIndex, questionIndex, { correctAnswer: event.target.value })}>{ABCD.map((label) => <option key={label}>{label}</option>)}</select></label></div>)}
								<div className="vsat-admin-group__actions"><button type="button" className="tm-btn tm-btn--ghost" disabled={questionCounts.mcq >= 100 || group.questions.length >= 5} onClick={() => updateGroup(groupIndex, { questions: [...group.questions, blankMCQ()] })}>＋ Thêm câu vào nhóm</button></div>
							</article>)}
							<button type="button" className="tm-btn tm-btn--ghost" disabled={questionCounts.mcq + 2 > 100} onClick={() => setForm((current) => ({ ...current, sections: { ...current.sections, mcqGroups: [...current.sections.mcqGroups, blankGroup(2)] } }))}>＋ Thêm nhóm câu hỏi</button>
						</div>
					</details>

					<details className="tm-sheet vsat-admin-section">
						<summary><span className="vsat-part-number">III</span><span><strong>Trắc nghiệm Ghép hợp</strong><small>{questionCounts.matching} câu · 4 cặp ghép / câu</small></span><CountSetting label="Số câu" value={questionCounts.matching} min={1} max={100} onChange={resizeMatching} /></summary>
						<div className="vsat-section-body">{form.sections.matching.map((question, index) => <article className="vsat-admin-question" key={index}><div className="vsat-admin-question__heading"><span className="vsat-question-number">{questionStarts.matching + index}</span><strong>Câu Ghép hợp {index + 1}</strong><PointSetting value={question.points} onChange={(points) => updateMatch(index, { points })}/>{form.sections.matching.length > 1 && <button type="button" className="tower-remove" onClick={() => resizeMatching(form.sections.matching.length - 1)}>Xóa câu</button>}</div><MathEditor id={`vsat-match-${index}`} label="Phần dẫn / yêu cầu ghép" value={question.prompt} onChange={(value) => updateMatch(index, { prompt: value })} rows={2} /><VSATImageField value={question.imageUrl} onChange={(imageUrl) => updateMatch(index, { imageUrl })} /><div className="vsat-match-columns"><div><h3>Cột 1 · Nội dung cần ghép</h3>{question.leftItems.map((item, itemIndex) => <div className="vsat-match-row" key={itemIndex}><span>{itemIndex + 1}</span><MathEditor id={`vsat-match-left-${index}-${itemIndex}`} label={`Ý ${itemIndex + 1}`} value={item.content} onChange={(value) => updateMatchItem(index, itemIndex, { content: value })} rows={2} /><label className="vsat-correct-select"><span>Nối với</span><select className="tm-input" value={item.correctOption} onChange={(event) => updateMatchItem(index, itemIndex, { correctOption: event.target.value })}>{ABCDEF.map((label) => <option key={label}>{label}</option>)}</select></label></div>)}</div><div><h3>Cột 2 · Phương án A–F</h3>{question.rightOptions.map((option) => <div className="vsat-match-option" key={option.label}><span>{option.label}</span><MathEditor id={`vsat-match-right-${index}-${option.label}`} label={`Phương án ${option.label}`} value={option.text} onChange={(value) => updateMatchOption(index, option.label, value)} rows={2} /></div>)}</div></div></article>)}<button type="button" className="tm-btn tm-btn--ghost vsat-add-question" disabled={questionCounts.matching >= 100} onClick={() => resizeMatching(questionCounts.matching + 1)}>＋ Thêm câu Ghép hợp</button></div>
					</details>

					<details className="tm-sheet vsat-admin-section">
						<summary><span className="vsat-part-number">IV</span><span><strong>Trắc nghiệm Trả lời ngắn</strong><small>{questionCounts.short} câu · chấp nhận số thập phân, phân số hoặc số âm</small></span><CountSetting label="Số câu" value={questionCounts.short} min={1} max={100} onChange={resizeShort} /></summary>
						<div className="vsat-section-body">{form.sections.shortAnswer.map((question, index) => <article className="vsat-admin-question" key={index}><div className="vsat-admin-question__heading"><span className="vsat-question-number">{questionStarts.short + index}</span><strong>Câu Trả lời ngắn {index + 1}</strong><PointSetting value={question.points} onChange={(points) => updateShort(index, { points })}/>{form.sections.shortAnswer.length > 1 && <button type="button" className="tower-remove" onClick={() => resizeShort(form.sections.shortAnswer.length - 1)}>Xóa câu</button>}</div><MathEditor id={`vsat-short-${index}`} label="Câu hỏi" value={question.prompt} onChange={(value) => updateShort(index, { prompt: value })} rows={3} /><VSATImageField value={question.imageUrl} onChange={(imageUrl) => updateShort(index, { imageUrl })} /><div className="tm-field"><label className="tm-label" htmlFor={`vsat-answer-${index}`}>Đáp án chấp nhận</label><textarea id={`vsat-answer-${index}`} className="tm-input" required rows={2} value={question.acceptedAnswersText} onChange={(event) => updateShort(index, { acceptedAnswersText: event.target.value })} placeholder="Ví dụ: 3; 3.0; 6/2 (phân cách bằng dấu ; hoặc xuống dòng)" /><small>Hệ thống tự chuẩn hóa dấu phẩy thập phân và phân số tương đương.</small></div></article>)}<button type="button" className="tm-btn tm-btn--ghost vsat-add-question" disabled={questionCounts.short >= 100} onClick={() => resizeShort(questionCounts.short + 1)}>＋ Thêm câu Trả lời ngắn</button></div>
					</details>

					<section className="tm-sheet vsat-solution-list">
						<header><div><h2>Lời giải chi tiết theo câu</h2><p>Bật riêng cho từng câu; học sinh chỉ xem được sau khi hoàn thành bài thi.</p></div><span>{solutionRows.filter(({ question }) => Boolean(question.showExplanation ?? (question.explanation || question.explanationImageUrl))).length} câu bật</span></header>
						{solutionRows.map(({ id, label, question, update }) => <article key={id}><h3>{label}</h3><SolutionFields id={`vsat-${id}`} question={question} onChange={update} /></article>)}
					</section>
					<div className="vsat-admin-submit"><button type="button" className="tm-btn tm-btn--ghost" onClick={resetForm}>Tạo đề mới</button><button type="submit" className="tm-btn tm-btn--primary" disabled={saving || !structureReady}>{saving ? "Đang lưu đề..." : editingId ? "Lưu thay đổi" : "Tạo đề V-SAT"}</button></div>
				</form>

				<aside className="tm-sheet vsat-admin-list"><div className="vsat-admin-list__head"><div><h2>Đề đã tạo</h2><p>{exams.length} đề VSAT</p></div><span>{exams.length}</span></div>{exams.map((exam) => <article className="vsat-admin-list__item" key={exam._id}><button type="button" onClick={() => editExam(exam._id)}><span className={exam.isActive ? "vsat-admin-list__status is-open" : "vsat-admin-list__status"}>{exam.isActive ? "Mở" : "Nháp"}</span><strong>{exam.title}</strong><small>Toán · 90 phút · {exam.questionCount ?? 25} câu · {exam.maxScore ?? 150} điểm</small></button><button type="button" className="vsat-admin-list__delete" aria-label={`Xóa ${exam.title}`} onClick={() => removeExam(exam)}><Icon name="close" /></button></article>)}{!exams.length && <p className="vsat-admin-list__empty">Chưa có đề. Tạo đề đầu tiên tại biểu mẫu.</p>}</aside>
			</div>
		</div>
	);
};

export default VSATManager;
