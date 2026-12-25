export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'horizon_theme_v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function normalizeThemeMode(value: unknown): ThemeMode | null {
  if (value === 'light' || value === 'dark') return value;
  return null;
}

export function resolveInitialTheme(
  storage?: StorageLike | null,
  prefersDark?: boolean
): ThemeMode {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  try {
    const saved = normalizeThemeMode(targetStorage?.getItem(THEME_STORAGE_KEY));
    if (saved) return saved;
  } catch {
    // Ignore storage access failures in restricted browser modes
  }

  if (typeof prefersDark === 'boolean') {
    return prefersDark ? 'dark' : 'light';
  }

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  return 'light';
}

export function persistThemeMode(theme: ThemeMode, storage?: StorageLike | null): void {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  try {
    targetStorage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function toggleThemeMode(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#0c1724' : '#1c3043');
  }
}
