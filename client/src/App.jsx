import { Component, lazy, Suspense, useEffect } from "react";
import { Link, Route, BrowserRouter as Router, Routes } from "react-router-dom";
import LoadingState from "./components/LoadingState";
import ProtectedRoute from "./components/ProtectedRoute";
import { announceActiveBrowserTab } from "./services/examPresence";
import {
	ADMIN_ROLES,
	LEARNER_ROLES,
	EXAM_HISTORY_ROLES,
	TEACHER_ROLES,
	VSAT_ROLES,
} from "./constants";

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
const Enrollment = lazy(() => import("./pages/Enrollment"));
const MaterialUpload = lazy(() => import("./pages/Material/MaterialUpload"));
const QuestionManager = lazy(() => import("./pages/Question/QuestionManager"));
const ExamResults = lazy(() => import("./pages/Result/ExamResults"));
const MyResults = lazy(() => import("./pages/Result/MyResults"));
const ResultDetail = lazy(() => import("./pages/Result/ResultDetail"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const AdminUsers = lazy(() => import("./pages/Admin/AdminUsers"));
const AdminAudit = lazy(() => import("./pages/Admin/AdminAudit"));
const AdminExamHistory = lazy(() => import("./pages/Admin/AdminExamHistory"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const TowerList = lazy(() => import("./pages/Tower/TowerList"));
const TowerDetail = lazy(() => import("./pages/Tower/TowerDetail"));
const TowerManager = lazy(() => import("./pages/Tower/TowerManager"));
const VSATList = lazy(() => import("./pages/VSAT/VSATList"));
const VSATMyProgress = lazy(() => import("./pages/VSAT/VSATMyProgress"));
const VSATTake = lazy(() => import("./pages/VSAT/VSATTake"));
const VSATResult = lazy(() => import("./pages/VSAT/VSATResult"));
const VSATAdminHistory = lazy(() => import("./pages/VSAT/VSATAdminHistory"));
const VSATManager = lazy(() => import("./pages/VSAT/VSATManager"));
const VSATTopicManager = lazy(() => import("./pages/VSAT/VSATTopicManager"));
const SubjectComingSoon = lazy(() => import("./pages/SubjectComingSoon"));

const teacherOnly = (element) => (
	<ProtectedRoute allowedRoles={TEACHER_ROLES}>{element}</ProtectedRoute>
);
const examHistoryOnly = (element) => (
	<ProtectedRoute allowedRoles={EXAM_HISTORY_ROLES}>{element}</ProtectedRoute>
);
const adminOnly = (element) => (
	<ProtectedRoute allowedRoles={ADMIN_ROLES}>{element}</ProtectedRoute>
);
const vsatViewerRoles = [...VSAT_ROLES, ...ADMIN_ROLES];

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
	useEffect(() => announceActiveBrowserTab(), []);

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

				<Route path="/" element={<Layout />}>
					<Route
						index
						element={<Dashboard />}
					/>
					<Route
						path="profile"
						element={<ProtectedRoute><Profile /></ProtectedRoute>}
					/>
					<Route
						path="leaderboard"
						element={<ProtectedRoute><Leaderboard /></ProtectedRoute>}
					/>
					<Route
						path="towers"
						element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><TowerList /></ProtectedRoute>}
					/>
					<Route
						path="towers/:id"
						element={<ProtectedRoute allowedRoles={ADMIN_ROLES}><TowerDetail /></ProtectedRoute>}
					/>
					<Route
						path="vsat"
						element={<VSATList />}
					/>
					<Route path="vsat/topics/:topicId" element={<VSATList />} />
					<Route path="vsat/my-progress"
						element={<ProtectedRoute allowedRoles={[...EXAM_HISTORY_ROLES, ...ADMIN_ROLES]}><VSATMyProgress /></ProtectedRoute>} />
					<Route
						path="vsat/:id/take"
						element={<ProtectedRoute allowedRoles={vsatViewerRoles}><VSATTake /></ProtectedRoute>}
					/>
					<Route
						path="vsat/results/:id"
						element={<ProtectedRoute allowedRoles={vsatViewerRoles}><VSATResult /></ProtectedRoute>}
					/>
					<Route
						path="chemistry"
						element={<ProtectedRoute><SubjectComingSoon subject="Hóa" /></ProtectedRoute>}
					/>
					<Route
						path="physics"
						element={<ProtectedRoute><SubjectComingSoon subject="Lý" /></ProtectedRoute>}
					/>
					<Route
						path="admin/users"
						element={adminOnly(<AdminUsers />)}
					/>
					<Route path="admin/audit" element={adminOnly(<AdminAudit />)} />
					<Route
						path="admin/exam-history"
						element={adminOnly(<AdminExamHistory />)}
					/>
					<Route
						path="admin/towers"
						element={adminOnly(<TowerManager />)}
					/>
					<Route
						path="admin/vsat/history"
						element={adminOnly(<VSATAdminHistory />)}
					/>
					<Route path="admin/vsat/history/:id" element={adminOnly(<VSATResult management />)} />
					<Route path="admin/vsat/topics" element={adminOnly(<VSATTopicManager />)} />
					<Route
						path="admin/vsat"
						element={adminOnly(<VSATManager />)}
					/>

					{/* Tài liệu */}
					<Route
						path="materials"
						element={<ProtectedRoute><MaterialList /></ProtectedRoute>}
					/>
					<Route path="enrollment" element={<Enrollment />} />
					<Route
						path="materials/upload"
						element={teacherOnly(<MaterialUpload />)}
					/>
					<Route
						path="materials/:id"
						element={<ProtectedRoute><MaterialDetail /></ProtectedRoute>}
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
							<ProtectedRoute allowedRoles={LEARNER_ROLES}>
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
						element={examHistoryOnly(<MyResults />)}
					/>
					<Route
						path="results/:id"
						element={<ProtectedRoute><ResultDetail /></ProtectedRoute>}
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
