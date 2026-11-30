'use client';

import { useEffect } from 'react';
import type { ThemeMode } from '../../types/domain';

const THEME_KEY = 'jasne-waitlist-theme';

function enforceDarkTheme() {
  const root = document.documentElement;
  root.classList.add('dark');
  if (root.dataset.theme !== 'dark') {
    root.dataset.theme = 'dark';
  }
  for (const storage of ['sessionStorage', 'localStorage'] as const) {
    try {
      window[storage].removeItem(THEME_KEY);
    } catch {
      // Brak dostępu do storage (np. tryb prywatny) — ignorujemy.
    }
  }
}

/** Wymusza stały motyw Nocturne Dark na całej waitliście. */
export function useWaitlistTheme(): ThemeMode {
  useEffect(() => {
    enforceDarkTheme();
  }, []);

  return 'dark';
}
