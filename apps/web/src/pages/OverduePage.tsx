import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, DollarSign, Download, MessageCircle } from 'lucide-react';
import { apiRequest, downloadExcelFile, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface OverdueItem {
  installmentId: string;
  installmentNumber: number;
  dueDate: string;
  daysLate: number;
  pendingQuota: number;
  pendingLateFee: number;
  totalDue: number;
  lateFeeWaived: boolean;
  loanId: string;
  loanCode: string;
  client: { id: string; fullName: string; phone: string; address: string };
  route: { id: string; name: string; collectorName: string } | null;
}

interface OverdueResponse {
  date: string;
  count: number;
  totalOverdueQuota: number;
  totalLateFees: number;
  items: OverdueItem[];
}

export const OverduePage: React.FC = () => {
  const { settings } = useAuth();
  const sym = settings.currencySymbol;
  const [data, setData] = useState<OverdueResponse | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOverdue = () => {
    apiRequest<OverdueResponse>('/loans/overdue').then(setData);
  };

  useEffect(() => {
    loadOverdue();
  }, []);

  const handleQuickPay = async (item: OverdueItem) => {
    setBusyId(item.installmentId);
    try {
      await apiRequest('/payments', {
        method: 'POST',
        body: JSON.stringify({
          loanId: item.loanId,
          installmentId: item.installmentId,
          amount: item.totalDue,
          paymentMethod: 'CASH',
          notes: `Pago cuota vencida #${item.installmentNumber}`,
        }),
      });
      loadOverdue();
    } finally {
      setBusyId(null);
    }
  };

  const handleWaive = async (item: OverdueItem) => {
    setBusyId(item.installmentId);
    try {
      await apiRequest(`/loans/installments/${item.installmentId}/waive-late-fee`, {
        method: 'POST',
      });
      loadOverdue();
    } finally {
      setBusyId(null);
    }
  };

  const sendWhatsAppReminder = (item: OverdueItem) => {
    const phoneDigits = item.client.phone.replace(/\D/g, '');
    const msg =
      `Hola ${item.client.fullName}, le saludamos de *${settings.companyName}*.\n` +
      `Le recordamos que su cuota #${item.installmentNumber} del préstamo *${item.loanCode}* venció el ${item.dueDate} (${item.daysLate} días de atraso).\n` +
      `Valor vencido + mora: *${formatMoney(item.totalDue, sym)}*.\n` +
      `Quedamos atentos para coordinar su pago.`;
    const url = phoneDigits
      ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Clientes con Retrasos y Mora</h1>
          <p className="text-sm text-slate-500">
            Seguimiento de cuotas vencidas, días de atraso, recargos automáticos y cobro rápido
          </p>
        </div>
        <button
          onClick={() => downloadExcelFile('overdue')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-sm"
        >
          <Download className="w-4 h-4" /> Exportar Mora a Excel
        </button>
      </div>

      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-xl border border-red-200">
            <div className="text-xs font-semibold text-red-600 uppercase">Cuotas Vencidas</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{data.count}</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <div className="text-xs font-semibold text-slate-500 uppercase">Capital + Interés Vencido</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {formatMoney(data.totalOverdueQuota, sym)}
            </div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-amber-200">
            <div className="text-xs font-semibold text-amber-700 uppercase">Interés Moratorio Acumulado</div>
            <div className="mt-1 text-2xl font-bold text-amber-700">
              {formatMoney(data.totalLateFees, sym)}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500 border-b border-slate-200">
              <th className="px-4 py-3">Cliente / Préstamo</th>
              <th className="px-4 py-3">Ruta / Cobrador</th>
              <th className="px-4 py-3">Cuota / Vencimiento</th>
              <th className="px-4 py-3 text-center">Atraso</th>
              <th className="px-4 py-3 text-right">Saldo + Mora</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.items.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                  ¡Excelente! No hay cuotas vencidas actualmente.
                </td>
              </tr>
            )}
            {data?.items.map((item) => (
              <tr key={item.installmentId} className="hover:bg-red-50/30">
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{item.client.fullName}</div>
                  <div className="text-xs text-slate-500">
                    {item.loanCode} • Tel: {item.client.phone}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="text-slate-800">{item.route?.name || 'Sin ruta'}</div>
                  <div className="text-xs text-slate-500">{item.route?.collectorName}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium">Cuota #{item.installmentNumber}</div>
                  <div className="text-xs text-red-600">{item.dueDate}</div>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700">
                    <AlertTriangle className="w-3 h-3" /> {item.daysLate} días
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="font-bold text-slate-900">{formatMoney(item.totalDue, sym)}</div>
                  <div className="text-xs text-slate-500">
                    Cuota {formatMoney(item.pendingQuota, sym)} + Mora{' '}
                    {formatMoney(item.pendingLateFee, sym)}
                  </div>
                </td>
                <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                  <button
                    onClick={() => sendWhatsAppReminder(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold"
                    title="Enviar recordatorio por WhatsApp"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                  </button>
                  {item.pendingLateFee > 0 && (
                    <button
                      disabled={busyId === item.installmentId}
                      onClick={() => handleWaive(item)}
                      className="px-2.5 py-1.5 rounded-lg border border-amber-300 text-amber-800 hover:bg-amber-50 text-xs font-medium"
                    >
                      Condonar Mora
                    </button>
                  )}
                  <button
                    disabled={busyId === item.installmentId}
                    onClick={() => handleQuickPay(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <DollarSign className="w-3.5 h-3.5" /> Saldar Cuota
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
