import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeThemeMode,
  persistThemeMode,
  resolveInitialTheme,
  THEME_STORAGE_KEY,
  toggleThemeMode,
} from './theme';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

test('resolveInitialTheme honors saved preference over system dark mode and falls back safely', () => {
  const lightStorage = createMemoryStorage({ [THEME_STORAGE_KEY]: 'light' });
  assert.equal(resolveInitialTheme(lightStorage, true), 'light');

  const darkStorage = createMemoryStorage({ [THEME_STORAGE_KEY]: 'dark' });
  assert.equal(resolveInitialTheme(darkStorage, false), 'dark');

  const emptyStorage = createMemoryStorage();
  assert.equal(resolveInitialTheme(emptyStorage, true), 'dark');
  assert.equal(resolveInitialTheme(emptyStorage, false), 'light');

  const invalidStorage = createMemoryStorage({ [THEME_STORAGE_KEY]: 'sepia' });
  assert.equal(resolveInitialTheme(invalidStorage, false), 'light');
});

test('toggleThemeMode and persistThemeMode update stored theme deterministically', () => {
  const storage = createMemoryStorage();
  const next = toggleThemeMode('light');
  assert.equal(next, 'dark');
  assert.equal(toggleThemeMode(next), 'light');

  persistThemeMode(next, storage);
  assert.equal(normalizeThemeMode(storage.getItem(THEME_STORAGE_KEY)), 'dark');
});
