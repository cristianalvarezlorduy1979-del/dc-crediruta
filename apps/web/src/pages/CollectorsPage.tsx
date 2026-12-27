import React, { useEffect, useState } from 'react';
import {
  CheckCircle,
  Edit2,
  KeyRound,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldOff,
  UserCheck,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';

interface CollectorRow {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'COBRADOR';
  phone?: string | null;
  active: boolean;
  createdAt: string;
  routes: { id: string; name: string }[];
}

interface RouteOption {
  id: string;
  name: string;
  zone: string;
  collectorId: string | null;
}

const COLLECTOR_APP_URL = `${window.location.origin}/app`;

export const CollectorsPage: React.FC = () => {
  const [collectors, setCollectors] = useState<CollectorRow[]>([]);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    routeId: '',
  });

  const [editTarget, setEditTarget] = useState<CollectorRow | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    password: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [uList, rList] = await Promise.all([
        apiRequest<CollectorRow[]>('/users'),
        apiRequest<RouteOption[]>('/routes'),
      ]);
      setCollectors(uList.filter((u) => u.role === 'COBRADOR'));
      setRoutes(rList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const created = await apiRequest<{ id: string }>('/users', {
        method: 'POST',
        body: JSON.stringify({
          name: createForm.name.trim(),
          email: createForm.email.trim(),
          phone: createForm.phone.trim() || undefined,
          password: createForm.password,
          role: 'COBRADOR',
        }),
      });

      if (createForm.routeId && created.id) {
        await apiRequest(`/routes/${createForm.routeId}`, {
          method: 'PATCH',
          body: JSON.stringify({ collectorId: created.id }),
        });
      }

      setShowCreate(false);
      setCreateForm({ name: '', email: '', phone: '', password: '', routeId: '' });
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const openEditModal = (c: CollectorRow) => {
    setEditTarget(c);
    setEditForm({
      name: c.name,
      phone: c.phone || '',
      password: '',
    });
    setError('');
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setError('');
    try {
      await apiRequest(`/users/${editTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editForm.name.trim(),
          phone: editForm.phone.trim(),
          ...(editForm.password.trim().length >= 6 ? { password: editForm.password.trim() } : {}),
        }),
      });
      setEditTarget(null);
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const toggleActive = async (c: CollectorRow) => {
    await apiRequest(`/users/${c.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !c.active }),
    });
    loadData();
  };

  const shareAccessWhatsApp = (c: CollectorRow) => {
    const digits = (c.phone || '').replace(/\D/g, '');
    const msg =
      `Hola ${c.name}, ya tienes acceso a la *App de Cobros DC CrediRuta*.\n\n` +
      `📲 Abre este enlace desde tu celular e instálala (3 puntos → Instalar aplicación, o en iPhone: Compartir → Agregar a inicio):\n` +
      `${COLLECTOR_APP_URL}\n\n` +
      `👤 Usuario: ${c.email}\n` +
      `🔐 Ingresa con la contraseña asignada por el administrador.`;
    const url = digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  const activeCount = collectors.filter((c) => c.active).length;
  const assignedRoutesCount = collectors.reduce((sum, c) => sum + c.routes.length, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Gestión de Cobradores</h1>
          <p className="text-sm text-slate-500">
            Crea cuentas para tus cobradores, asigna rutas y comparte el acceso a la App de Cobros
          </p>
        </div>
        <button
          onClick={() => {
            setError('');
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Nuevo Cobrador
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase text-slate-500">Total Cobradores</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{collectors.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-emerald-200 p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase text-emerald-700">Cobradores Activos</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{activeCount}</div>
        </div>
        <div className="bg-white rounded-xl border border-blue-200 p-5 shadow-sm">
          <div className="text-xs font-semibold uppercase text-blue-700">Rutas Asignadas</div>
          <div className="mt-1 text-2xl font-bold text-blue-700">{assignedRoutesCount}</div>
        </div>
      </div>

      {/* Tabla de cobradores */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
              <th className="px-4 py-3">Cobrador</th>
              <th className="px-4 py-3">Contacto</th>
              <th className="px-4 py-3">Rutas Asignadas</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!loading && collectors.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  <UserCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  Aún no has creado cobradores. Haz clic en <strong>Nuevo Cobrador</strong> para registrar el primero.
                </td>
              </tr>
            )}
            {collectors.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500">{c.email}</div>
                </td>
                <td className="px-4 py-3">
                  {c.phone ? (
                    <span className="inline-flex items-center gap-1 text-slate-700">
                      <Phone className="w-3.5 h-3.5 text-slate-400" /> {c.phone}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Sin teléfono</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {c.routes.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {c.routes.map((r) => (
                        <span
                          key={r.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-medium"
                        >
                          <MapPin className="w-3 h-3" /> {r.name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-amber-600 font-medium">Sin ruta asignada</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      c.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {c.active ? 'ACTIVO' : 'INACTIVO'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                  <button
                    onClick={() => shareAccessWhatsApp(c)}
                    title="Enviar enlace e instrucciones de la App de Cobros por WhatsApp"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Enviar App
                  </button>
                  <button
                    onClick={() => openEditModal(c)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-semibold"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Editar
                  </button>
                  <button
                    onClick={() => toggleActive(c)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                      c.active
                        ? 'border-red-200 text-red-700 hover:bg-red-50'
                        : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    {c.active ? (
                      <>
                        <ShieldOff className="w-3.5 h-3.5" /> Desactivar
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-3.5 h-3.5" /> Activar
                      </>
                    )}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal Crear Cobrador */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Crear Nuevo Cobrador</h2>
              <button onClick={() => setShowCreate(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nombre completo *
                </label>
                <input
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  placeholder="Ej. Carlos Mendoza"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Correo electrónico (usuario en la app) *
                </label>
                <input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  placeholder="carlos@dcasesoriaslatam.com"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    placeholder="573001234567"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Contraseña (mín. 6) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    placeholder="••••••"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Asignar a Ruta (opcional)
                </label>
                <select
                  value={createForm.routeId}
                  onChange={(e) => setCreateForm({ ...createForm, routeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="">Asignar después en Rutas de Cobro</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.zone}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                >
                  Crear Cobrador
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Editar Cobrador / Cambiar Contraseña */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Editar Cobrador</h2>
              <button onClick={() => setEditTarget(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                {error}
              </div>
            )}

            <form onSubmit={handleEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Nombre</label>
                <input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Teléfono / WhatsApp
                </label>
                <input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs font-semibold text-slate-600 mb-1">
                  <KeyRound className="w-3.5 h-3.5" /> Nueva contraseña (dejar vacío para no cambiar)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
