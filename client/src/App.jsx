import { Link, Route, BrowserRouter as Router, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import Login from "./pages/Auth/Login";
import Register from "./pages/Auth/Register";
import Profile from "./pages/Auth/Profile";

import ExamCreate from "./pages/Exam/ExamCreate";
import ExamDetail from "./pages/Exam/ExamDetail";
import ExamList from "./pages/Exam/ExamList";
import ExamTake from "./pages/Exam/ExamTake";
import MaterialDetail from "./pages/Material/MaterialDetail";
import MaterialEditor from "./pages/Material/MaterialEditor";
import MaterialList from "./pages/Material/MaterialList";
import MaterialUpload from "./pages/Material/MaterialUpload";
import QuestionManager from "./pages/Question/QuestionManager";
import ExamResults from "./pages/Result/ExamResults";
import MyResults from "./pages/Result/MyResults";
import ResultDetail from "./pages/Result/ResultDetail";
import Dashboard from "./pages/Dashboard";
import AdminUsers from "./pages/Admin/AdminUsers";

const TEACHERS = ["teacher", "admin"];
const STUDENTS = ["student"];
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

function App() {
	return (
		<Router>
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
						path="materials/new"
						element={teacherOnly(<MaterialEditor />)}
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
						element={studentOnly(<ExamTake />)}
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
		</Router>
	);
}

export default App;
