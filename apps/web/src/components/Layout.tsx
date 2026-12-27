import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Settings,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { InstallAppBanner } from './InstallAppBanner';

const navItems = [
  { to: '/', label: 'Resumen General', icon: LayoutDashboard },
  { to: '/loans', label: 'Préstamos e Intereses', icon: Banknote },
  { to: '/overdue', label: 'Clientes en Mora', icon: AlertTriangle },
  { to: '/routes', label: 'Rutas de Cobro', icon: MapPin },
  { to: '/collectors', label: 'Cobradores', icon: UserCheck },
  { to: '/clients', label: 'Clientes', icon: Users },
  { to: '/cash-registers', label: 'Control de Cajas', icon: Wallet },
  { to: '/reports', label: 'Reportes Excel', icon: FileSpreadsheet },
  { to: '/settings', label: 'Configuración', icon: Settings },
];

export const Layout: React.FC = () => {
  const { user, settings, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons/icon-192.png"
              alt="DC CrediRuta"
              className="w-10 h-10 rounded-xl shadow-md object-cover"
            />
            <div>
              <div className="font-bold text-sm tracking-tight leading-tight">
                {settings.companyName}
              </div>
              <div className="text-[11px] text-slate-400">Panel Administrativo</div>
            </div>
          </div>
          <button
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-3">
          <InstallAppBanner />
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{user?.name}</div>
              <div className="text-xs text-slate-400 truncate">Administrador</div>
            </div>
            <button
              onClick={logout}
              title="Cerrar sesión"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2.5">
            <button
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-6 h-6" />
            </button>
            <img src="/icons/icon-192.png" alt="DC" className="w-8 h-8 rounded-lg lg:hidden" />
            <span className="text-sm font-bold text-slate-800 lg:hidden">DC CrediRuta</span>
            <span className="text-sm text-slate-500 hidden lg:block">
              Sistema Integral de Gestión de Préstamos, Rutas y Cobranza
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <InstallAppBanner compact />
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              En línea
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
