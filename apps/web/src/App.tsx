import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { RouteTodayPage } from './pages/RouteTodayPage';
import { ClientsPage } from './pages/ClientsPage';
import { LoansPage } from './pages/LoansPage';
import { RoutesPage } from './pages/RoutesPage';
import { OverduePage } from './pages/OverduePage';
import { CashRegisterPage } from './pages/CashRegisterPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppRoutes: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Verificando sesión...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const isCollector = user.role === 'COBRADOR';

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route
          path="/"
          element={isCollector ? <Navigate to="/my-route" replace /> : <DashboardPage />}
        />
        <Route path="/my-route" element={<RouteTodayPage />} />
        <Route path="/loans" element={<LoansPage />} />
        <Route path="/overdue" element={<OverduePage />} />
        <Route path="/routes" element={<RoutesPage />} />
        <Route path="/clients" element={<ClientsPage />} />
        <Route path="/cash-registers" element={<CashRegisterPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to={isCollector ? '/my-route' : '/'} replace />} />
      </Route>
    </Routes>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
