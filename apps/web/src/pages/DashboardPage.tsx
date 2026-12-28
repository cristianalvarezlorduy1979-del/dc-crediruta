import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Download,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, downloadExcelFile, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { paymentMethodLabel } from '../utils/labels';

interface DashboardData {
  date: string;
  kpis: {
    totalClients: number;
    activeLoansCount: number;
    overdueLoansCount: number;
    totalCapitalPlaced: number;
    totalReceivable: number;
    totalCollectedAllTime: number;
    collectedToday: number;
    overdueAmount: number;
    pendingLateFees: number;
    openCashRegistersCount: number;
  };
  last7Days: { date: string; collected: number }[];
  routePerformance: {
    id: string;
    name: string;
    zone: string;
    collectorName: string;
    clientsCount: number;
    activeLoans: number;
    overdueLoans: number;
    receivable: number;
  }[];
  openBoxes: {
    id: string;
    collectorName: string;
    routeName: string;
    openingBalance: number;
    totalCollected: number;
    totalExpenses: number;
    expectedBalance: number;
  }[];
  recentPayments: {
    id: string;
    receiptNumber: string;
    amount: number;
    paymentMethod: string;
    paidAt: string;
    client: { fullName: string };
    loan: { code: string };
    collector: { name: string };
  }[];
}

export const DashboardPage: React.FC = () => {
  const { settings } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    apiRequest<DashboardData>('/dashboard/summary')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const handleQuickExcel = async () => {
    setExporting(true);
    try {
      await downloadExcelFile('full');
    } finally {
      setExporting(false);
    }
  };

  if (loading || !data) {
    return <div className="py-16 text-center text-slate-500">Cargando panel administrativo...</div>;
  }

  const sym = settings.currencySymbol;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Resumen Administrativo</h1>
          <p className="text-sm text-slate-500">
            Estado de cartera, cobros por ruta y mora al {data.date}
          </p>
        </div>
        <button
          onClick={handleQuickExcel}
          disabled={exporting}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'Generando Excel...' : 'Descargar Reporte Completo (.xlsx)'}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Cartera por Cobrar</span>
            <Banknote className="w-5 h-5 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {formatMoney(data.kpis.totalReceivable, sym)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.kpis.activeLoansCount} préstamos activos • Capital:{' '}
            {formatMoney(data.kpis.totalCapitalPlaced, sym)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Recaudado Hoy</span>
            <TrendingUp className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">
            {formatMoney(data.kpis.collectedToday, sym)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Acumulado histórico: {formatMoney(data.kpis.totalCollectedAllTime, sym)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-red-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-red-600">Cartera en Mora</span>
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-red-700">
            {formatMoney(data.kpis.overdueAmount + data.kpis.pendingLateFees, sym)}
          </div>
          <div className="mt-1 text-xs text-red-600">
            {data.kpis.overdueLoansCount} préstamos atrasados • Recargo mora:{' '}
            {formatMoney(data.kpis.pendingLateFees, sym)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Cajas y Clientes</span>
            <Users className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {data.kpis.openCashRegistersCount} cajas abiertas
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {data.kpis.totalClients} clientes registrados en rutas
          </div>
        </div>
      </div>

      {/* Chart + Open Cash Boxes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">
            Recaudo Diario (Últimos 7 días)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.last7Days}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val: number) => formatMoney(val, sym)} />
                <Bar dataKey="collected" name="Recaudado" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">Cajas Abiertas Hoy</h2>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          {data.openBoxes.length === 0 ? (
            <p className="text-sm text-slate-500 my-auto text-center">
              No hay cajas abiertas en este momento.
            </p>
          ) : (
            <div className="space-y-3">
              {data.openBoxes.map((box) => (
                <div key={box.id} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-semibold text-sm text-slate-900">{box.collectorName}</div>
                      <div className="text-xs text-slate-500">{box.routeName}</div>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      ABIERTA
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">Base:</span>{' '}
                      <span className="font-medium">{formatMoney(box.openingBalance, sym)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Cobrado:</span>{' '}
                      <span className="font-medium text-emerald-700">
                        {formatMoney(box.totalCollected, sym)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Gastos:</span>{' '}
                      <span className="font-medium text-red-600">
                        {formatMoney(box.totalExpenses, sym)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Esperado:</span>{' '}
                      <span className="font-bold text-slate-900">
                        {formatMoney(box.expectedBalance, sym)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Route Performance & Recent Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">Desempeño por Ruta</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2">Ruta / Cobrador</th>
                  <th className="pb-2 text-center">Activos</th>
                  <th className="pb-2 text-center">Mora</th>
                  <th className="pb-2 text-right">Por Cobrar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.routePerformance.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3">
                      <div className="font-semibold text-slate-900">{r.name}</div>
                      <div className="text-xs text-slate-500">{r.collectorName}</div>
                    </td>
                    <td className="py-3 text-center font-medium">{r.activeLoans}</td>
                    <td className="py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          r.overdueLoans > 0
                            ? 'bg-red-100 text-red-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {r.overdueLoans}
                      </span>
                    </td>
                    <td className="py-3 text-right font-semibold">
                      {formatMoney(r.receivable, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 mb-4">Últimos Cobros Registrados</h2>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {data.recentPayments.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100"
              >
                <div>
                  <div className="font-semibold text-sm text-slate-900">{p.client.fullName}</div>
                  <div className="text-xs text-slate-500">
                    {p.loan.code} • {p.collector.name} • {p.receiptNumber}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-sm text-emerald-700">
                    +{formatMoney(p.amount, sym)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {paymentMethodLabel(p.paymentMethod)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
