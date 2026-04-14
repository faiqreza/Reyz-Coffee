import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Products from './pages/Products';
import POS from './pages/POS';
import Reports from './pages/Reports';
import Refunds from './pages/Refunds';
import Settings from './pages/Settings';
import Tables from './pages/Tables';
import Shifts from './pages/Shifts';
import KDS from './pages/KDS';
import AuditLogs from './pages/AuditLogs';
import WasteLogs from './pages/WasteLogs';
import AdvancedAnalytics from './pages/AdvancedAnalytics';
import { useAuthStore } from './store/posStore';

import { ToastProvider } from './components/Toast';

function ProtectedRoute({ children, roles }: { children: React.ReactNode, roles?: string[] }) {
  const { user } = useAuthStore();
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <Layout>{children}</Layout>;
}

export default function App() {
  const { setUser } = useAuthStore();

  useEffect(() => {
    // Check session on load
    fetch('/api/auth/me')
      .then(res => res.json())
      .then(data => {
        if (data.user) setUser(data.user);
      })
      .catch(() => {});
  }, []);

  return (
    <ToastProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route path="/" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />

          <Route path="/pos" element={
            <ProtectedRoute>
              <POS />
            </ProtectedRoute>
          } />

          <Route path="/products" element={
            <ProtectedRoute roles={['admin']}>
              <Products />
            </ProtectedRoute>
          } />

          <Route path="/reports" element={
            <ProtectedRoute roles={['admin']}>
              <Reports />
            </ProtectedRoute>
          } />

          <Route path="/refunds" element={
            <ProtectedRoute roles={['admin']}>
              <Refunds />
            </ProtectedRoute>
          } />

          <Route path="/settings" element={
            <ProtectedRoute roles={['admin']}>
              <Settings />
            </ProtectedRoute>
          } />

          <Route path="/tables" element={
            <ProtectedRoute>
              <Tables />
            </ProtectedRoute>
          } />

          <Route path="/shifts" element={
            <ProtectedRoute>
              <Shifts />
            </ProtectedRoute>
          } />

          <Route path="/kds" element={
            <ProtectedRoute>
              <KDS />
            </ProtectedRoute>
          } />

          <Route path="/audit-logs" element={
            <ProtectedRoute roles={['admin']}>
              <AuditLogs />
            </ProtectedRoute>
          } />

          <Route path="/waste-logs" element={
            <ProtectedRoute roles={['admin']}>
              <WasteLogs />
            </ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </ToastProvider>
  );
}
