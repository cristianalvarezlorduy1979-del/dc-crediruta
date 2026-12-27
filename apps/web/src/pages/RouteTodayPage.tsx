import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  DollarSign,
  LocateFixed,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  X,
} from 'lucide-react';
import { apiRequest, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface AgendaItem {
  loanId: string;
  loanCode: string;
  loanStatus: string;
  remainingAmount: number;
  installmentAmount: number;
  client: {
    id: string;
    fullName: string;
    phone: string;
    address: string;
    referenceNotes?: string;
    latitude?: number | null;
    longitude?: number | null;
    routeOrder: number;
  };
  route: { id: string; name: string } | null;
  overdueCount: number;
  overdueAmount: number;
  dueToday: boolean;
  totalSuggestedToCollect: number;
  nextDueDate: string | null;
  nextInstallmentId: string | null;
}

interface AgendaResponse {
  date: string;
  totalStops: number;
  totalExpectedToday: number;
  overdueStops: number;
  items: AgendaItem[];
}

interface ReceiptPreview {
  receiptNumber: string;
  clientName: string;
  clientPhone: string;
  loanCode: string;
  amount: number;
  method: string;
  remainingAmount: number;
  dateText: string;
}

export const RouteTodayPage: React.FC = () => {
  const { user, settings } = useAuth();
  const sym = settings.currencySymbol;
  const [agenda, setAgenda] = useState<AgendaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [payTarget, setPayTarget] = useState<AgendaItem | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'CASH' | 'TRANSFER'>('CASH');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptPreview | null>(null);
  const [gpsStatus, setGpsStatus] = useState('');

  const loadAgenda = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<AgendaResponse>('/routes/today-agenda');
      setAgenda(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgenda();
  }, []);

  const openPayModal = (item: AgendaItem) => {
    setPayTarget(item);
    setAmount(String(item.totalSuggestedToCollect || item.installmentAmount));
    setMethod('CASH');
    setNotes('');
  };

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        receiptNumber: string;
        amount: number;
        paidAt?: string;
        loan?: { remainingAmount: number };
      }>('/payments', {
        method: 'POST',
        body: JSON.stringify({
          loanId: payTarget.loanId,
          installmentId: payTarget.nextInstallmentId || undefined,
          amount: Number(amount),
          paymentMethod: method,
          notes,
        }),
      });
      const current = payTarget;
      setPayTarget(null);
      setReceipt({
        receiptNumber: res.receiptNumber,
        clientName: current.client.fullName,
        clientPhone: current.client.phone,
        loanCode: current.loanCode,
        amount: res.amount,
        method,
        remainingAmount:
          res.loan?.remainingAmount ?? Math.max(0, current.remainingAmount - res.amount),
        dateText: new Date(res.paidAt || Date.now()).toLocaleString(),
      });
      loadAgenda();
    } finally {
      setSubmitting(false);
    }
  };

  const sendWhatsAppReceipt = (r: ReceiptPreview) => {
    const digits = r.clientPhone.replace(/\D/g, '');
    const msg =
      `🧾 *Comprobante de Pago — ${settings.companyName}*\n` +
      `Recibo: ${r.receiptNumber}\n` +
      `Cliente: ${r.clientName}\n` +
      `Préstamo: ${r.loanCode}\n` +
      `Valor pagado: ${formatMoney(r.amount, sym)} (${r.method === 'CASH' ? 'Efectivo' : 'Transferencia'})\n` +
      `Saldo pendiente: ${formatMoney(r.remainingAmount, sym)}\n` +
      `Cobrador: ${user?.name || ''}\n` +
      `Fecha: ${r.dateText}\n` +
      `¡Gracias por su pago!`;
    const url = digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  const captureClientGps = (clientId: string, fullName: string) => {
    if (!navigator.geolocation) {
      setGpsStatus('Este navegador no soporta GPS.');
      return;
    }
    setGpsStatus(`Obteniendo GPS para ${fullName}...`);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await apiRequest(`/clients/${clientId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
          }),
        });
        setGpsStatus(`GPS guardado para ${fullName}.`);
        setTimeout(() => setGpsStatus(''), 3000);
        loadAgenda();
      },
      () => {
        setGpsStatus('Activa el permiso de ubicación en tu celular para guardar el GPS.');
        setTimeout(() => setGpsStatus(''), 4000);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-5 pb-16 lg:pb-4">
      <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">Ruta de Cobro Hoy</h1>
            <p className="text-xs text-slate-300">
              {user?.name} • {agenda?.date || 'Cargando...'}
            </p>
          </div>
          <button
            onClick={loadAgenda}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            title="Actualizar ruta"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 mt-4">
          <div className="bg-slate-800/80 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">Meta Hoy</div>
            <div className="text-base sm:text-lg font-extrabold text-emerald-400">
              {formatMoney(agenda?.totalExpectedToday || 0, sym)}
            </div>
          </div>
          <div className="bg-slate-800/80 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">Paradas</div>
            <div className="text-base sm:text-lg font-extrabold">{agenda?.totalStops || 0}</div>
          </div>
          <div className="bg-slate-800/80 rounded-xl p-3">
            <div className="text-[11px] text-slate-400">En Mora</div>
            <div className="text-base sm:text-lg font-extrabold text-red-400">
              {agenda?.overdueStops || 0}
            </div>
          </div>
        </div>
      </div>

      {gpsStatus && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium">
          {gpsStatus}
        </div>
      )}

      {!loading && agenda?.items.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
          No hay cobros pendientes asignados para hoy.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {agenda?.items.map((item, idx) => {
          const mapUrl =
            item.client.latitude && item.client.longitude
              ? `https://www.google.com/maps/dir/?api=1&destination=${item.client.latitude},${item.client.longitude}`
              : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.client.address)}`;

          return (
            <div
              key={item.loanId}
              className={`bg-white rounded-2xl border p-4 shadow-sm flex flex-col justify-between gap-3 ${
                item.overdueCount > 0 ? 'border-red-200 bg-red-50/20' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  #{item.client.routeOrder || idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-bold text-slate-900 truncate">{item.client.fullName}</h2>
                    {item.overdueCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-bold shrink-0">
                        {item.overdueCount} atraso(s)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.client.address} • {item.loanCode}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <div>
                  <div className="text-[11px] text-slate-500">Sugerido Hoy</div>
                  <div className="text-lg font-extrabold text-emerald-700">
                    {formatMoney(item.totalSuggestedToCollect, sym)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Saldo Total</div>
                  <div className="text-sm font-bold text-slate-800">
                    {formatMoney(item.remainingAmount, sym)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`tel:${item.client.phone}`}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Phone className="w-3.5 h-3.5 text-blue-600" /> Llamar
                </a>
                <a
                  href={mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  {item.client.latitude ? 'GPS' : 'Mapa'}
                </a>
                <button
                  type="button"
                  onClick={() => captureClientGps(item.client.id, item.client.fullName)}
                  title="Guardar mi ubicación GPS actual como dirección de este cliente"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-indigo-600" /> Fijar GPS
                </button>
                <button
                  type="button"
                  onClick={() => openPayModal(item)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                >
                  <DollarSign className="w-4 h-4" /> Cobrar
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Cobrar */}
      {payTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleConfirmPay}
            className="bg-white rounded-t-2xl sm:rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Registrar Cobro</h3>
                <p className="text-xs text-slate-500">
                  {payTarget.client.fullName} ({payTarget.loanCode})
                </p>
              </div>
              <button type="button" onClick={() => setPayTarget(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Monto recibido ({sym})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['CASH', 'TRANSFER'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`py-2.5 rounded-xl border text-xs font-bold ${
                    method === m
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {m === 'CASH' ? 'Efectivo' : 'Transferencia'}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nota (opcional)
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej. Abono parcial"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
              >
                {submitting ? 'Guardando...' : 'Confirmar Pago'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Comprobante WhatsApp */}
      {receipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <div>
              <h3 className="text-lg font-bold text-slate-900">¡Cobro Registrado!</h3>
              <p className="text-xs text-slate-500">Recibo {receipt.receiptNumber}</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-4 text-left text-xs space-y-1 border border-slate-200">
              <div>
                <strong>Cliente:</strong> {receipt.clientName}
              </div>
              <div>
                <strong>Préstamo:</strong> {receipt.loanCode}
              </div>
              <div className="text-base font-extrabold text-emerald-700 py-1">
                Pagado: {formatMoney(receipt.amount, sym)}
              </div>
              <div>
                <strong>Saldo pendiente:</strong> {formatMoney(receipt.remainingAmount, sym)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => sendWhatsAppReceipt(receipt)}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
            >
              <MessageCircle className="w-4 h-4" /> Enviar Comprobante por WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Listo
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
