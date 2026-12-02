'use client';

import { useContext } from 'react';
import { ThemeContext, type ThemePreference, type ResolvedTheme } from '@/providers/theme-provider';

export type { ThemePreference, ResolvedTheme };

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
