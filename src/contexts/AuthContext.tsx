import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setInMemoryAuthToken } from '../services/api';
import type { LanguageCode, PublicUser, UserPreferences } from '../types';

interface AuthContextValue {
  user: PublicUser | null;
  preferences: UserPreferences | null;
  language: LanguageCode;
  dbMode: string;
  loading: boolean;
  justLoggedOut: boolean;
  clearLoggedOutFlag: () => void;
  setSession: (payload: { token?: string; user: PublicUser; preferences: UserPreferences }) => void;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [language, setLanguageState] = useState<LanguageCode>('en');
  const [dbMode, setDbMode] = useState<string>('sqlite');
  const [loading, setLoading] = useState<boolean>(true);
  const [justLoggedOut, setJustLoggedOut] = useState<boolean>(false);

  const refreshSession = useCallback(async () => {
    try {
      const res = await apiRequest<{
        user: PublicUser;
        preferences: UserPreferences;
        dbMode: string;
      }>('/api/auth/me');
      setUser(res.user);
      setPreferences(res.preferences);
      setLanguageState(res.preferences?.language || 'en');
      setDbMode(res.dbMode || 'sqlite');
    } catch {
      setUser(null);
      setPreferences(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const setSession = useCallback(
    (payload: { token?: string; user: PublicUser; preferences: UserPreferences }) => {
      if (payload.token) {
        setInMemoryAuthToken(payload.token);
      }
      setJustLoggedOut(false);
      setUser(payload.user);
      setPreferences(payload.preferences);
      setLanguageState(payload.preferences?.language || 'en');
    },
    []
  );

  const setLanguage = useCallback(
    async (lang: LanguageCode) => {
      setLanguageState(lang);
      if (user) {
        try {
          const res = await apiRequest<{ preferences: UserPreferences }>('/api/settings/preferences', {
            method: 'PUT',
            body: JSON.stringify({ language: lang }),
          });
          setPreferences(res.preferences);
        } catch {
          // Keep UI language updated
        }
      }
    },
    [user]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error during logout
    } finally {
      setInMemoryAuthToken(null);
      setUser(null);
      setPreferences(null);
      setJustLoggedOut(true);
    }
  }, []);

  const clearLoggedOutFlag = useCallback(() => {
    setJustLoggedOut(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        preferences,
        language,
        dbMode,
        loading,
        justLoggedOut,
        clearLoggedOutFlag,
        setSession,
        setLanguage,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
