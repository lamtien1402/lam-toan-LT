import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import Icon from "../../components/Icon";
import LoadingState from "../../components/LoadingState";
import MathFormulaInput from "../../components/MathFormulaInput";
import MathText from "../../components/MathText";
import { MAX_UPLOAD_SIZE_BYTES, MAX_UPLOAD_SIZE_MB } from "../../constants";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";

const LABELS = ["A", "B", "C", "D"];
const blankQuestion = () => ({ content: "", correctAnswer: "A", explanation: "", options: LABELS.map((label) => ({ label, text: "" })) });
const blankFloor = (index = 0) => ({ title: `Tầng ${index + 1}`, description: "", behavior: "theory", theoryPdfUrl: "", theoryPdfId: "", theoryFile: null, quizMode: "questions", quizPdfUrl: "", quizPdfId: "", quizFile: null, passingPercent: 70, questions: [blankQuestion()], answerKey: Array.from({ length: 5 }, (_, i) => ({ number: i + 1, correctAnswer: "A" })) });
const blankTower = () => ({ title: "", description: "", groupType: "grade", grade: "7", floors: [blankFloor()] });

const TowerManager = () => {
	const [towers, setTowers] = useState([]);
	const [form, setForm] = useState(blankTower);
	const [editingId, setEditingId] = useState("");
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);

	const loadTowers = useCallback(async () => {
		const { data } = await axiosClient.get("/towers/manage");
		setTowers(Array.isArray(data) ? data : []);
	}, []);

	useEffect(() => {
		loadTowers().catch((error) => toast.error(getErrorMessage(error, "Chưa tải được danh sách tháp"))).finally(() => setLoading(false));
	}, [loadTowers]);

	const editTower = (tower) => {
		setEditingId(tower._id);
		setForm({
			title: tower.title || "",
			description: tower.description || "",
			groupType: tower.groupType || "grade",
			grade: String(tower.grade || 7),
			floors: (tower.floors || []).map((floor, index) => ({ ...blankFloor(index), ...floor, theoryFile: null, quizFile: null, questions: (floor.questions || []).map((question) => ({ ...question, options: LABELS.map((label) => ({ label, text: question.options?.find((option) => option.label === label)?.text || "" })) })), answerKey: floor.answerKey?.length ? floor.answerKey : blankFloor(index).answerKey })),
		});
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const resetForm = () => { setEditingId(""); setForm(blankTower()); };
	const setTowerField = (key, value) => setForm((current) => ({ ...current, [key]: value }));
	const updateFloor = (floorIndex, patch) => setForm((current) => ({ ...current, floors: current.floors.map((floor, index) => index === floorIndex ? { ...floor, ...patch } : floor) }));
	const updateQuestion = (floorIndex, questionIndex, patch) => setForm((current) => ({ ...current, floors: current.floors.map((floor, index) => index === floorIndex ? { ...floor, questions: floor.questions.map((question, qIndex) => qIndex === questionIndex ? { ...question, ...patch } : question) } : floor) }));
	const updateOption = (floorIndex, questionIndex, label, text) => setForm((current) => ({ ...current, floors: current.floors.map((floor, index) => index === floorIndex ? { ...floor, questions: floor.questions.map((question, qIndex) => qIndex === questionIndex ? { ...question, options: question.options.map((option) => option.label === label ? { ...option, text } : option) } : question) } : floor) }));

	const uploadPdf = async (file) => {
		if (!file) return null;
		if (!file.name.toLowerCase().endsWith(".pdf")) throw new Error("Chỉ nhận file PDF.");
		if (file.size > MAX_UPLOAD_SIZE_BYTES) throw new Error(`File PDF không được vượt quá ${MAX_UPLOAD_SIZE_MB} MB.`);
		const data = new FormData();
		data.append("file", file);
		const response = await axiosClient.post("/towers/upload", data, { headers: { "Content-Type": "multipart/form-data" } });
		return response.data;
	};

	const saveTower = async (event) => {
		event.preventDefault();
		try {
			setSaving(true);
			const floors = [];
			for (const floor of form.floors) {
				const payload = { ...floor };
				delete payload.theoryFile;
				delete payload.quizFile;
				if (floor.behavior === "theory" && floor.theoryFile) {
					const uploaded = await uploadPdf(floor.theoryFile);
					payload.theoryPdfUrl = uploaded.fileUrl;
					payload.theoryPdfId = uploaded.fileId;
				}
				if (floor.behavior === "quiz" && floor.quizMode === "pdf" && floor.quizFile) {
					const uploaded = await uploadPdf(floor.quizFile);
					payload.quizPdfUrl = uploaded.fileUrl;
					payload.quizPdfId = uploaded.fileId;
				}
				floors.push(payload);
			}
			const payload = {
				title: form.title,
				description: form.description,
				groupType: form.groupType,
				grade: form.groupType === "grade" ? Number(form.grade) : null,
				floors,
			};
			if (editingId) await axiosClient.put(`/towers/${editingId}`, payload);
			else await axiosClient.post("/towers", payload);
			await loadTowers();
			resetForm();
			toast.success(editingId ? "Đã cập nhật tháp lộ trình." : "Đã tạo tháp lộ trình.");
		} catch (error) {
			toast.error(getErrorMessage(error, error.message || "Chưa lưu được tháp"));
		} finally {
			setSaving(false);
		}
	};

	if (loading) return <div className="tm-page"><LoadingState message="Đang tải danh sách tháp..." /></div>;

	return (
		<div className="tm-page tm-tower-admin">
			<header className="tm-pagehead tower-admin-head"><div><span className="tower-kicker"><span>✦</span> QUẢN TRỊ LỘ TRÌNH</span><h1 className="tm-title">Quản lý tháp</h1><p>Tạo hành trình học tập, xếp tầng và chọn cách vượt qua cho học sinh.</p></div><Link to="/towers" className="tm-btn tm-btn--ghost">Xem tháp học sinh ↗</Link></header>
			<div className="tower-admin-layout">
				<form onSubmit={saveTower} className="tower-admin-form">
					<section className="tm-sheet tower-admin-section"><div className="tower-admin-section__heading"><span className="tower-admin-section__icon">01</span><div><h2>Thông tin tháp</h2><p>Đặt tên và chọn nhóm hiển thị cho tháp.</p></div></div>
						<div className="tm-field"><label className="tm-label" htmlFor="tower-title">Tên tháp</label><input id="tower-title" className="tm-input" required maxLength={100} placeholder="Ví dụ: Chinh phục Toán 9" value={form.title} onChange={(event) => setTowerField("title", event.target.value)} /></div>
						<div className="tm-field"><label className="tm-label" htmlFor="tower-description">Mô tả ngắn</label><textarea id="tower-description" className="tm-input" rows={2} maxLength={500} placeholder="Giới thiệu mục tiêu của lộ trình" value={form.description} onChange={(event) => setTowerField("description", event.target.value)} /></div>
						<div className="tm-form__pair"><div className="tm-field"><label className="tm-label" htmlFor="tower-group">Nhóm tháp</label><select id="tower-group" className="tm-input" value={form.groupType} onChange={(event) => setTowerField("groupType", event.target.value)}><option value="grade">Khối lớp</option><option value="vsat">VSAT</option></select></div>{form.groupType === "grade" && <div className="tm-field"><label className="tm-label" htmlFor="tower-grade">Khối lớp</label><select id="tower-grade" className="tm-input" value={form.grade} onChange={(event) => setTowerField("grade", event.target.value)}>{[6, 7, 8, 9, 10, 11, 12].map((grade) => <option key={grade} value={grade}>Lớp {grade}</option>)}</select></div>}</div>
					</section>

					<div className="tower-admin-section-title"><div><span className="tower-admin-section__icon">02</span><div><h2>Thiết kế từng tầng</h2><p>Tháp hiện có {form.floors.length} tầng. Học sinh lần lượt mở khóa từ dưới lên.</p></div></div><button type="button" className="tm-btn tm-btn--ghost" onClick={() => setForm((current) => ({ ...current, floors: [...current.floors, blankFloor(current.floors.length)] }))}><span>＋</span> Thêm tầng</button></div>

					<div className="tower-admin-floors">
						{form.floors.map((floor, index) => <section key={floor._id || `new-${index}`} className="tm-sheet tower-admin-floor">
							<div className="tower-admin-floor__head"><div className="tower-admin-floor__number">{String(index + 1).padStart(2, "0")}</div><div className="tower-admin-floor__title"><strong>{floor.title || `Tầng ${index + 1}`}</strong><span>{floor.behavior === "theory" ? "Đọc lý thuyết" : "Làm trắc nghiệm"}</span></div>{form.floors.length > 1 && <button type="button" className="tower-remove" onClick={() => setForm((current) => ({ ...current, floors: current.floors.filter((_, itemIndex) => itemIndex !== index) }))}>Xóa tầng</button>}</div>
							<div className="tower-admin-floor__fields"><div className="tm-form__pair"><div className="tm-field"><label className="tm-label">Tên tầng</label><input className="tm-input" required maxLength={80} value={floor.title} onChange={(event) => updateFloor(index, { title: event.target.value })} placeholder="Ví dụ: Căn bản vững chắc" /></div><div className="tm-field"><label className="tm-label">Hành vi</label><select className="tm-input" value={floor.behavior} onChange={(event) => updateFloor(index, event.target.value === "theory" ? { behavior: "theory" } : { behavior: "quiz", quizMode: floor.quizMode || "questions", questions: floor.questions?.length ? floor.questions : [blankQuestion()] })}><option value="theory">Đọc lý thuyết</option><option value="quiz">Bài kiểm tra trắc nghiệm</option></select></div></div>
								<div className="tm-field"><label className="tm-label">Mô tả tầng</label><input className="tm-input" value={floor.description || ""} onChange={(event) => updateFloor(index, { description: event.target.value })} placeholder="Mô tả ngắn cho học sinh" /></div>
								{floor.behavior === "theory" ? <div className="tower-uploadbox"><div className="tower-uploadbox__copy"><span className="tower-uploadbox__icon">PDF</span><div><strong>Tài liệu lý thuyết</strong><span>{floor.theoryPdfUrl ? "Đã có tài liệu. Chọn file mới nếu muốn thay thế." : `Tải PDF lên (tối đa ${MAX_UPLOAD_SIZE_MB} MB). Học sinh tự đánh dấu hoàn thành.`}</span>{floor.theoryPdfUrl && <a href={floor.theoryPdfUrl} target="_blank" rel="noreferrer">Mở PDF hiện tại ↗</a>}</div></div><input type="file" accept="application/pdf,.pdf" onChange={(event) => updateFloor(index, { theoryFile: event.target.files?.[0] || null })} /><small>{floor.theoryFile?.name}</small></div> : <>
										<div className="tm-form__pair tower-quiz-settings"><div className="tm-field"><label className="tm-label">Cách tạo đề</label><select className="tm-input" value={floor.quizMode || "questions"} onChange={(event) => updateFloor(index, event.target.value === "pdf" ? { quizMode: "pdf", answerKey: floor.answerKey?.length ? floor.answerKey : [{ number: 1, correctAnswer: "A" }] } : { quizMode: "questions", questions: floor.questions?.length ? floor.questions : [blankQuestion()] })}><option value="questions">Tạo từng câu hỏi</option><option value="pdf">Dùng đề PDF + đáp án</option></select></div><div className="tm-field"><label className="tm-label">Điểm tối thiểu để qua tầng (%)</label><input className="tm-input" type="number" min="0" max="100" required value={floor.passingPercent} onChange={(event) => updateFloor(index, { passingPercent: event.target.value })} /></div></div>
										{floor.quizMode === "pdf" ? <><div className="tower-uploadbox"><div className="tower-uploadbox__copy"><span className="tower-uploadbox__icon">PDF</span><div><strong>Đề trắc nghiệm</strong><span>{floor.quizPdfUrl ? "Đã có đề PDF. Chọn file khác để thay thế." : "Tải file đề PDF lên, sau đó nhập đáp án đúng bên dưới."}</span>{floor.quizPdfUrl && <a href={floor.quizPdfUrl} target="_blank" rel="noreferrer">Mở PDF hiện tại ↗</a>}</div></div><input type="file" accept="application/pdf,.pdf" onChange={(event) => updateFloor(index, { quizFile: event.target.files?.[0] || null })} /><small>{floor.quizFile?.name}</small></div>
											<div className="tower-answerkey"><div className="tower-subsection-head"><div><h3>Đáp án thủ công</h3><p>Chọn đáp án đúng tương ứng với số câu trong PDF.</p></div><button type="button" className="tm-action" onClick={() => updateFloor(index, { answerKey: [...floor.answerKey, { number: Math.max(0, ...floor.answerKey.map((item) => Number(item.number) || 0)) + 1, correctAnswer: "A" }] })}>＋ Thêm câu</button></div><div className="tower-keygrid">{floor.answerKey.map((item, keyIndex) => <div key={keyIndex} className="tower-keyrow"><label><span>Câu</span><input className="tm-input" aria-label={`Số câu ${keyIndex + 1}`} type="number" min="1" value={item.number} onChange={(event) => updateFloor(index, { answerKey: floor.answerKey.map((row, rowIndex) => rowIndex === keyIndex ? { ...row, number: event.target.value } : row) })} /></label><label><span>Đáp án</span><select className="tm-input" value={item.correctAnswer} onChange={(event) => updateFloor(index, { answerKey: floor.answerKey.map((row, rowIndex) => rowIndex === keyIndex ? { ...row, correctAnswer: event.target.value } : row) })}>{LABELS.map((label) => <option key={label}>{label}</option>)}</select></label><button type="button" className="tower-keyrow__remove" aria-label={`Xóa câu ${keyIndex + 1}`} disabled={floor.answerKey.length <= 1} onClick={() => updateFloor(index, { answerKey: floor.answerKey.filter((_, rowIndex) => rowIndex !== keyIndex) })}>×</button></div>)}</div></div>
										</> : <div className="tower-question-editor"><div className="tower-subsection-head"><div><h3>Ngân hàng câu hỏi của tầng</h3><p>Thêm câu hỏi và đánh dấu đáp án đúng.</p></div><button type="button" className="tm-action" onClick={() => updateFloor(index, { questions: [...floor.questions, blankQuestion()] })}>＋ Thêm câu</button></div>{floor.questions.map((question, qIndex) => <div className="tower-admin-question" key={question._id || qIndex}><div className="tower-admin-question__head"><strong>Câu hỏi {qIndex + 1}</strong>{floor.questions.length > 1 && <button type="button" className="tower-remove" onClick={() => updateFloor(index, { questions: floor.questions.filter((_, questionIndex) => questionIndex !== qIndex) })}>Xóa câu</button>}</div><div className="tm-field"><label className="tm-label">Nội dung</label><MathFormulaInput as="textarea" aria-label="Nội dung câu hỏi" className="tm-input tm-math-textarea" containerClassName="tm-math-input tm-math-input--editor" required rows={3} value={question.content} onValueChange={(value) => updateQuestion(index, qIndex, { content: value })} placeholder="Nhập câu hỏi; chèn LaTeX bằng nút Chèn công thức." />{question.content && <div className="tm-preview tm-preview--editor"><span className="tm-preview__label">Xem trước câu hỏi</span><MathText>{question.content}</MathText></div>}</div><div className="tower-admin-options">{LABELS.map((label) => { const optionText = question.options.find((option) => option.label === label)?.text || ""; return <div key={label} className="tower-admin-option"><span>{label}</span><MathFormulaInput as="textarea" className="tm-input tm-math-textarea" containerClassName="tower-admin-option__input" required rows={2} aria-label={`Phương án ${label}`} value={optionText} onValueChange={(value) => updateOption(index, qIndex, label, value)} placeholder={`Phương án ${label}`} />{optionText && <div className="tm-preview"><MathText>{optionText}</MathText></div>}</div>; })}</div><div className="tower-answer-select"><label className="tm-label" htmlFor={`correct-${index}-${qIndex}`}>Đáp án đúng</label><select id={`correct-${index}-${qIndex}`} className="tm-input" value={question.correctAnswer} onChange={(event) => updateQuestion(index, qIndex, { correctAnswer: event.target.value })}>{LABELS.map((label) => <option key={label} value={label}>Đáp án {label}</option>)}</select></div></div>)}</div>}
									</>}
							</div>
						</section>)}
					</div>
					<div className="tower-admin-submit"><button type="button" className="tm-btn tm-btn--ghost" onClick={resetForm}>Làm mới biểu mẫu</button><button type="submit" className="tm-btn tm-btn--primary" disabled={saving}>{saving ? "Đang lưu..." : editingId ? "Lưu thay đổi" : "Tạo tháp lộ trình"}</button></div>
				</form>

				<aside className="tower-admin-sidebar"><section className="tm-sheet tower-admin-list"><div className="tower-admin-list__head"><div><h2>Tháp hiện có</h2><p>{towers.length} lộ trình</p></div><span className="tower-admin-list__count">{towers.length}</span></div>{towers.map((tower) => <article key={tower._id} className={`tower-admin-row${editingId === tower._id ? " is-editing" : ""}`}><button type="button" className="tower-admin-row__edit" onClick={() => editTower(tower)}><span className="tower-admin-row__pyramid">△</span><span className="tower-admin-row__info"><strong>{tower.title}</strong><small>{tower.groupType === "vsat" ? "VSAT" : `Lớp ${tower.grade}`} · {tower.floors.length} tầng</small></span><Icon name="edit" /></button><button type="button" className="tower-admin-row__delete" onClick={async () => { if (!window.confirm(`Xóa “${tower.title}”? Tiến độ học sinh trong tháp cũng sẽ bị xóa.`)) return; try { await axiosClient.delete(`/towers/${tower._id}`); if (editingId === tower._id) resetForm(); await loadTowers(); toast.success("Đã xóa tháp."); } catch (error) { toast.error(getErrorMessage(error, "Chưa xóa được tháp")); } }}>Xóa</button></article>)}{!towers.length && <p className="tower-admin-list__empty">Chưa có tháp nào.</p>}</section><section className="tower-admin-tip"><span>✦</span><div><strong>Mẹo thiết kế lộ trình</strong><p>Xếp tầng từ dễ đến khó. Sau mỗi bài đọc, học sinh có thể tự xác nhận hoàn thành; bài kiểm tra sẽ mở tầng kế tiếp khi đạt điểm yêu cầu.</p></div></section></aside>
			</div>
		</div>
	);
};

export default TowerManager;
