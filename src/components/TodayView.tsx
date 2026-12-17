import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Flame,
  Play,
  Plus,
  SlidersHorizontal,
  Square,
  Star,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ACCENT_HEX,
  ACCENT_LIGHT_HEX,
  DOMAINS,
  DOMAIN_LABELS,
} from '../constants/cadence';
import type { ThemeMode } from '../hooks/useTheme';
import {
  adjustTrackMinutes,
  commitActiveTimer,
  createMilestone,
  saveDailyReflection,
  startTrackTimer,
  toggleMilestoneCompleted,
} from '../services/cadenceService';
import type {
  DailyLog,
  Domain,
  FocusTrack,
  Milestone,
  PacingStatus,
  UserScheduleProfile,
} from '../types/cadence';
import {
  addDaysToDateKey,
  formatDateHeader,
  formatMinutesCompact,
  formatMinutesToHours,
  formatTargetRangeLabel,
  formatWindowRange,
  getPacingStatus,
  getTodayDateKey,
  getWindowElapsedFraction,
} from '../utils/time';

interface TodayViewProps {
  uid: string;
  theme: ThemeMode;
  profile: UserScheduleProfile;
  tracks: FocusTrack[];
  milestones: Milestone[];
  dailyLogsByDate: Record<string, DailyLog>;
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  onOpenScheduleSettings: () => void;
  onToast: (message: string) => void;
}

