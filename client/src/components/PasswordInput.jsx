import { useState } from "react";

const PasswordInput = ({ id, className = "tm-input", ...inputProps }) => {
	const [visible, setVisible] = useState(false);

	return (
		<div className="tm-password-input">
			<input
				{...inputProps}
				id={id}
				className={className}
				type={visible ? "text" : "password"}
			/>
			<button
				type="button"
				className="tm-password-toggle"
				aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
				aria-pressed={visible}
				aria-controls={id}
				onClick={() => setVisible((current) => !current)}>
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.8"
					strokeLinecap="round"
					strokeLinejoin="round"
					aria-hidden="true">
					<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
					<circle cx="12" cy="12" r="3" />
					{!visible && <path d="m4 4 16 16" />}
				</svg>
			</button>
		</div>
	);
};

export default PasswordInput;
