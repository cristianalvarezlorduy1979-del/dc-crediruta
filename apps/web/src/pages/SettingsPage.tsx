import React, { useEffect, useState } from 'react';
import { Save, UserPlus } from 'lucide-react';
import { apiRequest } from '../api/client';
import { AppSettings, useAuth } from '../context/AuthContext';

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'COBRADOR';
  phone?: string;
  active: boolean;
}

export const SettingsPage: React.FC = () => {
  const { settings, refreshSettings } = useAuth();
  const [form, setForm] = useState<AppSettings>(settings);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [savedMsg, setSavedMsg] = useState('');
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'COBRADOR' as 'ADMIN' | 'COBRADOR',
    phone: '',
  });

  const loadUsers = () => apiRequest<UserRow[]>('/users').then(setUsers);

  useEffect(() => {
    setForm(settings);
    loadUsers();
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/settings', { method: 'PUT', body: JSON.stringify(form) });
    await refreshSettings();
    setSavedMsg('Configuración guardada correctamente.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/users', { method: 'POST', body: JSON.stringify(newUser) });
    setNewUser({ name: '', email: '', password: '', role: 'COBRADOR', phone: '' });
    loadUsers();
  };

  const toggleUserActive = async (u: UserRow) => {
    await apiRequest(`/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !u.active }),
    });
    loadUsers();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Configuración y Usuarios</h1>
        <p className="text-sm text-slate-500">
          Parámetros financieros por defecto y cuentas de cobradores/administradores
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Parámetros del negocio */}
        <form
          onSubmit={handleSaveSettings}
          className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">Parámetros del Sistema</h2>
          {savedMsg && (
            <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-medium">
              {savedMsg}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nombre de la Empresa</label>
            <input
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Símbolo Moneda</label>
              <input
                value={form.currencySymbol}
                onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Código Moneda</label>
              <input
                value={form.currencyCode}
                onChange={(e) => setForm({ ...form, currencyCode: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tasa Interés Default (%)</label>
              <input
                type="number"
                value={form.defaultInterestRate}
                onChange={(e) => setForm({ ...form, defaultInterestRate: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mora Default</label>
              <input
                type="number"
                step="0.1"
                value={form.defaultLateFeeValue}
                onChange={(e) => setForm({ ...form, defaultLateFeeValue: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            <Save className="w-4 h-4" /> Guardar Cambios
          </button>
        </form>

        {/* Crear Usuario / Cobrador */}
        <form
          onSubmit={handleCreateUser}
          className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">Crear Cobrador o Administrador</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Nombre completo</label>
              <input
                required
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Correo electrónico</label>
              <input
                type="email"
                required
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Contraseña</label>
              <input
                type="password"
                required
                minLength={6}
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Rol</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value as 'ADMIN' | 'COBRADOR' })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="COBRADOR">Cobrador (App Móvil)</option>
                <option value="ADMIN">Administrador (Web)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Teléfono</label>
              <input
                value={newUser.phone}
                onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
          >
            <UserPlus className="w-4 h-4" /> Registrar Usuario
          </button>
        </form>
      </div>

      {/* Tabla Usuarios */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Correo</th>
              <th className="px-4 py-3">Rol</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-semibold">{u.name}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-xs font-semibold">
                    {u.role === 'ADMIN' ? 'Administrador' : 'Cobrador'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      u.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {u.active ? 'Activo' : 'Inactivo'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => toggleUserActive(u)}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    {u.active ? 'Desactivar' : 'Activar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
