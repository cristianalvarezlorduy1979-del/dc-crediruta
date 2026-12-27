import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest, formatMoney } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';
import { openMapsNavigation, openWhatsAppMessage } from '../utils/actions';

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

export const OverdueScreen: React.FC = () => {
  const { currencySymbol } = useAuth();
  const [items, setItems] = useState<OverdueItem[]>([]);
  const [totalLate, setTotalLate] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await apiRequest<{
        items: OverdueItem[];
        totalOverdueQuota: number;
        totalLateFees: number;
      }>('/loans/overdue');
      setItems(res.items);
      setTotalLate(res.totalOverdueQuota + res.totalLateFees);
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sendReminder = (item: OverdueItem) => {
    const msg =
      `Hola ${item.client.fullName}, le recordamos que la cuota #${item.installmentNumber} de su préstamo *${item.loanCode}* venció el ${item.dueDate} (${item.daysLate} días de atraso).\n` +
      `Total vencido + mora: *${formatMoney(item.totalDue, currencySymbol)}*.\n` +
      `Por favor confírmenos horario para pasar a cobrar.`;
    openWhatsAppMessage(item.client.phone, msg);
  };

  const handlePayFull = (item: OverdueItem) => {
    Alert.alert(
      'Cobrar cuota vencida',
      `¿Registrar pago en efectivo de ${formatMoney(item.totalDue, currencySymbol)} para ${item.client.fullName}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar Cobro',
          onPress: async () => {
            await apiRequest('/payments', {
              method: 'POST',
              body: JSON.stringify({
                loanId: item.loanId,
                installmentId: item.installmentId,
                amount: item.totalDue,
                paymentMethod: 'CASH',
              }),
            });
            loadData();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.summaryBar}>
        <Text style={styles.summaryTitle}>Total vencido + recargos de mora</Text>
        <Text style={styles.summaryValue}>{formatMoney(totalLate, currencySymbol)}</Text>
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.installmentId}
        contentContainerStyle={{ padding: 14 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} />}
        ListEmptyComponent={
          <Text style={styles.empty}>Sin clientes en mora en tu ruta. ¡Buen trabajo!</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.name}>{item.client.fullName}</Text>
              <View style={styles.daysBadge}>
                <Text style={styles.daysText}>{item.daysLate} días atraso</Text>
              </View>
            </View>
            <Text style={styles.meta}>
              {item.loanCode} • Cuota #{item.installmentNumber} (Venció {item.dueDate})
            </Text>
            <Text style={styles.meta}>{item.client.address}</Text>

            <View style={styles.amounts}>
              <Text style={styles.detail}>
                Cuota: {formatMoney(item.pendingQuota, currencySymbol)}
              </Text>
              <Text style={[styles.detail, { color: COLORS.danger }]}>
                Mora: {formatMoney(item.pendingLateFee, currencySymbol)}
              </Text>
              <Text style={styles.total}>
                Total: {formatMoney(item.totalDue, currencySymbol)}
              </Text>
            </View>

            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={() => Linking.openURL(`tel:${item.client.phone}`)}
              >
                <Ionicons name="call" size={16} color={COLORS.primary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.waBtn} onPress={() => sendReminder(item)}>
                <Ionicons name="logo-whatsapp" size={16} color="#16a34a" />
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
                <Ionicons name="navigate" size={16} color={COLORS.primary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.payBtn} onPress={() => handlePayFull(item)}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Cobrar Vencido</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  summaryBar: { backgroundColor: COLORS.danger, padding: 16 },
  summaryTitle: { color: '#fee2e2', fontSize: 12, fontWeight: '600' },
  summaryValue: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 2 },
  empty: { textAlign: 'center', color: COLORS.muted, marginTop: 40 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  daysBadge: { backgroundColor: COLORS.dangerBg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  daysText: { color: COLORS.danger, fontSize: 11, fontWeight: '700' },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  amounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  detail: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  total: { fontSize: 13, fontWeight: '800', color: COLORS.text },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  iconBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    backgroundColor: '#f0fdf4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtn: {
    flex: 1,
    backgroundColor: COLORS.danger,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
