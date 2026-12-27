import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const TOKEN_KEY = 'crediruta_mobile_token';
const API_URL_KEY = 'crediruta_mobile_api_url';

// En producción apunta al dominio oficial en Cloudflare + Netcup:
export const PRODUCTION_API_URL = 'https://dccrediruta.dcasesoriaslatam.com/api';

// En emulador Android 10.0.2.2 apunta al localhost de tu PC; en iOS Simulator es localhost.
// Para apuntar a producción o a tu IP local, cámbialo desde el botón "Configurar IP del servidor" en el login.
const DEFAULT_API_URL = __DEV__
  ? Platform.OS === 'android'
    ? 'http://10.0.2.2:4000/api'
    : 'http://localhost:4000/api'
  : PRODUCTION_API_URL;

let cachedToken: string | null = null;
let cachedApiUrl: string = DEFAULT_API_URL;

export async function initApiConfig(): Promise<{ token: string | null; apiUrl: string }> {
  const [savedToken, savedUrl] = await Promise.all([
    AsyncStorage.getItem(TOKEN_KEY),
    AsyncStorage.getItem(API_URL_KEY),
  ]);
  cachedToken = savedToken;
  if (savedUrl) cachedApiUrl = savedUrl;
  return { token: cachedToken, apiUrl: cachedApiUrl };
}

export function getApiUrl(): string {
  return cachedApiUrl;
}

export async function setApiUrl(url: string): Promise<void> {
  cachedApiUrl = url.replace(/\/$/, '');
  await AsyncStorage.setItem(API_URL_KEY, cachedApiUrl);
}

export async function setAuthToken(token: string | null): Promise<void> {
  cachedToken = token;
  if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (cachedToken) {
    headers.Authorization = `Bearer ${cachedToken}`;
  }

  const res = await fetch(`${cachedApiUrl}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let msg = `Error HTTP ${res.status}`;
    try {
      const json = await res.json();
      if (json.error) msg = json.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return res.json();
}

export function formatMoney(amount: number, symbol = '$'): string {
  return `${symbol}${Number(amount || 0).toFixed(2)}`;
}
