import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import LoadingClover from "./LoadingClover";

const ProtectedRoute = ({ children, allowedRoles }) => {
	const { user, loading } = useContext(AuthContext);

	if (loading)
		return (
			<div
				className="tm-loader"
				role="status">
				<span className="tm-loader__mark"><LoadingClover /></span>
				<p className="tm-loader__text">Đang tải...</p>
			</div>
		);
	if (!user) return <Navigate to="/login" />;
	if (allowedRoles && !allowedRoles.includes(user.role))
		return <Navigate to="/" />;

	return children;
};

export default ProtectedRoute;
