export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'devtrack_theme';

export function getStoredTheme(): ThemeMode | null {
  return 'light';
}

export function getSystemPreferredTheme(): ThemeMode {
  return 'light';
}

export function getInitialTheme(): ThemeMode {
  return 'light';
}

export function applyTheme(_theme: ThemeMode = 'light', persist: boolean = true): void {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }

  if (persist) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
      }
    } catch {
      // Ignore storage write errors in restricted contexts
    }
  }
}

export function toggleThemeValue(_current: ThemeMode): ThemeMode {
  return 'light';
}
