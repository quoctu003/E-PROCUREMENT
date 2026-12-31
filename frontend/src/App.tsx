import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { UserRole } from './types';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { PendingVerificationPage } from './pages/PendingVerificationPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { BuyerDashboardPage } from './pages/buyer/BuyerDashboardPage';
import { BuyerSuppliersPage } from './pages/buyer/BuyerSuppliersPage';
import { BuyerPRsPage } from './pages/buyer/BuyerPRsPage';
import { BuyerRFQsPage } from './pages/buyer/BuyerRFQsPage';
import { BuyerRFQDetailPage } from './pages/buyer/BuyerRFQDetailPage';
import { BuyerApprovalsPage } from './pages/buyer/BuyerApprovalsPage';
import { BuyerPOsPage } from './pages/buyer/BuyerPOsPage';
import { BuyerTeamPage } from './pages/buyer/BuyerTeamPage';
import { SupplierDashboardPage } from './pages/supplier/SupplierDashboardPage';
import { SupplierProfilePage } from './pages/supplier/SupplierProfilePage';
import { SupplierRFQsPage } from './pages/supplier/SupplierRFQsPage';
import { SupplierRFQDetailPage } from './pages/supplier/SupplierRFQDetailPage';
import { SupplierQuotesPage } from './pages/supplier/SupplierQuotesPage';
import { SupplierPOsPage } from './pages/supplier/SupplierPOsPage';

const ProtectedRoute: React.FC<{ role: UserRole; children: React.ReactNode }> = ({ role, children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Đang xác thực phiên làm việc...
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  // Unverified / rejected companies are strictly blocked from main portals (Section 3B)
  if (user.role !== 'admin' && (user.status !== 'approved' || user.company?.status !== 'approved')) {
    return <Navigate to="/pending-verification" replace />;
  }

  // Cross-role UI guard (backed by identical FastAPI RBAC guards)
  if (user.role !== role) {
    const home = user.role === 'admin' ? '/admin' : user.role === 'buyer' ? '/buyer' : '/supplier';
    return <Navigate to={home} replace />;
  }

  return <Layout>{children}</Layout>;
};

const PendingRoute: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (user.status === 'approved' && user.company?.status === 'approved') {
    return <Navigate to={user.role === 'buyer' ? '/buyer' : '/supplier'} replace />;
  }
  return <PendingVerificationPage />;
};

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes (Section 3A & 3B) */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<Navigate to="/register/buyer" replace />} />
          <Route path="/register/:type" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/pending-verification" element={<PendingRoute />} />

          {/* Admin Portal (Section 3C) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute role="admin">
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />

          {/* Buyer Portal (Sections 3D, 3F, 3G) */}
          <Route
            path="/buyer"
            element={
              <ProtectedRoute role="buyer">
                <BuyerDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/prs"
            element={
              <ProtectedRoute role="buyer">
                <BuyerPRsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/rfqs"
            element={
              <ProtectedRoute role="buyer">
                <BuyerRFQsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/rfqs/:id"
            element={
              <ProtectedRoute role="buyer">
                <BuyerRFQDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/approvals"
            element={
              <ProtectedRoute role="buyer">
                <BuyerApprovalsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/pos"
            element={
              <ProtectedRoute role="buyer">
                <BuyerPOsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/suppliers"
            element={
              <ProtectedRoute role="buyer">
                <BuyerSuppliersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/team"
            element={
              <ProtectedRoute role="buyer">
                <BuyerTeamPage />
              </ProtectedRoute>
            }
          />

          {/* Supplier Portal (Sections 3E & 3F) */}
          <Route
            path="/supplier"
            element={
              <ProtectedRoute role="supplier">
                <SupplierDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/rfqs"
            element={
              <ProtectedRoute role="supplier">
                <SupplierRFQsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/rfqs/:id"
            element={
              <ProtectedRoute role="supplier">
                <SupplierRFQDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/quotes"
            element={
              <ProtectedRoute role="supplier">
                <SupplierQuotesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/pos"
            element={
              <ProtectedRoute role="supplier">
                <SupplierPOsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supplier/profile"
            element={
              <ProtectedRoute role="supplier">
                <SupplierProfilePage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
