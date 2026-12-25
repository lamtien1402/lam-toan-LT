import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SolutionFields } from "./VSATQuestionEditor";
import VSATImageField from "../../components/VSATImageField";
import { parseVSAT } from "./parseVSAT.js";
import { answerSummary } from "./vsatAnswerKey";
import { questionTypes } from "./vsatSections";
import VSATQuestion from "./VSATQuestion";
import "./vsatImport.css";

const aiPrompt = `Hãy chép nguyên văn đề Toán trong ảnh thành văn bản trong một khối mã để tôi sao chép. Giữ nguyên dấu tiếng Việt, dùng $...$ cho công thức LaTeX cùng dòng và $$...$$ cho công thức riêng dòng. Không giải bài, không tự suy đoán đáp án, không thêm nhận xét, tiêu đề phần hay bảng Markdown.
Chép toàn bộ các câu trong ảnh theo đúng thứ tự, kể cả khi có 10, 20, 30 hoặc 40 câu. Mỗi câu bắt đầu trên dòng mới bằng “Câu 1.”, “Câu 2.”, … rồi đến phần dẫn. Mỗi ý sau đó bắt đầu trên một dòng riêng theo đúng dạng trong ảnh:
- Đúng/Sai: a) b) c) d) viết thường.
- Nối cột: viết hết cột 1 theo 1) 2) 3) 4) rồi viết hết cột 2 theo A) B) C) D) E) F).
- Trắc nghiệm: A. B. C. D. viết hoa.
- Trả lời ngắn: ghi [TLN] ngay sau số câu, ví dụ “Câu 3. [TLN] Tính ...”.
Chỉ khi đề cung cấp đáp án, ghi ngay dưới từng câu một dòng “Đáp án:” theo đúng thứ tự. Ví dụ theo từng dạng: Đ S Đ S, B F A C, C hoặc 0,5. Nếu ảnh có lời giải, đặt dòng “Lời giải:” và phần giải của chính câu đó ngay sau đáp án, trước câu kế tiếp.`;

const example = `Câu 1. Xét tính đơn điệu của các dãy số sau.
a) Dãy $u_n=n$ tăng.
b) Dãy $u_n=1/n$ tăng.
c) Dãy $u_n=n^2$ tăng.
d) Dãy $u_n=-n$ tăng.

Câu 2. Chọn phương án đúng.
A. 1    B. 2    C. 3    D. 4

Câu 3. [TLN] Tính $1+1$.`;

function QuestionImageSlot({ row, questionKey, bankMode, uploading, onUploadingChange, onChange }) {
	const [solutionImage, setSolutionImage] = useState(false);
	const field = solutionImage ? "explanationImageUrl" : "imageUrl";
	const uploadKey = JSON.stringify([questionKey, field]);
	return (
		<div className="vsat-import-image">
			<VSATImageField key={field} value={row.question[field]} showPreview={solutionImage}
				label={solutionImage ? `Dán ảnh lời giải · Câu ${row.number}` : `Dán ảnh đề bài · Câu ${row.number}`}
				uploadUrl={bankMode ? "/exams/upload-solution-image" : undefined}
				pendingUpload={uploading.has(uploadKey)}
				onUploadingChange={(active) => onUploadingChange(uploadKey, active)}
				onChange={(imageUrl) => onChange({
					[field]: imageUrl,
					...(solutionImage && (imageUrl || !row.question.explanation?.trim())
						? { showExplanation: Boolean(imageUrl) } : {}),
				})} />
			<button className="tm-textlink" type="button" onClick={() => setSolutionImage((current) => !current)}>
				{solutionImage ? "Quay về ảnh đề bài" : "Chuyển sang ảnh lời giải"}
			</button>
		</div>
	);
}

