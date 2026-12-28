import React, { useEffect, useState } from 'react';
import { Ban, Camera, CheckCircle, MapPin, Plus, Search, X } from 'lucide-react';
import { apiRequest, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PhotoCaptureField } from '../components/PhotoCaptureField';

interface RouteOption {
  id: string;
  name: string;
}

interface ClientItem {
  id: string;
  fullName: string;
  documentId: string;
  phone: string;
  address: string;
  referenceNotes?: string;
  latitude?: number | null;
  longitude?: number | null;
  hasHousePhoto?: boolean;
  hasIdFrontPhoto?: boolean;
  hasIdBackPhoto?: boolean;
  routeId: string | null;
  routeOrder: number;
  creditLimit: number;
  blocked: boolean;
  route: { id: string; name: string } | null;
  loans: { id: string; code: string; remainingAmount: number; status: string }[];
}

interface ClientPhotosDetail {
  id: string;
  fullName: string;
  documentId: string;
  address: string;
  housePhoto?: string | null;
  idFrontPhoto?: string | null;
  idBackPhoto?: string | null;
}

export const ClientsPage: React.FC = () => {
  const { settings } = useAuth();
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [search, setSearch] = useState('');
  const [routeFilter, setRouteFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [photoModal, setPhotoModal] = useState<ClientPhotosDetail | null>(null);
  const [savingPhotos, setSavingPhotos] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    documentId: '',
    phone: '',
    address: '',
    referenceNotes: '',
    routeId: '',
    creditLimit: '5000',
    housePhoto: '',
    idFrontPhoto: '',
    idBackPhoto: '',
  });

  const loadData = async () => {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (routeFilter) qs.set('routeId', routeFilter);
    const [cList, rList] = await Promise.all([
      apiRequest<ClientItem[]>(`/clients?${qs.toString()}`),
      apiRequest<RouteOption[]>('/routes'),
    ]);
    setClients(cList);
    setRoutes(rList);
  };

  useEffect(() => {
    loadData();
  }, [routeFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.housePhoto || !form.idFrontPhoto || !form.idBackPhoto) {
      setError(
        'Requisito obligatorio: debes adjuntar la foto de la casa y la foto de la cédula por ambos lados.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/clients', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          routeId: form.routeId || null,
          creditLimit: Number(form.creditLimit),
        }),
      });
      setShowModal(false);
      setForm({
        fullName: '',
        documentId: '',
        phone: '',
        address: '',
        referenceNotes: '',
        routeId: '',
        creditLimit: '5000',
        housePhoto: '',
        idFrontPhoto: '',
        idBackPhoto: '',
      });
      loadData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const openPhotoViewer = async (clientId: string) => {
    const detail = await apiRequest<ClientPhotosDetail>(`/clients/${clientId}`);
    setPhotoModal(detail);
  };

  const handleUpdatePhotos = async () => {
    if (!photoModal) return;
    setSavingPhotos(true);
    try {
      await apiRequest(`/clients/${photoModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          housePhoto: photoModal.housePhoto || undefined,
          idFrontPhoto: photoModal.idFrontPhoto || undefined,
          idBackPhoto: photoModal.idBackPhoto || undefined,
        }),
      });
      setPhotoModal(null);
      loadData();
    } finally {
      setSavingPhotos(false);
    }
  };

  const toggleBlock = async (client: ClientItem) => {
    await apiRequest(`/clients/${client.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ blocked: !client.blocked }),
    });
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Directorio de Clientes</h1>
          <p className="text-sm text-slate-500">
            Administra clientes, expediente fotográfico (casa + cédula ambos lados), rutas y cupos
          </p>
        </div>
        <button
          onClick={() => {
            setError('');
            setShowModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Nuevo Cliente
        </button>
      </div>

      {/* Filters */}
      <form
        onSubmit={handleSearch}
        className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3"
      >
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, documento, teléfono o dirección..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={routeFilter}
          onChange={(e) => setRouteFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="">Todas las rutas</option>
          {routes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          Buscar
        </button>
      </form>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Documento / Tel.</th>
              <th className="px-4 py-3">Ruta / Orden</th>
              <th className="px-4 py-3">Cupo / Saldo</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {clients.map((c) => {
              const activeDebt = c.loans
                .filter((l) => l.status === 'ACTIVE' || l.status === 'OVERDUE')
                .reduce((s, l) => s + l.remainingAmount, 0);
              const isOverdue = c.loans.some((l) => l.status === 'OVERDUE');
              const allPhotosOk = c.hasHousePhoto && c.hasIdFrontPhoto && c.hasIdBackPhoto;

              return (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{c.fullName}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1.5">
                      <span>{c.address}</span>
                      <a
                        href={
                          c.latitude && c.longitude
                            ? `https://www.google.com/maps?q=${c.latitude},${c.longitude}`
                            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-blue-600 hover:underline font-medium"
                      >
                        <MapPin className="w-3 h-3" />
                        {c.latitude && c.longitude ? 'GPS' : 'Mapa'}
                      </a>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-900">{c.documentId}</div>
                    <div className="text-xs text-slate-500">{c.phone}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{c.route?.name || 'Sin ruta'}</div>
                    <div className="text-xs text-slate-400">Parada #{c.routeOrder}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold">
                      {formatMoney(activeDebt, settings.currencySymbol)}
                    </div>
                    <div className="text-xs text-slate-400">
                      Cupo: {formatMoney(c.creditLimit, settings.currencySymbol)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {c.blocked ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-700">
                        BLOQUEADO
                      </span>
                    ) : isOverdue ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                        EN MORA
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                        AL DÍA
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      onClick={() => openPhotoViewer(c.id)}
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border ${
                        allPhotosOk
                          ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                          : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" /> {allPhotosOk ? 'Fotos ✓' : 'Subir Fotos'}
                    </button>
                    <button
                      onClick={() => toggleBlock(c)}
                      className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border ${
                        c.blocked
                          ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          : 'border-red-200 text-red-700 hover:bg-red-50'
                      }`}
                    >
                      {c.blocked ? (
                        <>
                          <CheckCircle className="w-3.5 h-3.5" /> Activar
                        </>
                      ) : (
                        <>
                          <Ban className="w-3.5 h-3.5" /> Bloquear
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modal Nuevo Cliente con 3 Fotos Obligatorias */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Registrar Nuevo Cliente</h2>
              <button onClick={() => setShowModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {error}
              </div>
            )}
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nombre completo *
                </label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Documento / Cédula *
                  </label>
                  <input
                    required
                    value={form.documentId}
                    onChange={(e) => setForm({ ...form, documentId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Teléfono *
                  </label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Dirección de cobro *
                </label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Ruta asignada
                  </label>
                  <select
                    value={form.routeId}
                    onChange={(e) => setForm({ ...form, routeId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Sin ruta</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Cupo máximo
                  </label>
                  <input
                    type="number"
                    required
                    value={form.creditLimit}
                    onChange={(e) => setForm({ ...form, creditLimit: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Referencias / Negocio
                </label>
                <input
                  value={form.referenceNotes}
                  onChange={(e) => setForm({ ...form, referenceNotes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              {/* Requisitos fotográficos obligatorios */}
              <div className="pt-2 border-t border-slate-200 space-y-2.5">
                <div className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Documentación Fotográfica Obligatoria (3 fotos)
                </div>
                <PhotoCaptureField
                  label="1. Foto de la casa o negocio"
                  helperText="Fachada visible para verificación en ruta"
                  value={form.housePhoto}
                  onChange={(v) => setForm({ ...form, housePhoto: v })}
                />
                <PhotoCaptureField
                  label="2. Foto de la cédula — Cara Frontal"
                  helperText="Lado delantero legible del documento"
                  value={form.idFrontPhoto}
                  onChange={(v) => setForm({ ...form, idFrontPhoto: v })}
                />
                <PhotoCaptureField
                  label="3. Foto de la cédula — Cara Posterior"
                  helperText="Lado trasero legible del documento"
                  value={form.idBackPhoto}
                  onChange={(v) => setForm({ ...form, idBackPhoto: v })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? 'Guardando...' : 'Guardar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ver / Actualizar Expediente Fotográfico */}
      {photoModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Expediente Fotográfico — {photoModal.fullName}
                </h2>
                <p className="text-xs text-slate-500">
                  Documento: {photoModal.documentId} • {photoModal.address}
                </p>
              </div>
              <button onClick={() => setPhotoModal(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { key: 'housePhoto' as const, title: 'Foto de la Casa / Negocio' },
                { key: 'idFrontPhoto' as const, title: 'Cédula — Cara Frontal' },
                { key: 'idBackPhoto' as const, title: 'Cédula — Cara Posterior' },
              ].map((item) => (
                <div
                  key={item.key}
                  className="rounded-xl border border-slate-200 p-3 bg-slate-50 space-y-2.5 flex flex-col"
                >
                  <div className="text-xs font-bold text-slate-800">{item.title}</div>
                  {photoModal[item.key] ? (
                    <a
                      href={photoModal[item.key]!}
                      target="_blank"
                      rel="noreferrer"
                      title="Abrir en tamaño completo"
                    >
                      <img
                        src={photoModal[item.key]!}
                        alt={item.title}
                        className="w-full h-44 object-cover rounded-lg border border-slate-200 bg-white"
                      />
                    </a>
                  ) : (
                    <div className="w-full h-44 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400 bg-white">
                      Sin fotografía registrada
                    </div>
                  )}
                  <PhotoCaptureField
                    label="Actualizar"
                    required={false}
                    value={photoModal[item.key] || ''}
                    onChange={(v) => setPhotoModal({ ...photoModal, [item.key]: v })}
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setPhotoModal(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium"
              >
                Cerrar
              </button>
              <button
                onClick={handleUpdatePhotos}
                disabled={savingPhotos}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
              >
                {savingPhotos ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
