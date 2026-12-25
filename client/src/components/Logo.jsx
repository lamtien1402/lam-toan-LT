import { Link } from "react-router-dom";

// Logo: tên hệ thống nằm dưới dấu căn bậc hai
const Logo = ({ onClick }) => (
	<Link
		to="/"
		className="tm-logo"
		aria-label="Toán LT – Trang chủ"
		onClick={onClick}>
		<svg
			className="tm-logo__radical"
			viewBox="0 0 22 34"
			fill="none"
			aria-hidden="true">
			<path
				d="M1 20.5 5 18.5 11 31 19.5 1H22"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinejoin="round"
			/>
		</svg>
		<span className="tm-logo__text">Toán LT</span>
	</Link>
);

export default Logo;
