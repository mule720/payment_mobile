/**
 * AuthContext.tsx — authentication + terms acceptance state.
 *
 * Provides:
 *   token, user, isLoading, isMerchant, isAdmin — auth state
 *   hasAcceptedTerms — true once the user has scrolled and tapped "I Accept"
 *   login(), logout(), acceptTerms() — actions
 */
import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GRAPHQL_ENDPOINT } from '../config';

export const TERMS_STORAGE_KEY = '@afriswipe:terms_accepted';
const TOKEN_KEY = '@afriswipe:token';
const USER_KEY  = '@afriswipe:user';

export interface UserPayload {
  id: string;
  phoneNumber: string;
  firstName: string;
  lastName: string;
  isVerified: boolean;
  kycTier: number;
  accountType: string;
  isStaff: boolean;
  isSuperuser: boolean;
}

interface AuthContextValue {
  token: string | null;
  user: UserPayload | null;
  isLoading: boolean;
  isMerchant: boolean;
  isAdmin: boolean;
  hasAcceptedTerms: boolean;
  login: (token: string, user: UserPayload) => Promise<void>;
  logout: () => Promise<void>;
  acceptTerms: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  token: null,
  user: null,
  isLoading: true,
  isMerchant: false,
  isAdmin: false,
  hasAcceptedTerms: false,
  login: async () => {},
  logout: async () => {},
  acceptTerms: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

// ── GraphQL helper ─────────────────────────────────────────────────────────────
const API_URL = GRAPHQL_ENDPOINT;

async function getMe(token: string): Promise<UserPayload | null> {
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `JWT ${token}`,
      },
      body: JSON.stringify({
        query: `{ me { id phoneNumber firstName lastName isVerified kycTier accountType isStaff isSuperuser } }`,
      }),
    });
    const json = await res.json();
    return json?.data?.me ?? null;
  } catch {
    return null;
  }
}

// ── Provider ───────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken]                   = useState<string | null>(null);
  const [user, setUser]                     = useState<UserPayload | null>(null);
  const [isLoading, setIsLoading]           = useState(true);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);

  // Bootstrap: load persisted auth + terms acceptance on app start
  useEffect(() => {
    (async () => {
      const [storedToken, storedUser, termsDate] = await Promise.all([
        AsyncStorage.getItem(TOKEN_KEY),
        AsyncStorage.getItem(USER_KEY),
        AsyncStorage.getItem(TERMS_STORAGE_KEY),
      ]);

      if (termsDate) setHasAcceptedTerms(true);

      if (storedToken) {
        setToken(storedToken);
        if (storedUser) setUser(JSON.parse(storedUser));
        // Refresh from server in background — update cached user silently
        getMe(storedToken).then(fresh => {
          if (fresh) {
            setUser(fresh);
            AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));
          }
        });
      }

      setIsLoading(false);
    })();
  }, []);

  const login = async (newToken: string, newUser: UserPayload) => {
    await Promise.all([
      AsyncStorage.setItem(TOKEN_KEY, newToken),
      AsyncStorage.setItem(USER_KEY, JSON.stringify(newUser)),
    ]);
    setToken(newToken);
    setUser(newUser);
    // Backfill role fields from server
    getMe(newToken).then(fresh => {
      if (fresh) {
        setUser(fresh);
        AsyncStorage.setItem(USER_KEY, JSON.stringify(fresh));
      }
    });
  };

  const logout = async () => {
    await Promise.all([
      AsyncStorage.removeItem(TOKEN_KEY),
      AsyncStorage.removeItem(USER_KEY),
      // Do NOT remove TERMS_STORAGE_KEY — acceptance persists across sessions
    ]);
    setToken(null);
    setUser(null);
  };

  const acceptTerms = async () => {
    await AsyncStorage.setItem(TERMS_STORAGE_KEY, new Date().toISOString());
    setHasAcceptedTerms(true);
  };

  const isMerchant =
    !!user && ['merchant', 'MERCHANT'].includes(user.accountType);
  const isAdmin = !!(user?.isStaff || user?.isSuperuser);

  return (
    <AuthContext.Provider
      value={{ token, user, isLoading, isMerchant, isAdmin, hasAcceptedTerms, login, logout, acceptTerms }}
    >
      {children}
    </AuthContext.Provider>
  );
}
