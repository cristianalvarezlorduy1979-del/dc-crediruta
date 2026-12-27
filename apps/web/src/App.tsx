import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { CollectorApp } from './pages/CollectorApp';
import { DashboardPage } from './pages/DashboardPage';
import { RouteTodayPage } from './pages/RouteTodayPage';
import { ClientsPage } from './pages/ClientsPage';
import { LoansPage } from './pages/LoansPage';
import { RoutesPage } from './pages/RoutesPage';
import { OverduePage } from './pages/OverduePage';
import { CashRegisterPage } from './pages/CashRegisterPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const AdminArea: React.FC = () => {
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

  // Si un cobrador inicia sesión en la web principal, lo enviamos automáticamente a la App de Cobros (/app)
  if (user.role === 'COBRADOR') {
    return <Navigate to="/app" replace />;
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/my-route" element={<RouteTodayPage />} />
        <Route path="/loans" element={<LoansPage />} />
        <Route path="/overdue" element={<OverduePage />} />
        <Route path="/routes" element={<RoutesPage />} />
        <Route path="/clients" element={<ClientsPage />} />
        <Route path="/cash-registers" element={<CashRegisterPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* App móvil dedicada de Cobros (destino oficial de la PWA instalada en Android e iOS) */}
          <Route path="/app/*" element={<CollectorApp />} />
          {/* Panel Administrativo Web */}
          <Route path="/*" element={<AdminArea />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
