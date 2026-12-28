import React, { useEffect, useState } from 'react';
import { CheckCircle, Download, Plus, Wallet } from 'lucide-react';
import { apiRequest, downloadExcelFile, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { cashMovementTypeLabel } from '../utils/labels';

interface CashBox {
  id: string;
  date: string;
  openingBalance: number;
  totalCollected: number;
  totalDisbursed: number;
  totalExpenses: number;
  expectedBalance: number;
  declaredBalance: number | null;
  difference: number | null;
  status: string;
  notes?: string;
  collector: { id: string; name: string };
  route: { id: string; name: string } | null;
  movements: { id: string; type: string; amount: number; description: string; createdAt: string }[];
}

export const CashRegisterPage: React.FC = () => {
  const { settings } = useAuth();
  const sym = settings.currencySymbol;
  const [boxes, setBoxes] = useState<CashBox[]>([]);
  const [collectors, setCollectors] = useState<{ id: string; name: string; role: string }[]>([]);
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [openForm, setOpenForm] = useState({ collectorId: '', openingBalance: '1000', notes: '' });
  const [closeBoxTarget, setCloseBoxTarget] = useState<CashBox | null>(null);
  const [declaredAmount, setDeclaredAmount] = useState('');

  const loadBoxes = async () => {
    const [bList, uList] = await Promise.all([
      apiRequest<CashBox[]>('/cash-registers'),
      apiRequest<{ id: string; name: string; role: string }[]>('/users'),
    ]);
    setBoxes(bList);
    setCollectors(uList.filter((u) => u.role === 'COBRADOR'));
  };

  useEffect(() => {
    loadBoxes();
  }, []);

  const handleOpenBox = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/cash-registers/open', {
      method: 'POST',
      body: JSON.stringify({
        collectorId: openForm.collectorId || undefined,
        openingBalance: Number(openForm.openingBalance),
        notes: openForm.notes,
      }),
    });
    setShowOpenModal(false);
    loadBoxes();
  };

  const handleCloseBox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closeBoxTarget) return;
    await apiRequest(`/cash-registers/${closeBoxTarget.id}/close`, {
      method: 'POST',
      body: JSON.stringify({ declaredBalance: Number(declaredAmount) }),
    });
    setCloseBoxTarget(null);
    loadBoxes();
  };

  const handleApprove = async (id: string) => {
    await apiRequest(`/cash-registers/${id}/approve`, { method: 'POST' });
    loadBoxes();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Control de Cajas Diarias</h1>
          <p className="text-sm text-slate-500">
            Supervisa base inicial, recaudo, entregas de préstamos, gastos y aprobación de cuadre
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => downloadExcelFile('cash')}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold"
          >
            <Download className="w-4 h-4" /> Excel Cajas
          </button>
          <button
            onClick={() => setShowOpenModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Abrir Caja a Cobrador
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {boxes.map((box) => (
          <div key={box.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-slate-900">
                    {box.collector.name} — {box.date}
                  </div>
                  <div className="text-xs text-slate-500">
                    {box.route?.name || 'Caja General'} {box.notes ? `• ${box.notes}` : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    box.status === 'OPEN'
                      ? 'bg-emerald-100 text-emerald-800'
                      : box.status === 'CLOSED'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {box.status === 'OPEN'
                    ? 'ABIERTA'
                    : box.status === 'CLOSED'
                    ? 'CERRADA (PEND. APROBACIÓN)'
                    : 'APROBADA'}
                </span>
                {box.status === 'OPEN' && (
                  <button
                    onClick={() => {
                      setCloseBoxTarget(box);
                      setDeclaredAmount(String(box.expectedBalance));
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                  >
                    Cerrar / Cuadrar
                  </button>
                )}
                {box.status === 'CLOSED' && (
                  <button
                    onClick={() => handleApprove(box.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Aprobar Cuadre
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 py-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">Base Inicial</div>
                <div className="font-semibold">{formatMoney(box.openingBalance, sym)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Recaudado (+)</div>
                <div className="font-semibold text-emerald-700">
                  {formatMoney(box.totalCollected, sym)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Préstamos (-)</div>
                <div className="font-semibold text-blue-700">
                  {formatMoney(box.totalDisbursed, sym)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Gastos (-)</div>
                <div className="font-semibold text-red-600">{formatMoney(box.totalExpenses, sym)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Esperado</div>
                <div className="font-bold text-slate-900">{formatMoney(box.expectedBalance, sym)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Declarado / Dif.</div>
                <div className="font-bold">
                  {box.declaredBalance !== null ? (
                    <>
                      {formatMoney(box.declaredBalance, sym)}{' '}
                      <span
                        className={`text-xs ${
                          (box.difference || 0) < 0 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        ({(box.difference || 0) >= 0 ? '+' : ''}
                        {formatMoney(box.difference || 0, sym)})
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-400 text-xs">En curso</span>
                  )}
                </div>
              </div>
            </div>

            {box.movements.length > 0 && (
              <details className="text-xs text-slate-600">
                <summary className="cursor-pointer font-semibold text-blue-600">
                  Ver {box.movements.length} movimientos de caja
                </summary>
                <div className="mt-2 space-y-1.5 border-t border-slate-100 pt-2">
                  {box.movements.map((m) => (
                    <div key={m.id} className="flex justify-between">
                      <span>
                        <strong className="uppercase">{cashMovementTypeLabel(m.type)}</strong> —{' '}
                        {m.description}
                      </span>
                      <span className="font-semibold">{formatMoney(m.amount, sym)}</span>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        ))}
      </div>

      {/* Modal Abrir Caja */}
      {showOpenModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Abrir Caja Diaria</h2>
            <form onSubmit={handleOpenBox} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Cobrador</label>
                <select
                  required
                  value={openForm.collectorId}
                  onChange={(e) => setOpenForm({ ...openForm, collectorId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  <option value="">Selecciona cobrador...</option>
                  {collectors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Base inicial ({sym})
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={openForm.openingBalance}
                  onChange={(e) => setOpenForm({ ...openForm, openingBalance: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Notas</label>
                <input
                  value={openForm.notes}
                  onChange={(e) => setOpenForm({ ...openForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowOpenModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold"
                >
                  Abrir Caja
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cerrar Caja */}
      {closeBoxTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              Cerrar Caja — {closeBoxTarget.collector.name}
            </h2>
            <p className="text-sm text-slate-600">
              Saldo esperado según sistema:{' '}
              <strong>{formatMoney(closeBoxTarget.expectedBalance, sym)}</strong>
            </p>
            <form onSubmit={handleCloseBox} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Efectivo físico entregado ({sym})
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={declaredAmount}
                  onChange={(e) => setDeclaredAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCloseBoxTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold"
                >
                  Confirmar Cierre
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
