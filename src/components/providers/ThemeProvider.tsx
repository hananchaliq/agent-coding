'use client';

import * as React from 'react';

export type AppTheme = 'emerald' | 'cobalt' | 'ivory';

export const THEME_OPTIONS: Array<{
  id: AppTheme;
  label: string;
  swatch: string;
  isLight?: boolean;
}> = [
  { id: 'emerald', label: 'Obsidian Emerald', swatch: '#10B981' },
  { id: 'cobalt', label: 'Midnight Cobalt', swatch: '#6366F1' },
  { id: 'ivory', label: 'Warm Ivory', swatch: '#0F766E', isLight: true },
];

interface ThemeContextValue {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  cycleTheme: () => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<AppTheme>('emerald');

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem('agentcoding_theme') as AppTheme | null;
      if (saved && ['emerald', 'cobalt', 'ivory'].includes(saved)) {
        setThemeState(saved);
        document.documentElement.setAttribute('data-theme', saved);
      } else {
        document.documentElement.setAttribute('data-theme', 'emerald');
      }
    } catch {
      document.documentElement.setAttribute('data-theme', 'emerald');
    }
  }, []);

  const setTheme = React.useCallback((next: AppTheme) => {
    setThemeState(next);
    document.documentElement.setAttribute('data-theme', next);
    if (next === 'ivory') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
    try {
      localStorage.setItem('agentcoding_theme', next);
    } catch {
      // Abaikan
    }
  }, []);

  const cycleTheme = React.useCallback(() => {
    const order: AppTheme[] = ['emerald', 'cobalt', 'ivory'];
    const idx = order.indexOf(theme);
    setTheme(order[(idx + 1) % order.length]);
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, cycleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme harus digunakan di dalam ThemeProvider');
  }
  return ctx;
}
