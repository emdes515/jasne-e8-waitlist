'use client';

import { useSyncExternalStore } from 'react';
import type { ThemeMode } from '../../types/domain';

const THEME_KEY = 'jasne-waitlist-theme';
const SYSTEM_THEME_QUERY = '(prefers-color-scheme: light)';

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark';
}

function readStoredTheme(storage: 'sessionStorage' | 'localStorage'): ThemeMode | undefined {
  try {
    const value = window[storage].getItem(THEME_KEY);
    return isThemeMode(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

function getPreferredTheme(media = window.matchMedia?.(SYSTEM_THEME_QUERY)): ThemeMode {
  return (
    readStoredTheme('sessionStorage') ??
    readStoredTheme('localStorage') ??
    (media?.matches ? 'light' : 'dark')
  );
}

function subscribeSystemTheme(listener: () => void): () => void {
  const media = window.matchMedia?.(SYSTEM_THEME_QUERY);
  const syncTheme = () => {
    applyThemeToDocument(getPreferredTheme(media));
    listener();
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key === THEME_KEY || event.key === null) syncTheme();
  };
  media?.addEventListener('change', syncTheme);
  window.addEventListener('storage', handleStorage);
  // Nawigacja klienta może pozostawić na dokumencie motyw poprzedniej trasy.
  syncTheme();
  return () => {
    media?.removeEventListener('change', syncTheme);
    window.removeEventListener('storage', handleStorage);
  };
}

function getClientThemeSnapshot(): ThemeMode {
  const theme = document.documentElement.dataset.theme;
  return isThemeMode(theme) ? theme : getPreferredTheme();
}

function getServerThemeSnapshot(): ThemeMode {
  return 'dark';
}

function applyThemeToDocument(theme: ThemeMode) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
}

/** Zachowuje motyw ustawiony przed pierwszą klatką i śledzi bieżące preferencje. */
export function useWaitlistTheme(): ThemeMode {
  return useSyncExternalStore(
    subscribeSystemTheme,
    getClientThemeSnapshot,
    getServerThemeSnapshot,
  );
}
