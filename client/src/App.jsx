import { Component, lazy, Suspense } from "react";
import { Link, Route, BrowserRouter as Router, Routes } from "react-router-dom";
import LoadingState from "./components/LoadingState";
import ProtectedRoute from "./components/ProtectedRoute";

const Layout = lazy(() => import("./components/Layout"));
const Login = lazy(() => import("./pages/Auth/Login"));
const Register = lazy(() => import("./pages/Auth/Register"));
const Profile = lazy(() => import("./pages/Auth/Profile"));
const ExamCreate = lazy(() => import("./pages/Exam/ExamCreate"));
const ExamDetail = lazy(() => import("./pages/Exam/ExamDetail"));
const ExamList = lazy(() => import("./pages/Exam/ExamList"));
const ExamTake = lazy(() => import("./pages/Exam/ExamTake"));
const MaterialDetail = lazy(() => import("./pages/Material/MaterialDetail"));
const MaterialEditor = lazy(() => import("./pages/Material/MaterialEditor"));
const MaterialList = lazy(() => import("./pages/Material/MaterialList"));
const MaterialUpload = lazy(() => import("./pages/Material/MaterialUpload"));
const QuestionManager = lazy(() => import("./pages/Question/QuestionManager"));
const ExamResults = lazy(() => import("./pages/Result/ExamResults"));
const MyResults = lazy(() => import("./pages/Result/MyResults"));
const ResultDetail = lazy(() => import("./pages/Result/ResultDetail"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const AdminUsers = lazy(() => import("./pages/Admin/AdminUsers"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const SubjectComingSoon = lazy(() => import("./pages/SubjectComingSoon"));

const TEACHERS = ["teacher", "admin"];
const STUDENTS = ["student"];
const LEARNERS = ["guest", "student"];
const ADMINS = ["admin"];

const teacherOnly = (element) => (
	<ProtectedRoute allowedRoles={TEACHERS}>{element}</ProtectedRoute>
);
const studentOnly = (element) => (
	<ProtectedRoute allowedRoles={STUDENTS}>{element}</ProtectedRoute>
);
const adminOnly = (element) => (
	<ProtectedRoute allowedRoles={ADMINS}>{element}</ProtectedRoute>
);

const NotFound = () => (
	<div className="tm-state">
		<p>Không tìm thấy trang bạn yêu cầu.</p>
		<Link
			to="/"
			className="tm-btn tm-btn--primary">
			Về trang chủ
		</Link>
	</div>
);

class RouteLoadErrorBoundary extends Component {
	state = { hasError: false };

	static getDerivedStateFromError() {
		return { hasError: true };
	}

	render() {
		if (this.state.hasError) {
			return (
				<div className="tm-state" role="alert">
					<p>Trang không tải được. Vui lòng kiểm tra kết nối rồi thử lại.</p>
					<button
						type="button"
						className="tm-btn tm-btn--primary"
						onClick={() => window.location.reload()}>
						Tải lại trang
					</button>
				</div>
			);
		}

		return this.props.children;
	}
}

function App() {
	return (
		<Router>
			<RouteLoadErrorBoundary>
				<Suspense fallback={<LoadingState message="Đang mở trang..." />}>
					<Routes>
				<Route
					path="/login"
					element={<Login />}
				/>
				<Route
					path="/register"
					element={<Register />}
				/>

				{/* Nhóm Route được bảo vệ (Phải đăng nhập) */}
				<Route
					path="/"
					element={
						<ProtectedRoute>
							<Layout />
						</ProtectedRoute>
					}>
					<Route
						index
						element={<Dashboard />}
					/>
					<Route
						path="profile"
						element={<Profile />}
					/>
					<Route
						path="leaderboard"
						element={<Leaderboard />}
					/>
					<Route
						path="chemistry"
						element={<SubjectComingSoon subject="Hóa" />}
					/>
					<Route
						path="physics"
						element={<SubjectComingSoon subject="Lý" />}
					/>
					<Route
						path="admin/users"
						element={adminOnly(<AdminUsers />)}
					/>

					{/* Tài liệu */}
					<Route
						path="materials"
						element={<MaterialList />}
					/>
					<Route
						path="materials/upload"
						element={teacherOnly(<MaterialUpload />)}
					/>
					<Route
						path="materials/:id"
						element={<MaterialDetail />}
					/>
					<Route
						path="materials/:id/edit"
						element={teacherOnly(<MaterialEditor />)}
					/>

					{/* Đề thi */}
					<Route
						path="exams"
						element={<ExamList />}
					/>
					<Route
						path="exams/create"
						element={teacherOnly(<ExamCreate />)}
					/>
					<Route
						path="exams/:id"
						element={teacherOnly(<ExamDetail />)}
					/>
					<Route
						path="exams/:id/edit"
						element={teacherOnly(<ExamCreate />)}
					/>
					<Route
						path="exams/:id/results"
						element={teacherOnly(<ExamResults />)}
					/>
					<Route
						path="exams/:id/take"
						element={(
							<ProtectedRoute allowedRoles={LEARNERS}>
								<ExamTake />
							</ProtectedRoute>
						)}
					/>
					<Route
						path="questions"
						element={teacherOnly(<QuestionManager />)}
					/>

					{/* Kết quả */}
					<Route
						path="my-results"
						element={studentOnly(<MyResults />)}
					/>
					<Route
						path="results/:id"
						element={<ResultDetail />}
					/>

					<Route
						path="*"
						element={<NotFound />}
					/>
				</Route>
					</Routes>
				</Suspense>
			</RouteLoadErrorBoundary>
		</Router>
	);
}

export default App;
