import type { AccentColor, Domain, Priority } from '../types/cadence';

export const DEFAULT_PROFILE_VALUES = {
  dayStartMinute: 420, // 07:00
  dayEndMinute: 1380, // 23:00
  dailyTargetMinutes: 600, // 10h
  weeklyTargetDays: 7,
} as const;

export const DOMAINS: Domain[] = ['CAREER', 'RESEARCH', 'ACADEMIC', 'LIFE'];

export const DOMAIN_LABELS: Record<Domain, string> = {
  CAREER: 'Career',
  ACADEMIC: 'Academic',
  RESEARCH: 'Research',
  LIFE: 'Life',
};

export const PRIORITIES: Priority[] = ['HIGH', 'MEDIUM', 'LOW'];

export const PRIORITY_LABELS: Record<Priority, string> = {
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

export const ACCENT_COLORS: AccentColor[] = [
  'teal',
  'indigo',
  'amber',
  'violet',
  'emerald',
  'sky',
  'rose',
  'gold',
];

export const ACCENT_HEX: Record<AccentColor, string> = {
  teal: '#2DD4BF',
  indigo: '#818CF8',
  amber: '#F59E0B',
  violet: '#A78BFA',
  emerald: '#34D399',
  sky: '#38BDF8',
  rose: '#FB7185',
  gold: '#FBBF24',
};

export const ACCENT_LIGHT_HEX: Record<AccentColor, string> = {
  teal: '#0D9488',
  indigo: '#4F46E5',
  amber: '#D97706',
  violet: '#7C3AED',
  emerald: '#059669',
  sky: '#0284C7',
  rose: '#E11D48',
  gold: '#B45309',
};

export interface StarterTrackSeed {
  id: string;
  title: string;
  domain: Domain;
  minTargetMinutes: number;
  maxTargetMinutes: number;
  accentColor: AccentColor;
  sortOrder: number;
  flexible: boolean;
}

export const STARTER_TRACKS: StarterTrackSeed[] = [
  {
    id: 'track_dsa',
    title: 'DSA Daily',
    domain: 'CAREER',
    minTargetMinutes: 180,
    maxTargetMinutes: 240,
    accentColor: 'teal',
    sortOrder: 0,
    flexible: false,
  },
  {
    id: 'track_sysdesign',
    title: 'System Design',
    domain: 'CAREER',
    minTargetMinutes: 60,
    maxTargetMinutes: 60,
    accentColor: 'indigo',
    sortOrder: 1,
    flexible: false,
  },
  {
    id: 'track_springboot',
    title: 'Java / Spring Boot',
    domain: 'CAREER',
    minTargetMinutes: 60,
    maxTargetMinutes: 120,
    accentColor: 'amber',
    sortOrder: 2,
    flexible: false,
  },
  {
    id: 'track_python_ml',
    title: 'Python (Coding ML)',
    domain: 'RESEARCH',
    minTargetMinutes: 60,
    maxTargetMinutes: 60,
    accentColor: 'violet',
    sortOrder: 3,
    flexible: false,
  },
  {
    id: 'track_opensource',
    title: 'Open Source',
    domain: 'CAREER',
    minTargetMinutes: 120,
    maxTargetMinutes: 180,
    accentColor: 'emerald',
    sortOrder: 4,
    flexible: false,
  },
  {
    id: 'track_development',
    title: 'Development',
    domain: 'CAREER',
    minTargetMinutes: 120,
    maxTargetMinutes: 120,
    accentColor: 'sky',
    sortOrder: 5,
    flexible: false,
  },
  {
    id: 'track_memory',
    title: 'Memory Mastery',
    domain: 'LIFE',
    minTargetMinutes: 30,
    maxTargetMinutes: 120,
    accentColor: 'rose',
    sortOrder: 6,
    flexible: true,
  },
];

export interface StarterMilestoneSeed {
  id: string;
  trackId: string;
  title: string;
  notes: string;
  domain: Domain;
  priority: Priority;
}

export const STARTER_MILESTONES: StarterMilestoneSeed[] = [
  {
    id: 'ms_dsa_sliding_window',
    trackId: 'track_dsa',
    title: 'Master Sliding Window & Two Pointers patterns',
    notes: 'Solve 10 medium problems with optimal time and space complexity.',
    domain: 'CAREER',
    priority: 'HIGH',
  },
  {
    id: 'ms_dsa_graphs',
    trackId: 'track_dsa',
    title: 'Graph traversals, Dijkstra & topological sort',
    notes: 'Complete core shortest-path and cycle-detection drills.',
    domain: 'CAREER',
    priority: 'MEDIUM',
  },
  {
    id: 'ms_sysdesign_rate_limiter',
    trackId: 'track_sysdesign',
    title: 'Design distributed Rate Limiter & Consistent Hashing',
    notes: 'Document token bucket vs sliding window log trade-offs.',
    domain: 'CAREER',
    priority: 'HIGH',
  },
  {
    id: 'ms_springboot_jpa',
    trackId: 'track_springboot',
    title: 'Build production REST API with Spring Security & JPA',
    notes: 'Configure DTO validation, exception advice, and pagination.',
    domain: 'CAREER',
    priority: 'HIGH',
  },
  {
    id: 'ms_python_ml_autograd',
    trackId: 'track_python_ml',
    title: 'Implement gradient descent & micro-autograd in NumPy',
    notes: 'Verify numerical gradients against analytical backprop.',
    domain: 'RESEARCH',
    priority: 'HIGH',
  },
  {
    id: 'ms_opensource_pr',
    trackId: 'track_opensource',
    title: 'Land first merged PR in target OSS repository',
    notes: 'Reproduce issue locally, write regression tests, and submit clean diff.',
    domain: 'CAREER',
    priority: 'MEDIUM',
  },
  {
    id: 'ms_dev_shipping',
    trackId: 'track_development',
    title: 'Ship weekly feature milestone with full test coverage',
    notes: 'Keep PRs scoped and benchmark critical paths.',
    domain: 'CAREER',
    priority: 'MEDIUM',
  },
  {
    id: 'ms_memory_palace',
    trackId: 'track_memory',
    title: 'Daily spaced-repetition & memory palace drill',
    notes: 'Review active loci deck and recall sequence cleanly.',
    domain: 'LIFE',
    priority: 'LOW',
  },
];
