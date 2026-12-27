import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, MapPin, Plus, Save } from 'lucide-react';
import { apiRequest } from '../api/client';

interface RouteSummary {
  id: string;
  name: string;
  zone: string;
  description?: string;
  collectorId: string | null;
  collector: { id: string; name: string } | null;
  _count: { clients: number; loans: number };
}

interface RouteDetail extends RouteSummary {
  clients: {
    id: string;
    fullName: string;
    address: string;
    phone: string;
    routeOrder: number;
    loans: { id: string; code: string; status: string }[];
  }[];
}

export const RoutesPage: React.FC = () => {
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [collectors, setCollectors] = useState<{ id: string; name: string; role: string }[]>([]);
  const [selectedRoute, setSelectedRoute] = useState<RouteDetail | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [form, setForm] = useState({ name: '', zone: '', description: '', collectorId: '' });

  const loadAll = async () => {
    const [rList, uList] = await Promise.all([
      apiRequest<RouteSummary[]>('/routes'),
      apiRequest<{ id: string; name: string; role: string }[]>('/users'),
    ]);
    setRoutes(rList);
    setCollectors(uList.filter((u) => u.role === 'COBRADOR'));
    if (rList.length > 0 && !selectedRoute) {
      loadRouteDetail(rList[0].id);
    }
  };

  const loadRouteDetail = async (id: string) => {
    const detail = await apiRequest<RouteDetail>(`/routes/${id}`);
    setSelectedRoute(detail);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/routes', {
      method: 'POST',
      body: JSON.stringify({ ...form, collectorId: form.collectorId || null }),
    });
    setShowCreate(false);
    setForm({ name: '', zone: '', description: '', collectorId: '' });
    loadAll();
  };

  const moveClient = (idx: number, direction: -1 | 1) => {
    if (!selectedRoute) return;
    const list = [...selectedRoute.clients];
    const target = idx + direction;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    setSelectedRoute({ ...selectedRoute, clients: list });
  };

  const saveOrder = async () => {
    if (!selectedRoute) return;
    setSavingOrder(true);
    try {
      await apiRequest(`/routes/${selectedRoute.id}/order`, {
        method: 'PUT',
        body: JSON.stringify({ clientIds: selectedRoute.clients.map((c) => c.id) }),
      });
      await loadRouteDetail(selectedRoute.id);
    } finally {
      setSavingOrder(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Manejo de Rutas de Cobro</h1>
          <p className="text-sm text-slate-500">
            Asigna cobradores por zona y organiza el orden exacto de paradas en la app móvil
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" /> Nueva Ruta
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lista de rutas */}
        <div className="space-y-3">
          {routes.map((r) => (
            <button
              key={r.id}
              onClick={() => loadRouteDetail(r.id)}
              className={`w-full text-left p-4 rounded-xl border transition-all ${
                selectedRoute?.id === r.id
                  ? 'bg-blue-50 border-blue-400 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="font-bold text-slate-900">{r.name}</div>
                <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
              </div>
              <div className="text-xs text-slate-500 mt-0.5">{r.zone}</div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">
                  Cobrador: {r.collector?.name || 'Sin asignar'}
                </span>
                <span className="text-slate-500">{r._count.clients} clientes</span>
              </div>
            </button>
          ))}
        </div>

        {/* Ordenamiento de clientes en ruta */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          {!selectedRoute ? (
            <div className="py-12 text-center text-slate-500 text-sm">
              Selecciona una ruta para ver y organizar sus clientes.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{selectedRoute.name}</h2>
                  <p className="text-xs text-slate-500">
                    Cobrador: {selectedRoute.collector?.name || 'Sin asignar'} • {selectedRoute.zone}
                  </p>
                </div>
                <button
                  onClick={saveOrder}
                  disabled={savingOrder}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingOrder ? 'Guardando...' : 'Guardar Orden de Ruta'}
                </button>
              </div>

              {selectedRoute.clients.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Aún no hay clientes asignados a esta ruta.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedRoute.clients.map((c, index) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
                          {index + 1}
                        </span>
                        <div>
                          <div className="font-semibold text-sm text-slate-900">{c.fullName}</div>
                          <div className="text-xs text-slate-500">
                            {c.address} • Tel: {c.phone}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => moveClient(index, -1)}
                          disabled={index === 0}
                          className="p-1.5 rounded bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => moveClient(index, 1)}
                          disabled={index === selectedRoute.clients.length - 1}
                          className="p-1.5 rounded bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Nueva Ruta de Cobro</h2>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nombre de ruta</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  placeholder="Ej. Ruta Centro - Mañana"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Zona / Sector</label>
                <input
                  required
                  value={form.zone}
                  onChange={(e) => setForm({ ...form, zone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Cobrador asignado</label>
                <select
                  value={form.collectorId}
                  onChange={(e) => setForm({ ...form, collectorId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="">Sin asignar</option>
                  {collectors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold"
                >
                  Crear Ruta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
