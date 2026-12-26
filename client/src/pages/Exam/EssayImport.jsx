import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import MathText from "../../components/MathText";
import VSATImageField from "../../components/VSATImageField";
import { essayImportExample, essayImportGuide, parseEssayImport } from "./parseEssayImport";
import "../VSAT/vsatImport.css";

const formatPoints = (points) => points.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

export default function EssayImport({ remaining, onImport }) {
	const dialog = useRef(null);
	const textArea = useRef(null);
	const guide = useRef(null);
	const guideText = useRef(null);
	const [source, setSource] = useState("");
	const [selected, setSelected] = useState(0);
	const [images, setImages] = useState({});
	const [uploading, setUploading] = useState(false);
	const [copyStatus, setCopyStatus] = useState("");
	const { questions, errors } = useMemo(() => parseEssayImport(source), [source]);
	const current = questions[selected];
	const missingImages = questions.filter((question) => question.needsImage && !images[question.key]);

	async function copyGuide() {
		try {
			await navigator.clipboard.writeText(essayImportGuide);
			setCopyStatus("Đã sao chép hướng dẫn tự luận.");
		} catch {
			guide.current.open = true;
			guideText.current.focus();
			guideText.current.select();
			setCopyStatus("Nhấn Ctrl+C để sao chép hướng dẫn đã chọn.");
		}
	}

	function addQuestions() {
		if (!questions.length || errors.length || missingImages.length || questions.length > remaining || uploading) return;
		onImport(questions.map(({ content, steps, key }) => ({ content, steps, image: images[key] || "" })));
		dialog.current.close();
		setSource("");
		setImages({});
		setSelected(0);
	}

	return (
		<>
			<button type="button" className="tm-btn tm-btn--primary" disabled={!remaining}
				onClick={() => {
					setCopyStatus("");
					dialog.current.showModal();
					textArea.current.focus();
				}}>Dán và tách tự luận</button>
			{createPortal(
				<dialog className="vsat-import" ref={dialog} aria-labelledby="essay-import-title"
					onCancel={(event) => { if (uploading) event.preventDefault(); }}>
					<header className="vsat-compose-bar">
						<h2 id="essay-import-title">Dán và tách tự luận</h2>
						<button type="button" className="tm-btn tm-btn--ghost" onClick={copyGuide}>Sao chép hướng dẫn cho AI</button>
					</header>
					{copyStatus && <p role="status">{copyStatus}</p>}
					<details ref={guide}>
						<summary>Mẫu nhận diện và hướng dẫn cho AI</summary>
						<textarea ref={guideText} className="tm-input" readOnly rows={8} aria-label="Hướng dẫn tự luận cho AI" value={essayImportGuide} />
					</details>
					<div className="vsat-import-body">
						<div>
							<label htmlFor="essay-import-source"><strong>Danh sách câu tự luận</strong></label>
							<p>Mỗi câu bắt đầu bằng <b>[CÂU TỰ LUẬN 1]</b>. Mỗi bước có tiêu đề như <b>Bước 1 — 0,5 điểm:</b>.</p>
							<textarea id="essay-import-source" ref={textArea} className="tm-input" rows={14} spellCheck={false}
								value={source} readOnly={uploading} placeholder={essayImportExample}
								onChange={(event) => { setSource(event.target.value); setSelected(0); }} />
							{errors.length > 0 && <ul role="alert" className="vsat-import-errors">
								{errors.map((error, index) => <li key={index}>{error}</li>)}
							</ul>}
						</div>
						<div className="vsat-import-preview">
							<strong>Xem trước{questions.length ? ` · ${questions.length} câu` : ""}</strong>
							{current ? (
								<>
									{questions.length > 1 && <div className="vsat-picker-row vsat-import-index">
										{questions.map(({ number, needsImage, key }, index) => (
											<button type="button" key={index} aria-pressed={selected === index} disabled={uploading}
												aria-label={`Câu ${number}${needsImage && !images[key] ? ", thiếu ảnh" : ""}`}
												className={needsImage && !images[key] ? "is-incomplete" : ""}
												onClick={() => setSelected(index)}>{number}</button>
										))}
									</div>}
									<div className="tm-sheet tm-stack">
										<strong>Câu {current.number} · {formatPoints(current.maxPoints)} điểm</strong>
										<div className="tm-solution-text"><MathText>{current.content}</MathText></div>
										<VSATImageField key={current.key} value={images[current.key]}
											label={current.needsImage ? `Dán ảnh câu ${current.number} (cần bổ sung)` : `Ảnh đề câu ${current.number}`}
											onChange={(image) => setImages((previous) => ({ ...previous, [current.key]: image }))}
											onUploadingChange={setUploading} uploadUrl="/exams/upload-solution-image" />
										<ol className="tm-stack">
											{current.steps.map(({ points, text }, index) => (
												<li key={index}>
													<strong>{formatPoints(points)} điểm</strong>
													<div className="tm-solution-text"><MathText>{text}</MathText></div>
												</li>
											))}
										</ol>
									</div>
								</>
							) : <p>Dán nội dung để xem đề bài, lời giải và điểm từng bước.</p>}
						</div>
					</div>
					<footer>
						{questions.length > remaining ? <p role="alert">Đề chỉ còn chỗ cho {remaining} câu tự luận.</p>
							: errors.length ? <p>Hãy sửa các dòng được báo lỗi trước khi thêm vào đề.</p>
							: missingImages.length ? <p role="status">Cần dán ảnh cho câu {missingImages.map(({ number }) => number).join(", ")}.</p>
							: <p>Điểm từng bước có thể chỉnh tiếp sau khi thêm vào đề.</p>}
						<button type="button" className="tm-btn tm-btn--ghost" disabled={uploading} onClick={() => dialog.current.close()}>Đóng</button>
						<button type="button" className="tm-btn tm-btn--primary" onClick={addQuestions}
							disabled={!questions.length || !!errors.length || !!missingImages.length || questions.length > remaining || uploading}>
							{questions.length ? `Thêm ${questions.length} câu vào đề` : "Thêm vào đề"}
						</button>
					</footer>
				</dialog>,
				document.body,
			)}
		</>
	);
}
