// frontend/src/App.jsx
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './Login';

// Admin Import
import AdminDashboard from './pages/admin/AdminDashboard'; 

// Teacher Imports
import TeacherLayout from './components/TeacherLayout';
import DashboardOverview from './pages/DashboardOverview';
import EnterMarks from './pages/EnterMarks';
import Students from './pages/students';
import StudentDetail from './pages/StudentDetail';
import Alerts from './pages/Alerts';
import Settings from './pages/Settings';

// Student Imports
import StudentLayout from './components/StudentLayout';
import SDashboard from './pages/student/SDashboard';
import SPredictions from './pages/student/SPredictions';
import SStudyPlan from './pages/student/SStudyPlan';
import SPerformance from './pages/student/SPerformance';
import SSchedule from './pages/student/SSchedule'; 
import SAlerts from './pages/student/SAlerts'; 

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/login" element={<Login />} />
        
        {/* ADMIN ROUTE */}
        <Route path="/admin-dashboard" element={<AdminDashboard />} /> 
        
        {/* TEACHER ROUTES */}
        <Route path="/teacher-dashboard" element={<TeacherLayout />}>
          <Route index element={<DashboardOverview />} />
          
          {/* THE FIX: Allow both the generic page AND the specific student page */}
          <Route path="enter-marks" element={<EnterMarks />} />
          <Route path="enter-marks/:id" element={<EnterMarks />} />
          
          <Route path="students" element={<Students />} />
          <Route path="students/:id" element={<StudentDetail />} />
          <Route path="alerts" element={<Alerts />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        {/* STUDENT ROUTES */}
        <Route path="/s" element={<StudentLayout />}>
          <Route path="dashboard" element={<SDashboard />} />
          <Route path="predictions" element={<SPredictions />} />
          <Route path="study-plan" element={<SStudyPlan />} />
          <Route path="performance" element={<SPerformance />} />
          <Route path="schedule" element={<SSchedule />} /> 
          <Route path="alerts" element={<SAlerts />} /> 
        </Route>

      </Routes>
    </Router>
  );
}

export default App;