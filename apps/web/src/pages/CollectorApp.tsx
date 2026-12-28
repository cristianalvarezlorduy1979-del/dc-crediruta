import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Banknote,
  Calculator,
  CheckCircle2,
  Compass,
  DollarSign,
  Eye,
  EyeOff,
  LocateFixed,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Plus,
  RefreshCw,
  Route as RouteIcon,
  Search,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { apiRequest, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { InstallAppBanner } from '../components/InstallAppBanner';
import { PhotoCaptureField } from '../components/PhotoCaptureField';
import {
  buildGoogleMapsRouteUrls,
  optimizeStopsByProximity,
  TravelMode,
} from '../utils/routing';
import {
  cashBoxStatusLabel,
  cashMovementTypeLabel,
  interestTypeLabel,
} from '../utils/labels';

type CollectorTab = 'route' | 'loans' | 'overdue' | 'clients' | 'cash';

interface LoanItem {
  id: string;
  code: string;
  principal: number;
  interestRate: number;
  interestType: string;
  frequency: string;
  termCount: number;
  totalAmount: number;
  installmentAmount: number;
  remainingAmount: number;
  status: string;
  paidInstallments: number;
  overdueInstallments: number;
  pendingLateFee: number;
  client: { id: string; fullName: string; phone: string };
}

interface LoanSimResult {
  totalInterest: number;
  totalAmount: number;
  installmentAmount: number;
}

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

interface OverdueItem {
  installmentId: string;
  installmentNumber: number;
  dueDate: string;
  daysLate: number;
  pendingQuota: number;
  pendingLateFee: number;
  totalDue: number;
  loanId: string;
  loanCode: string;
  client: {
    id: string;
    fullName: string;
    phone: string;
    address: string;
    latitude?: number | null;
    longitude?: number | null;
  };
}

interface ClientItem {
  id: string;
  fullName: string;
  documentId: string;
  phone: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  hasHousePhoto?: boolean;
  hasIdFrontPhoto?: boolean;
  hasIdBackPhoto?: boolean;
  route: { id: string; name: string } | null;
}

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
  status: 'OPEN' | 'CLOSED' | 'APPROVED';
  movements: { id: string; type: string; amount: number; description: string }[];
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

const CollectorLogin: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError((err as Error).message || 'Usuario o contraseña incorrectos');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-950 via-slate-900 to-blue-950 flex flex-col items-center justify-center px-4 py-6">
      <div className="w-full max-w-sm space-y-5">
        <div className="flex flex-col items-center text-center">
          <img
            src="/icons/icon-192.png"
            alt="DC CrediRuta Cobros"
            className="w-20 h-20 rounded-2xl shadow-2xl ring-2 ring-cyan-400/40 mb-3"
          />
          <span className="text-[10px] font-bold tracking-[0.25em] text-cyan-300 uppercase">
            ECOSISTEMA DC ASESORÍAS
          </span>
          <h1 className="text-2xl font-extrabold text-white mt-0.5">DC CrediRuta Cobros</h1>
          <p className="text-xs text-slate-300 mt-1">
            Ingresa con tu usuario y contraseña para ver tu ruta del día
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl p-6 shadow-2xl space-y-4"
        >
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Usuario / Correo del Cobrador
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-blue-600 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="cobrador@dcasesoriaslatam.com"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-2.5 text-slate-400"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 via-sky-600 to-emerald-500 hover:from-blue-700 hover:to-emerald-600 disabled:opacity-60 text-white font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 shadow-lg"
          >
            <span>{submitting ? 'Ingresando...' : 'INGRESAR A MI RUTA'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <InstallAppBanner />
        </form>
      </div>
    </div>
  );
};

