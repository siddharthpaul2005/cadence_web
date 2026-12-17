import { Check, Timer, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ACCENT_HEX, ACCENT_LIGHT_HEX, DOMAIN_LABELS } from '../constants/cadence';
import type { ThemeMode } from '../hooks/useTheme';
import { commitActiveTimer, discardActiveTimer } from '../services/cadenceService';
import type { FocusTrack, UserScheduleProfile } from '../types/cadence';
import { formatStopwatchDuration, getTodayDateKey } from '../utils/time';

interface LiveStopwatchBannerProps {
  uid: string;
  profile: UserScheduleProfile;
  tracks: FocusTrack[];
  theme: ThemeMode;
  onLogged?: (trackTitle: string, minutesAdded: number) => void;
}

export function LiveStopwatchBanner({
  uid,
  profile,
  tracks,
  theme,
  onLogged,
}: LiveStopwatchBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busy, setBusy] = useState<'log' | 'discard' | null>(null);

  const isActive =
    Boolean(profile.activeTimerTrackId) && profile.activeTimerStartEpochMs > 0;

  useEffect(() => {
    if (!isActive) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [isActive, profile.activeTimerStartEpochMs]);

  if (!isActive) return null;

  const track = tracks.find((t) => t.id === profile.activeTimerTrackId);
  const accentHex = track
    ? theme === 'dark'
      ? ACCENT_HEX[track.accentColor]
      : ACCENT_LIGHT_HEX[track.accentColor]
    : theme === 'dark'
      ? '#2DD4BF'
      : '#0D9488';

  const elapsedMs = Math.max(0, nowMs - profile.activeTimerStartEpochMs);
  const estimatedMinutes = Math.max(1, Math.ceil(elapsedMs / 60000));

  const handleLog = async () => {
    setBusy('log');
    try {
      const todayKey = getTodayDateKey();
      const result = await commitActiveTimer(uid, todayKey);
      if (result && onLogged) {
        onLogged(track?.title || 'Focus Block', result.minutesAdded);
      }
    } finally {
      setBusy(null);
    }
  };

  const handleDiscard = async () => {
    setBusy('discard');
    try {
      await discardActiveTimer(uid);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section
      aria-label="Active focus stopwatch"
      className="rounded-2xl border border-[var(--cadence-primary)]/40 bg-[var(--cadence-surface)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${accentHex}20`, color: accentHex }}
        >
          <Timer className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[var(--cadence-text-muted)]">
            <span className="font-semibold text-[var(--cadence-primary)]">
              Active Session
            </span>
            {track && (
              <>
                <span aria-hidden="true">·</span>
                <span>{DOMAIN_LABELS[track.domain]}</span>
              </>
            )}
          </div>
          <p className="font-display text-base font-bold truncate">
            {track ? track.title : profile.activeTimerTrackId}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
        <div className="text-left sm:text-right mr-2">
          <div className="font-mono-tabular text-2xl font-bold tracking-tight text-[var(--cadence-text)]">
            {formatStopwatchDuration(elapsedMs)}
          </div>
          <div className="font-mono-tabular text-[11px] text-[var(--cadence-text-muted)]">
            Logs +{estimatedMinutes}m to today
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleLog()}
          disabled={busy !== null}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--cadence-primary)] text-[#0B0F14] text-xs font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span>{busy === 'log' ? 'Logging...' : 'Log'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleDiscard()}
          disabled={busy !== null}
          aria-label="Discard active timer"
          className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface-high)] text-xs font-medium text-[var(--cadence-text-muted)] hover:text-[var(--cadence-rose)] hover:border-[var(--cadence-rose)]/40 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Discard</span>
        </button>
      </div>
    </section>
  );
}
