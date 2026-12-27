import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../api/client';
import { COLORS } from '../theme/colors';

interface ClientItem {
  id: string;
  fullName: string;
  documentId: string;
  phone: string;
  address: string;
  route: { id: string; name: string } | null;
}

export const ClientsScreen: React.FC = () => {
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [routes, setRoutes] = useState<{ id: string; name: string }[]>([]);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    documentId: '',
    phone: '',
    address: '',
  });

  const loadClients = useCallback(async () => {
    setRefreshing(true);
    try {
      const qs = search ? `?search=${encodeURIComponent(search)}` : '';
      const [c, r] = await Promise.all([
        apiRequest<ClientItem[]>(`/clients${qs}`),
        apiRequest<{ id: string; name: string }[]>('/routes'),
      ]);
      setClients(c);
      setRoutes(r);
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const handleCreate = async () => {
    try {
      await apiRequest('/clients', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          routeId: routes[0]?.id || null,
        }),
      });
      setShowModal(false);
      setForm({ fullName: '', documentId: '', phone: '', address: '' });
      loadClients();
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar cliente..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={loadClients}
        />
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowModal(true)}>
          <Ionicons name="person-add" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={clients}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: 14 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadClients} />}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.fullName}</Text>
            <Text style={styles.meta}>
              Doc: {item.documentId} • Tel: {item.phone}
            </Text>
            <Text style={styles.meta}>{item.address}</Text>
            {item.route && <Text style={styles.routeTag}>{item.route.name}</Text>}
          </View>
        )}
      />

      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Registrar Cliente</Text>
            <TextInput
              style={styles.input}
              placeholder="Nombre completo"
              value={form.fullName}
              onChangeText={(v) => setForm({ ...form, fullName: v })}
            />
            <TextInput
              style={styles.input}
              placeholder="Documento / Cédula"
              value={form.documentId}
              onChangeText={(v) => setForm({ ...form, documentId: v })}
            />
            <TextInput
              style={styles.input}
              placeholder="Teléfono"
              keyboardType="phone-pad"
              value={form.phone}
              onChangeText={(v) => setForm({ ...form, phone: v })}
            />
            <TextInput
              style={styles.input}
              placeholder="Dirección"
              value={form.address}
              onChangeText={(v) => setForm({ ...form, address: v })}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowModal(false)}>
                <Text>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleCreate}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Guardar</Text>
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
  topRow: { flexDirection: 'row', gap: 10, padding: 14, paddingBottom: 4 },
  searchInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  addBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  routeTag: {
    alignSelf: 'flex-start',
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 10 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 11,
    backgroundColor: '#f8fafc',
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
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