export const CollectorApp: React.FC = () => {
  const { user, settings, loading, logout } = useAuth();
  const sym = settings.currencySymbol;
  const [tab, setTab] = useState<CollectorTab>('route');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  // Data states
  const [agenda, setAgenda] = useState<AgendaResponse | null>(null);
  const [loans, setLoans] = useState<LoanItem[]>([]);
  const [overdue, setOverdue] = useState<{ totalLate: number; items: OverdueItem[] }>({
    totalLate: 0,
    items: [],
  });
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [routes, setRoutes] = useState<{ id: string; name: string }[]>([]);
  const [search, setSearch] = useState('');
  const [cashBox, setCashBox] = useState<CashBox | null>(null);

  // Modals
  const [payTarget, setPayTarget] = useState<{
    loanId: string;
    loanCode: string;
    installmentId?: string;
    clientName: string;
    clientPhone: string;
    remainingAmount: number;
    suggestedAmount: number;
  } | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'TRANSFER'>('CASH');
  const [payNotes, setPayNotes] = useState('');
  const [receipt, setReceipt] = useState<ReceiptPreview | null>(null);

  const [showNewClient, setShowNewClient] = useState(false);
  const [clientForm, setClientForm] = useState({
    fullName: '',
    documentId: '',
    phone: '',
    address: '',
    latitude: null as number | null,
    longitude: null as number | null,
    housePhoto: '',
    idFrontPhoto: '',
    idBackPhoto: '',
  });

  const todayISO = new Date().toISOString().slice(0, 10);
  const [showNewLoan, setShowNewLoan] = useState(false);
  const [simResult, setSimResult] = useState<LoanSimResult | null>(null);
  const [loanForm, setLoanForm] = useState({
    clientId: '',
    principal: '500',
    interestRate: String(settings.defaultInterestRate || 20),
    interestType: (settings.defaultInterestType || 'SIMPLE') as 'SIMPLE' | 'FRANCES',
    frequency: 'DAILY' as 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY',
    termCount: '20',
    lateFeeType: (settings.defaultLateFeeType || 'PERCENT_DAILY') as
      | 'PERCENT_DAILY'
      | 'PERCENT_INSTALLMENT'
      | 'FIXED_DAILY'
      | 'FIXED_INSTALLMENT',
    lateFeeValue: String(settings.defaultLateFeeValue || 1),
    graceDays: String(settings.defaultGraceDays || 1),
    skipSundays: true,
    startDate: todayISO,
    notes: '',
    deductFromCashRegister: true,
  });

  const [baseAmount, setBaseAmount] = useState('1000');
  const [showExpense, setShowExpense] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [showCloseBox, setShowCloseBox] = useState(false);
  const [declaredCash, setDeclaredCash] = useState('');

  // Enrutador de cobros (Google Maps multi-parada + optimización GPS)
  const [showRoutePlanner, setShowRoutePlanner] = useState(false);
  const [plannedStops, setPlannedStops] = useState<
    {
      clientId: string;
      loanId: string;
      name: string;
      address: string;
      latitude?: number | null;
      longitude?: number | null;
      selected: boolean;
      overdueCount: number;
    }[]
  >([]);
  const [travelMode, setTravelMode] = useState<TravelMode>('driving');
  const [currentOrigin, setCurrentOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [optimizedDistanceKm, setOptimizedDistanceKm] = useState<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadCurrentTab = useCallback(async () => {
    if (!user) return;
    setBusy(true);
    try {
      if (tab === 'route') {
        const [ag, rList, cList] = await Promise.all([
          apiRequest<AgendaResponse>('/routes/today-agenda'),
          apiRequest<{ id: string; name: string }[]>('/routes'),
          apiRequest<ClientItem[]>('/clients'),
        ]);
        setAgenda(ag);
        setRoutes(rList);
        setClients(cList);
      } else if (tab === 'loans') {
        const [lList, cList, rList] = await Promise.all([
          apiRequest<LoanItem[]>('/loans'),
          apiRequest<ClientItem[]>('/clients'),
          apiRequest<{ id: string; name: string }[]>('/routes'),
        ]);
        setLoans(lList);
        setClients(cList);
        setRoutes(rList);
      } else if (tab === 'overdue') {
        const res = await apiRequest<{
          items: OverdueItem[];
          totalOverdueQuota: number;
          totalLateFees: number;
        }>('/loans/overdue');
        setOverdue({
          totalLate: res.totalOverdueQuota + res.totalLateFees,
          items: res.items,
        });
      } else if (tab === 'clients') {
        const qs = search ? `?search=${encodeURIComponent(search)}` : '';
        const [cList, rList] = await Promise.all([
          apiRequest<ClientItem[]>(`/clients${qs}`),
          apiRequest<{ id: string; name: string }[]>('/routes'),
        ]);
        setClients(cList);
        setRoutes(rList);
      } else if (tab === 'cash') {
        const res = await apiRequest<{ cashRegister: CashBox | null }>('/cash-registers/today');
        setCashBox(res.cashRegister);
      }
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }, [tab, user, search]);

  useEffect(() => {
    loadCurrentTab();
  }, [loadCurrentTab]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-slate-950 flex items-center justify-center text-slate-300 text-sm">
        Cargando App de Cobros...
      </div>
    );
  }

  if (!user) {
    return <CollectorLogin />;
  }

  const openWhatsApp = (phone: string, text: string) => {
    const digits = (phone || '').replace(/\D/g, '');
    const url = digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const openMaps = (address: string, lat?: number | null, lng?: number | null) => {
    const url =
      lat && lng
        ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
    window.open(url, '_blank');
  };

  const captureGps = (onSuccess: (lat: number, lng: number) => void) => {
    if (!navigator.geolocation) {
      showToast('Este dispositivo no soporta GPS en el navegador.');
      return;
    }
    showToast('Obteniendo ubicación GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSuccess(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
      },
      () => showToast('Activa el permiso de ubicación GPS en tu celular.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveClientGps = (clientId: string, fullName: string) => {
    captureGps(async (latitude, longitude) => {
      await apiRequest(`/clients/${clientId}`, {
        method: 'PATCH',
        body: JSON.stringify({ latitude, longitude }),
      });
      showToast(`GPS guardado para ${fullName}`);
      loadCurrentTab();
    });
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setBusy(true);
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
          installmentId: payTarget.installmentId,
          amount: Number(payAmount),
          paymentMethod: payMethod,
          notes: payNotes,
        }),
      });
      const target = payTarget;
      setPayTarget(null);
      setReceipt({
        receiptNumber: res.receiptNumber,
        clientName: target.clientName,
        clientPhone: target.clientPhone,
        loanCode: target.loanCode,
        amount: res.amount,
        method: payMethod,
        remainingAmount:
          res.loan?.remainingAmount ?? Math.max(0, target.remainingAmount - res.amount),
        dateText: new Date(res.paidAt || Date.now()).toLocaleString(),
      });
      loadCurrentTab();
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientForm.housePhoto || !clientForm.idFrontPhoto || !clientForm.idBackPhoto) {
      showToast('Requisito obligatorio: toma foto de la casa y de la cédula por ambos lados.');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/clients', {
        method: 'POST',
        body: JSON.stringify({
          ...clientForm,
          routeId: routes[0]?.id || null,
        }),
      });
      setShowNewClient(false);
      setClientForm({
        fullName: '',
        documentId: '',
        phone: '',
        address: '',
        latitude: null,
        longitude: null,
        housePhoto: '',
        idFrontPhoto: '',
        idBackPhoto: '',
      });
      showToast('Cliente registrado con sus 3 fotos obligatorias');
      loadCurrentTab();
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleOpenBox = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/cash-registers/open', {
        method: 'POST',
        body: JSON.stringify({ openingBalance: Number(baseAmount) }),
      });
      showToast('Caja del día abierta');
      loadCurrentTab();
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashBox) return;
    await apiRequest(`/cash-registers/${cashBox.id}/movements`, {
      method: 'POST',
      body: JSON.stringify({
        type: 'EXPENSE',
        amount: Number(expenseAmount),
        description: expenseDesc || 'Gasto operativo de ruta',
      }),
    });
    setShowExpense(false);
    setExpenseAmount('');
    setExpenseDesc('');
    showToast('Gasto registrado en tu caja');
    loadCurrentTab();
  };

  const handleCloseBox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashBox) return;
    await apiRequest(`/cash-registers/${cashBox.id}/close`, {
      method: 'POST',
      body: JSON.stringify({ declaredBalance: Number(declaredCash) }),
    });
    setShowCloseBox(false);
    showToast('Caja cerrada y enviada para aprobación');
    loadCurrentTab();
  };

  const openNewLoanModal = async (preselectedClientId = '') => {
    if (clients.length === 0) {
      try {
        const cList = await apiRequest<ClientItem[]>('/clients');
        setClients(cList);
      } catch {
        // ignore
      }
    }
    setSimResult(null);
    setLoanForm((prev) => ({
      ...prev,
      clientId: preselectedClientId || prev.clientId || clients[0]?.id || '',
      startDate: new Date().toISOString().slice(0, 10),
    }));
    setShowNewLoan(true);
  };

  const handleSimulateLoan = async () => {
    try {
      const res = await apiRequest<LoanSimResult>('/loans/simulate', {
        method: 'POST',
        body: JSON.stringify({
          principal: Number(loanForm.principal),
          interestRate: Number(loanForm.interestRate),
          interestType: loanForm.interestType,
          frequency: loanForm.frequency,
          termCount: Number(loanForm.termCount),
          startDate: loanForm.startDate,
          skipSundays: loanForm.skipSundays,
        }),
      });
      setSimResult(res);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleCreateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loanForm.clientId) {
      showToast('Selecciona un cliente para crear el préstamo.');
      return;
    }
    setBusy(true);
    try {
      const created = await apiRequest<{ code: string }>('/loans', {
        method: 'POST',
        body: JSON.stringify({
          clientId: loanForm.clientId,
          routeId: routes[0]?.id || null,
          principal: Number(loanForm.principal),
          interestRate: Number(loanForm.interestRate),
          interestType: loanForm.interestType,
          frequency: loanForm.frequency,
          termCount: Number(loanForm.termCount),
          lateFeeType: loanForm.lateFeeType,
          lateFeeValue: Number(loanForm.lateFeeValue),
          graceDays: Number(loanForm.graceDays),
          skipSundays: loanForm.skipSundays,
          startDate: loanForm.startDate,
          notes: loanForm.notes || undefined,
          deductFromCashRegister: loanForm.deductFromCashRegister,
        }),
      });
      setShowNewLoan(false);
      setSimResult(null);
      showToast(`Préstamo ${created.code} creado y desembolsado`);
      loadCurrentTab();
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const freqLabel: Record<string, string> = {
    DAILY: 'Diario',
    WEEKLY: 'Semanal',
    BIWEEKLY: 'Quincenal',
    MONTHLY: 'Mensual',
  };

  const openRoutePlanner = () => {
    if (!agenda || agenda.items.length === 0) {
      showToast('No hay clientes pendientes en tu ruta de hoy para enrutar.');
      return;
    }
    // Evitar clientes duplicados si un mismo cliente tiene 2 préstamos activos
    const seen = new Set<string>();
    const stops = agenda.items
      .filter((item) => {
        if (seen.has(item.client.id)) return false;
        seen.add(item.client.id);
        return true;
      })
      .map((item) => ({
        clientId: item.client.id,
        loanId: item.loanId,
        name: item.client.fullName,
        address: item.client.address,
        latitude: item.client.latitude,
        longitude: item.client.longitude,
        selected: true,
        overdueCount: item.overdueCount,
      }));
    setPlannedStops(stops);
    setOptimizedDistanceKm(null);
    setShowRoutePlanner(true);
  };

  const movePlannedStop = (idx: number, delta: -1 | 1) => {
    const next = [...plannedStops];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setPlannedStops(next);
  };

  const handleOptimizeRouteByGps = () => {
    captureGps((lat, lng) => {
      setCurrentOrigin({ lat, lng });
      const selected = plannedStops.filter((s) => s.selected);
      const unselected = plannedStops.filter((s) => !s.selected);
      const { ordered, totalDistanceKm } = optimizeStopsByProximity(
        selected.map((s) => ({ ...s, id: s.clientId, label: s.name })),
        lat,
        lng
      );
      setPlannedStops([...ordered, ...unselected]);
      setOptimizedDistanceKm(totalDistanceKm);
      showToast('Ruta ordenada automáticamente por cercanía GPS');
    });
  };

  const handleSavePlannedOrder = async () => {
    const routeId = routes[0]?.id;
    if (!routeId) {
      showToast('No hay una ruta principal asignada para guardar el orden.');
      return;
    }
    try {
      await apiRequest(`/routes/${routeId}/order`, {
        method: 'PUT',
        body: JSON.stringify({ clientIds: plannedStops.map((s) => s.clientId) }),
      });
      showToast('Orden de visitas guardado en tu ruta');
      loadCurrentTab();
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const selectedRouteLegs = buildGoogleMapsRouteUrls(
    plannedStops
      .filter((s) => s.selected)
      .map((s) => ({
        id: s.clientId,
        label: s.name,
        address: s.address,
        latitude: s.latitude,
        longitude: s.longitude,
      })),
    { origin: currentOrigin, travelMode }
  );

  const activeRouteTitle =
    routes.length > 0 ? routes.map((r) => r.name).join(' • ') : 'Ruta asignada';

  return (
    <div className="min-h-dvh bg-slate-100 flex flex-col max-w-lg mx-auto shadow-xl relative">
      {/* Top App Bar */}
      <header className="sticky top-0 z-20 bg-slate-950 text-white px-4 py-3 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src="/icons/icon-192.png" alt="DC" className="w-9 h-9 rounded-xl shrink-0" />
          <div className="min-w-0">
            <div className="font-bold text-sm leading-tight truncate">{user.name}</div>
            <div className="text-[11px] text-cyan-300 truncate">{activeRouteTitle}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={loadCurrentTab}
            className="p-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
            title="Actualizar"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={logout}
            className="p-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-red-600"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {toast && (
        <div className="mx-3 mt-2 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium text-center shadow">
          {toast}
        </div>
      )}

      {/* Main Scrollable Content */}
      <main className="flex-1 p-3.5 pb-24 space-y-3.5 overflow-y-auto">
        {/* TAB 1: RUTA HOY */}
        {tab === 'route' && (
          <>
            <div className="bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-2xl p-4 shadow-md">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Ruta del Día</span>
                <span>{agenda?.date || 'Hoy'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5 mt-3">
                <div className="bg-white/10 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-300">Meta Hoy</div>
                  <div className="text-base font-extrabold text-emerald-400">
                    {formatMoney(agenda?.totalExpectedToday || 0, sym)}
                  </div>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-300">Paradas</div>
                  <div className="text-base font-extrabold">{agenda?.totalStops || 0}</div>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-300">En Mora</div>
                  <div className="text-base font-extrabold text-red-400">
                    {agenda?.overdueStops || 0}
                  </div>
                </div>
              </div>
            </div>

            {/* Acciones rápidas del cobrador en campo */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setShowNewClient(true)}
                className="py-2.5 px-3 rounded-xl bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <UserPlus className="w-4 h-4" /> Nuevo Cliente
              </button>
              <button
                onClick={() => openNewLoanModal()}
                className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" /> Nuevo Préstamo
              </button>
            </div>

            {/* Botón Enrutador Google Maps */}
            {agenda && agenda.items.length > 0 && (
              <button
                onClick={openRoutePlanner}
                className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-600 hover:from-indigo-700 hover:to-emerald-700 text-white text-xs font-extrabold tracking-wide flex items-center justify-center gap-2 shadow-md"
              >
                <RouteIcon className="w-4 h-4" />
                Enrutar Clientes del Día en Google Maps ({agenda.totalStops})
              </button>
            )}

            {agenda && agenda.items.length === 0 && (
              <div className="bg-white rounded-2xl p-8 text-center text-slate-500 text-sm border border-slate-200">
                No tienes cobros asignados hoy en tu ruta.
              </div>
            )}

            {agenda?.items.map((item, idx) => (
              <div
                key={item.loanId}
                className={`bg-white rounded-2xl p-4 border shadow-sm space-y-3 ${
                  item.overdueCount > 0 ? 'border-red-200 bg-red-50/20' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    #{item.client.routeOrder || idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-slate-900 text-sm truncate">
                        {item.client.fullName}
                      </h3>
                      {item.overdueCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold shrink-0">
                          {item.overdueCount} atraso(s)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {item.client.address} • {item.loanCode}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div>
                    <div className="text-[10px] text-slate-500">Valor a Cobrar Hoy</div>
                    <div className="text-lg font-extrabold text-emerald-700">
                      {formatMoney(item.totalSuggestedToCollect, sym)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-500">Saldo Total</div>
                    <div className="text-sm font-bold text-slate-800">
                      {formatMoney(item.remainingAmount, sym)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${item.client.phone}`}
                    className="p-2.5 rounded-xl border border-slate-200 text-blue-600 hover:bg-slate-50"
                    title="Llamar"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() =>
                      openMaps(item.client.address, item.client.latitude, item.client.longitude)
                    }
                    className="p-2.5 rounded-xl border border-slate-200 text-blue-600 hover:bg-slate-50"
                    title="Cómo llegar"
                  >
                    <MapPin className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleSaveClientGps(item.client.id, item.client.fullName)}
                    className="p-2.5 rounded-xl border border-slate-200 text-indigo-600 hover:bg-slate-50"
                    title="Guardar mi ubicación GPS"
                  >
                    <LocateFixed className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setPayTarget({
                        loanId: item.loanId,
                        loanCode: item.loanCode,
                        installmentId: item.nextInstallmentId || undefined,
                        clientName: item.client.fullName,
                        clientPhone: item.client.phone,
                        remainingAmount: item.remainingAmount,
                        suggestedAmount: item.totalSuggestedToCollect || item.installmentAmount,
                      });
                      setPayAmount(String(item.totalSuggestedToCollect || item.installmentAmount));
                      setPayMethod('CASH');
                      setPayNotes('');
                    }}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <DollarSign className="w-4 h-4" /> Cobrar
                  </button>
                </div>
              </div>
            ))}
          </>
        )}

        {/* TAB 2: PRÉSTAMOS */}
        {tab === 'loans' && (
          <>
            <button
              onClick={() => openNewLoanModal()}
              className="w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md"
            >
              <Plus className="w-5 h-5" /> Otorgar Nuevo Préstamo
            </button>

            {loans.length === 0 && (
              <div className="bg-white rounded-2xl p-8 text-center text-slate-500 text-sm border border-slate-200">
                No hay préstamos registrados en tu ruta aún.
              </div>
            )}

            {loans.map((l) => (
              <div
                key={l.id}
                className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-sm text-slate-900">{l.code}</div>
                    <div className="text-xs font-semibold text-slate-700">{l.client.fullName}</div>
                    <div className="text-[11px] text-slate-500">
                      {interestTypeLabel(l.interestType)} {l.interestRate}% •{' '}
                      {freqLabel[l.frequency] || l.frequency} • {l.paidInstallments}/{l.termCount}{' '}
                      cuotas
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      l.status === 'OVERDUE'
                        ? 'bg-red-100 text-red-700'
                        : l.status === 'PAID'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {l.status === 'OVERDUE' ? 'EN MORA' : l.status === 'PAID' ? 'PAGADO' : 'ACTIVO'}
                  </span>
                </div>

                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${Math.min(100, (l.paidInstallments / l.termCount) * 100)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <div>
                    <span className="text-slate-500">Cuota: </span>
                    <strong className="text-slate-900">{formatMoney(l.installmentAmount, sym)}</strong>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500">Saldo: </span>
                    <strong className="text-slate-900">{formatMoney(l.remainingAmount, sym)}</strong>
                  </div>
                </div>

                {l.status !== 'PAID' && (
                  <button
                    onClick={() => {
                      setPayTarget({
                        loanId: l.id,
                        loanCode: l.code,
                        clientName: l.client.fullName,
                        clientPhone: l.client.phone,
                        remainingAmount: l.remainingAmount,
                        suggestedAmount: l.installmentAmount,
                      });
                      setPayAmount(String(l.installmentAmount));
                      setPayMethod('CASH');
                      setPayNotes('');
                    }}
                    className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <DollarSign className="w-4 h-4" /> Registrar Abono
                  </button>
                )}
              </div>
            ))}
          </>
        )}

        {/* TAB 3: MOROSOS */}
        {tab === 'overdue' && (
          <>
            <div className="bg-red-600 text-white rounded-2xl p-4 shadow-md">
              <div className="text-xs text-red-100">Total Vencido + Recargos de Mora</div>
              <div className="text-2xl font-extrabold mt-0.5">
                {formatMoney(overdue.totalLate, sym)}
              </div>
              <div className="text-[11px] text-red-100 mt-1">
                {overdue.items.length} cuota(s) con retraso en tu ruta
              </div>
            </div>

            {overdue.items.length === 0 && (
              <div className="bg-white rounded-2xl p-8 text-center text-slate-500 text-sm">
                ¡Excelente! No hay clientes atrasados en tu ruta.
              </div>
            )}

            {overdue.items.map((item) => (
              <div
                key={item.installmentId}
                className="bg-white rounded-2xl p-4 border border-red-200 shadow-sm space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{item.client.fullName}</div>
                    <div className="text-xs text-slate-500">
                      {item.loanCode} • Cuota #{item.installmentNumber} (Venció {item.dueDate})
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-bold shrink-0">
                    {item.daysLate} días
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                  <span>Cuota: {formatMoney(item.pendingQuota, sym)}</span>
                  <span className="text-red-600 font-semibold">
                    Mora: {formatMoney(item.pendingLateFee, sym)}
                  </span>
                  <span className="font-extrabold text-slate-900">
                    Total: {formatMoney(item.totalDue, sym)}
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <a
                    href={`tel:${item.client.phone}`}
                    className="p-2.5 rounded-xl border border-slate-200 text-blue-600"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() =>
                      openWhatsApp(
                        item.client.phone,
                        `Hola ${item.client.fullName}, le recordamos que su cuota #${item.installmentNumber} del préstamo *${item.loanCode}* venció el ${item.dueDate} (${item.daysLate} días de atraso). Total vencido + mora: *${formatMoney(item.totalDue, sym)}*.`
                      )
                    }
                    className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      openMaps(item.client.address, item.client.latitude, item.client.longitude)
                    }
                    className="p-2.5 rounded-xl border border-slate-200 text-blue-600"
                  >
                    <MapPin className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setPayTarget({
                        loanId: item.loanId,
                        loanCode: item.loanCode,
                        installmentId: item.installmentId,
                        clientName: item.client.fullName,
                        clientPhone: item.client.phone,
                        remainingAmount: item.totalDue,
                        suggestedAmount: item.totalDue,
                      });
                      setPayAmount(String(item.totalDue));
                      setPayMethod('CASH');
                      setPayNotes(`Pago cuota vencida #${item.installmentNumber}`);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                  >
                    Cobrar Vencido
                  </button>
                </div>
              </div>
            ))}
          </>
        )}

        {/* TAB 4: CLIENTES */}
        {tab === 'clients' && (
          <>
            <button
              onClick={() => setShowNewClient(true)}
              className="w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md"
            >
              <UserPlus className="w-5 h-5" /> Registrar Nuevo Cliente (con 3 fotos)
            </button>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadCurrentTab()}
                placeholder="Buscar cliente por nombre, cédula o teléfono..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-slate-200 text-sm"
              />
            </div>

            {clients.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{c.fullName}</div>
                    <div className="text-xs text-slate-500">
                      Doc: {c.documentId} • Tel: {c.phone}
                    </div>
                  </div>
                  <button
                    onClick={() => openNewLoanModal(c.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Préstamo
                  </button>
                </div>
                <div className="text-xs text-slate-500">{c.address}</div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg">
                    {c.route?.name || 'Sin ruta'}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleSaveClientGps(c.id, c.fullName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700"
                    >
                      <LocateFixed className="w-3.5 h-3.5 text-indigo-600" />
                      {c.latitude ? 'Actualizar GPS' : 'Guardar GPS'}
                    </button>
                    <button
                      onClick={() => openMaps(c.address, c.latitude, c.longitude)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-semibold"
                    >
                      <MapPin className="w-3.5 h-3.5" /> Ir
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </>
        )}

        {/* TAB 4: CAJA DIARIA */}
        {tab === 'cash' && (
          <>
            {!cashBox ? (
              <form
                onSubmit={handleOpenBox}
                className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4"
              >
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Abrir Caja del Día</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Registra tu base inicial de efectivo para controlar cobros, gastos y cuadre.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Base Inicial ({sym})
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={baseAmount}
                    onChange={(e) => setBaseAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-bold"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
                >
                  Iniciar Caja Hoy
                </button>
              </form>
            ) : (
              <>
                <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-md space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">Efectivo Esperado en Caja</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                      {cashBoxStatusLabel(cashBox.status)}
                    </span>
                  </div>
                  <div className="text-3xl font-extrabold">
                    {formatMoney(cashBox.expectedBalance, sym)}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                    <div className="bg-white/10 rounded-xl p-2.5">
                      <div className="text-slate-400">Base Inicial</div>
                      <div className="font-bold mt-0.5">
                        {formatMoney(cashBox.openingBalance, sym)}
                      </div>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2.5">
                      <div className="text-slate-400">Recaudado (+)</div>
                      <div className="font-bold text-emerald-400 mt-0.5">
                        {formatMoney(cashBox.totalCollected, sym)}
                      </div>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2.5">
                      <div className="text-slate-400">Préstamos (-)</div>
                      <div className="font-bold text-sky-300 mt-0.5">
                        {formatMoney(cashBox.totalDisbursed, sym)}
                      </div>
                    </div>
                    <div className="bg-white/10 rounded-xl p-2.5">
                      <div className="text-slate-400">Gastos (-)</div>
                      <div className="font-bold text-red-400 mt-0.5">
                        {formatMoney(cashBox.totalExpenses, sym)}
                      </div>
                    </div>
                  </div>
                </div>

                {cashBox.status === 'OPEN' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => setShowExpense(true)}
                      className="py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold"
                    >
                      + Registrar Gasto
                    </button>
                    <button
                      onClick={() => {
                        setDeclaredCash(String(cashBox.expectedBalance));
                        setShowCloseBox(true);
                      }}
                      className="py-3 rounded-xl bg-slate-900 text-white text-xs font-bold"
                    >
                      Cerrar y Cuadrar
                    </button>
                  </div>
                )}

                <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900">
                    Movimientos de Hoy ({cashBox.movements.length})
                  </div>
                  {cashBox.movements.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between text-xs py-2 border-b border-slate-100 last:border-0"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-bold text-blue-700 text-[10px]">
                          {cashMovementTypeLabel(m.type)}
                        </div>
                        <div className="text-slate-700 truncate">{m.description}</div>
                      </div>
                      <div className="font-bold text-slate-900 shrink-0">
                        {formatMoney(m.amount, sym)}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </main>

      {/* Native-Style Bottom Tab Bar (5 pestañas) */}
      <nav className="fixed bottom-0 inset-x-0 max-w-lg mx-auto z-20 bg-white border-t border-slate-200 grid grid-cols-5 py-1.5 shadow-lg">
        {[
          { id: 'route' as const, label: 'Ruta Hoy', icon: Navigation },
          { id: 'loans' as const, label: 'Préstamos', icon: Banknote },
          { id: 'overdue' as const, label: 'Morosos', icon: AlertTriangle },
          { id: 'clients' as const, label: 'Clientes', icon: Users },
          { id: 'cash' as const, label: 'Caja', icon: Wallet },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 py-1 text-[10px] font-bold transition-colors ${
                active ? 'text-blue-600' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modal Nuevo Préstamo en Campo */}
      {showNewLoan && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end justify-center">
          <form
            onSubmit={handleCreateLoan}
            className="bg-white rounded-t-3xl max-w-lg w-full p-5 space-y-3 shadow-2xl max-h-[92dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Crear Nuevo Préstamo</h3>
              <button type="button" onClick={() => setShowNewLoan(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Cliente *</label>
              <select
                required
                value={loanForm.clientId}
                onChange={(e) => setLoanForm({ ...loanForm, clientId: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Selecciona un cliente...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} — {c.documentId}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Capital ({sym}) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={loanForm.principal}
                  onChange={(e) => setLoanForm({ ...loanForm, principal: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Interés (%) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.1"
                  value={loanForm.interestRate}
                  onChange={(e) => setLoanForm({ ...loanForm, interestRate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tipo de Interés
                </label>
                <select
                  value={loanForm.interestType}
                  onChange={(e) =>
                    setLoanForm({
                      ...loanForm,
                      interestType: e.target.value as 'SIMPLE' | 'FRANCES',
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="SIMPLE">Simple (fijo)</option>
                  <option value="FRANCES">Francés (saldo)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Frecuencia
                </label>
                <select
                  value={loanForm.frequency}
                  onChange={(e) =>
                    setLoanForm({
                      ...loanForm,
                      frequency: e.target.value as 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY',
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="DAILY">Diario</option>
                  <option value="WEEKLY">Semanal</option>
                  <option value="BIWEEKLY">Quincenal</option>
                  <option value="MONTHLY">Mensual</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Número de Cuotas *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max="365"
                  value={loanForm.termCount}
                  onChange={(e) => setLoanForm({ ...loanForm, termCount: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Fecha Inicio
                </label>
                <input
                  type="date"
                  required
                  value={loanForm.startDate}
                  onChange={(e) => setLoanForm({ ...loanForm, startDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-slate-700">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={loanForm.skipSundays}
                  onChange={(e) => setLoanForm({ ...loanForm, skipSundays: e.target.checked })}
                />
                Omitir domingos en las cuotas
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={loanForm.deductFromCashRegister}
                  onChange={(e) =>
                    setLoanForm({ ...loanForm, deductFromCashRegister: e.target.checked })
                  }
                />
                Descontar desembolso de mi caja diaria abierta
              </label>
            </div>

            <button
              type="button"
              onClick={handleSimulateLoan}
              className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Calculator className="w-4 h-4" /> Simular Cuotas antes de Guardar
            </button>

            {simResult && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-[10px] text-blue-700">Interés</div>
                  <div className="font-extrabold text-xs text-blue-950">
                    {formatMoney(simResult.totalInterest, sym)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-blue-700">Total a Pagar</div>
                  <div className="font-extrabold text-xs text-blue-950">
                    {formatMoney(simResult.totalAmount, sym)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-blue-700">Cuota</div>
                  <div className="font-extrabold text-xs text-emerald-700">
                    {formatMoney(simResult.installmentAmount, sym)}
                  </div>
                </div>
              </div>
            )}

            <input
              placeholder="Nota / observación (opcional)"
              value={loanForm.notes}
              onChange={(e) => setLoanForm({ ...loanForm, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewLoan(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold disabled:opacity-60"
              >
                {busy ? 'Guardando...' : 'Desembolsar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Enrutador Google Maps */}
      {showRoutePlanner && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-end justify-center">
          <div className="bg-white rounded-t-3xl max-w-lg w-full p-5 space-y-3.5 shadow-2xl max-h-[92dvh] flex flex-col">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <RouteIcon className="w-5 h-5 text-blue-600" />
                  Enrutador del Día (Google Maps)
                </h3>
                <p className="text-xs text-slate-500">
                  Selecciona clientes, optimiza por GPS y abre el recorrido guiado en Google Maps
                </p>
              </div>
              <button type="button" onClick={() => setShowRoutePlanner(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {/* Selector de transporte + botón optimizar */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'two-wheeler' as const, label: '🏍️ Moto' },
                { id: 'driving' as const, label: '🚗 Carro' },
                { id: 'walking' as const, label: '🚶 A pie' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTravelMode(m.id)}
                  className={`py-2 rounded-xl border text-xs font-bold ${
                    travelMode === m.id
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'border-slate-200 text-slate-700 bg-slate-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleOptimizeRouteByGps}
                className="flex-1 py-2.5 px-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Compass className="w-4 h-4" /> Optimizar por Cercanía GPS
              </button>
              <button
                type="button"
                onClick={handleSavePlannedOrder}
                className="px-3 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold"
              >
                Guardar Orden
              </button>
            </div>

            {optimizedDistanceKm !== null && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold text-center">
                Orden optimizado desde tu ubicación actual • Recorrido estimado: ~
                {optimizedDistanceKm} km
              </div>
            )}

            {/* Lista de paradas seleccionables y reordenables */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 min-h-[140px]">
              {plannedStops.map((s, idx) => (
                <div
                  key={s.clientId}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border ${
                    s.selected ? 'border-blue-200 bg-blue-50/30' : 'border-slate-200 bg-slate-50 opacity-60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={s.selected}
                    onChange={() =>
                      setPlannedStops((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, selected: !item.selected } : item
                        )
                      )
                    }
                    className="w-4 h-4 accent-blue-600 shrink-0"
                  />
                  <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{s.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{s.address}</div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                      s.latitude && s.longitude
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {s.latitude && s.longitude ? 'GPS ✓' : 'Dir.'}
                  </span>
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => movePlannedStop(idx, -1)}
                      className="p-0.5 rounded border border-slate-200 bg-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === plannedStops.length - 1}
                      onClick={() => movePlannedStop(idx, 1)}
                      className="p-0.5 rounded border border-slate-200 bg-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Botones de lanzamiento a Google Maps (automáticamente divididos en tramos si >10 paradas) */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              {selectedRouteLegs.length === 0 ? (
                <div className="text-center text-xs text-amber-700 py-2">
                  Selecciona al menos 1 cliente para generar la ruta en Google Maps.
                </div>
              ) : (
                selectedRouteLegs.map((leg) => (
                  <a
                    key={leg.label}
                    href={leg.url}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm"
                  >
                    <MapPin className="w-4 h-4" /> {leg.label} en Google Maps
                  </a>
                ))
              )}
              <button
                type="button"
                onClick={() => setShowRoutePlanner(false)}
                className="w-full py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Cobro */}
      {payTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end justify-center">
          <form
            onSubmit={handleConfirmPayment}
            className="bg-white rounded-t-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Registrar Cobro</h3>
                <p className="text-xs text-slate-500">
                  {payTarget.clientName} ({payTarget.loanCode})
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
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-lg font-extrabold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['CASH', 'TRANSFER'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMethod(m)}
                  className={`py-2.5 rounded-xl border text-xs font-bold ${
                    payMethod === m
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {m === 'CASH' ? 'Efectivo' : 'Transferencia'}
                </button>
              ))}
            </div>

            <input
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="Observación (opcional)"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="flex-1 py-3 rounded-xl border border-slate-300 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold"
              >
                Confirmar Pago
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Comprobante WhatsApp */}
      {receipt && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <div>
              <h3 className="text-lg font-bold text-slate-900">¡Cobro Registrado!</h3>
              <p className="text-xs text-slate-500">Recibo {receipt.receiptNumber}</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-4 text-left text-xs space-y-1 border border-slate-200">
              <div>
                <strong>Cliente:</strong> {receipt.clientName}
              </div>
              <div>
                <strong>Préstamo:</strong> {receipt.loanCode}
              </div>
              <div className="text-lg font-extrabold text-emerald-700 py-1">
                Pagado: {formatMoney(receipt.amount, sym)}
              </div>
              <div>
                <strong>Saldo pendiente:</strong> {formatMoney(receipt.remainingAmount, sym)}
              </div>
            </div>
            <button
              onClick={() =>
                openWhatsApp(
                  receipt.clientPhone,
                  `🧾 *Comprobante de Pago — ${settings.companyName}*\nRecibo: ${receipt.receiptNumber}\nCliente: ${receipt.clientName}\nPréstamo: ${receipt.loanCode}\nValor pagado: ${formatMoney(receipt.amount, sym)}\nSaldo pendiente: ${formatMoney(receipt.remainingAmount, sym)}\nCobrador: ${user.name}\nFecha: ${receipt.dateText}\n¡Gracias por su pago!`
                )
              }
              className="w-full py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" /> Enviar por WhatsApp
            </button>
            <button
              onClick={() => setReceipt(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Listo
            </button>
          </div>
        </div>
      )}

      {/* Modal Nuevo Cliente con Fotos Obligatorias */}
      {showNewClient && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end justify-center">
          <form
            onSubmit={handleCreateClient}
            className="bg-white rounded-t-3xl max-w-lg w-full p-5 space-y-3 shadow-2xl max-h-[92dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Registrar Nuevo Cliente</h3>
              <button type="button" onClick={() => setShowNewClient(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <input
              required
              placeholder="Nombre completo *"
              value={clientForm.fullName}
              onChange={(e) => setClientForm({ ...clientForm, fullName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              required
              placeholder="Documento / Cédula *"
              value={clientForm.documentId}
              onChange={(e) => setClientForm({ ...clientForm, documentId: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              required
              placeholder="Teléfono *"
              value={clientForm.phone}
              onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              required
              placeholder="Dirección *"
              value={clientForm.address}
              onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="button"
              onClick={() =>
                captureGps((latitude, longitude) =>
                  setClientForm((prev) => ({ ...prev, latitude, longitude }))
                )
              }
              className="w-full py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <LocateFixed className="w-4 h-4" />
              {clientForm.latitude
                ? `GPS capturado (${clientForm.latitude}, ${clientForm.longitude})`
                : 'Capturar ubicación GPS actual'}
            </button>

            <div className="pt-2 border-t border-slate-200 space-y-2.5">
              <div className="text-[11px] font-bold uppercase text-slate-700">
                Requisitos obligatorios (3 fotos)
              </div>
              <PhotoCaptureField
                label="1. Foto de la casa / negocio"
                value={clientForm.housePhoto}
                onChange={(v) => setClientForm((prev) => ({ ...prev, housePhoto: v }))}
              />
              <PhotoCaptureField
                label="2. Cédula — Cara Frontal"
                value={clientForm.idFrontPhoto}
                onChange={(v) => setClientForm((prev) => ({ ...prev, idFrontPhoto: v }))}
              />
              <PhotoCaptureField
                label="3. Cédula — Cara Posterior"
                value={clientForm.idBackPhoto}
                onChange={(v) => setClientForm((prev) => ({ ...prev, idBackPhoto: v }))}
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewClient(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold disabled:opacity-60"
              >
                {busy ? 'Guardando...' : 'Guardar Cliente'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Gasto */}
      {showExpense && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end justify-center">
          <form
            onSubmit={handleAddExpense}
            className="bg-white rounded-t-3xl max-w-lg w-full p-6 space-y-3 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-slate-900">Registrar Gasto de Ruta</h3>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              placeholder={`Monto (${sym})`}
              value={expenseAmount}
              onChange={(e) => setExpenseAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              required
              placeholder="Concepto (ej. Gasolina, almuerzo)"
              value={expenseDesc}
              onChange={(e) => setExpenseDesc(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowExpense(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-bold"
              >
                Guardar Gasto
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Cierre de Caja */}
      {showCloseBox && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end justify-center">
          <form
            onSubmit={handleCloseBox}
            className="bg-white rounded-t-3xl max-w-lg w-full p-6 space-y-3 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-slate-900">Cerrar y Cuadrar Caja</h3>
            <p className="text-xs text-slate-600">
              Efectivo esperado según sistema:{' '}
              <strong>{formatMoney(cashBox?.expectedBalance || 0, sym)}</strong>
            </p>
            <input
              type="number"
              required
              min="0"
              step="0.01"
              placeholder="Efectivo físico contado"
              value={declaredCash}
              onChange={(e) => setDeclaredCash(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-bold"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCloseBox(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-300 text-sm"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold"
              >
                Confirmar Cierre
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
