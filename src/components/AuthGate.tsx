import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';

interface AuthGateProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSignIn: () => void;
  loading: boolean;
  error: string | null;
}

export function AuthGate({
  theme,
  onToggleTheme,
  onSignIn,
  loading,
  error,
}: AuthGateProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--cadence-bg)] text-[var(--cadence-text)]">
      <header className="flex items-center justify-between px-6 py-4 border-b border-[var(--cadence-border)]">
        <div className="flex items-center gap-3">
          <img
            src="/icon.svg"
            alt="Cadence emblem"
            className="w-8 h-8 rounded-lg"
          />
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            Cadence
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle color theme"
          className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] text-xs font-medium text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          <span>{theme === 'dark' ? 'Light Studio' : 'Obsidian Dark'}</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-8 space-y-6">
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[var(--cadence-primary-container)] flex items-center justify-center">
              <img src="/icon.svg" alt="" className="w-8 h-8 rounded-lg" />
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-balance">
              Daily rhythm &amp; deep-work cockpit
            </h1>
            <p className="text-sm leading-relaxed text-[var(--cadence-text-muted)]">
              Sign in with Google to sync your live stopwatch, daily focus tracks,
              milestones, and reflections in real time with your Android companion.
            </p>
          </div>

          <div className="border-t border-[var(--cadence-border)] pt-6 space-y-4">
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-2xl font-semibold text-sm bg-[var(--cadence-primary)] text-[#0B0F14] hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              <span>{loading ? 'Connecting account...' : 'Continue with Google'}</span>
            </button>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--cadence-rose)]/40 bg-[var(--cadence-rose-container)] px-4 py-3 text-xs text-[var(--cadence-on-rose-container)]"
              >
                {error}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
