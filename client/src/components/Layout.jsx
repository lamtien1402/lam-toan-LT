import { Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { toast } from "react-toastify";
import Navbar from "./Navbar";

const Layout = () => {
	const { user, logout } = useAuth();
	const navigate = useNavigate();

	const handleLogout = () => {
		logout();
		toast.success("Đã đăng xuất");
		navigate("/login");
	};

	return (
		<div className="tm-shell">
			<Navbar
				user={user}
				onLogout={handleLogout}
			/>

			{/* Main Content (Nơi chứa nội dung các trang con) */}
			<main className="tm-main">
				<div className="tm-main__inner">
					<Outlet />
				</div>
			</main>
		</div>
	);
};

export default Layout;
