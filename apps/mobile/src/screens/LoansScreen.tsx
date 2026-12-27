import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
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

interface LoanItem {
  id: string;
  code: string;
  principal: number;
  interestRate: number;
  interestType: string;
  frequency: string;
  termCount: number;
  remainingAmount: number;
  installmentAmount: number;
  status: string;
  paidInstallments: number;
  client: { id: string; fullName: string };
}

export const LoansScreen: React.FC = () => {
  const { currencySymbol } = useAuth();
  const [loans, setLoans] = useState<LoanItem[]>([]);
  const [clients, setClients] = useState<{ id: string; fullName: string }[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const [clientId, setClientId] = useState('');
  const [principal, setPrincipal] = useState('500');
  const [interestRate, setInterestRate] = useState('20');
  const [termCount, setTermCount] = useState('20');
  const [frequency, setFrequency] = useState<'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY'>('DAILY');
  const [interestType, setInterestType] = useState<'SIMPLE' | 'FRANCES'>('SIMPLE');

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [l, c] = await Promise.all([
        apiRequest<LoanItem[]>('/loans'),
        apiRequest<{ id: string; fullName: string }[]>('/clients'),
      ]);
      setLoans(l);
      setClients(c);
      if (c.length > 0 && !clientId) setClientId(c[0].id);
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, [clientId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateLoan = async () => {
    if (!clientId) {
      Alert.alert('Falta cliente', 'Selecciona un cliente primero');
      return;
    }
    try {
      await apiRequest('/loans', {
        method: 'POST',
        body: JSON.stringify({
          clientId,
          principal: Number(principal),
          interestRate: Number(interestRate),
          interestType,
          frequency,
          termCount: Number(termCount),
          lateFeeType: 'PERCENT_DAILY',
          lateFeeValue: 1,
          graceDays: 1,
          skipSundays: true,
          startDate: new Date().toISOString().slice(0, 10),
        }),
      });
      setShowCreate(false);
      Alert.alert('Préstamo creado', 'El préstamo fue desembolsado y agregado a la ruta.');
      loadAll();
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.addBanner} onPress={() => setShowCreate(true)}>
        <Ionicons name="add-circle" size={20} color="#fff" />
        <Text style={styles.addBannerText}>Otorgar Nuevo Préstamo</Text>
      </TouchableOpacity>

      <FlatList
        data={loans}
        keyExtractor={(l) => l.id}
        contentContainerStyle={{ padding: 14 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadAll} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.code}>{item.code}</Text>
              <Text
                style={[
                  styles.badge,
                  item.status === 'OVERDUE'
                    ? { backgroundColor: COLORS.dangerBg, color: COLORS.danger }
                    : item.status === 'PAID'
                    ? { backgroundColor: COLORS.successBg, color: COLORS.success }
                    : { backgroundColor: '#dbeafe', color: COLORS.primary },
                ]}
              >
                {item.status}
              </Text>
            </View>
            <Text style={styles.client}>{item.client.fullName}</Text>
            <Text style={styles.meta}>
              {item.interestType} {item.interestRate}% • {item.frequency} • {item.paidInstallments}/
              {item.termCount} cuotas
            </Text>
            <View style={styles.footer}>
              <Text style={styles.small}>
                Cuota: {formatMoney(item.installmentAmount, currencySymbol)}
              </Text>
              <Text style={styles.balance}>
                Saldo: {formatMoney(item.remainingAmount, currencySymbol)}
              </Text>
            </View>
          </View>
        )}
      />

      <Modal visible={showCreate} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalCard}>
            <Text style={styles.modalTitle}>Nuevo Préstamo en Campo</Text>

            <Text style={styles.label}>Seleccionar Cliente</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              {clients.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => setClientId(c.id)}
                  style={[styles.chip, clientId === c.id && styles.chipActive]}
                >
                  <Text style={{ color: clientId === c.id ? '#fff' : COLORS.text, fontSize: 12 }}>
                    {c.fullName}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Capital ({currencySymbol})</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={principal}
              onChangeText={setPrincipal}
            />

            <Text style={styles.label}>Tasa de Interés (%)</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              value={interestRate}
              onChangeText={setInterestRate}
            />

            <Text style={styles.label}>Número de Cuotas</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              value={termCount}
              onChangeText={setTermCount}
            />

            <Text style={styles.label}>Tipo de Interés</Text>
            <View style={styles.rowGap}>
              {(['SIMPLE', 'FRANCES'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => setInterestType(t)}
                  style={[styles.chip, interestType === t && styles.chipActive]}
                >
                  <Text style={{ color: interestType === t ? '#fff' : COLORS.text }}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Frecuencia</Text>
            <View style={styles.rowGap}>
              {(['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY'] as const).map((f) => (
                <TouchableOpacity
                  key={f}
                  onPress={() => setFrequency(f)}
                  style={[styles.chip, frequency === f && styles.chipActive]}
                >
                  <Text style={{ color: frequency === f ? '#fff' : COLORS.text, fontSize: 11 }}>
                    {f}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowCreate(false)}>
                <Text style={{ fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleCreateLoan}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Desembolsar</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  addBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    margin: 14,
    marginBottom: 4,
    paddingVertical: 12,
    borderRadius: 12,
  },
  addBannerText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontWeight: '800', fontSize: 14, color: COLORS.text },
  badge: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  client: { fontSize: 15, fontWeight: '600', color: COLORS.text, marginTop: 4 },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  small: { fontSize: 12, color: COLORS.muted },
  balance: { fontSize: 14, fontWeight: '800', color: COLORS.primaryDark },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.muted, marginTop: 10, marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    backgroundColor: '#f8fafc',
  },
  rowGap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 6,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
});
