import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Star,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  ACCENT_HEX,
  ACCENT_LIGHT_HEX,
  DOMAINS,
  DOMAIN_LABELS,
} from '../constants/cadence';
import type { ThemeMode } from '../hooks/useTheme';
import type {
  DailyLog,
  Domain,
  FocusTrack,
  UserScheduleProfile,
} from '../types/cadence';
import {
  addDaysToDateKey,
  formatMinutesCompact,
  formatMinutesToHours,
  formatShortMonthDay,
  formatWeekdayShort,
  formatWeekRangeLabel,
  getMondayWeekStartKey,
  getTodayDateKey,
  getWeekDateKeys,
} from '../utils/time';

interface WeeklyViewProps {
  theme: ThemeMode;
  profile: UserScheduleProfile;
  tracks: FocusTrack[];
  dailyLogsByDate: Record<string, DailyLog>;
  onJumpToDateInToday: (dateKey: string) => void;
}

export function WeeklyView({
  theme,
  profile,
  tracks,
  dailyLogsByDate,
  onJumpToDateInToday,
}: WeeklyViewProps) {
  const todayKey = getTodayDateKey();
  const currentWeekStart = getMondayWeekStartKey(todayKey);

  const [weekStartKey, setWeekStartKey] = useState(currentWeekStart);
  const [inspectedDateKey, setInspectedDateKey] = useState(todayKey);

  const weekDateKeys = useMemo(
    () => getWeekDateKeys(weekStartKey),
    [weekStartKey]
  );

  // Keep inspectedDateKey inside current displayed week when switching weeks
  useEffect(() => {
    if (!weekDateKeys.includes(inspectedDateKey)) {
      setInspectedDateKey(
        weekDateKeys.includes(todayKey) ? todayKey : weekDateKeys[0]
      );
    }
  }, [weekDateKeys, inspectedDateKey, todayKey]);

  const trackById = useMemo(() => {
    const map: Record<string, FocusTrack> = {};
    for (const t of tracks) map[t.id] = t;
    return map;
  }, [tracks]);

  // Streak counter: consecutive days hitting dailyTargetMinutes ending today or yesterday
  const streakDays = useMemo(() => {
    const target = profile.dailyTargetMinutes;
    if (target <= 0) return 0;

    let cursor = todayKey;
    const todayHit = (dailyLogsByDate[todayKey]?.totalMinutes ?? 0) >= target;
    if (!todayHit) {
      cursor = addDaysToDateKey(todayKey, -1);
    }

    let streak = 0;
    for (let i = 0; i < 366; i += 1) {
      const log = dailyLogsByDate[cursor];
      if (!log || log.totalMinutes < target) {
        break;
      }
      streak += 1;
      cursor = addDaysToDateKey(cursor, -1);
    }
    return streak;
  }, [dailyLogsByDate, profile.dailyTargetMinutes, todayKey]);

  const weekStats = useMemo(() => {
    let totalMinutes = 0;
    let daysHit = 0;
    const domainMinutes: Record<Domain, number> = {
      CAREER: 0,
      RESEARCH: 0,
      ACADEMIC: 0,
      LIFE: 0,
    };
    const trackWeekMinutes: Record<string, number> = {};

    for (const dateKey of weekDateKeys) {
      const log = dailyLogsByDate[dateKey];
      if (!log) continue;
      totalMinutes += log.totalMinutes;
      if (log.totalMinutes >= profile.dailyTargetMinutes) {
        daysHit += 1;
      }
      for (const [trackId, mins] of Object.entries(log.trackMinutes)) {
        const cleanMins = Math.max(0, Math.round(mins || 0));
        trackWeekMinutes[trackId] = (trackWeekMinutes[trackId] || 0) + cleanMins;
        const track = trackById[trackId];
        if (track) {
          domainMinutes[track.domain] += cleanMins;
        }
      }
    }

    const weeklyTargetMinutes =
      profile.dailyTargetMinutes * profile.weeklyTargetDays;
    return {
      totalMinutes,
      daysHit,
      weeklyTargetMinutes,
      domainMinutes,
      trackWeekMinutes,
    };
  }, [
    weekDateKeys,
    dailyLogsByDate,
    profile.dailyTargetMinutes,
    profile.weeklyTargetDays,
    trackById,
  ]);

  const chartMaxMinutes = useMemo(() => {
    const maxLogged = Math.max(
      0,
      ...weekDateKeys.map((dk) => dailyLogsByDate[dk]?.totalMinutes ?? 0)
    );
    return Math.max(profile.dailyTargetMinutes * 1.15, maxLogged * 1.1, 120);
  }, [weekDateKeys, dailyLogsByDate, profile.dailyTargetMinutes]);

  const inspectedLog = dailyLogsByDate[inspectedDateKey];
  const activeTracks = useMemo(
    () => tracks.filter((t) => !t.archived),
    [tracks]
  );

  const totalDomainMinutes = Object.values(weekStats.domainMinutes).reduce(
    (s, v) => s + v,
    0
  );

  return (
    <div className="space-y-6">
      {/* Week Switcher Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-1">
            <button
              type="button"
              onClick={() => setWeekStartKey(addDaysToDateKey(weekStartKey, -7))}
              aria-label="Previous week"
              className="p-2 rounded-lg text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:bg-[var(--cadence-surface-high)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekStartKey(addDaysToDateKey(weekStartKey, 7))}
              aria-label="Next week"
              className="p-2 rounded-lg text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:bg-[var(--cadence-surface-high)] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {formatWeekRangeLabel(weekStartKey)}
            </h1>
            <p className="text-xs text-[var(--cadence-text-muted)]">
              Weekly output, daily target threshold, and track attainment
            </p>
          </div>
        </div>

        {weekStartKey !== currentWeekStart && (
          <button
            type="button"
            onClick={() => setWeekStartKey(currentWeekStart)}
            className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-[var(--cadence-primary)]/40 bg-[var(--cadence-primary-container)] text-xs font-semibold text-[var(--cadence-on-primary-container)] hover:opacity-90 transition-opacity cursor-pointer"
          >
            This Week
          </button>
        )}
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--cadence-text-muted)]">
            <span>Active Streak</span>
            <Flame className="w-4 h-4 text-[var(--cadence-secondary)]" />
          </div>
          <div className="font-display text-3xl font-bold tabular-nums">
            {streakDays} {streakDays === 1 ? 'day' : 'days'}
          </div>
          <div className="text-xs text-[var(--cadence-text-muted)]">
            Target {formatMinutesToHours(profile.dailyTargetMinutes)}/day
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-5 space-y-1.5">
          <div className="text-xs text-[var(--cadence-text-muted)]">
            Weekly Logged
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold tabular-nums">
              {formatMinutesToHours(weekStats.totalMinutes)}
            </span>
            <span className="font-mono-tabular text-xs text-[var(--cadence-text-muted)]">
              / {formatMinutesToHours(weekStats.weeklyTargetMinutes)}
            </span>
          </div>
          <div className="font-mono-tabular text-xs text-[var(--cadence-primary)]">
            {weekStats.weeklyTargetMinutes > 0
              ? `${Math.round((weekStats.totalMinutes / weekStats.weeklyTargetMinutes) * 100)}% of weekly goal`
              : '0%'}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-5 space-y-1.5">
          <div className="text-xs text-[var(--cadence-text-muted)]">
            Days Hit
          </div>
          <div className="font-display text-3xl font-bold tabular-nums">
            {weekStats.daysHit} / {profile.weeklyTargetDays}
          </div>
          <div className="text-xs text-[var(--cadence-text-muted)]">
            Non-negotiable target days
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-5 space-y-1.5">
          <div className="text-xs text-[var(--cadence-text-muted)]">
            Daily Average
          </div>
          <div className="font-display text-3xl font-bold tabular-nums">
            {formatMinutesToHours(Math.round(weekStats.totalMinutes / 7))}
          </div>
          <div className="text-xs text-[var(--cadence-text-muted)]">
            Across 7 calendar days
          </div>
        </div>
      </div>

      {/* Interactive 7-Day Bar Chart + Selected Day Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section className="lg:col-span-7 rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight">
                7-Day Output
              </h2>
              <p className="text-xs text-[var(--cadence-text-muted)]">
                Click any day bar to inspect tracks &amp; reflection
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-[var(--cadence-text-muted)]">
              Target line: {formatMinutesToHours(profile.dailyTargetMinutes)}
            </span>
          </div>

          <div className="relative h-64 pt-6 flex items-end justify-between gap-2 sm:gap-3">
            {/* Dashed Daily Target Threshold Line */}
            <div
              aria-hidden="true"
              className="absolute left-0 right-0 border-t border-dashed border-[var(--cadence-primary)]/70 pointer-events-none z-10"
              style={{
                bottom: `${Math.min(
                  92,
                  Math.max(8, (profile.dailyTargetMinutes / chartMaxMinutes) * 100)
                )}%`,
              }}
            >
              <span className="absolute -top-5 right-0 font-mono-tabular text-[10px] font-semibold text-[var(--cadence-primary)] bg-[var(--cadence-surface)] px-1">
                {formatMinutesToHours(profile.dailyTargetMinutes)}
              </span>
            </div>

            {weekDateKeys.map((dk) => {
              const mins = dailyLogsByDate[dk]?.totalMinutes ?? 0;
              const hit = mins >= profile.dailyTargetMinutes;
              const heightPct = Math.max(
                mins > 0 ? 4 : 0,
                Math.min(100, (mins / chartMaxMinutes) * 100)
              );
              const isSelected = dk === inspectedDateKey;
              const isToday = dk === todayKey;

              return (
                <button
                  key={dk}
                  type="button"
                  onClick={() => setInspectedDateKey(dk)}
                  className={`flex-1 h-full flex flex-col justify-end items-center gap-2 rounded-xl p-1.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--cadence-surface-high)] ring-1 ring-[var(--cadence-outline)]'
                      : 'hover:bg-[var(--cadence-surface-high)]/60'
                  }`}
                >
                  <span className="font-mono-tabular text-[11px] font-semibold text-[var(--cadence-text-muted)]">
                    {mins > 0 ? formatMinutesToHours(mins) : '0h'}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className="w-full max-w-[42px] rounded-t-lg transition-all duration-300"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: hit
                          ? 'var(--cadence-primary)'
                          : mins > 0
                            ? 'var(--cadence-secondary)'
                            : 'var(--cadence-surface-highest)',
                        minHeight: '4px',
                      }}
                    />
                  </div>
                  <div className="text-center">
                    <div
                      className={`text-xs font-semibold ${
                        isToday
                          ? 'text-[var(--cadence-primary)]'
                          : 'text-[var(--cadence-text)]'
                      }`}
                    >
                      {formatWeekdayShort(dk)}
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[var(--cadence-text-muted)]">
                      {formatShortMonthDay(dk)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Day Inspector */}
        <section className="lg:col-span-5 rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[var(--cadence-text-muted)]">
                  Day Inspector
                </div>
                <h3 className="font-display text-xl font-bold tracking-tight">
                  {formatWeekdayShort(inspectedDateKey)},{' '}
                  {formatShortMonthDay(inspectedDateKey)}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => onJumpToDateInToday(inspectedDateKey)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--cadence-primary)]/40 bg-[var(--cadence-primary-container)] text-xs font-semibold text-[var(--cadence-on-primary-container)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open in Today</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between py-2.5 border-y border-[var(--cadence-border)] text-xs">
              <span className="font-mono-tabular font-semibold text-sm">
                {formatMinutesCompact(inspectedLog?.totalMinutes ?? 0)} logged
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-3.5 h-3.5 ${
                      s <= (inspectedLog?.focusRating ?? 0)
                        ? 'fill-[var(--cadence-secondary)] text-[var(--cadence-secondary)]'
                        : 'text-[var(--cadence-outline)]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Track breakdown for inspected day */}
            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {!inspectedLog || inspectedLog.totalMinutes === 0 ? (
                <p className="text-xs text-[var(--cadence-text-muted)] py-2">
                  No deep work logged on this date yet.
                </p>
              ) : (
                Object.entries(inspectedLog.trackMinutes)
                  .filter(([, mins]) => mins > 0)
                  .sort((a, b) => b[1] - a[1])
                  .map(([trackId, mins]) => {
                    const tr = trackById[trackId];
                    const hex = tr
                      ? theme === 'dark'
                        ? ACCENT_HEX[tr.accentColor]
                        : ACCENT_LIGHT_HEX[tr.accentColor]
                      : 'var(--cadence-primary)';
                    return (
                      <div
                        key={trackId}
                        className="flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: hex }}
                          />
                          <span className="truncate font-medium">
                            {tr ? tr.title : trackId}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-[var(--cadence-text-muted)] shrink-0">
                          {formatMinutesCompact(mins)}
                        </span>
                      </div>
                    );
                  })
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface-high)] p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-[var(--cadence-text-muted)]">
              Reflection Note
            </div>
            <p className="text-xs text-[var(--cadence-text)] leading-relaxed line-clamp-3">
              {inspectedLog?.reflectionNote?.trim()
                ? inspectedLog.reflectionNote
                : 'No reflection recorded for this day.'}
            </p>
          </div>
        </section>
      </div>

      {/* Domain Breakdown & Per-Track Weekly Attainment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              Domain Breakdown
            </h2>
            <p className="text-xs text-[var(--cadence-text-muted)]">
              Distribution of focus hours this week
            </p>
          </div>

          <div className="space-y-3.5">
            {DOMAINS.map((domain) => {
              const mins = weekStats.domainMinutes[domain];
              const share =
                totalDomainMinutes > 0
                  ? Math.round((mins / totalDomainMinutes) * 100)
                  : 0;
              return (
                <div key={domain} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{DOMAIN_LABELS[domain]}</span>
                    <span className="font-mono-tabular text-[var(--cadence-text-muted)]">
                      {formatMinutesToHours(mins)} · {share}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--cadence-surface-highest)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--cadence-primary)] transition-all duration-300"
                      style={{ width: `${share}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-7 rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              Per-Track Weekly Attainment
            </h2>
            <p className="text-xs text-[var(--cadence-text-muted)]">
              Compared against {profile.weeklyTargetDays}-day minimum target volume
            </p>
          </div>

          <div className="space-y-3.5">
            {activeTracks.map((track) => {
              const logged = weekStats.trackWeekMinutes[track.id] ?? 0;
              const weeklyMin =
                track.minTargetMinutes * profile.weeklyTargetDays;
              const pct =
                weeklyMin > 0
                  ? Math.min(100, Math.round((logged / weeklyMin) * 100))
                  : logged > 0
                    ? 100
                    : 0;
              const hex =
                theme === 'dark'
                  ? ACCENT_HEX[track.accentColor]
                  : ACCENT_LIGHT_HEX[track.accentColor];

              return (
                <div key={track.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: hex }}
                      />
                      <span className="font-semibold truncate">{track.title}</span>
                      <span className="text-[var(--cadence-text-muted)] hidden sm:inline">
                        · {DOMAIN_LABELS[track.domain]}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-[var(--cadence-text-muted)] shrink-0">
                      {formatMinutesToHours(logged)} /{' '}
                      {formatMinutesToHours(weeklyMin)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--cadence-surface-highest)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: hex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