export default function VSATImport({ count, onImport, disabled, bankMode, validate }) {
	const dialog = useRef(null);
	const textArea = useRef(null);
	const guide = useRef(null);
	const preview = useRef(null);
	const indexPanel = useRef(null);
	const [source, setSource] = useState("");
	const [edits, setEdits] = useState({});
	const [selected, setSelected] = useState(0);
	const [copyStatus, setCopyStatus] = useState("");
	const [mode, setMode] = useState("");
	const [autoNext, setAutoNext] = useState(true);
	const [uploading, setUploading] = useState(() => new Set());
	const pendingImages = uploading.size > 0;
	const { rows: parsed, errors, rejected, warnings } = useMemo(() => {
		const result = parseVSAT(source, mode);
		if (bankMode) {
			for (const { type, question } of result.rows)
				question.points = type === "shortAnswer" ? 0.5 : question.statements || question.leftItems ? 1 : 0.25;
		}
		return result;
	}, [source, bankMode, mode]);
	// Không gán đáp án đã chọn cho câu khác khi dán lại đề có cùng số câu.
	const keys = useMemo(() => parsed.map((item) =>
		JSON.stringify([item.sourceIndex, item.number, item.question])), [parsed]);
	const rows = parsed.map((item, i) =>
		edits[keys[i]] ? { ...item, question: edits[keys[i]] } : item);
	const row = rows[selected];
	const issues = rows.map((item) => validate(item));
	const missing = issues.filter(Boolean).length;
	const nextMissing = issues.findIndex((issue, index) => issue && index > selected);
	const typeCounts = questionTypes.map((item) => ({
		...item, total: rows.filter((r) => r.type === item.type).length,
	})).filter((item) => item.total);
	const overLimit = questionTypes.find(({ type }) =>
		count(type) + rows.filter((item) => item.type === type).length > 100);

	useEffect(() => {
		const panel = indexPanel.current;
		const active = panel?.querySelector("[aria-pressed=true]");
		if (!active) return;
		const bounds = panel.getBoundingClientRect();
		const button = active.getBoundingClientRect();
		if (button.bottom > bounds.bottom) panel.scrollTop += button.bottom - bounds.bottom + 4;
		else if (button.top < bounds.top) panel.scrollTop += button.top - bounds.top - 4;
	}, [selected, parsed.length]);

	async function copyGuide() {
		try {
			await navigator.clipboard.writeText(aiPrompt);
			setCopyStatus("Đã sao chép. Dán hướng dẫn này cùng ảnh vào ChatGPT.");
		} catch {
			guide.current.open = true;
			guide.current.querySelector("textarea").select();
			setCopyStatus("Hãy sao chép phần hướng dẫn đã chọn.");
		}
	}

	function editKey(patch) {
		const key = keys[selected];
		const question = { ...row.question, ...patch };
		updateQuestion(key, row.question, patch);
		if (autoNext && selected < rows.length - 1 && row.type !== "shortAnswer" &&
			!validate({ ...row, question })) setSelected(selected + 1);
	}

	function updateQuestion(key, fallback, patch) {
		setEdits((prev) => ({ ...prev, [key]: { ...(prev[key] || fallback), ...patch } }));
	}

	function trackImageUpload(key, active) {
		setUploading((previous) => {
			const next = new Set(previous);
			if (active) next.add(key);
			else next.delete(key);
			return next;
		});
	}

	function changeSource(text) {
		setSource(text);
		if (!text.trim()) setEdits({});
		setSelected(0);
	}

	function confirmImport() {
		if (pendingImages) return;
		onImport(rows);
		if (errors.length) {
			setCopyStatus(`Đã thêm ${rows.length} câu. Các câu lỗi vẫn nằm trong ô văn bản để bạn sửa tiếp.`);
			setSource(rejected.join("\n\n"));
			setEdits({});
			setSelected(0);
			return;
		}
		dialog.current.close();
		changeSource("");
	}

	return (
		<>
			<button type="button" className="tm-btn tm-btn--primary vsat-import-open" disabled={disabled}
				onClick={() => {
					setCopyStatus("");
					dialog.current.showModal();
					textArea.current.focus();
				}}>
				Dán và tách hàng loạt
			</button>
			{createPortal(
				<dialog className="vsat-import" ref={dialog} aria-labelledby="vsat-import-title">
					<header className="vsat-compose-bar">
						<h2 id="vsat-import-title">Dán và tách hàng loạt</h2>
						<button type="button" className="tm-btn tm-btn--ghost" onClick={copyGuide}>
							Sao chép hướng dẫn cho AI
						</button>
					</header>
					{copyStatus && <p role="status">{copyStatus}</p>}
					<details ref={guide}>
						<summary>Hướng dẫn nhận diện 4 dạng câu</summary>
						<textarea readOnly rows={8} className="tm-input" aria-label="Hướng dẫn cho AI" value={aiPrompt} />
					</details>
					<div className="vsat-import-body">
						<div>
							<label htmlFor="vsat-import-mode">Dạng câu hỏi</label>
							<select id="vsat-import-mode" className="tm-input" value={mode} disabled={pendingImages} onChange={(event) => {
								setMode(event.target.value);
								setSelected(0);
								setEdits({});
							}}>
								<option value="">Tự động nhận diện nhiều dạng</option>
								{questionTypes.map(({ type, label }) => <option key={type} value={type}>{label}</option>)}
							</select>
							<label htmlFor="vsat-source">Dán danh sách câu hỏi</label>
							<p>Dán cả nhóm 10–40 câu có số thứ tự <b>Câu 1.</b>, <b>Câu 2.</b> hoặc <b>1.</b>, <b>2.</b> trên dòng mới. Có thể dán A–D trên cùng dòng. Nếu dán một dạng duy nhất, hãy chọn dạng đó để nhận diện chính xác hơn.</p>
							<p>Dùng <b>Lời giải:</b> dưới từng câu hoặc thêm mục <b>Lời giải chi tiết</b> cuối đề, rồi ghi <b>Câu 1.</b>, <b>Câu 2.</b> trước mỗi lời giải.</p>
							<textarea id="vsat-source" className="tm-input" ref={textArea} rows={12} spellCheck={false}
								value={source} placeholder={example} readOnly={pendingImages}
								onChange={(event) => changeSource(event.target.value)} />
							{rows.length > 0 && <button type="button" className="tm-textlink vsat-import-preview-link"
								onClick={() => preview.current?.scrollIntoView({ block: "start", behavior: "smooth" })}>Xem trước {rows.length} câu ↓</button>}
							{errors.length > 0 && (
								<ul className="vsat-import-errors" role="alert">
									{errors.map((message, i) => <li key={i}>{message}</li>)}
								</ul>
							)}
							{warnings.length > 0 && <ul className="vsat-import-errors" role="alert">
								{warnings.map((message) => <li key={message}>{message}</li>)}
							</ul>}
						</div>
						<div className="vsat-import-preview" ref={preview}>
							<strong>Xem trước và đặt đáp án {rows.length > 0 && `· ${rows.length} câu`}</strong>
							{rows.length > 0 && <div className="vsat-import-stats" aria-live="polite">
								{typeCounts.map(({ type, label, total }) => <span key={type}>{label} {total}</span>)}
								<span>{rows.filter(({ question }) => question.showExplanation && (question.explanation || question.explanationImageUrl)).length} câu có lời giải</span>
								<strong>{rows.length - missing}/{rows.length} câu đã hoàn chỉnh</strong>
							</div>}
							{!row && <p>{errors.length ? "Sửa các ý được báo lỗi để xem trước." : "Khi bạn dán đề, câu hỏi và các ý sẽ hiện ở đây."}</p>}
							{rows.length > 1 && (
								<>
								<label className="vsat-import-auto"><input type="checkbox" checked={autoNext}
									onChange={(event) => setAutoNext(event.target.checked)} /> Tự qua câu khi chọn đủ đáp án</label>
								<div className="vsat-picker-row vsat-import-index" ref={indexPanel}>
									{rows.map((item, i) => (
										<button key={i} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)}
											title={`Câu ${item.number} · ${item.label}${issues[i] ? " · " + issues[i] : " · Đã hoàn chỉnh"}`}
											className={issues[i] ? "is-incomplete" : ""}>{item.number}</button>
									))}
								</div>
								<div className="vsat-import-navigation">
									<button className="tm-btn tm-btn--ghost" type="button" disabled={selected === 0} onClick={() => setSelected(selected - 1)}>← Trước</button>
									<span>{selected + 1}/{rows.length}</span>
									<button className="tm-btn tm-btn--ghost" type="button" disabled={selected >= rows.length - 1} onClick={() => setSelected(selected + 1)}>Sau →</button>
									<button type="button" className="tm-textlink" disabled={!missing}
										onClick={() => setSelected(nextMissing >= 0 ? nextMissing : issues.findIndex(Boolean))}>Câu còn thiếu đáp án</button>
								</div>
								</>
							)}
							{row && (
								<div className="vsat-import-card">
									<QuestionImageSlot key={`image-${keys[selected]}`} questionKey={keys[selected]} row={row} bankMode={bankMode}
										uploading={uploading} onUploadingChange={trackImageUpload}
										onChange={(patch) => updateQuestion(keys[selected], row.question, patch)} />
									<VSATQuestion row={row} bankMode={bankMode} onEditKey={editKey}
										onNext={autoNext && selected < rows.length - 1 && !issues[selected] ? () => setSelected(selected + 1) : undefined} />
									<p aria-live="polite"><b>Đáp án</b> · {answerSummary(row.question) || "Chưa chọn"}</p>
									{issues[selected] && <p className="vsat-import-errors">Câu {row.number} {issues[selected]}.</p>}
									<SolutionFields key={`solution-${keys[selected]}`} id="import-solution" question={row.question}
										showImageField={false}
										onChange={(patch) => updateQuestion(keys[selected], row.question, patch)} />
								</div>
							)}
						</div>
					</div>
					<footer>
						{pendingImages ? <p role="status">Đang tải ảnh, bạn có thể tiếp tục đặt đáp án.</p>
							: overLimit ? <p role="alert">Vượt giới hạn 100 câu {overLimit.label} trong đề.</p>
							: errors.length > 0 ? <p>Nhận diện được {rows.length} câu, còn {errors.length} câu lỗi. Bạn có thể thêm các câu hợp lệ và giữ lại phần lỗi để sửa tiếp.</p>
							: missing > 0 ? <p>Còn {missing} câu chưa hoàn chỉnh. Bạn có thể sửa ở khung xem trước hoặc sau khi thêm vào đề.</p>
							: <p>Các câu mới sẽ được thêm theo dạng, giữ nguyên câu đã soạn.</p>}
						<button type="button" className="tm-btn tm-btn--ghost" onClick={() => dialog.current.close()}>Đóng</button>
						<button type="button" className="tm-btn tm-btn--primary" onClick={confirmImport}
							disabled={!rows.length || Boolean(overLimit) || pendingImages}>
							{rows.length ? `Thêm ${rows.length} câu ${errors.length ? "hợp lệ" : "vào đề"}` : "Thêm vào đề"}
						</button>
					</footer>
				</dialog>,
				document.body,
			)}
		</>
	);
}
