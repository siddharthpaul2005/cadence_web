import {
  BarChart3,
  CheckSquare,
  Compass,
  LogOut,
  Moon,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { LiveStopwatchBanner } from './components/LiveStopwatchBanner';
import { MilestonesView } from './components/MilestonesView';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ScheduleSettingsModal } from './components/ScheduleSettingsModal';
import { TodayView } from './components/TodayView';
import { WeeklyView } from './components/WeeklyView';
import { useCadenceData } from './hooks/useCadenceData';
import { useTheme } from './hooks/useTheme';
import type { NavTab } from './types/cadence';
import { getTodayDateKey } from './utils/time';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Compass }[] = [
  { id: 'today', label: 'Today', icon: Compass },
  { id: 'weekly', label: 'Weekly', icon: BarChart3 },
  { id: 'milestones', label: 'Milestones', icon: CheckSquare },
];

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const {
    authReady,
    user,
    authLoading,
    authError,
    profile,
    tracks,
    milestones,
    dailyLogsByDate,
    dataLoading,
    signInWithGoogle,
    signOutUser,
  } = useCadenceData();

  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    getTodayDateKey()
  );
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--cadence-bg)] text-[var(--cadence-text)]">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="" className="w-8 h-8 rounded-lg" />
          <span className="font-display text-lg font-bold tracking-tight">
            Cadence
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthGate
          theme={theme}
          onToggleTheme={toggleTheme}
          onSignIn={() => void signInWithGoogle()}
          loading={authLoading}
          error={authError}
        />
        <OfflineBanner />
      </>
    );
  }

  const activeNavTitle =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? 'Today';

  return (
    <div className="min-h-screen flex bg-[var(--cadence-bg)] text-[var(--cadence-text)]">
      {/* Desktop Sidebar Navigation Rail */}
      <aside className="hidden md:flex md:w-64 lg:w-68 shrink-0 flex-col justify-between border-r border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-5 sticky top-0 h-screen">
        <div className="space-y-8">
          <div className="flex items-center gap-3 px-2">
            <img
              src="/icon.svg"
              alt="Cadence emblem"
              className="w-8 h-8 rounded-lg shrink-0"
            />
            <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
              Cadence
            </span>
          </div>

          <nav aria-label="Primary navigation" className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--cadence-primary-container)] text-[var(--cadence-on-primary-container)]'
                      : 'text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:bg-[var(--cadence-surface-high)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-[var(--cadence-border)]">
          <PWAInstallButton />
          <div className="px-2 space-y-0.5">
            <div className="text-xs font-semibold truncate">
              {user.displayName || 'Cadence Member'}
            </div>
            <div className="text-[11px] text-[var(--cadence-text-muted)] truncate">
              {user.email}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-8 py-3.5 border-b border-[var(--cadence-border)] bg-[var(--cadence-bg)]/90 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/icon.svg"
              alt="Cadence"
              className="w-7 h-7 rounded-lg md:hidden shrink-0"
            />
            <span className="font-display text-base sm:text-lg font-bold tracking-tight truncate">
              {activeNavTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="md:hidden">
              <PWAInstallButton />
            </div>

            {profile && (
              <button
                type="button"
                onClick={() => setScheduleOpen(true)}
                aria-label="Schedule settings"
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] text-xs font-medium text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:border-[var(--cadence-outline)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Schedule</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:border-[var(--cadence-outline)] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <span className="hidden lg:inline text-xs text-[var(--cadence-text-muted)] max-w-[180px] truncate">
              {user.displayName || user.email}
            </span>

            <button
              type="button"
              onClick={() => void signOutUser()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] text-xs font-medium text-[var(--cadence-text-muted)] hover:text-[var(--cadence-rose)] hover:border-[var(--cadence-rose)]/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 pb-24 md:pb-10 space-y-6">
          {dataLoading || !profile ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-10 w-64 rounded-2xl bg-[var(--cadence-surface)]" />
              <div className="h-48 rounded-3xl bg-[var(--cadence-surface)] border border-[var(--cadence-border)]" />
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <div className="h-44 rounded-2xl bg-[var(--cadence-surface)] border border-[var(--cadence-border)]" />
                <div className="h-44 rounded-2xl bg-[var(--cadence-surface)] border border-[var(--cadence-border)]" />
              </div>
            </div>
          ) : (
            <>
              <LiveStopwatchBanner
                uid={user.uid}
                profile={profile}
                tracks={tracks}
                theme={theme}
                onLogged={(trackTitle, mins) =>
                  showToast(`Logged +${mins}m to ${trackTitle}`)
                }
              />

              {activeTab === 'today' && (
                <TodayView
                  uid={user.uid}
                  theme={theme}
                  profile={profile}
                  tracks={tracks}
                  milestones={milestones}
                  dailyLogsByDate={dailyLogsByDate}
                  selectedDateKey={selectedDateKey}
                  onSelectDateKey={setSelectedDateKey}
                  onOpenScheduleSettings={() => setScheduleOpen(true)}
                  onToast={showToast}
                />
              )}

              {activeTab === 'weekly' && (
                <WeeklyView
                  theme={theme}
                  profile={profile}
                  tracks={tracks}
                  dailyLogsByDate={dailyLogsByDate}
                  onJumpToDateInToday={(dateKey) => {
                    setSelectedDateKey(dateKey);
                    setActiveTab('today');
                  }}
                />
              )}

              {activeTab === 'milestones' && (
                <MilestonesView
                  uid={user.uid}
                  theme={theme}
                  tracks={tracks}
                  milestones={milestones}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-3 border-t border-[var(--cadence-border)] bg-[var(--cadence-surface)]/95 backdrop-blur-md"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'text-[var(--cadence-primary)]'
                  : 'text-[var(--cadence-text-muted)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Schedule Settings Modal */}
      {scheduleOpen && profile && (
        <ScheduleSettingsModal
          uid={user.uid}
          profile={profile}
          onClose={() => setScheduleOpen(false)}
        />
      )}

      {/* Ephemeral Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-6 z-50 rounded-xl border border-[var(--cadence-primary)]/40 bg-[var(--cadence-surface-highest)] px-4 py-2.5 text-xs font-semibold text-[var(--cadence-text)]"
        >
          {toastMessage}
        </div>
      )}

      <OfflineBanner />
    </div>
  );
}
