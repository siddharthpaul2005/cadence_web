import { Clock, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { updateScheduleProfile } from '../services/cadenceService';
import type { UserScheduleProfile } from '../types/cadence';
import {
  formatMinuteOfDay,
  formatMinutesToHours,
  getWindowTotalMinutes,
  parseTimeInputToMinute,
} from '../utils/time';

interface ScheduleSettingsModalProps {
  uid: string;
  profile: UserScheduleProfile;
  onClose: () => void;
}

const TARGET_PRESETS = [360, 480, 600, 720]; // 6h, 8h, 10h, 12h

export function ScheduleSettingsModal({
  uid,
  profile,
  onClose,
}: ScheduleSettingsModalProps) {
  const [startTime, setStartTime] = useState(() =>
    formatMinuteOfDay(profile.dayStartMinute)
  );
  const [endTime, setEndTime] = useState(() =>
    formatMinuteOfDay(profile.dayEndMinute)
  );
  const [dailyTargetMinutes, setDailyTargetMinutes] = useState(
    profile.dailyTargetMinutes
  );
  const [weeklyTargetDays, setWeeklyTargetDays] = useState(
    profile.weeklyTargetDays
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startMin = parseTimeInputToMinute(startTime);
  const endMin = parseTimeInputToMinute(endTime);
  const windowTotalMin = getWindowTotalMinutes(startMin, endMin);
  const isOvernight = endMin <= startMin;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await updateScheduleProfile(uid, {
        dayStartMinute: startMin,
        dayEndMinute: endMin,
        dailyTargetMinutes,
        weeklyTargetDays,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save schedule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-lg rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[var(--cadence-primary)]">
              <Clock className="w-4 h-4" />
              <span className="text-xs font-semibold tracking-wide">
                Schedule Settings
              </span>
            </div>
            <h2 className="font-display text-xl font-bold tracking-tight">
              Daily rhythm &amp; targets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close schedule settings"
            className="p-2 rounded-xl text-[var(--cadence-text-muted)] hover:bg-[var(--cadence-surface-high)] hover:text-[var(--cadence-text)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                Day Window Start
              </span>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3.5 py-2.5 font-mono-tabular text-sm text-[var(--cadence-text)] focus:outline-none focus:border-[var(--cadence-primary)]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                Day Window End
              </span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3.5 py-2.5 font-mono-tabular text-sm text-[var(--cadence-text)] focus:outline-none focus:border-[var(--cadence-primary)]"
              />
            </label>
          </div>

          <div className="rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface-high)] px-4 py-3 flex items-center justify-between text-xs">
            <span className="text-[var(--cadence-text-muted)]">
              Active window length{isOvernight ? ' (overnight schedule)' : ''}
            </span>
            <span className="font-mono-tabular font-semibold text-[var(--cadence-text)]">
              {formatMinutesToHours(windowTotalMin)} ({startTime}–{endTime})
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                Daily Non-Negotiable Target
              </span>
              <span className="font-mono-tabular text-sm font-semibold text-[var(--cadence-primary)]">
                {formatMinutesToHours(dailyTargetMinutes)} ({dailyTargetMinutes}m)
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {TARGET_PRESETS.map((preset) => {
                const active = dailyTargetMinutes === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDailyTargetMinutes(preset)}
                    className={`py-2 rounded-xl border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--cadence-primary)] bg-[var(--cadence-primary-container)] text-[var(--cadence-on-primary-container)]'
                        : 'border-[var(--cadence-border)] bg-[var(--cadence-surface-high)] text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)]'
                    }`}
                  >
                    {preset / 60}h
                  </button>
                );
              })}
            </div>

            <input
              type="range"
              min={60}
              max={960}
              step={15}
              value={dailyTargetMinutes}
              onChange={(e) => setDailyTargetMinutes(Number(e.target.value))}
              className="w-full accent-[var(--cadence-primary)] cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                Weekly Target Days
              </span>
              <span className="font-mono-tabular text-xs text-[var(--cadence-text)]">
                {weeklyTargetDays} / 7 days
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                const active = weeklyTargetDays === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setWeeklyTargetDays(day)}
                    className={`py-2 rounded-xl border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--cadence-primary)] bg-[var(--cadence-primary-container)] text-[var(--cadence-on-primary-container)]'
                        : 'border-[var(--cadence-border)] bg-[var(--cadence-surface-high)] text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[var(--cadence-rose)]/40 bg-[var(--cadence-rose-container)] px-3.5 py-2.5 text-xs text-[var(--cadence-on-rose-container)]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--cadence-border)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[var(--cadence-border)] text-sm font-medium text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[var(--cadence-primary)] text-[#0B0F14] text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
