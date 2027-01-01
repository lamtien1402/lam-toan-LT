import { Link } from "react-router-dom";

export default function ExamSignInActions({ takePath, catalogPath }) {
	return (
		<div className="tm-exam-signin">
			<Link className="tm-btn tm-btn--primary" to="/login"
				state={{ from: takePath, registerFrom: catalogPath }}>
				Đăng nhập để làm bài
			</Link>
			<Link className="tm-textlink" to="/register" state={{ from: catalogPath }}>
				Đăng ký miễn phí
			</Link>
		</div>
	);
}
