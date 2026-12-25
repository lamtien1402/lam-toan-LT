import MathFormulaInput from "./MathFormulaInput";
import MathText from "./MathText";

const MathEditor = ({
	label,
	value = "",
	onChange,
	rows = 3,
	placeholder = "Nhập nội dung; dùng Chèn công thức để thêm LaTeX.",
	id,
	className = "",
	required = true,
	showPreview = true,
	previewTextClassName,
	maxLength,
}) => (
	<div className={`tm-field ${className}`.trim()}>
		{label && <label className="tm-label" htmlFor={id}>{label}</label>}
		<MathFormulaInput
			as="textarea"
			id={id}
			aria-label={label || "Nội dung có hỗ trợ LaTeX"}
			className="tm-input tm-math-textarea"
			containerClassName="tm-math-input tm-math-input--editor"
			required={required}
			maxLength={maxLength}
			rows={rows}
			value={value}
			onValueChange={onChange}
			placeholder={placeholder}
		/>
		{showPreview && value && (
			<div className="tm-preview tm-preview--editor">
				<span className="tm-preview__label">Xem trước</span>
				<MathText className={previewTextClassName}>{value}</MathText>
			</div>
		)}
	</div>
);

export default MathEditor;
