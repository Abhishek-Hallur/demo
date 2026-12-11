import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';

export function ThemeToggle({ showLabel = false, className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      aria-pressed={isDark}
      className={['btn', 'btn-ghost', showLabel ? 'theme-toggle--labeled' : 'icon-btn', className].filter(Boolean).join(' ')}
    >
      {isDark ? (
        <Sun size={18} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Moon size={18} strokeWidth={1.75} aria-hidden="true" />
      )}
      {showLabel ? <span className="theme-toggle__label">{isDark ? 'Light mode' : 'Dark mode'}</span> : null}
    </button>
  );
}
