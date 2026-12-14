import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ExecutiveWorkspace from './pages/ExecutiveWorkspace';
import AdminPortal from './pages/AdminPortal';

function FullPageLoader() {
  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3">
      <div className="h-10 w-10 rounded-xl brand-gradient flex items-center justify-center shadow-xs animate-pulse">
        <span className="font-heading text-lg font-bold text-white">Z</span>
      </div>
      <div className="text-xs font-medium text-gray-500">
        Loading Zinmatt Support CRM...
      </div>
    </div>
  );
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (isAuthenticated) {
    return (
      <Navigate
        to={user.role === 'ADMIN' ? '/admin/dashboard' : '/my-workspace'}
        replace
      />
    );
  }
  return children;
}

function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <Navigate
        to={user.role === 'ADMIN' ? '/admin/dashboard' : '/my-workspace'}
        replace
      />
    );
  }
  return children;
}

function RoleRedirect() {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={user.role === 'ADMIN' ? '/admin/dashboard' : '/my-workspace'}
      replace
    />
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RoleRedirect />} />
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegisterPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/my-workspace"
        element={
          <ProtectedRoute allowedRoles={['EXECUTIVE']}>
            <ExecutiveWorkspace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <AdminPortal />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<RoleRedirect />} />
    </Routes>
  );
}
