import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';
import { openMapsNavigation, openWhatsAppMessage, shareTextReceipt } from '../utils/actions';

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

export const RouteTodayScreen: React.FC = () => {
  const { user, currencySymbol, logout } = useAuth();
  const [agenda, setAgenda] = useState<AgendaResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [payTarget, setPayTarget] = useState<AgendaItem | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'CASH' | 'TRANSFER'>('CASH');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptPreview | null>(null);

  const loadAgenda = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await apiRequest<AgendaResponse>('/routes/today-agenda');
      setAgenda(data);
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAgenda();
  }, [loadAgenda]);

  const openPayModal = (item: AgendaItem) => {
    setPayTarget(item);
    setAmount(String(item.totalSuggestedToCollect || item.installmentAmount));
    setMethod('CASH');
    setNotes('');
  };

  const buildReceiptText = (r: ReceiptPreview) =>
    `🧾 *Comprobante de Pago — CrediRuta*\n` +
    `Recibo: ${r.receiptNumber}\n` +
    `Cliente: ${r.clientName}\n` +
    `Préstamo: ${r.loanCode}\n` +
    `Valor pagado: ${formatMoney(r.amount, currencySymbol)} (${r.method === 'CASH' ? 'Efectivo' : 'Transferencia'})\n` +
    `Saldo pendiente: ${formatMoney(r.remainingAmount, currencySymbol)}\n` +
    `Cobrador: ${user?.name || ''}\n` +
    `Fecha: ${r.dateText}\n` +
    `¡Gracias por su pago!`;

  const handleConfirmPayment = async () => {
    if (!payTarget) return;
    const numeric = Number(amount);
    if (!numeric || numeric <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un valor mayor a 0');
      return;
    }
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
          amount: numeric,
          paymentMethod: method,
          notes,
        }),
      });
      const currentTarget = payTarget;
      setPayTarget(null);
      setReceipt({
        receiptNumber: res.receiptNumber,
        clientName: currentTarget.client.fullName,
        clientPhone: currentTarget.client.phone,
        loanCode: currentTarget.loanCode,
        amount: res.amount,
        method,
        remainingAmount:
          res.loan?.remainingAmount ?? Math.max(0, currentTarget.remainingAmount - res.amount),
        dateText: new Date(res.paidAt || Date.now()).toLocaleString(),
      });
      loadAgenda();
    } catch (err) {
      Alert.alert('Error al cobrar', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Summary Header */}
      <View style={styles.banner}>
        <View style={styles.bannerTop}>
          <View>
            <Text style={styles.greeting}>Hola, {user?.name}</Text>
            <Text style={styles.dateText}>Agenda de Cobro • {agenda?.date || 'Hoy'}</Text>
          </View>
          <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Meta Hoy</Text>
            <Text style={styles.kpiValue}>
              {formatMoney(agenda?.totalExpectedToday || 0, currencySymbol)}
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Paradas</Text>
            <Text style={styles.kpiValue}>{agenda?.totalStops || 0}</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>En Mora</Text>
            <Text style={[styles.kpiValue, { color: '#fca5a5' }]}>
              {agenda?.overdueStops || 0}
            </Text>
          </View>
        </View>
      </View>

      <FlatList
        data={agenda?.items || []}
        keyExtractor={(item) => item.loanId}
        contentContainerStyle={{ padding: 14, paddingBottom: 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadAgenda} />}
        ListEmptyComponent={
          <Text style={styles.empty}>No tienes cobros activos pendientes en tu ruta.</Text>
        }
        renderItem={({ item, index }) => (
          <View style={[styles.card, item.overdueCount > 0 && styles.overdueCard]}>
            <View style={styles.cardHeader}>
              <View style={styles.orderBadge}>
                <Text style={styles.orderText}>#{item.client.routeOrder || index + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.clientName}>{item.client.fullName}</Text>
                <Text style={styles.address}>
                  {item.client.address} • {item.loanCode}
                </Text>
              </View>
              {item.overdueCount > 0 && (
                <View style={styles.moraBadge}>
                  <Text style={styles.moraBadgeText}>{item.overdueCount} atraso(s)</Text>
                </View>
              )}
            </View>

            <View style={styles.amountsRow}>
              <View>
                <Text style={styles.smallLabel}>Sugerido Hoy</Text>
                <Text style={styles.suggestedAmount}>
                  {formatMoney(item.totalSuggestedToCollect, currencySymbol)}
                </Text>
              </View>
              <View>
                <Text style={styles.smallLabel}>Saldo Total</Text>
                <Text style={styles.balanceAmount}>
                  {formatMoney(item.remainingAmount, currencySymbol)}
                </Text>
              </View>
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={() => Linking.openURL(`tel:${item.client.phone}`)}
              >
                <Ionicons name="call-outline" size={16} color={COLORS.primary} />
                <Text style={styles.iconBtnText}>Llamar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={() =>
                  openMapsNavigation(
                    item.client.address,
                    item.client.latitude,
                    item.client.longitude
                  )
                }
              >
                <Ionicons name="navigate-outline" size={16} color={COLORS.primary} />
                <Text style={styles.iconBtnText}>
                  {item.client.latitude ? 'GPS' : 'Mapa'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.payBtn} onPress={() => openPayModal(item)}>
                <Ionicons name="cash-outline" size={16} color="#fff" />
                <Text style={styles.payBtnText}>Cobrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      {/* Payment Modal */}
      <Modal visible={Boolean(payTarget)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Registrar Cobro</Text>
            <Text style={styles.modalSubtitle}>
              {payTarget?.client.fullName} ({payTarget?.loanCode})
            </Text>

            <Text style={styles.label}>Monto recibido ({currencySymbol})</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
            />

            <Text style={styles.label}>Método de pago</Text>
            <View style={styles.methodRow}>
              {(['CASH', 'TRANSFER'] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setMethod(m)}
                  style={[styles.methodChip, method === m && styles.methodChipActive]}
                >
                  <Text style={[styles.methodText, method === m && { color: '#fff' }]}>
                    {m === 'CASH' ? 'Efectivo' : 'Transferencia'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Observación (opcional)</Text>
            <TextInput
              style={styles.input}
              value={notes}
              onChangeText={setNotes}
              placeholder="Ej. Abono parcial, paga resto mañana"
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setPayTarget(null)}>
                <Text style={{ color: COLORS.text, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, submitting && { opacity: 0.6 }]}
                disabled={submitting}
                onPress={handleConfirmPayment}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>
                  {submitting ? 'Guardando...' : 'Confirmar Pago'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Receipt / WhatsApp Share Modal */}
      <Modal visible={Boolean(receipt)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.receiptHeader}>
              <Ionicons name="checkmark-circle" size={40} color={COLORS.success} />
              <Text style={styles.modalTitle}>¡Cobro Registrado!</Text>
              <Text style={styles.modalSubtitle}>Recibo {receipt?.receiptNumber}</Text>
            </View>

            {receipt && (
              <View style={styles.receiptBox}>
                <Text style={styles.receiptLine}>Cliente: {receipt.clientName}</Text>
                <Text style={styles.receiptLine}>Préstamo: {receipt.loanCode}</Text>
                <Text style={styles.receiptAmount}>
                  Pagado: {formatMoney(receipt.amount, currencySymbol)}
                </Text>
                <Text style={styles.receiptLine}>
                  Saldo restante: {formatMoney(receipt.remainingAmount, currencySymbol)}
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={styles.waBtn}
              onPress={() => receipt && openWhatsAppMessage(receipt.clientPhone, buildReceiptText(receipt))}
            >
              <Ionicons name="logo-whatsapp" size={18} color="#fff" />
              <Text style={{ color: '#fff', fontWeight: '700' }}>Enviar Comprobante por WhatsApp</Text>
            </TouchableOpacity>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => receipt && shareTextReceipt(buildReceiptText(receipt))}
              >
                <Text style={{ color: COLORS.primary, fontWeight: '600' }}>Compartir otro</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.doneBtn} onPress={() => setReceipt(null)}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Listo</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  banner: {
    backgroundColor: COLORS.primaryDark,
    paddingTop: 14,
    paddingBottom: 18,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  bannerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { color: '#fff', fontSize: 18, fontWeight: '800' },
  dateText: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  logoutBtn: { padding: 8, backgroundColor: '#1e293b', borderRadius: 10 },
  kpiRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  kpiBox: { flex: 1, backgroundColor: '#1e293b', borderRadius: 12, padding: 10 },
  kpiLabel: { color: '#94a3b8', fontSize: 11 },
  kpiValue: { color: '#fff', fontSize: 16, fontWeight: '800', marginTop: 2 },
  empty: { textAlign: 'center', color: COLORS.muted, marginTop: 40 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  overdueCard: { borderColor: '#fecaca', backgroundColor: '#fffbfb' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  orderBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  clientName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  address: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  moraBadge: { backgroundColor: COLORS.dangerBg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  moraBadgeText: { color: COLORS.danger, fontSize: 11, fontWeight: '700' },
  amountsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  smallLabel: { fontSize: 11, color: COLORS.muted },
  suggestedAmount: { fontSize: 17, fontWeight: '800', color: COLORS.success },
  balanceAmount: { fontSize: 15, fontWeight: '700', color: COLORS.text, textAlign: 'right' },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  iconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconBtnText: { color: COLORS.primary, fontWeight: '600', fontSize: 12 },
  payBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.success,
    paddingVertical: 10,
    borderRadius: 10,
  },
  payBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  modalSubtitle: { fontSize: 13, color: COLORS.muted, marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.muted, marginTop: 10, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    backgroundColor: '#f8fafc',
  },
  methodRow: { flexDirection: 'row', gap: 10 },
  methodChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  methodChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  methodText: { fontWeight: '600', color: COLORS.text },
  modalButtons: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: COLORS.success,
    alignItems: 'center',
  },
  receiptHeader: { alignItems: 'center', marginBottom: 10 },
  receiptBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
    marginBottom: 14,
  },
  receiptLine: { fontSize: 13, color: COLORS.text },
  receiptAmount: { fontSize: 18, fontWeight: '800', color: COLORS.success, marginVertical: 4 },
  waBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#16a34a',
    paddingVertical: 13,
    borderRadius: 12,
  },
  doneBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
  },
});
