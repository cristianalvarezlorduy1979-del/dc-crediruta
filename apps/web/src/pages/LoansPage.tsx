import React, { useEffect, useState } from 'react';
import { Calculator, DollarSign, Eye, MessageCircle, Plus, Printer, X } from 'lucide-react';
import { apiRequest, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  frequencyLabel,
  installmentStatusLabel,
  interestTypeLabel,
  loanStatusLabel,
} from '../utils/labels';

interface LoanListItem {
  id: string;
  code: string;
  principal: number;
  interestRate: number;
  interestType: string;
  frequency: string;
  termCount: number;
  totalInterest: number;
  totalAmount: number;
  installmentAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: string;
  startDate: string;
  endDate: string;
  paidInstallments: number;
  overdueInstallments: number;
  pendingLateFee: number;
  client: { id: string; fullName: string; phone: string };
  route: { id: string; name: string } | null;
}

interface LoanDetail extends LoanListItem {
  lateFeeType: string;
  lateFeeValue: number;
  installments: {
    id: string;
    number: number;
    dueDate: string;
    principalAmount: number;
    interestAmount: number;
    totalAmount: number;
    paidAmount: number;
    lateFeeAmount: number;
    lateFeePaid: number;
    status: string;
  }[];
  payments: {
    id: string;
    receiptNumber: string;
    amount: number;
    appliedToLateFee: number;
    appliedToInterest: number;
    appliedToPrincipal: number;
    paymentMethod: string;
    paidAt: string;
    collector: { name: string };
  }[];
}

interface SimulationRes {
  principal: number;
  totalInterest: number;
  totalAmount: number;
  installmentAmount: number;
  installments: { number: number; dueDate: string; totalAmount: number; remainingBalance: number }[];
}

