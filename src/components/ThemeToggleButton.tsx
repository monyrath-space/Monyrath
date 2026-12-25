import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../utils/theme';

interface ThemeToggleButtonProps {
  theme: ThemeMode;
  onToggle: () => void;
  variant?: 'glass' | 'dark-surface';
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggleButton({
  theme,
  onToggle,
  variant = 'glass',
  showLabel = false,
  className = '',
}: ThemeToggleButtonProps) {
  const isDark = theme === 'dark';
  const nextLabel = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  const variantClasses =
    variant === 'dark-surface'
      ? 'bg-white/15 hover:bg-white/25 border border-white/25 text-white backdrop-blur-md shadow-sm'
      : 'btn-glass text-[var(--color-slate-navy)]';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={nextLabel}
      aria-pressed={isDark}
      title={nextLabel}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-teal-mist)] ${
        showLabel ? 'px-3 py-2 text-xs font-semibold' : 'h-9 w-9 p-2'
      } ${variantClasses} ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[var(--color-champagne-gold)]" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-[var(--color-teal-mist)]" aria-hidden="true" />
      )}
      {showLabel && <span>{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
