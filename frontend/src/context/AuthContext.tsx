import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from '../lib/api';
import type { AuthResponse, FileAttachment, User } from '../types';

interface AuthContextValue {
  user: User | null;
  certifications: FileAttachment[];
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  registerBuyer: (payload: Record<string, unknown>) => Promise<User>;
  registerSupplier: (payload: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [certifications, setCertifications] = useState<FileAttachment[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshMe = useCallback(async (): Promise<User | null> => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setCertifications([]);
      setLoading(false);
      return null;
    }
    try {
      const data = await apiRequest<{ user: User; certifications: FileAttachment[] }>('/api/auth/me');
      setUser(data.user);
      setCertifications(data.certifications || []);
      return data.user;
    } catch {
      setToken(null);
      setUser(null);
      setCertifications([]);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setToken(res.access_token);
    setUser(res.user);
    return res.user;
  };

  const registerBuyer = async (payload: Record<string, unknown>): Promise<User> => {
    const res = await apiRequest<AuthResponse>('/api/auth/register/buyer', {
      method: 'POST',
      body: payload,
    });
    setToken(res.access_token);
    setUser(res.user);
    return res.user;
  };

  const registerSupplier = async (payload: Record<string, unknown>): Promise<User> => {
    const res = await apiRequest<AuthResponse>('/api/auth/register/supplier', {
      method: 'POST',
      body: payload,
    });
    setToken(res.access_token);
    setUser(res.user);
    return res.user;
  };

  const logout = async (): Promise<void> => {
    try {
      if (getToken()) {
        await apiRequest('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // ignore network/auth error on logout
    }
    setToken(null);
    setUser(null);
    setCertifications([]);
  };

  return (
    <AuthContext.Provider
      value={{ user, certifications, loading, login, registerBuyer, registerSupplier, logout, refreshMe }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
