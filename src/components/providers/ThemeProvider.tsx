'use client';

import * as React from 'react';

export type AppTheme = 'emerald' | 'cobalt' | 'ivory';

export const THEME_OPTIONS: Array<{
  id: AppTheme;
  label: string;
  swatch: string;
  swatches: [string, string, string];
  isLight?: boolean;
}> = [
  {
    id: 'emerald',
    label: 'Triad Emerald',
    swatch: '#10B981',
    swatches: ['#10B981', '#06B6D4', '#8B5CF6'],
  },
  {
    id: 'cobalt',
    label: 'Cyber Cobalt',
    swatch: '#6366F1',
    swatches: ['#6366F1', '#14B8A6', '#F59E0B'],
  },
  {
    id: 'ivory',
    label: 'Studio Ivory',
    swatch: '#0D9488',
    swatches: ['#0D9488', '#2563EB', '#7C3AED'],
    isLight: true,
  },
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
