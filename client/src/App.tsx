import React from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Outlet,
  useLocation,
} from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';

// Components
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';

// Pages
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Notifications } from './pages/Notifications';
import { MobileGmailSimulator } from './pages/MobileGmailSimulator';
import { VerifyPublic } from './pages/VerifyPublic';
import { CampusNotices } from './pages/CampusNotices';

// Admin Pages
import { AdminDashboard } from './pages/admin/Dashboard';
import { Students } from './pages/admin/Students';
import { StudentDetail } from './pages/admin/StudentDetail';
import { FeeStructures } from './pages/admin/FeeStructures';
import { Payments } from './pages/admin/Payments';
import { Receipts } from './pages/admin/Receipts';
import { Reminders } from './pages/admin/Reminders';
import { StudentEnquiries } from './pages/admin/StudentEnquiries';
import { AdminAttendance } from './pages/admin/AdminAttendance';
import { AdminCertificates } from './pages/admin/AdminCertificates';

// Student Pages
import { StudentDashboard } from './pages/student/StudentDashboard';
import { StudentInstallments } from './pages/student/StudentInstallments';
import { StudentPayments } from './pages/student/StudentPayments';
import { StudentReceipts } from './pages/student/StudentReceipts';
import { StudentCampusCard } from './pages/student/StudentCampusCard';
import { StudentAttendance } from './pages/student/StudentAttendance';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// Protected Layout
const ProtectedLayout: React.FC<{ allowedRole: 'ADMIN' | 'STUDENT' }> = ({ allowedRole }) => {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-800 text-sm">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-slate-300 border-t-slate-900" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const isAdminOrStaff = user.role === 'PRINCIPAL' || user.role === 'STAFF' || user.role === 'ADMIN';

  if (allowedRole === 'ADMIN' && !isAdminOrStaff) {
    return <Navigate to="/student/dashboard" replace />;
  }

  if (allowedRole === 'STUDENT' && user.role !== 'STUDENT' && !isAdminOrStaff) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
      <Sidebar isOpen={mobileSidebarOpen} onClose={() => setMobileSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar title="CampusPay Academic ERP" onMenuClick={() => setMobileSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto bg-slate-50">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

// Root index redirect
const RootRedirect: React.FC = () => {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  const isAdminOrStaff = user.role === 'PRINCIPAL' || user.role === 'STAFF' || user.role === 'ADMIN';
  return isAdminOrStaff ? (
    <Navigate to="/admin/dashboard" replace />
  ) : (
    <Navigate to="/student/dashboard" replace />
  );
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/mobile-email" element={<MobileGmailSimulator />} />
            <Route path="/verify/:kind/:code" element={<VerifyPublic />} />

            {/* Admin & Staff Routes */}
            <Route element={<ProtectedLayout allowedRole="ADMIN" />}>
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/students" element={<Students />} />
              <Route path="/admin/students/:id" element={<StudentDetail />} />
              <Route path="/admin/fee-structures" element={<FeeStructures />} />
              <Route path="/admin/payments" element={<Payments />} />
              <Route path="/admin/receipts" element={<Receipts />} />
              <Route path="/admin/reminders" element={<Reminders />} />
              <Route path="/admin/attendance" element={<AdminAttendance />} />
              <Route path="/admin/certificates" element={<AdminCertificates />} />
              <Route path="/admin/notices" element={<CampusNotices />} />
              <Route path="/admin/enquiries" element={<StudentEnquiries />} />
            </Route>

            {/* Student Routes */}
            <Route element={<ProtectedLayout allowedRole="STUDENT" />}>
              <Route path="/student/dashboard" element={<StudentDashboard />} />
              <Route path="/student/id-card" element={<StudentCampusCard />} />
              <Route path="/student/attendance" element={<StudentAttendance />} />
              <Route path="/student/notices" element={<CampusNotices />} />
              <Route path="/student/installments" element={<StudentInstallments />} />
              <Route path="/student/payments" element={<StudentPayments />} />
              <Route path="/student/receipts" element={<StudentReceipts />} />
              <Route path="/student/notifications" element={<Notifications />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
