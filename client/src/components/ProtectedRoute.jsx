import { useContext } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import LoadingClover from "./LoadingClover";

const ProtectedRoute = ({ children, allowedRoles }) => {
	const { user, loading } = useContext(AuthContext);
	const { pathname, search } = useLocation();

	if (loading)
		return (
			<div
				className="tm-loader"
				role="status">
				<span className="tm-loader__mark"><LoadingClover /></span>
				<p className="tm-loader__text">Đang tải...</p>
			</div>
		);
	if (!user) return <Navigate to="/login" replace state={{ from: pathname + search }} />;
	if (allowedRoles && !allowedRoles.includes(user.role))
		return <Navigate to="/" />;

	return children;
};

export default ProtectedRoute;