export const LoansPage: React.FC = () => {
  const { settings } = useAuth();
  const sym = settings.currencySymbol;
  const [loans, setLoans] = useState<LoanListItem[]>([]);
  const [clients, setClients] = useState<{ id: string; fullName: string; routeId: string | null }[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<LoanDetail | null>(null);
  const [simResult, setSimResult] = useState<SimulationRes | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'TRANSFER'>('CASH');
  const [error, setError] = useState('');

  const todayISO = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    clientId: '',
    principal: '1000',
    interestRate: String(settings.defaultInterestRate || 20),
    interestType: settings.defaultInterestType || 'SIMPLE',
    frequency: 'DAILY',
    termCount: '20',
    lateFeeType: settings.defaultLateFeeType || 'PERCENT_DAILY',
    lateFeeValue: String(settings.defaultLateFeeValue || 1),
    graceDays: String(settings.defaultGraceDays || 1),
    skipSundays: true,
    startDate: todayISO,
    notes: '',
  });

  const loadLoans = async () => {
    const qs = statusFilter ? `?status=${statusFilter}` : '';
    const [loanData, clientData] = await Promise.all([
      apiRequest<LoanListItem[]>(`/loans${qs}`),
      apiRequest<{ id: string; fullName: string; routeId: string | null }[]>('/clients'),
    ]);
    setLoans(loanData);
    setClients(clientData);
  };

  useEffect(() => {
    loadLoans();
  }, [statusFilter]);

  const runSimulation = async () => {
    setError('');
    try {
      const res = await apiRequest<SimulationRes>('/loans/simulate', {
        method: 'POST',
        body: JSON.stringify({
          principal: Number(form.principal),
          interestRate: Number(form.interestRate),
          interestType: form.interestType,
          frequency: form.frequency,
          termCount: Number(form.termCount),
          startDate: form.startDate,
          skipSundays: form.skipSundays,
        }),
      });
      setSimResult(res);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/loans', {
        method: 'POST',
        body: JSON.stringify({
          clientId: form.clientId,
          principal: Number(form.principal),
          interestRate: Number(form.interestRate),
          interestType: form.interestType,
          frequency: form.frequency,
          termCount: Number(form.termCount),
          lateFeeType: form.lateFeeType,
          lateFeeValue: Number(form.lateFeeValue),
          graceDays: Number(form.graceDays),
          skipSundays: form.skipSundays,
          startDate: form.startDate,
          notes: form.notes,
        }),
      });
      setShowCreate(false);
      setSimResult(null);
      loadLoans();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const openDetail = async (id: string) => {
    const detail = await apiRequest<LoanDetail>(`/loans/${id}`);
    setSelectedLoan(detail);
    setPayAmount(String(detail.installmentAmount));
  };

  const handleRegisterPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan) return;
    await apiRequest('/payments', {
      method: 'POST',
      body: JSON.stringify({
        loanId: selectedLoan.id,
        amount: Number(payAmount),
        paymentMethod: payMethod,
      }),
    });
    await openDetail(selectedLoan.id);
    loadLoans();
  };

  const openWhatsAppReceipt = (p: LoanDetail['payments'][number]) => {
    if (!selectedLoan) return;
    const phoneDigits = selectedLoan.client.phone.replace(/\D/g, '');
    const msg =
      `🧾 *Comprobante de Pago — ${settings.companyName}*\n` +
      `Recibo: ${p.receiptNumber}\n` +
      `Cliente: ${selectedLoan.client.fullName}\n` +
      `Préstamo: ${selectedLoan.code}\n` +
      `Monto abonado: ${formatMoney(p.amount, sym)} (${p.paymentMethod === 'CASH' ? 'Efectivo' : 'Transferencia'})\n` +
      `Saldo pendiente actual: ${formatMoney(selectedLoan.remainingAmount, sym)}\n` +
      `Fecha: ${new Date(p.paidAt).toLocaleString()}\n` +
      `¡Gracias por su pago!`;
    const url = phoneDigits
      ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  const printReceipt = (p: LoanDetail['payments'][number]) => {
    if (!selectedLoan) return;
    const win = window.open('', '_blank', 'width=420,height=600');
    if (!win) return;
    win.document.write(`
      <html><head><title>Recibo ${p.receiptNumber}</title>
      <style>body{font-family:monospace;padding:20px;max-width:320px;margin:0 auto}h2{margin:0 0 6px}hr{border:none;border-top:1px dashed #333;margin:10px 0}.row{display:flex;justify-content:space-between;margin:4px 0}</style>
      </head><body>
      <h2>${settings.companyName}</h2>
      <div>Comprobante de Pago</div><hr/>
      <div class="row"><span>Recibo:</span><strong>${p.receiptNumber}</strong></div>
      <div class="row"><span>Fecha:</span><span>${new Date(p.paidAt).toLocaleString()}</span></div>
      <div class="row"><span>Cliente:</span><span>${selectedLoan.client.fullName}</span></div>
      <div class="row"><span>Préstamo:</span><span>${selectedLoan.code}</span></div><hr/>
      <div class="row"><span>A Mora:</span><span>${formatMoney(p.appliedToLateFee, sym)}</span></div>
      <div class="row"><span>A Interés:</span><span>${formatMoney(p.appliedToInterest, sym)}</span></div>
      <div class="row"><span>A Capital:</span><span>${formatMoney(p.appliedToPrincipal, sym)}</span></div><hr/>
      <div class="row"><strong>TOTAL PAGADO:</strong><strong>${formatMoney(p.amount, sym)}</strong></div>
      <div class="row"><span>Saldo pendiente:</span><strong>${formatMoney(selectedLoan.remainingAmount, sym)}</strong></div><hr/>
      <p style="text-align:center;font-size:12px">Cobrador: ${p.collector.name}<br/>¡Gracias por su pago!</p>
      <script>window.print();</script>
      </body></html>
    `);
    win.document.close();
  };

  const freqLabel: Record<string, string> = {
    DAILY: 'Diario',
    WEEKLY: 'Semanal',
    BIWEEKLY: 'Quincenal',
    MONTHLY: 'Mensual',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Gestión de Préstamos e Intereses</h1>
          <p className="text-sm text-slate-500">
            Interés simple o sistema francés, tabla de cuotas, mora automática y registro de pagos
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Nuevo Préstamo
        </button>
      </div>

      {/* Status tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { val: '', label: 'Todos' },
          { val: 'ACTIVE', label: 'Activos' },
          { val: 'OVERDUE', label: 'En Mora' },
          { val: 'PAID', label: 'Pagados' },
        ].map((t) => (
          <button
            key={t.val}
            onClick={() => setStatusFilter(t.val)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              statusFilter === t.val
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Loans Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
              <th className="px-4 py-3">Préstamo / Cliente</th>
              <th className="px-4 py-3">Modalidad</th>
              <th className="px-4 py-3">Capital / Total</th>
              <th className="px-4 py-3">Progreso</th>
              <th className="px-4 py-3">Saldo + Mora</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Detalle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loans.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900">{l.code}</div>
                  <div className="text-xs text-slate-600">{l.client.fullName}</div>
                  <div className="text-[11px] text-slate-400">{l.route?.name || 'Sin ruta'}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium">
                    {interestTypeLabel(l.interestType)} • {l.interestRate}%
                  </div>
                  <div className="text-xs text-slate-500">
                    {frequencyLabel(l.frequency)} ({l.termCount} cuotas)
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div>{formatMoney(l.principal, sym)}</div>
                  <div className="text-xs text-slate-500">
                    Total: {formatMoney(l.totalAmount, sym)}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="text-xs font-medium">
                    {l.paidInstallments} / {l.termCount} cuotas
                  </div>
                  <div className="w-24 h-1.5 bg-slate-200 rounded-full mt-1 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${Math.min(100, (l.paidInstallments / l.termCount) * 100)}%` }}
                    />
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">
                    {formatMoney(l.remainingAmount, sym)}
                  </div>
                  {l.pendingLateFee > 0 && (
                    <div className="text-xs font-semibold text-red-600">
                      + {formatMoney(l.pendingLateFee, sym)} mora
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      l.status === 'OVERDUE'
                        ? 'bg-red-100 text-red-700'
                        : l.status === 'PAID'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {loanStatusLabel(l.status)}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => openDetail(l.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                  >
                    <Eye className="w-3.5 h-3.5" /> Ver / Cobrar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal Nuevo Préstamo con Simulador */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl my-8 space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-slate-900">Crear Nuevo Préstamo</h2>
              <button onClick={() => setShowCreate(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
            <form onSubmit={handleCreateLoan} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Cliente</label>
                  <select
                    required
                    value={form.clientId}
                    onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Selecciona un cliente...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Capital ({sym})</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={form.principal}
                    onChange={(e) => setForm({ ...form, principal: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Tasa de Interés (%)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.1"
                    value={form.interestRate}
                    onChange={(e) => setForm({ ...form, interestRate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Tipo de Interés</label>
                  <select
                    value={form.interestType}
                    onChange={(e) => setForm({ ...form, interestType: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="SIMPLE">Interés Simple (fijo sobre capital)</option>
                    <option value="FRANCES">Sistema Francés (sobre saldo insoluto)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Frecuencia de Cobro</label>
                  <select
                    value={form.frequency}
                    onChange={(e) => setForm({ ...form, frequency: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="DAILY">Diario</option>
                    <option value="WEEKLY">Semanal</option>
                    <option value="BIWEEKLY">Quincenal</option>
                    <option value="MONTHLY">Mensual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Número de Cuotas</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={form.termCount}
                    onChange={(e) => setForm({ ...form, termCount: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Fecha Inicio</label>
                  <input
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Regla de Mora</label>
                  <select
                    value={form.lateFeeType}
                    onChange={(e) => setForm({ ...form, lateFeeType: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="PERCENT_DAILY">% Diario sobre cuota vencida</option>
                    <option value="PERCENT_INSTALLMENT">% Único por cuota vencida</option>
                    <option value="FIXED_DAILY">Monto fijo diario</option>
                    <option value="FIXED_INSTALLMENT">Monto fijo por cuota</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Valor Mora</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={form.lateFeeValue}
                      onChange={(e) => setForm({ ...form, lateFeeValue: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Días Gracia</label>
                    <input
                      type="number"
                      min="0"
                      value={form.graceDays}
                      onChange={(e) => setForm({ ...form, graceDays: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={form.skipSundays}
                  onChange={(e) => setForm({ ...form, skipSundays: e.target.checked })}
                />
                Omitir domingos en el calendario de cobro
              </label>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={runSimulation}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                >
                  <Calculator className="w-4 h-4" /> Simular Cuotas
                </button>
              </div>

              {simResult && (
                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 grid grid-cols-3 gap-3 text-center">
                  <div>
                    <div className="text-xs text-blue-700">Interés Total</div>
                    <div className="font-bold text-blue-950">{formatMoney(simResult.totalInterest, sym)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-blue-700">Total a Pagar</div>
                    <div className="font-bold text-blue-950">{formatMoney(simResult.totalAmount, sym)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-blue-700">Valor Cuota</div>
                    <div className="font-bold text-blue-950">
                      {formatMoney(simResult.installmentAmount, sym)}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                >
                  Desembolsar Préstamo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detalle de Préstamo + Registrar Pago */}
      {selectedLoan && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-xl my-8 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {selectedLoan.code} — {selectedLoan.client.fullName}
                </h2>
                <p className="text-xs text-slate-500">
                  Saldo pendiente: {formatMoney(selectedLoan.remainingAmount, sym)} • Cuota:{' '}
                  {formatMoney(selectedLoan.installmentAmount, sym)}
                </p>
              </div>
              <button onClick={() => setSelectedLoan(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {selectedLoan.status !== 'PAID' && (
              <form
                onSubmit={handleRegisterPayment}
                className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-end gap-3"
              >
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">
                    Monto a cobrar ({sym})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-emerald-300 bg-white text-sm w-36"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-900 mb-1">Método</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as 'CASH' | 'TRANSFER')}
                    className="px-3 py-2 rounded-lg border border-emerald-300 bg-white text-sm"
                  >
                    <option value="CASH">Efectivo</option>
                    <option value="TRANSFER">Transferencia</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  <DollarSign className="w-4 h-4" /> Registrar Abono
                </button>
              </form>
            )}

            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">Calendario de Cuotas</h3>
              <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-64">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-left">#</th>
                      <th className="px-3 py-2 text-left">Vencimiento</th>
                      <th className="px-3 py-2 text-right">Cuota</th>
                      <th className="px-3 py-2 text-right">Pagado</th>
                      <th className="px-3 py-2 text-right">Mora</th>
                      <th className="px-3 py-2 text-center">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedLoan.installments.map((inst) => (
                      <tr key={inst.id}>
                        <td className="px-3 py-2 font-medium">{inst.number}</td>
                        <td className="px-3 py-2">{inst.dueDate}</td>
                        <td className="px-3 py-2 text-right">{formatMoney(inst.totalAmount, sym)}</td>
                        <td className="px-3 py-2 text-right text-emerald-700">
                          {formatMoney(inst.paidAmount, sym)}
                        </td>
                        <td className="px-3 py-2 text-right text-red-600">
                          {inst.lateFeeAmount > 0 ? formatMoney(inst.lateFeeAmount, sym) : '-'}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              inst.status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-700'
                                : inst.status === 'OVERDUE'
                                ? 'bg-red-100 text-red-700'
                                : inst.status === 'PARTIAL'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {installmentStatusLabel(inst.status)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedLoan.payments.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-2">
                  Historial de Recibos ({selectedLoan.payments.length})
                </h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {selectedLoan.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{p.receiptNumber}</span> •{' '}
                        <span className="font-semibold text-emerald-700">
                          {formatMoney(p.amount, sym)}
                        </span>{' '}
                        <span className="text-slate-500">
                          ({new Date(p.paidAt).toLocaleDateString()} • {p.collector.name})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openWhatsAppReceipt(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => printReceipt(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white font-semibold"
                        >
                          <Printer className="w-3.5 h-3.5" /> PDF / Imprimir
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
