/**
 * AfriSwipe Mobile Theme Context
 * Provides dark / light mode with AsyncStorage persistence.
 * Wrap the app root in <ThemeProvider> and call useAppTheme() anywhere.
 */
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DARK, LIGHT, type ThemeColors } from './colors';

type ThemeMode = 'dark' | 'light' | 'system';

interface ThemeContextValue {
  mode:       ThemeMode;
  isDark:     boolean;
  C:          ThemeColors;
  setMode:    (m: ThemeMode) => void;
  toggle:     () => void;
}

const STORAGE_KEY = '@afriswipe_theme';

const ThemeContext = createContext<ThemeContextValue>({
  mode:    'dark',
  isDark:  true,
  C:       DARK,
  setMode: () => {},
  toggle:  () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('dark');

  /* Load persisted preference on mount */
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(saved => {
      if (saved === 'dark' || saved === 'light' || saved === 'system') {
        setModeState(saved);
      }
    }).catch(() => {});
  }, []);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(STORAGE_KEY, m).catch(() => {});
  };

  const toggle = () => setMode(mode === 'dark' ? 'light' : 'dark');

  const isDark =
    mode === 'dark' ||
    (mode === 'system' && Appearance.getColorScheme() === 'dark');

  const C: ThemeColors = isDark ? DARK : LIGHT;

  return (
    <ThemeContext.Provider value={{ mode, isDark, C, setMode, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useAppTheme = () => useContext(ThemeContext);
