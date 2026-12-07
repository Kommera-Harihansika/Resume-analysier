import React, { createContext, useCallback, useContext, useState } from 'react';
import type { UserAccount, UserProfile } from '../../shared/types';
import { apiRequest, setAuthToken } from '../lib/api';

interface AuthContextValue {
  user: UserAccount | null;
  profile: UserProfile | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  setProfile: (profile: UserProfile) => void;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [profile, setProfileState] = useState<UserProfile | null>(null);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{
      token: string;
      user: UserAccount;
      profile: UserProfile | null;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    setProfileState(res.profile);
  }, []);

  const register = useCallback(async (fullName: string, email: string, password: string) => {
    const res = await apiRequest<{
      token: string;
      user: UserAccount;
      profile: UserProfile | null;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    setProfileState(res.profile);
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setProfileState(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const res = await apiRequest<{ profile: UserProfile | null }>('/api/profile');
    setProfileState(res.profile);
  }, []);

  const setProfile = useCallback((next: UserProfile) => {
    setProfileState(next);
    setUser((prev) => (prev ? { ...prev, fullName: next.fullName } : prev));
  }, []);

  const deleteAccount = useCallback(async () => {
    await apiRequest('/api/account', { method: 'DELETE' });
    setAuthToken(null);
    setUser(null);
    setProfileState(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshProfile,
        setProfile,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
