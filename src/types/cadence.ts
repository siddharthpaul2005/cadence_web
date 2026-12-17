export type Domain = 'CAREER' | 'ACADEMIC' | 'RESEARCH' | 'LIFE';

export type Priority = 'HIGH' | 'MEDIUM' | 'LOW';

export type AccentColor =
  | 'teal'
  | 'indigo'
  | 'amber'
  | 'violet'
  | 'emerald'
  | 'sky'
  | 'rose'
  | 'gold';

export interface UserScheduleProfile {
  userId: string;
  dayStartMinute: number;
  dayEndMinute: number;
  dailyTargetMinutes: number;
  weeklyTargetDays: number;
  seededDefaults: boolean;
  activeTimerTrackId: string;
  activeTimerStartEpochMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FocusTrack {
  id: string;
  userId: string;
  title: string;
  domain: Domain;
  minTargetMinutes: number;
  maxTargetMinutes: number;
  accentColor: AccentColor;
  sortOrder: number;
  flexible: boolean;
  archived: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Milestone {
  id: string;
  userId: string;
  trackId: string;
  title: string;
  notes: string;
  domain: Domain;
  priority: Priority;
  completed: boolean;
  targetDateKey: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyLog {
  id: string;
  userId: string;
  dateKey: string;
  totalMinutes: number;
  trackMinutes: Record<string, number>;
  reflectionNote: string;
  focusRating: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PacingStatus =
  | 'NON-NEGOTIABLE COMPLETE'
  | 'LOGGED FOR DAY'
  | 'ON PACE'
  | 'PUSH REQUIRED';

export type NavTab = 'today' | 'weekly' | 'milestones';
