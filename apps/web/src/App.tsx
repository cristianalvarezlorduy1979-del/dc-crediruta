import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { CollectorApp } from './pages/CollectorApp';
import { DashboardPage } from './pages/DashboardPage';
import { CollectorsPage } from './pages/CollectorsPage';
import { ClientsPage } from './pages/ClientsPage';
import { LoansPage } from './pages/LoansPage';
import { RoutesPage } from './pages/RoutesPage';
import { OverduePage } from './pages/OverduePage';
import { CashRegisterPage } from './pages/CashRegisterPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Error inesperado' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
            <h2 className="text-lg font-bold">Actualización necesaria</h2>
            <p className="text-xs text-slate-300">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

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

  if (user.role === 'COBRADOR') {
    return <Navigate to="/app" replace />;
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/loans" element={<LoansPage />} />
        <Route path="/overdue" element={<OverduePage />} />
        <Route path="/routes" element={<RoutesPage />} />
        <Route path="/collectors" element={<CollectorsPage />} />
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
    <AppErrorBoundary>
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
    </AppErrorBoundary>
  );
}
