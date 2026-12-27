import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from '../api/client';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'COBRADOR';
  phone?: string;
}

export interface AppSettings {
  companyName: string;
  currencySymbol: string;
  currencyCode: string;
  defaultInterestRate: number;
  defaultInterestType: string;
  defaultLateFeeType: string;
  defaultLateFeeValue: number;
  defaultGraceDays: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  settings: AppSettings;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshSettings: () => Promise<void>;
}

const defaultSettings: AppSettings = {
  companyName: 'CrediRuta Finanzas',
  currencySymbol: '$',
  currencyCode: 'USD',
  defaultInterestRate: 20,
  defaultInterestType: 'SIMPLE',
  defaultLateFeeType: 'PERCENT_DAILY',
  defaultLateFeeValue: 1,
  defaultGraceDays: 1,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);

  const refreshSettings = async () => {
    try {
      const s = await apiRequest<AppSettings>('/settings');
      setSettings(s);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest<AuthUser>('/auth/me')
      .then((u) => {
        setUser(u);
        return refreshSettings();
      })
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    setUser(res.user);
    await refreshSettings();
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, settings, loading, login, logout, refreshSettings }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
