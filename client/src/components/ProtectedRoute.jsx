import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";

const ProtectedRoute = ({ children, allowedRoles }) => {
	const { user, loading } = useContext(AuthContext);

	if (loading)
		return (
			<div
				className="tm-loader"
				role="status">
				<svg
					className="tm-loader__mark"
					viewBox="0 0 64 40"
					fill="none"
					aria-hidden="true">
					<path
						d="M2 24 7 21.5 14.5 36 25 2H62"
						pathLength="1"
						stroke="currentColor"
						strokeWidth="3"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</svg>
				<p className="tm-loader__text">Đang tải...</p>
			</div>
		);
	if (!user) return <Navigate to="/login" />;
	if (allowedRoles && !allowedRoles.includes(user.role))
		return <Navigate to="/" />;

	return children;
};

export default ProtectedRoute;
