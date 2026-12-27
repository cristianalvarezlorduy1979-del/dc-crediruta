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
import { captureCurrentGps, openMapsNavigation } from '../utils/actions';

interface ClientItem {
  id: string;
  fullName: string;
  documentId: string;
  phone: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  route: { id: string; name: string } | null;
}

export const ClientsScreen: React.FC = () => {
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [routes, setRoutes] = useState<{ id: string; name: string }[]>([]);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    documentId: '',
    phone: '',
    address: '',
    latitude: null as number | null,
    longitude: null as number | null,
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

  const handleCaptureGpsForForm = async () => {
    setGpsLoading(true);
    try {
      const coords = await captureCurrentGps();
      if (coords) {
        setForm((prev) => ({ ...prev, latitude: coords.latitude, longitude: coords.longitude }));
        Alert.alert('GPS capturado', `Lat: ${coords.latitude}, Lng: ${coords.longitude}`);
      }
    } finally {
      setGpsLoading(false);
    }
  };

  const handleUpdateClientGps = async (client: ClientItem) => {
    const coords = await captureCurrentGps();
    if (!coords) return;
    try {
      await apiRequest(`/clients/${client.id}`, {
        method: 'PATCH',
        body: JSON.stringify(coords),
      });
      Alert.alert('Ubicación guardada', `GPS actualizado para ${client.fullName}`);
      loadClients();
    } catch (err) {
      Alert.alert('Error', (err as Error).message);
    }
  };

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
      setForm({
        fullName: '',
        documentId: '',
        phone: '',
        address: '',
        latitude: null,
        longitude: null,
      });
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
            <View style={styles.footerRow}>
              {item.route ? <Text style={styles.routeTag}>{item.route.name}</Text> : <View />}
              <View style={styles.gpsActions}>
                <TouchableOpacity
                  style={styles.gpsPill}
                  onPress={() => handleUpdateClientGps(item)}
                >
                  <Ionicons name="locate" size={14} color={COLORS.primary} />
                  <Text style={styles.gpsPillText}>
                    {item.latitude ? 'Actualizar GPS' : 'Guardar GPS'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.mapPill}
                  onPress={() => openMapsNavigation(item.address, item.latitude, item.longitude)}
                >
                  <Ionicons name="map-outline" size={14} color="#fff" />
                  <Text style={styles.mapPillText}>Ir</Text>
                </TouchableOpacity>
              </View>
            </View>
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
            <TouchableOpacity
              style={styles.gpsBtn}
              disabled={gpsLoading}
              onPress={handleCaptureGpsForForm}
            >
              <Ionicons name="location" size={16} color={COLORS.primary} />
              <Text style={{ color: COLORS.primary, fontWeight: '700', fontSize: 13 }}>
                {gpsLoading
                  ? 'Obteniendo GPS...'
                  : form.latitude
                  ? `GPS listo (${form.latitude}, ${form.longitude})`
                  : 'Capturar ubicación GPS actual'}
              </Text>
            </TouchableOpacity>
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
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 8,
  },
  routeTag: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  gpsActions: { flexDirection: 'row', gap: 6 },
  gpsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gpsPillText: { fontSize: 11, fontWeight: '600', color: COLORS.primary },
  mapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
  },
  mapPillText: { fontSize: 11, fontWeight: '700', color: '#fff' },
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
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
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
