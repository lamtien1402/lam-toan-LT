import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import MathText from "../../components/MathText";
import { parseVSAT } from "./parseVSAT.js";
import { answerSummary } from "./vsatAnswerKey";
import { questionTypes } from "./vsatSections";
import VSATQuestion from "./VSATQuestion";
import "./vsatImport.css";

const aiPrompt = `Hãy chép nguyên văn đề Toán trong ảnh thành văn bản trong một khối mã để tôi sao chép. Giữ nguyên dấu tiếng Việt, dùng $...$ cho công thức LaTeX cùng dòng và $$...$$ cho công thức riêng dòng. Không giải bài, không tự suy đoán đáp án, không thêm nhận xét, tiêu đề phần hay bảng Markdown.
Mỗi câu bắt đầu trên dòng mới bằng “Câu 1.”, “Câu 2.”, … rồi đến phần dẫn. Mỗi ý sau đó bắt đầu trên một dòng riêng theo đúng dạng trong ảnh:
- Đúng/Sai: a) b) c) d) viết thường.
- Nối cột: viết hết cột 1 theo 1) 2) 3) 4) rồi viết hết cột 2 theo A) B) C) D) E) F).
- Trắc nghiệm: A. B. C. D. viết hoa.
- Trả lời ngắn: ghi [TLN] ngay sau số câu, ví dụ “Câu 3. [TLN] Tính ...”.
Chỉ khi đề cung cấp đáp án, ghi ngay dưới từng câu một dòng “Đáp án:” theo đúng thứ tự. Ví dụ theo từng dạng: Đ S Đ S, B F A C, C hoặc 0,5. Nếu ảnh có lời giải, chép sau dòng “Lời giải:”.`;

const example = `Câu 1. Xét tính đơn điệu của các dãy số sau.
a) Dãy $u_n=n$ tăng.
b) Dãy $u_n=1/n$ tăng.
c) Dãy $u_n=n^2$ tăng.
d) Dãy $u_n=-n$ tăng.
Đáp án: Đ S Đ S`;

export default function VSATImport({ count, onImport, disabled, bankMode, validate }) {
	const dialog = useRef(null);
	const textArea = useRef(null);
	const guide = useRef(null);
	const [source, setSource] = useState("");
	const [edits, setEdits] = useState({});
	const [selected, setSelected] = useState(0);
	const [copyStatus, setCopyStatus] = useState("");
	const { rows: parsed, errors } = useMemo(() => {
		const result = parseVSAT(source);
		if (bankMode) {
			for (const { type, question } of result.rows)
				question.points = type === "shortAnswer" ? 0.5 : question.statements || question.leftItems ? 1 : 0.25;
		}
		return result;
	}, [source, bankMode]);
	// Không gán đáp án đã chọn cho câu khác khi dán lại đề có cùng số câu.
	const keys = useMemo(() => parsed.map((item, i) =>
		JSON.stringify([i, item.number, item.question])), [parsed]);
	const rows = parsed.map((item, i) =>
		edits[keys[i]] ? { ...item, question: edits[keys[i]] } : item);
	const row = rows[selected];
	const issues = rows.map((item) => validate(item));
	const missing = issues.filter(Boolean).length;
	const overLimit = questionTypes.find(({ type }) =>
		count(type) + rows.filter((item) => item.type === type).length > 100);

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
		setEdits((prev) => ({ ...prev, [key]: { ...row.question, ...patch } }));
	}

	function changeSource(text) {
		setSource(text);
		if (!text.trim()) setEdits({});
		setSelected(0);
	}

	function confirmImport() {
		onImport(rows);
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
				Dán và tách câu hỏi
			</button>
			{createPortal(
				<dialog className="vsat-import" ref={dialog} aria-labelledby="vsat-import-title">
					<header className="vsat-compose-bar">
						<h2 id="vsat-import-title">Dán và tách câu hỏi</h2>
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
							<label htmlFor="vsat-source">Nội dung một hoặc nhiều câu</label>
							<p>Mỗi câu bắt đầu bằng <b>Câu 1.</b>, <b>Câu 2.</b>… Mỗi ý viết trên một dòng. Dùng <b>a)</b> cho Đúng/Sai và <b>A.</b> cho trắc nghiệm.</p>
							<textarea id="vsat-source" className="tm-input" ref={textArea} rows={12} spellCheck={false}
								value={source} placeholder={example}
								onChange={(event) => changeSource(event.target.value)} />
							{errors.length > 0 && (
								<ul className="vsat-import-errors" role="alert">
									{errors.map((message, i) => <li key={i}>{message}</li>)}
								</ul>
							)}
						</div>
						<div className="vsat-import-preview">
							<strong>Xem trước và đặt đáp án {rows.length > 0 && `· ${rows.length} câu`}</strong>
							{!row && <p>{errors.length ? "Sửa các ý được báo lỗi để xem trước." : "Khi bạn dán đề, câu hỏi và các ý sẽ hiện ở đây."}</p>}
							{rows.length > 1 && (
								<div className="vsat-picker-row">
									{rows.map((item, i) => (
										<button key={i} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)}
											className={issues[i] ? "is-incomplete" : ""}>{item.number}</button>
									))}
								</div>
							)}
							{row && (
								<div className="vsat-import-card">
									<VSATQuestion row={row} bankMode={bankMode} onEditKey={editKey} />
									<p aria-live="polite"><b>Đáp án</b> · {answerSummary(row.question) || "Chưa chọn"}</p>
									{issues[selected] && <p className="vsat-import-errors">Câu {row.number} {issues[selected]}.</p>}
									{row.question.explanation && <details>
										<summary>Lời giải</summary>
										<MathText>{row.question.explanation}</MathText>
									</details>}
								</div>
							)}
						</div>
					</div>
					<footer>
						{overLimit ? <p role="alert">Vượt giới hạn 100 câu {overLimit.label} trong đề.</p>
							: missing > 0 ? <p>Còn {missing} câu chưa hoàn chỉnh. Bạn có thể sửa ở khung xem trước hoặc sau khi thêm vào đề.</p>
							: <p>Các câu mới sẽ được thêm theo dạng, giữ nguyên câu đã soạn.</p>}
						<button type="button" className="tm-btn tm-btn--ghost" onClick={() => dialog.current.close()}>Đóng</button>
						<button type="button" className="tm-btn tm-btn--primary" onClick={confirmImport}
							disabled={!rows.length || errors.length > 0 || Boolean(overLimit)}>
							{rows.length ? `Thêm ${rows.length} câu vào đề` : "Thêm vào đề"}
						</button>
					</footer>
				</dialog>,
				document.body,
			)}
		</>
	);
}
