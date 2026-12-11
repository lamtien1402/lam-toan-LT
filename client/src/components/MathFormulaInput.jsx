import { lazy, Suspense, useEffect, useRef, useState } from "react";
import LoadingState from "./LoadingState";

const MathFormulaDialog = lazy(() => import("./MathFormulaDialog"));

const MathFormulaInput = ({
	as: Control = "textarea",
	value = "",
	onValueChange,
	onFormulaInsert,
	className = "tm-input",
	containerClassName = "tm-math-input",
	...inputProps
}) => {
	const inputRef = useRef(null);
	const selectionRef = useRef({ start: 0, end: 0 });
	const pendingCursorRef = useRef(null);
	const restoreFocusRef = useRef(false);
	const [isOpen, setIsOpen] = useState(false);
	const text = String(value ?? "");

	const captureSelection = () => {
		const input = inputRef.current;
		if (!input) return;
		selectionRef.current = {
			start: input.selectionStart ?? text.length,
			end: input.selectionEnd ?? text.length,
		};
	};

	useEffect(() => {
		if (isOpen || !restoreFocusRef.current) return;
		const input = inputRef.current;
		const cursor = Math.min(
			pendingCursorRef.current ?? selectionRef.current.end,
			String(value ?? "").length,
		);
		pendingCursorRef.current = null;
		restoreFocusRef.current = false;
		input?.focus();
		input?.setSelectionRange(cursor, cursor);
	}, [isOpen, value]);

	const insertFormula = (latex, displayMode) => {
		const start = Math.max(0, Math.min(selectionRef.current.start, text.length));
		const end = Math.max(start, Math.min(selectionRef.current.end, text.length));
		const before = text.slice(0, start);
		const after = text.slice(end);
		const formula = displayMode ? `$$${latex}$$` : `$${latex}$`;
		const leadingNewline =
			displayMode && before.length > 0 && !before.endsWith("\n") ? "\n" : "";
		const trailingNewline =
			displayMode && after.length > 0 && !after.startsWith("\n") ? "\n" : "";
		const nextValue = `${before}${leadingNewline}${formula}${trailingNewline}${after}`;

		pendingCursorRef.current = before.length + leadingNewline.length + formula.length;
		onValueChange(nextValue);
		onFormulaInsert?.();
		setIsOpen(false);
	};

	return (
		<>
			<div className={containerClassName}>
				<Control
					{...inputProps}
					ref={inputRef}
					className={className}
					value={text}
					onChange={(event) => onValueChange(event.target.value)}
					onClick={captureSelection}
					onKeyUp={captureSelection}
					onSelect={captureSelection}
				/>
				<button
					type="button"
					className="tm-btn tm-btn--ghost tm-math-input__button"
					aria-label="Chèn công thức toán"
					aria-haspopup="dialog"
					title="Chèn công thức toán"
					onMouseDown={(event) => {
						captureSelection();
						event.preventDefault();
					}}
					onClick={() => {
						captureSelection();
						restoreFocusRef.current = true;
						setIsOpen(true);
					}}>
					<span aria-hidden="true">∑</span>
					<span>Chèn công thức</span>
				</button>
			</div>
			{isOpen && (
				<Suspense
					fallback={
						<LoadingState
							className="tm-math-loading"
							message="Đang tải trình soạn công thức..."
						/>
					}>
					<MathFormulaDialog
						onCancel={() => setIsOpen(false)}
						onInsert={insertFormula}
					/>
				</Suspense>
			)}
		</>
	);
};

export default MathFormulaInput;
