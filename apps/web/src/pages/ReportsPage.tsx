import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { apiRequest, downloadExcelFile } from '../api/client';

export const ReportsPage: React.FC = () => {
  const [routes, setRoutes] = useState<{ id: string; name: string }[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [routeId, setRouteId] = useState('');
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ id: string; name: string }[]>('/routes').then(setRoutes);
  }, []);

  const handleDownload = async (type: 'full' | 'portfolio' | 'payments' | 'overdue' | 'cash') => {
    setDownloading(type);
    try {
      await downloadExcelFile(type, { startDate, endDate, routeId });
    } finally {
      setDownloading(null);
    }
  };

  const reportCards: {
    type: 'full' | 'portfolio' | 'payments' | 'overdue' | 'cash';
    title: string;
    desc: string;
    badge: string;
    accent: string;
  }[] = [
    {
      type: 'full',
      title: 'Reporte Ejecutivo Completo (Multi-hoja)',
      desc: 'Un solo libro Excel con 4 hojas: Cartera General, Historial de Cobros, Clientes en Mora y Control de Cajas.',
      badge: 'RECOMENDADO',
      accent: 'border-emerald-300 bg-emerald-50/40',
    },
    {
      type: 'portfolio',
      title: 'Cartera General de Préstamos',
      desc: 'Listado de todos los créditos, capital colocado, tasas de interés, cuotas, pagado y saldo pendiente con totales.',
      badge: 'CARTERA',
      accent: 'border-slate-200 bg-white',
    },
    {
      type: 'payments',
      title: 'Historial de Cobros y Recaudos',
      desc: 'Detalle de cada recibo cobrado, desglose aplicado a mora, interés y capital, método de pago y cobrador.',
      badge: 'RECAUDOS',
      accent: 'border-slate-200 bg-white',
    },
    {
      type: 'overdue',
      title: 'Clientes con Retrasos y Mora',
      desc: 'Reporte enfocado en cuotas vencidas, días de atraso, teléfono, dirección, ruta y mora acumulada.',
      badge: 'MORA',
      accent: 'border-red-200 bg-red-50/30',
    },
    {
      type: 'cash',
      title: 'Control y Cuadre de Cajas Diarias',
      desc: 'Base inicial, total recaudado, préstamos entregados, gastos de ruta, efectivo declarado y diferencias.',
      badge: 'CAJAS',
      accent: 'border-slate-200 bg-white',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Centro de Reportes Excel (.xlsx)</h1>
        <p className="text-sm text-slate-500">
          Filtra por fechas o ruta y descarga hojas de cálculo profesionales listas para contabilidad y gerencia
        </p>
      </div>

      {/* Filtros */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Fecha Inicio</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Fecha Fin</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Filtrar por Ruta</label>
          <select
            value={routeId}
            onChange={(e) => setRouteId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">Todas las rutas</option>
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tarjetas de descarga */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reportCards.map((card) => (
          <div
            key={card.type}
            className={`rounded-xl border p-5 shadow-sm flex flex-col justify-between gap-4 ${card.accent}`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-900 text-white">
                  {card.badge}
                </span>
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
              </div>
              <h2 className="text-base font-bold text-slate-900">{card.title}</h2>
              <p className="text-xs text-slate-600 mt-1">{card.desc}</p>
            </div>
            <button
              onClick={() => handleDownload(card.type)}
              disabled={downloading === card.type}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              {downloading === card.type ? 'Generando archivo Excel...' : 'Descargar Excel (.xlsx)'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
