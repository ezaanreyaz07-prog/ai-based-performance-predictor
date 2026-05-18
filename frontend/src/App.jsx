// frontend/src/App.jsx
import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

// Lazy-load every route group so each bundle loads only when first visited.
// This keeps the initial JS payload tiny and prevents three.js (Login's 3D background)
// from blocking the teacher/student dashboards.
const Login          = lazy(() => import('./Login'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const TeacherLayout  = lazy(() => import('./components/TeacherLayout'));
const StudentLayout  = lazy(() => import('./components/StudentLayout'));

const DashboardOverview = lazy(() => import('./pages/DashboardOverview'));
const EnterMarks        = lazy(() => import('./pages/EnterMarks'));
const Students          = lazy(() => import('./pages/students'));
const StudentDetail     = lazy(() => import('./pages/StudentDetail'));
const Alerts            = lazy(() => import('./pages/Alerts'));
const Settings          = lazy(() => import('./pages/Settings'));

const SDashboard   = lazy(() => import('./pages/student/SDashboard'));
const SPredictions = lazy(() => import('./pages/student/SPredictions'));
const SStudyPlan   = lazy(() => import('./pages/student/SStudyPlan'));
const SPerformance = lazy(() => import('./pages/student/SPerformance'));
const SSchedule    = lazy(() => import('./pages/student/SSchedule'));
const SAlerts      = lazy(() => import('./pages/student/SAlerts'));

function PageLoader() {
  return (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-ink border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function App() {
  return (
    <Router>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Navigate to="/login" />} />
          <Route path="/login" element={<Login />} />

          {/* ADMIN ROUTE */}
          <Route path="/admin-dashboard" element={<AdminDashboard />} />

          {/* TEACHER ROUTES */}
          <Route path="/teacher-dashboard" element={<TeacherLayout />}>
            <Route index element={<DashboardOverview />} />
            <Route path="enter-marks" element={<EnterMarks />} />
            <Route path="enter-marks/:id" element={<EnterMarks />} />
            <Route path="students" element={<Students />} />
            <Route path="students/:id" element={<StudentDetail />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="settings" element={<Settings />} />
          </Route>

          {/* STUDENT ROUTES */}
          <Route path="/s" element={<StudentLayout />}>
            <Route path="dashboard"   element={<SDashboard />} />
            <Route path="predictions" element={<SPredictions />} />
            <Route path="study-plan"  element={<SStudyPlan />} />
            <Route path="performance" element={<SPerformance />} />
            <Route path="schedule"    element={<SSchedule />} />
            <Route path="alerts"      element={<SAlerts />} />
          </Route>
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
