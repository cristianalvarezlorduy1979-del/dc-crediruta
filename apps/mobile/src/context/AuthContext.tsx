import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, initApiConfig, setAuthToken } from '../api/client';

export interface MobileUser {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'COBRADOR';
  phone?: string;
}

interface AuthContextType {
  user: MobileUser | null;
  currencySymbol: string;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<MobileUser | null>(null);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { token } = await initApiConfig();
        if (token) {
          const [me, settings] = await Promise.all([
            apiRequest<MobileUser>('/auth/me'),
            apiRequest<{ currencySymbol: string }>('/settings').catch(() => ({
              currencySymbol: '$',
            })),
          ]);
          setUser(me);
          setCurrencySymbol(settings.currencySymbol || '$');
        }
      } catch {
        await setAuthToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: MobileUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    await setAuthToken(res.token);
    setUser(res.user);
    try {
      const settings = await apiRequest<{ currencySymbol: string }>('/settings');
      setCurrencySymbol(settings.currencySymbol || '$');
    } catch {
      // keep default
    }
  };

  const logout = async () => {
    await setAuthToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, currencySymbol, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
