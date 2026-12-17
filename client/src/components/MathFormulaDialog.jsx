import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "mathlive";
import "mathlive/fonts.css";
import MathText from "./MathText";

const QUICK_TEMPLATES = [
	{ label: "Phân số", latex: "\\frac{#?}{#?}" },
	{ label: "Lũy thừa", latex: "#0^{#?}" },
	{ label: "Chỉ số dưới", latex: "#0_{#?}" },
	{ label: "Căn bậc hai", latex: "\\sqrt{#?}" },
	{ label: "Căn bậc n", latex: "\\sqrt[#?]{#?}" },
	{ label: "Hệ phương trình", latex: "\\begin{cases}#?=0\\\\#?=0\\end{cases}" },
	{ label: "Ma trận 2×2", latex: "\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}" },
	{ label: "Tích phân", latex: "\\int_{#?}^{#?}#?\\,dx" },
	{ label: "Tổng", latex: "\\sum_{#?}^{#?}#?" },
	{ label: "Giới hạn", latex: "\\lim_{x\\to #?}#?" },
];

const MathFormulaDialog = ({ onCancel, onInsert }) => {
	const dialogRef = useRef(null);
	const contentRef = useRef(null);
	const mathFieldRef = useRef(null);
	const [mode, setMode] = useState("inline");
	const [latex, setLatex] = useState("");
	const [previewLatex, setPreviewLatex] = useState("");
	const [keyboardHeight, setKeyboardHeight] = useState(0);

	useLayoutEffect(() => {
		const content = contentRef.current;
		const mathField = mathFieldRef.current;
		if (!content || !mathField || keyboardHeight <= 0) return;

		const contentBounds = content.getBoundingClientRect();
		const fieldBounds = mathField.getBoundingClientRect();
		const labelBounds = content
			.querySelector('label[for="tm-math-field"]')
			?.getBoundingClientRect();
		const groupTop = Math.min(labelBounds?.top ?? fieldBounds.top, fieldBounds.top);
		const groupHeight = fieldBounds.bottom - groupTop;
		const bottomOverflow = fieldBounds.bottom - contentBounds.bottom;
		const topOverflow = contentBounds.top - fieldBounds.top;

		if (groupHeight <= content.clientHeight && labelBounds) {
			if (groupTop < contentBounds.top)
				content.scrollTop -= contentBounds.top - groupTop + 4;
			else if (fieldBounds.bottom > contentBounds.bottom)
				content.scrollTop += fieldBounds.bottom - contentBounds.bottom + 4;
		} else if (bottomOverflow > 0) content.scrollTop += bottomOverflow + 8;
		else if (topOverflow > 0) content.scrollTop -= topOverflow + 8;
	}, [keyboardHeight]);

	useEffect(() => {
		const dialog = dialogRef.current;
		const mathField = mathFieldRef.current;
		if (!dialog || !mathField) return undefined;

		const updateKeyboardHeight = () =>
			setKeyboardHeight(window.mathVirtualKeyboard.boundingRect.height);
		const handleKeyDown = (event) => {
			if (event.key === "Escape") {
				event.preventDefault();
				onCancel();
				return;
			}
			if (event.key !== "Tab") return;

			const focusable = dialog.querySelectorAll(
				'button:not(:disabled), input:not(:disabled), math-field, [tabindex]:not([tabindex="-1"])',
			);
			const first = focusable[0];
			const last = focusable[focusable.length - 1];
			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last?.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first?.focus();
			}
		};

		mathField.mathVirtualKeyboardPolicy = "manual";
		window.mathVirtualKeyboard.layouts = [
			"numeric",
			"symbols",
			"alphabetic",
			"greek",
		];
		window.mathVirtualKeyboard.container = document.body;
		window.mathVirtualKeyboard.addEventListener("geometrychange", updateKeyboardHeight);
		document.addEventListener("keydown", handleKeyDown, true);
		document.body.classList.add("tm-math-open");
		mathField.focus();
		window.mathVirtualKeyboard.show({ animate: false });
		updateKeyboardHeight();

		return () => {
			document.body.classList.remove("tm-math-open");
			document.removeEventListener("keydown", handleKeyDown, true);
			window.mathVirtualKeyboard.removeEventListener("geometrychange", updateKeyboardHeight);
			window.mathVirtualKeyboard.hide({ animate: false });
			window.mathVirtualKeyboard.container = null;
		};
	}, [onCancel]);

	const insertTemplate = (template) => {
		const mathField = mathFieldRef.current;
		if (!mathField) return;
		mathField.insert(template, {
			selectionMode: "placeholder",
			focus: true,
		});
		setLatex(mathField.getValue("latex"));
		setPreviewLatex(mathField.getValue("latex-without-placeholders").trim());
	};

	const handleInsert = () => {
		const mathField = mathFieldRef.current;
		const currentLatex = mathField?.getValue("latex") ?? "";
		const formula = mathField?.getValue("latex-without-placeholders").trim();
		if (!formula || currentLatex.includes("\\placeholder")) return;
		onInsert(formula, mode === "display");
	};

	return createPortal(
		(
		<div
			ref={dialogRef}
			className="tm-math-overlay"
			style={{ "--tm-math-keyboard-height": `${keyboardHeight}px` }}
			role="dialog"
			aria-modal="true"
			aria-labelledby="tm-math-dialog-title"
			onMouseDown={(event) => {
				if (event.target === event.currentTarget) onCancel();
			}}>
			<section className="tm-math-dialog">
				<div
					ref={contentRef}
					className="tm-math-dialog__content">
					<header className="tm-math-dialog__header">
						<div>
							<h2
								id="tm-math-dialog-title"
								className="tm-heading">
								Chèn công thức toán
							</h2>
							<p className="tm-meta">
								Chọn mẫu hoặc dùng bàn phím toán. Nhấn Tab để chuyển giữa các ô trống.
							</p>
						</div>
						<button
							type="button"
							className="tm-iconbtn tm-math-dialog__close"
							aria-label="Đóng trình soạn công thức"
							onClick={onCancel}>
							×
						</button>
					</header>

					<section aria-label="Mẫu công thức nhanh">
						<p className="tm-label">Mẫu thường dùng</p>
						<div className="tm-math-templates">
							{QUICK_TEMPLATES.map((template) => (
								<button
									key={template.label}
									type="button"
									className="tm-btn tm-btn--ghost"
									onClick={() => insertTemplate(template.latex)}>
									{template.label}
								</button>
							))}
						</div>
					</section>

					<label
						className="tm-label"
						htmlFor="tm-math-field">
						Công thức
					</label>
					<math-field
						id="tm-math-field"
						ref={mathFieldRef}
						className="tm-math-field"
						math-virtual-keyboard-policy="manual"
						onInput={(event) => {
							setLatex(event.currentTarget.value);
							setPreviewLatex(event.currentTarget.getValue("latex-without-placeholders").trim());
						}}
					/>
					<div className="tm-math-live-preview" aria-live="polite">
						<span className="tm-preview__label">Xem trước khi chèn</span>
						{previewLatex ? (
							<MathText>{mode === "display" ? `$$${previewLatex}$$` : `$${previewLatex}$`}</MathText>
						) : (
						<span className="tm-math-live-preview__empty">Nhập công thức để xem cách hiển thị trong đề.</span>
						)}
					</div>

				</div>
				<div className="tm-math-dialog__footer">
					<fieldset className="tm-math-mode">
						<legend className="tm-label">Cách hiển thị</legend>
						<label>
							<input
								type="radio"
								name="math-display-mode"
								value="inline"
								checked={mode === "inline"}
								onChange={() => setMode("inline")}
							/>
							Trong dòng chữ
						</label>
						<label>
							<input
								type="radio"
								name="math-display-mode"
								value="display"
								checked={mode === "display"}
								onChange={() => setMode("display")}
							/>
							Riêng một dòng
						</label>
					</fieldset>
					<footer className="tm-math-dialog__actions">
						<button
							type="button"
							className="tm-btn tm-btn--ghost"
							onClick={onCancel}>
							Hủy
						</button>
						<button
							type="button"
							className="tm-btn tm-btn--primary"
							disabled={!latex.trim() || latex.includes("\\placeholder")}
							onClick={handleInsert}>
							Chèn công thức
						</button>
					</footer>
				</div>
			</section>
			</div>
		),
		document.body,
	);
};

export default MathFormulaDialog;
