import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getApiUrl, setApiUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

export const LoginScreen: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('carlos@crediruta.com');
  const [password, setPassword] = useState('cobrador123');
  const [serverUrl, setServerUrl] = useState(getApiUrl());
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await setApiUrl(serverUrl.trim());
      await login(email.trim(), password);
    } catch (err) {
      Alert.alert('No se pudo iniciar sesión', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerBox}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>CR</Text>
          </View>
          <Text style={styles.title}>CrediRuta Móvil</Text>
          <Text style={styles.subtitle}>
            App de cobradores Android & iOS — Rutas, cobros, mora y caja diaria
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Correo del cobrador</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="carlos@crediruta.com"
          />

          <Text style={styles.label}>Contraseña</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="••••••••"
          />

          <TouchableOpacity
            style={[styles.button, loading && { opacity: 0.6 }]}
            disabled={loading}
            onPress={handleLogin}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Ingresar a mi Ruta</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.configToggle}
            onPress={() => setShowServerConfig((v) => !v)}
          >
            <Text style={styles.configToggleText}>
              {showServerConfig ? 'Ocultar configuración de servidor' : 'Configurar IP del servidor'}
            </Text>
          </TouchableOpacity>

          {showServerConfig && (
            <View style={{ marginTop: 8 }}>
              <Text style={styles.label}>URL de la API</Text>
              <TextInput
                style={styles.input}
                value={serverUrl}
                onChangeText={setServerUrl}
                autoCapitalize="none"
                placeholder="http://192.168.1.10:4000/api"
              />
              <Text style={styles.hint}>
                Usa http://TU_IP_LOCAL:4000/api al probar desde un celular físico por Wi-Fi.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.primaryDark },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  headerBox: { alignItems: 'center', marginBottom: 24 },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  title: { color: '#fff', fontSize: 26, fontWeight: '800' },
  subtitle: { color: '#cbd5e1', fontSize: 13, textAlign: 'center', marginTop: 4 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
  },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.muted, marginBottom: 6, marginTop: 10 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: '#f8fafc',
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  configToggle: { marginTop: 16, alignItems: 'center' },
  configToggleText: { color: COLORS.primary, fontSize: 12, fontWeight: '600' },
  hint: { fontSize: 11, color: COLORS.muted, marginTop: 6 },
});
