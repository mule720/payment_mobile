import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TOKEN_KEY } from '../config';
import { getMe } from '../services/api';

const USER_KEY = 'payment_user';

interface UserPayload {
  id?: string;
  phoneNumber?: string;
  firstName?: string;
  lastName?: string;
  isVerified?: boolean;
  kycTier?: string;
  accountType?: 'individual' | 'merchant' | string;
  isStaff?: boolean;
  isSuperuser?: boolean;
}

interface AuthContextValue {
  token: string | null;
  user: UserPayload | null;
  isLoading: boolean;
  isMerchant: boolean;
  isAdmin: boolean;
  login: (token: string, user?: UserPayload) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setTokenState] = useState<string | null>(null);
  const [user, setUser] = useState<UserPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const savedToken = await AsyncStorage.getItem(TOKEN_KEY);
        setTokenState(savedToken);
        if (savedToken) {
          // The login/register response's user object doesn't include
          // accountType/isStaff/isSuperuser — those only come from `me`.
          // Re-fetch on every app start so role-gated screens (Merchant/Admin
          // tabs) are correct after a restart, not just right after login.
          try {
            const me = await getMe();
            if (me) {
              setUser(me);
              await AsyncStorage.setItem(USER_KEY, JSON.stringify(me));
            }
          } catch {
            const savedUser = await AsyncStorage.getItem(USER_KEY);
            if (savedUser) setUser(JSON.parse(savedUser));
          }
        }
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, []);

  const login = useCallback(async (newToken: string, newUser?: UserPayload) => {
    await AsyncStorage.setItem(TOKEN_KEY, newToken);
    setTokenState(newToken);
    setUser(newUser ?? null);
    if (newUser) await AsyncStorage.setItem(USER_KEY, JSON.stringify(newUser));
    // Fill in accountType/isStaff/isSuperuser, which registerUser/loginWithPin
    // don't return on their own.
    try {
      const me = await getMe();
      if (me) {
        setUser(prev => ({ ...prev, ...me }));
        await AsyncStorage.setItem(USER_KEY, JSON.stringify({ ...newUser, ...me }));
      }
    } catch {}
  }, []);

  const logout = useCallback(async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    await AsyncStorage.removeItem(USER_KEY);
    setTokenState(null);
    setUser(null);
  }, []);

  const isMerchant = user?.accountType === 'merchant' || user?.accountType === 'MERCHANT';
  const isAdmin = !!user?.isStaff || !!user?.isSuperuser;

  const value = useMemo(
    () => ({ token, user, isLoading, isMerchant, isAdmin, login, logout }),
    [token, user, isLoading, isMerchant, isAdmin, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
