import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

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

export const CashBoxScreen: React.FC = () => {
  const { currencySymbol } = useAuth();
  const [box, setBox] = useState<CashBox | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [baseAmount, setBaseAmount] = useState('1000');
  const [expenseModal, setExpenseModal] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');

  const [closeModal, setCloseModal] = useState(false);
  const [declared, setDeclared] = useState('');

  const loadBox = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await apiRequest<{ cashRegister: CashBox | null }>('/cash-registers/today');
      setBox(res.cashRegister);
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBox();
  }, [loadBox]);

  const handleOpenBox = async () => {
    try {
      await apiRequest('/cash-registers/open', {
        method: 'POST',
        body: JSON.stringify({ openingBalance: Number(baseAmount) }),
      });
      loadBox();
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  };

  const handleAddExpense = async () => {
    if (!box) return;
    try {
      await apiRequest(`/cash-registers/${box.id}/movements`, {
        method: 'POST',
        body: JSON.stringify({
          type: 'EXPENSE',
          amount: Number(expenseAmount),
          description: expenseDesc || 'Gasto operativo de ruta',
        }),
      });
      setExpenseModal(false);
      setExpenseAmount('');
      setExpenseDesc('');
      loadBox();
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  };

  const handleCloseBox = async () => {
    if (!box) return;
    try {
      await apiRequest(`/cash-registers/${box.id}/close`, {
        method: 'POST',
        body: JSON.stringify({ declaredBalance: Number(declared) }),
      });
      setCloseModal(false);
      Alert.alert('Caja cerrada', 'Tu cuadre diario fue enviado al administrador.');
      loadBox();
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadBox} />}
    >
      {!box ? (
        <View style={styles.card}>
          <Text style={styles.title}>Abrir Caja del Día</Text>
          <Text style={styles.subtitle}>
            Registra tu base inicial de efectivo para comenzar el control diario de cobros y gastos.
          </Text>
          <Text style={styles.label}>Base inicial ({currencySymbol})</Text>
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            value={baseAmount}
            onChangeText={setBaseAmount}
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={handleOpenBox}>
            <Text style={styles.primaryBtnText}>Iniciar Caja Hoy</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.heroCard}>
            <Text style={styles.heroLabel}>Efectivo Esperado en Caja ({box.status})</Text>
            <Text style={styles.heroValue}>
              {formatMoney(box.expectedBalance, currencySymbol)}
            </Text>
            <View style={styles.grid}>
              <View style={styles.gridItem}>
                <Text style={styles.gridLabel}>Base Inicial</Text>
                <Text style={styles.gridVal}>
                  {formatMoney(box.openingBalance, currencySymbol)}
                </Text>
              </View>
              <View style={styles.gridItem}>
                <Text style={styles.gridLabel}>Recaudado (+)</Text>
                <Text style={[styles.gridVal, { color: '#6ee7b7' }]}>
                  {formatMoney(box.totalCollected, currencySymbol)}
                </Text>
              </View>
              <View style={styles.gridItem}>
                <Text style={styles.gridLabel}>Préstamos (-)</Text>
                <Text style={[styles.gridVal, { color: '#93c5fd' }]}>
                  {formatMoney(box.totalDisbursed, currencySymbol)}
                </Text>
              </View>
              <View style={styles.gridItem}>
                <Text style={styles.gridLabel}>Gastos (-)</Text>
                <Text style={[styles.gridVal, { color: '#fca5a5' }]}>
                  {formatMoney(box.totalExpenses, currencySymbol)}
                </Text>
              </View>
            </View>
          </View>

          {box.status === 'OPEN' && (
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.expenseBtn}
                onPress={() => setExpenseModal(true)}
              >
                <Text style={{ color: COLORS.danger, fontWeight: '700' }}>+ Registrar Gasto</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => {
                  setDeclared(String(box.expectedBalance));
                  setCloseModal(true);
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '700' }}>Cerrar y Cuadrar</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={[styles.card, { marginTop: 14 }]}>
            <Text style={styles.sectionTitle}>Movimientos de Hoy ({box.movements.length})</Text>
            {box.movements.map((m) => (
              <View key={m.id} style={styles.movRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.movType}>{m.type}</Text>
                  <Text style={styles.movDesc}>{m.description}</Text>
                </View>
                <Text style={styles.movAmt}>{formatMoney(m.amount, currencySymbol)}</Text>
              </View>
            ))}
          </View>
        </>
      )}

      {/* Modal Gasto */}
      <Modal visible={expenseModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>Registrar Gasto de Ruta</Text>
            <TextInput
              style={styles.input}
              placeholder="Monto"
              keyboardType="decimal-pad"
              value={expenseAmount}
              onChangeText={setExpenseAmount}
            />
            <TextInput
              style={styles.input}
              placeholder="Concepto (ej. Gasolina, almuerzo)"
              value={expenseDesc}
              onChangeText={setExpenseDesc}
            />
            <View style={styles.actionsRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setExpenseModal(false)}>
                <Text>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.closeBtn} onPress={handleAddExpense}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Guardar Gasto</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Cierre */}
      <Modal visible={closeModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>Cierre y Cuadre de Caja</Text>
            <Text style={styles.subtitle}>
              Esperado: {formatMoney(box?.expectedBalance || 0, currencySymbol)}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Efectivo contado"
              keyboardType="decimal-pad"
              value={declared}
              onChangeText={setDeclared}
            />
            <View style={styles.actionsRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setCloseModal(false)}>
                <Text>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.closeBtn} onPress={handleCloseBox}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Confirmar Cierre</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.muted, marginTop: 4, marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.muted, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#f8fafc',
    marginBottom: 12,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fff', fontWeight: '700' },
  heroCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 18,
    padding: 18,
  },
  heroLabel: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  heroValue: { color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, gap: 10 },
  gridItem: { width: '47%', backgroundColor: '#1e293b', borderRadius: 10, padding: 10 },
  gridLabel: { color: '#94a3b8', fontSize: 11 },
  gridVal: { color: '#fff', fontSize: 15, fontWeight: '700', marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  expenseBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: COLORS.dangerBg,
    alignItems: 'center',
  },
  closeBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginBottom: 10 },
  movRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  movType: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  movDesc: { fontSize: 13, color: COLORS.text },
  movAmt: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
});