export function TodayView({
  uid,
  theme,
  profile,
  tracks,
  milestones,
  dailyLogsByDate,
  selectedDateKey,
  onSelectDateKey,
  onOpenScheduleSettings,
  onToast,
}: TodayViewProps) {
  const [domainFilter, setDomainFilter] = useState<Domain | 'ALL'>('ALL');
  const [expandedTrackIds, setExpandedTrackIds] = useState<Record<string, boolean>>({});
  const [customInputTrackId, setCustomInputTrackId] = useState<string | null>(null);
  const [customMinutesValue, setCustomMinutesValue] = useState('30');
  const [newMilestoneTitleByTrack, setNewMilestoneTitleByTrack] = useState<
    Record<string, string>
  >({});
  const [busyTrackId, setBusyTrackId] = useState<string | null>(null);
  const [pendingSwitchTrack, setPendingSwitchTrack] = useState<FocusTrack | null>(null);

  const todayKey = getTodayDateKey();
  const currentLog = dailyLogsByDate[selectedDateKey];
  const loggedMinutes = currentLog?.totalMinutes ?? 0;

  // Reflection form state synced when selectedDateKey or remote reflection changes
  const [reflectionDraft, setReflectionDraft] = useState(
    currentLog?.reflectionNote ?? ''
  );
  const [ratingDraft, setRatingDraft] = useState(currentLog?.focusRating ?? 0);
  const [savingReflection, setSavingReflection] = useState(false);

  useEffect(() => {
    setReflectionDraft(currentLog?.reflectionNote ?? '');
    setRatingDraft(currentLog?.focusRating ?? 0);
  }, [selectedDateKey, currentLog?.reflectionNote, currentLog?.focusRating]);

  const reflectionDirty =
    reflectionDraft.trim() !== (currentLog?.reflectionNote ?? '').trim() ||
    ratingDraft !== (currentLog?.focusRating ?? 0);

  // Tick every 30s so windowElapsedFraction updates accurately during the day
  const [tickNow, setTickNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setTickNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const activeTracks = useMemo(
    () => tracks.filter((t) => !t.archived),
    [tracks]
  );

  const filteredTracks = useMemo(() => {
    if (domainFilter === 'ALL') return activeTracks;
    return activeTracks.filter((t) => t.domain === domainFilter);
  }, [activeTracks, domainFilter]);

  const milestonesByTrack = useMemo(() => {
    const map: Record<string, Milestone[]> = {};
    for (const ms of milestones) {
      if (!map[ms.trackId]) map[ms.trackId] = [];
      map[ms.trackId].push(ms);
    }
    return map;
  }, [milestones]);

  const blocksHitCount = useMemo(() => {
    let hit = 0;
    for (const t of activeTracks) {
      const m = currentLog?.trackMinutes[t.id] ?? 0;
      if (t.minTargetMinutes > 0 && m >= t.minTargetMinutes) {
        hit += 1;
      }
    }
    return hit;
  }, [activeTracks, currentLog]);

  const windowElapsedFraction = getWindowElapsedFraction(
    profile.dayStartMinute,
    profile.dayEndMinute,
    tickNow
  );

  const pacingStatus: PacingStatus = getPacingStatus({
    selectedDateKey,
    todayKey,
    loggedMinutes,
    dailyTargetMinutes: profile.dailyTargetMinutes,
    windowElapsedFraction,
  });

  const targetProgress =
    profile.dailyTargetMinutes > 0
      ? Math.min(1, loggedMinutes / profile.dailyTargetMinutes)
      : 0;
  const remainingMinutes = Math.max(0, profile.dailyTargetMinutes - loggedMinutes);
  const surplusMinutes = Math.max(0, loggedMinutes - profile.dailyTargetMinutes);

  const dateHeader = formatDateHeader(selectedDateKey);

  // SVG Ring math
  const ringRadius = 58;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - targetProgress);

  const pacingBadgeStyle = (() => {
    switch (pacingStatus) {
      case 'NON-NEGOTIABLE COMPLETE':
        return {
          bg: 'bg-[var(--cadence-primary-container)] text-[var(--cadence-on-primary-container)] border-[var(--cadence-primary)]/40',
          icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
        };
      case 'ON PACE':
        return {
          bg: 'bg-[var(--cadence-primary-container)] text-[var(--cadence-on-primary-container)] border-[var(--cadence-primary)]/40',
          icon: <Flame className="w-3.5 h-3.5 shrink-0" />,
        };
      case 'PUSH REQUIRED':
        return {
          bg: 'bg-[var(--cadence-secondary-container)] text-[var(--cadence-on-secondary-container)] border-[var(--cadence-secondary)]/40',
          icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" />,
        };
      default:
        return {
          bg: 'bg-[var(--cadence-tertiary-container)] text-[var(--cadence-on-tertiary-container)] border-[var(--cadence-tertiary)]/40',
          icon: <Calendar className="w-3.5 h-3.5 shrink-0" />,
        };
    }
  })();

  const handleQuickAdjust = async (track: FocusTrack, deltaMinutes: number) => {
    setBusyTrackId(track.id);
    try {
      await adjustTrackMinutes(uid, selectedDateKey, track.id, deltaMinutes);
      const sign = deltaMinutes >= 0 ? '+' : '';
      onToast(`${track.title}: ${sign}${deltaMinutes}m`);
    } finally {
      setBusyTrackId(null);
    }
  };

  const handleCustomAdjustSubmit = async (e: FormEvent, track: FocusTrack) => {
    e.preventDefault();
    const parsed = Number.parseInt(customMinutesValue.trim(), 10);
    if (Number.isNaN(parsed) || parsed === 0) return;
    await handleQuickAdjust(track, parsed);
    setCustomInputTrackId(null);
    setCustomMinutesValue('30');
  };

  const handleTimerToggle = async (track: FocusTrack) => {
    const runningId = profile.activeTimerTrackId;
    if (runningId === track.id) {
      setBusyTrackId(track.id);
      try {
        const res = await commitActiveTimer(uid, todayKey);
        if (res) {
          onToast(`Logged +${res.minutesAdded}m to ${track.title}`);
        }
      } finally {
        setBusyTrackId(null);
      }
      return;
    }

    if (runningId && profile.activeTimerStartEpochMs > 0) {
      setPendingSwitchTrack(track);
      return;
    }

    setBusyTrackId(track.id);
    try {
      await startTrackTimer(uid, track.id);
      onToast(`Started timer for ${track.title}`);
    } finally {
      setBusyTrackId(null);
    }
  };

  const handleSwitchConfirm = async (logCurrentFirst: boolean) => {
    if (!pendingSwitchTrack) return;
    const nextTrack = pendingSwitchTrack;
    setPendingSwitchTrack(null);
    setBusyTrackId(nextTrack.id);
    try {
      if (logCurrentFirst) {
        const res = await commitActiveTimer(uid, todayKey);
        if (res) {
          onToast(`Logged +${res.minutesAdded}m, switched to ${nextTrack.title}`);
        }
      }
      await startTrackTimer(uid, nextTrack.id);
    } finally {
      setBusyTrackId(null);
    }
  };

  const handleQuickAddMilestone = async (e: FormEvent, track: FocusTrack) => {
    e.preventDefault();
    const title = (newMilestoneTitleByTrack[track.id] || '').trim();
    if (!title) return;
    setNewMilestoneTitleByTrack((prev) => ({ ...prev, [track.id]: '' }));
    await createMilestone(uid, {
      trackId: track.id,
      title,
      notes: '',
      domain: track.domain,
      priority: 'MEDIUM',
      targetDateKey: '',
    });
    onToast(`Added milestone to ${track.title}`);
  };

  const handleSaveReflection = async (e: FormEvent) => {
    e.preventDefault();
    setSavingReflection(true);
    try {
      await saveDailyReflection(uid, selectedDateKey, reflectionDraft, ratingDraft);
      onToast('Daily reflection saved');
    } finally {
      setSavingReflection(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Date Header + Day Window Pill */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-1">
            <button
              type="button"
              onClick={() => onSelectDateKey(addDaysToDateKey(selectedDateKey, -1))}
              aria-label="Previous day"
              className="p-2 rounded-lg text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:bg-[var(--cadence-surface-high)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDateKey(addDaysToDateKey(selectedDateKey, 1))}
              aria-label="Next day"
              className="p-2 rounded-lg text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:bg-[var(--cadence-surface-high)] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {dateHeader.weekday}
              </h1>
              {dateHeader.relative && (
                <span className="text-xs font-semibold text-[var(--cadence-primary)]">
                  · {dateHeader.relative}
                </span>
              )}
            </div>
            <p className="font-mono-tabular text-xs text-[var(--cadence-text-muted)]">
              {dateHeader.monthDay} ({selectedDateKey})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {selectedDateKey !== todayKey && (
            <button
              type="button"
              onClick={() => onSelectDateKey(todayKey)}
              className="px-3.5 py-2 rounded-xl border border-[var(--cadence-primary)]/40 bg-[var(--cadence-primary-container)] text-xs font-semibold text-[var(--cadence-on-primary-container)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              Jump to Today
            </button>
          )}

          <button
            type="button"
            onClick={onOpenScheduleSettings}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] hover:border-[var(--cadence-outline)] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-[var(--cadence-primary)]" />
            <span className="font-mono-tabular font-semibold">
              {formatWindowRange(profile.dayStartMinute, profile.dayEndMinute)}
            </span>
            <SlidersHorizontal className="w-3 h-3 text-[var(--cadence-text-muted)]" />
          </button>
        </div>
      </div>

      {/* Hero Daily Progress & Pacing Card */}
      <section className="rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center gap-7">
          {/* Circular Progress Ring */}
          <div className="flex items-center gap-6 shrink-0">
            <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
                <circle
                  cx="70"
                  cy="70"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--cadence-surface-highest)"
                  strokeWidth="12"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={ringRadius}
                  fill="none"
                  stroke={
                    loggedMinutes >= profile.dailyTargetMinutes
                      ? 'var(--cadence-primary)'
                      : pacingStatus === 'PUSH REQUIRED'
                        ? 'var(--cadence-secondary)'
                        : 'var(--cadence-primary)'
                  }
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset] duration-300 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-display text-2xl font-bold tabular-nums leading-none">
                  {Math.round(targetProgress * 100)}%
                </span>
                <span className="text-[11px] text-[var(--cadence-text-muted)] mt-1">
                  of target
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium text-[var(--cadence-text-muted)]">
                Deep Work Logged
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                  {formatMinutesToHours(loggedMinutes)}
                </span>
                <span className="font-mono-tabular text-sm text-[var(--cadence-text-muted)]">
                  / {formatMinutesToHours(profile.dailyTargetMinutes)}
                </span>
              </div>
              <div className="font-mono-tabular text-xs text-[var(--cadence-text-muted)]">
                {loggedMinutes >= profile.dailyTargetMinutes
                  ? surplusMinutes > 0
                    ? `+${formatMinutesCompact(surplusMinutes)} above target`
                    : 'Daily target reached'
                  : `${formatMinutesToHours(remainingMinutes)} (${formatMinutesCompact(remainingMinutes)}) remaining`}
              </div>
            </div>
          </div>

          <div className="hidden lg:block w-px h-28 bg-[var(--cadence-border)]" />

          {/* Pacing Status, Blocks Hit, Window Elapsed */}
          <div className="flex-1 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono-tabular font-semibold tracking-wide ${pacingBadgeStyle.bg}`}
              >
                {pacingBadgeStyle.icon}
                <span>{pacingStatus}</span>
              </div>

              <div className="flex items-center gap-4 text-xs text-[var(--cadence-text-muted)]">
                <span>
                  Blocks hit:{' '}
                  <strong className="font-mono-tabular text-[var(--cadence-text)]">
                    {blocksHitCount} / {activeTracks.length}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Focus score:{' '}
                  <strong className="font-mono-tabular text-[var(--cadence-text)]">
                    {ratingDraft > 0 ? `${ratingDraft}/5` : 'Unrated'}
                  </strong>
                </span>
              </div>
            </div>

            {/* Day Window Elapsed Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--cadence-text-muted)]">
                  Day window elapsed ({formatWindowRange(profile.dayStartMinute, profile.dayEndMinute)})
                </span>
                <span className="font-mono-tabular font-semibold text-[var(--cadence-text)]">
                  {selectedDateKey === todayKey
                    ? `${Math.round(windowElapsedFraction * 100)}% elapsed`
                    : selectedDateKey < todayKey
                      ? '100% elapsed'
                      : '0% elapsed'}
                </span>
              </div>

              <div className="relative h-2.5 w-full rounded-full bg-[var(--cadence-surface-highest)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--cadence-tertiary)] transition-all duration-300"
                  style={{
                    width: `${
                      selectedDateKey === todayKey
                        ? Math.round(windowElapsedFraction * 100)
                        : selectedDateKey < todayKey
                          ? 100
                          : 0
                    }%`,
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--cadence-text-muted)]">
                <span>Target pace benchmark</span>
                <span className="font-mono-tabular">
                  {Math.round(targetProgress * 100)}% logged vs{' '}
                  {selectedDateKey === todayKey
                    ? `${Math.round(windowElapsedFraction * 100)}% window`
                    : 'historical log'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Domain Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter focus tracks by domain"
          className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] overflow-x-auto max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={domainFilter === 'ALL'}
            onClick={() => setDomainFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              domainFilter === 'ALL'
                ? 'bg-[var(--cadence-surface-highest)] text-[var(--cadence-text)]'
                : 'text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)]'
            }`}
          >
            All ({activeTracks.length})
          </button>
          {DOMAINS.map((domain) => {
            const count = activeTracks.filter((t) => t.domain === domain).length;
            const active = domainFilter === domain;
            return (
              <button
                key={domain}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setDomainFilter(domain)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[var(--cadence-surface-highest)] text-[var(--cadence-text)]'
                    : 'text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)]'
                }`}
              >
                {DOMAIN_LABELS[domain]} ({count})
              </button>
            );
          })}
        </div>

        <span className="text-xs text-[var(--cadence-text-muted)]">
          Tap +15m, +30m, +1h or start live stopwatch
        </span>
      </div>

      {/* Focus Track Cards */}
      {filteredTracks.length === 0 ? (
        <div className="rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-8 text-center space-y-2">
          <p className="font-display text-base font-semibold">
            No active focus tracks in this filter
          </p>
          <p className="text-xs text-[var(--cadence-text-muted)]">
            Switch to All or create a new track in Milestones.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredTracks.map((track) => {
            const accentHex =
              theme === 'dark'
                ? ACCENT_HEX[track.accentColor]
                : ACCENT_LIGHT_HEX[track.accentColor];
            const loggedForTrack = currentLog?.trackMinutes[track.id] ?? 0;
            const denom = track.maxTargetMinutes || track.minTargetMinutes || 60;
            const trackPct = Math.min(100, Math.round((loggedForTrack / denom) * 100));
            const hitMin =
              track.minTargetMinutes > 0 && loggedForTrack >= track.minTargetMinutes;
            const isTimerRunningHere = profile.activeTimerTrackId === track.id;
            const trackMilestones = milestonesByTrack[track.id] || [];
            const openMilestonesCount = trackMilestones.filter((m) => !m.completed).length;
            const doneMilestonesCount = trackMilestones.length - openMilestonesCount;
            const isExpanded = Boolean(expandedTrackIds[track.id]);
            const isCustomOpen = customInputTrackId === track.id;

            return (
              <article
                key={track.id}
                className="rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-5 flex flex-col justify-between gap-4"
              >
                {/* Header Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-10 rounded-full shrink-0 mt-0.5"
                      style={{ backgroundColor: accentHex }}
                    />
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-bold tracking-tight truncate">
                        {track.title}
                      </h2>
                      <div className="flex items-center gap-2 text-xs text-[var(--cadence-text-muted)] flex-wrap">
                        <span>{DOMAIN_LABELS[track.domain]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {formatTargetRangeLabel(
                            track.minTargetMinutes,
                            track.maxTargetMinutes,
                            track.flexible
                          )}
                        </span>
                        {hitMin && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[var(--cadence-primary)]">
                              Target hit
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyTrackId === track.id}
                    onClick={() => void handleTimerToggle(track)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isTimerRunningHere
                        ? 'bg-[var(--cadence-rose-container)] text-[var(--cadence-on-rose-container)] border border-[var(--cadence-rose)]/40'
                        : 'border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] text-[var(--cadence-text)] hover:border-[var(--cadence-primary)]'
                    }`}
                  >
                    {isTimerRunningHere ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Stop &amp; Log</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Start</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Progress Bar & Logged Minutes */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-tabular font-semibold text-[var(--cadence-text)]">
                      {formatMinutesCompact(loggedForTrack)} logged
                    </span>
                    <span className="font-mono-tabular text-[var(--cadence-text-muted)]">
                      {trackPct}% of {formatMinutesCompact(denom)}
                    </span>
                  </div>

                  <div className="h-2 w-full rounded-full bg-[var(--cadence-surface-highest)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${trackPct}%`,
                        backgroundColor: accentHex,
                      }}
                    />
                  </div>
                </div>

                {/* Quick Log Actions */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[15, 30, 60].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        disabled={busyTrackId === track.id}
                        onClick={() => void handleQuickAdjust(track, mins)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--cadence-border)] bg-[var(--cadence-surface-high)] hover:border-[var(--cadence-outline)] font-mono-tabular text-xs font-semibold text-[var(--cadence-text)] transition-colors cursor-pointer"
                      >
                        {mins === 60 ? '+1h' : `+${mins}m`}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setCustomInputTrackId(isCustomOpen ? null : track.id);
                        setCustomMinutesValue('30');
                      }}
                      className={`px-3 py-1.5 rounded-lg border font-mono-tabular text-xs font-semibold transition-colors cursor-pointer ${
                        isCustomOpen
                          ? 'border-[var(--cadence-primary)] bg-[var(--cadence-primary-container)] text-[var(--cadence-on-primary-container)]'
                          : 'border-[var(--cadence-border)] bg-[var(--cadence-surface-high)] text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)]'
                      }`}
                    >
                      ± Custom
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedTrackIds((prev) => ({
                        ...prev,
                        [track.id]: !prev[track.id],
                      }))
                    }
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:bg-[var(--cadence-surface-high)] transition-colors cursor-pointer"
                  >
                    <span className="font-mono-tabular">
                      {openMilestonesCount} open · {doneMilestonesCount} done
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Inline Custom Minutes Form */}
                {isCustomOpen && (
                  <form
                    onSubmit={(e) => void handleCustomAdjustSubmit(e, track)}
                    className="flex items-center gap-2 pt-2 border-t border-[var(--cadence-border)]"
                  >
                    <input
                      type="number"
                      step={5}
                      min={-1440}
                      max={1440}
                      value={customMinutesValue}
                      onChange={(e) => setCustomMinutesValue(e.target.value)}
                      placeholder="Minutes (e.g. 45 or -15)"
                      className="flex-1 min-w-0 rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3 py-1.5 font-mono-tabular text-xs text-[var(--cadence-text)] focus:outline-none focus:border-[var(--cadence-primary)]"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-xl bg-[var(--cadence-primary)] text-[#0B0F14] text-xs font-semibold hover:opacity-90 cursor-pointer"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomInputTrackId(null)}
                      className="px-2.5 py-1.5 rounded-xl text-xs text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                )}

                {/* Expandable Sub-Milestones */}
                {isExpanded && (
                  <div className="pt-3 border-t border-[var(--cadence-border)] space-y-3">
                    {trackMilestones.length === 0 ? (
                      <p className="text-xs text-[var(--cadence-text-muted)]">
                        No milestones attached to this track yet.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {trackMilestones.map((ms) => (
                          <li key={ms.id} className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                void toggleMilestoneCompleted(uid, ms.id, !ms.completed)
                              }
                              aria-label={
                                ms.completed
                                  ? `Mark ${ms.title} incomplete`
                                  : `Mark ${ms.title} complete`
                              }
                              className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                ms.completed
                                  ? 'bg-[var(--cadence-primary)] border-[var(--cadence-primary)] text-[#0B0F14]'
                                  : 'border-[var(--cadence-outline)] hover:border-[var(--cadence-primary)]'
                              }`}
                            >
                              {ms.completed && <Check className="w-3 h-3 stroke-[3]" />}
                            </button>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-xs font-medium ${
                                  ms.completed
                                    ? 'line-through text-[var(--cadence-text-muted)]'
                                    : 'text-[var(--cadence-text)]'
                                }`}
                              >
                                {ms.title}
                              </p>
                              <div className="text-[11px] text-[var(--cadence-text-muted)] font-mono-tabular">
                                {ms.priority}
                                {ms.targetDateKey ? ` · Due ${ms.targetDateKey}` : ''}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    <form
                      onSubmit={(e) => void handleQuickAddMilestone(e, track)}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={newMilestoneTitleByTrack[track.id] || ''}
                        onChange={(e) =>
                          setNewMilestoneTitleByTrack((prev) => ({
                            ...prev,
                            [track.id]: e.target.value,
                          }))
                        }
                        maxLength={200}
                        placeholder="Add sub-milestone..."
                        className="flex-1 min-w-0 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface-high)] px-3 py-1.5 text-xs text-[var(--cadence-text)] placeholder:text-[var(--cadence-text-muted)] focus:outline-none focus:border-[var(--cadence-primary)]"
                      />
                      <button
                        type="submit"
                        aria-label="Add milestone"
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface-high)] hover:border-[var(--cadence-primary)] text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Daily Reflection Card */}
      <section className="rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              Daily Reflection
            </h2>
            <p className="text-xs text-[var(--cadence-text-muted)]">
              Capture wins, friction points, and rate your focus quality for {selectedDateKey}.
            </p>
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="Focus rating">
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= ratingDraft;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingDraft(star === ratingDraft ? 0 : star)}
                  aria-label={`Rate focus ${star} out of 5`}
                  className="p-1.5 rounded-lg hover:bg-[var(--cadence-surface-high)] transition-colors cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      filled
                        ? 'fill-[var(--cadence-secondary)] text-[var(--cadence-secondary)]'
                        : 'text-[var(--cadence-outline)]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveReflection(e)} className="space-y-3">
          <textarea
            rows={3}
            maxLength={4000}
            value={reflectionDraft}
            onChange={(e) => setReflectionDraft(e.target.value)}
            placeholder="What moved the needle today? What will make tomorrow sharper?"
            className="w-full rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface-high)] px-4 py-3 text-sm text-[var(--cadence-text)] placeholder:text-[var(--cadence-text-muted)] focus:outline-none focus:border-[var(--cadence-primary)] resize-y"
          />

          <div className="flex items-center justify-between gap-4">
            <span className="text-xs text-[var(--cadence-text-muted)]">
              {reflectionDirty ? 'Unsaved edits' : 'Synced with Firestore'}
            </span>
            <button
              type="submit"
              disabled={savingReflection}
              className="px-4 py-2 rounded-xl bg-[var(--cadence-primary)] text-[#0B0F14] text-xs font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {savingReflection ? 'Saving...' : 'Save Reflection'}
            </button>
          </div>
        </form>
      </section>

      {/* Switch Active Timer Modal */}
      {pendingSwitchTrack && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 space-y-4">
            <h3 className="font-display text-lg font-bold">
              Switch active stopwatch?
            </h3>
            <p className="text-sm text-[var(--cadence-text-muted)]">
              Another focus session is currently running. Would you like to log its
              elapsed minutes to today before starting{' '}
              <strong className="text-[var(--cadence-text)]">
                {pendingSwitchTrack.title}
              </strong>
              ?
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingSwitchTrack(null)}
                className="px-3.5 py-2 rounded-xl border border-[var(--cadence-border)] text-xs font-medium text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSwitchConfirm(false)}
                className="px-3.5 py-2 rounded-xl border border-[var(--cadence-rose)]/40 bg-[var(--cadence-rose-container)] text-xs font-semibold text-[var(--cadence-on-rose-container)] cursor-pointer"
              >
                Discard &amp; Switch
              </button>
              <button
                type="button"
                onClick={() => void handleSwitchConfirm(true)}
                className="px-4 py-2 rounded-xl bg-[var(--cadence-primary)] text-[#0B0F14] text-xs font-semibold cursor-pointer"
              >
                Log &amp; Switch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
