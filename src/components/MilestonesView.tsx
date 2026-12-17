import {
  Archive,
  ArchiveRestore,
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import {
  ACCENT_COLORS,
  ACCENT_HEX,
  ACCENT_LIGHT_HEX,
  DOMAINS,
  DOMAIN_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
} from '../constants/cadence';
import type { ThemeMode } from '../hooks/useTheme';
import {
  createFocusTrack,
  createMilestone,
  deleteFocusTrack,
  deleteMilestone,
  toggleMilestoneCompleted,
  updateFocusTrack,
  updateMilestone,
} from '../services/cadenceService';
import type {
  AccentColor,
  Domain,
  FocusTrack,
  Milestone,
  Priority,
} from '../types/cadence';
import { formatTargetRangeLabel } from '../utils/time';

interface MilestonesViewProps {
  uid: string;
  theme: ThemeMode;
  tracks: FocusTrack[];
  milestones: Milestone[];
  onToast: (message: string) => void;
}

export function MilestonesView({
  uid,
  theme,
  tracks,
  milestones,
  onToast,
}: MilestonesViewProps) {
  const [domainFilter, setDomainFilter] = useState<Domain | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'COMPLETED'>(
    'ALL'
  );
  const [trackFilter, setTrackFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchivedTracks, setShowArchivedTracks] = useState(false);

  // Track modal state
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [editingTrack, setEditingTrack] = useState<FocusTrack | null>(null);
  const [trackTitle, setTrackTitle] = useState('');
  const [trackDomain, setTrackDomain] = useState<Domain>('CAREER');
  const [trackMinM, setTrackMinM] = useState(60);
  const [trackMaxM, setTrackMaxM] = useState(120);
  const [trackAccent, setTrackAccent] = useState<AccentColor>('teal');
  const [trackFlexible, setTrackFlexible] = useState(false);
  const [trackSortOrder, setTrackSortOrder] = useState(0);
  const [savingTrack, setSavingTrack] = useState(false);

  // Milestone modal state
  const [msModalOpen, setMsModalOpen] = useState(false);
  const [editingMs, setEditingMs] = useState<Milestone | null>(null);
  const [msTrackId, setMsTrackId] = useState('');
  const [msTitle, setMsTitle] = useState('');
  const [msNotes, setMsNotes] = useState('');
  const [msDomain, setMsDomain] = useState<Domain>('CAREER');
  const [msPriority, setMsPriority] = useState<Priority>('MEDIUM');
  const [msTargetDate, setMsTargetDate] = useState('');
  const [savingMs, setSavingMs] = useState(false);

  // Delete confirmation modal
  const [deleteConfirm, setDeleteConfirm] = useState<{
    kind: 'track' | 'milestone';
    id: string;
    title: string;
  } | null>(null);

  const trackById = useMemo(() => {
    const map: Record<string, FocusTrack> = {};
    for (const t of tracks) map[t.id] = t;
    return map;
  }, [tracks]);

  const visibleTracks = useMemo(() => {
    return tracks.filter((t) => {
      if (!showArchivedTracks && t.archived) return false;
      if (domainFilter !== 'ALL' && t.domain !== domainFilter) return false;
      return true;
    });
  }, [tracks, showArchivedTracks, domainFilter]);

  const filteredMilestones = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return milestones.filter((ms) => {
      if (domainFilter !== 'ALL' && ms.domain !== domainFilter) return false;
      if (statusFilter === 'OPEN' && ms.completed) return false;
      if (statusFilter === 'COMPLETED' && !ms.completed) return false;
      if (trackFilter !== 'ALL' && ms.trackId !== trackFilter) return false;
      if (q) {
        const hay = `${ms.title} ${ms.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [milestones, domainFilter, statusFilter, trackFilter, searchQuery]);

  const openCreateTrack = () => {
    setEditingTrack(null);
    setTrackTitle('');
    setTrackDomain(domainFilter === 'ALL' ? 'CAREER' : domainFilter);
    setTrackMinM(60);
    setTrackMaxM(120);
    setTrackAccent('teal');
    setTrackFlexible(false);
    setTrackSortOrder(tracks.length);
    setTrackModalOpen(true);
  };

  const openEditTrack = (track: FocusTrack) => {
    setEditingTrack(track);
    setTrackTitle(track.title);
    setTrackDomain(track.domain);
    setTrackMinM(track.minTargetMinutes);
    setTrackMaxM(track.maxTargetMinutes);
    setTrackAccent(track.accentColor);
    setTrackFlexible(track.flexible);
    setTrackSortOrder(track.sortOrder);
    setTrackModalOpen(true);
  };

  const handleSaveTrack = async (e: FormEvent) => {
    e.preventDefault();
    if (!trackTitle.trim()) return;
    setSavingTrack(true);
    try {
      const normalizedMax = Math.max(trackMinM, trackMaxM);
      if (editingTrack) {
        await updateFocusTrack(uid, editingTrack.id, {
          title: trackTitle,
          domain: trackDomain,
          minTargetMinutes: trackMinM,
          maxTargetMinutes: normalizedMax,
          accentColor: trackAccent,
          sortOrder: trackSortOrder,
          flexible: trackFlexible,
          archived: editingTrack.archived,
        });
        onToast(`Updated "${trackTitle.trim()}"`);
      } else {
        await createFocusTrack(uid, {
          title: trackTitle,
          domain: trackDomain,
          minTargetMinutes: trackMinM,
          maxTargetMinutes: normalizedMax,
          accentColor: trackAccent,
          sortOrder: trackSortOrder,
          flexible: trackFlexible,
        });
        onToast(`Created track "${trackTitle.trim()}"`);
      }
      setTrackModalOpen(false);
    } finally {
      setSavingTrack(false);
    }
  };

  const handleToggleArchiveTrack = async (track: FocusTrack) => {
    await updateFocusTrack(uid, track.id, {
      title: track.title,
      domain: track.domain,
      minTargetMinutes: track.minTargetMinutes,
      maxTargetMinutes: track.maxTargetMinutes,
      accentColor: track.accentColor,
      sortOrder: track.sortOrder,
      flexible: track.flexible,
      archived: !track.archived,
    });
    onToast(track.archived ? `Restored "${track.title}"` : `Archived "${track.title}"`);
  };

  const openCreateMilestone = () => {
    const defaultTrack =
      tracks.find((t) => !t.archived && (trackFilter === 'ALL' || t.id === trackFilter)) ||
      tracks[0];
    setEditingMs(null);
    setMsTrackId(defaultTrack?.id || '');
    setMsTitle('');
    setMsNotes('');
    setMsDomain(defaultTrack?.domain || 'CAREER');
    setMsPriority('MEDIUM');
    setMsTargetDate('');
    setMsModalOpen(true);
  };

  const openEditMilestone = (ms: Milestone) => {
    setEditingMs(ms);
    setMsTrackId(ms.trackId);
    setMsTitle(ms.title);
    setMsNotes(ms.notes);
    setMsDomain(ms.domain);
    setMsPriority(ms.priority);
    setMsTargetDate(ms.targetDateKey);
    setMsModalOpen(true);
  };

  const handleSaveMilestone = async (e: FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim() || !msTrackId) return;
    setSavingMs(true);
    try {
      if (editingMs) {
        await updateMilestone(uid, editingMs.id, {
          trackId: msTrackId,
          title: msTitle,
          notes: msNotes,
          domain: msDomain,
          priority: msPriority,
          completed: editingMs.completed,
          targetDateKey: msTargetDate,
        });
        onToast(`Updated milestone "${msTitle.trim()}"`);
      } else {
        await createMilestone(uid, {
          trackId: msTrackId,
          title: msTitle,
          notes: msNotes,
          domain: msDomain,
          priority: msPriority,
          targetDateKey: msTargetDate,
        });
        onToast(`Added milestone "${msTitle.trim()}"`);
      }
      setMsModalOpen(false);
    } finally {
      setSavingMs(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    const target = deleteConfirm;
    setDeleteConfirm(null);
    if (target.kind === 'track') {
      await deleteFocusTrack(uid, target.id);
      onToast(`Deleted track "${target.title}"`);
    } else {
      await deleteMilestone(uid, target.id);
      onToast(`Deleted milestone "${target.title}"`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Tracks &amp; Milestones
          </h1>
          <p className="text-xs text-[var(--cadence-text-muted)]">
            Configure daily focus blocks and manage your execution roadmap
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={openCreateTrack}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface)] hover:border-[var(--cadence-primary)] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Track</span>
          </button>

          <button
            type="button"
            onClick={openCreateMilestone}
            disabled={tracks.length === 0}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--cadence-primary)] text-[#0B0F14] text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Milestone</span>
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div
            role="tablist"
            aria-label="Filter by domain"
            className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] overflow-x-auto max-w-full"
          >
            <button
              type="button"
              onClick={() => setDomainFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                domainFilter === 'ALL'
                  ? 'bg-[var(--cadence-surface-highest)] text-[var(--cadence-text)]'
                  : 'text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)]'
              }`}
            >
              All Domains
            </button>
            {DOMAINS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDomainFilter(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  domainFilter === d
                    ? 'bg-[var(--cadence-surface-highest)] text-[var(--cadence-text)]'
                    : 'text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)]'
                }`}
              >
                {DOMAIN_LABELS[d]}
              </button>
            ))}
          </div>

          <div
            role="tablist"
            aria-label="Filter by status"
            className="inline-flex items-center gap-1 p-1 rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)]"
          >
            {(['ALL', 'OPEN', 'COMPLETED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[var(--cadence-surface-highest)] text-[var(--cadence-text)]'
                    : 'text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)]'
                }`}
              >
                {st === 'ALL' ? 'All' : st === 'OPEN' ? 'Open' : 'Done'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-[var(--cadence-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search milestones..."
              className="w-full rounded-xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] pl-8 pr-3 py-2 text-xs text-[var(--cadence-text)] placeholder:text-[var(--cadence-text-muted)] focus:outline-none focus:border-[var(--cadence-primary)]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowArchivedTracks((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showArchivedTracks
                ? 'border-[var(--cadence-primary)] bg-[var(--cadence-primary-container)] text-[var(--cadence-on-primary-container)]'
                : 'border-[var(--cadence-border)] bg-[var(--cadence-surface)] text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)]'
            }`}
          >
            {showArchivedTracks ? 'Showing Archived' : 'Show Archived'}
          </button>
        </div>
      </div>

      {/* Focus Tracks Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold tracking-tight">
            Focus Tracks ({visibleTracks.length})
          </h2>
          {trackFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setTrackFilter('ALL')}
              className="text-xs font-semibold text-[var(--cadence-primary)] hover:underline cursor-pointer"
            >
              Clear track filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {visibleTracks.map((track) => {
            const hex =
              theme === 'dark'
                ? ACCENT_HEX[track.accentColor]
                : ACCENT_LIGHT_HEX[track.accentColor];
            const isSelected = trackFilter === track.id;
            const msCount = milestones.filter((m) => m.trackId === track.id).length;

            return (
              <div
                key={track.id}
                className={`rounded-2xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                  isSelected
                    ? 'border-[var(--cadence-primary)] bg-[var(--cadence-surface-high)]'
                    : 'border-[var(--cadence-border)] bg-[var(--cadence-surface)]'
                } ${track.archived ? 'opacity-65' : ''}`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setTrackFilter(isSelected ? 'ALL' : track.id)
                  }
                  className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                >
                  <span
                    className="w-1.5 h-9 rounded-full shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold truncate">
                      {track.title}
                      {track.archived ? ' (Archived)' : ''}
                    </div>
                    <div className="text-[11px] text-[var(--cadence-text-muted)] font-mono-tabular truncate">
                      {DOMAIN_LABELS[track.domain]} ·{' '}
                      {formatTargetRangeLabel(
                        track.minTargetMinutes,
                        track.maxTargetMinutes,
                        track.flexible
                      )}{' '}
                      · {msCount} ms
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditTrack(track)}
                    aria-label={`Edit ${track.title}`}
                    className="p-1.5 rounded-lg text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:bg-[var(--cadence-surface-high)] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleArchiveTrack(track)}
                    aria-label={
                      track.archived
                        ? `Unarchive ${track.title}`
                        : `Archive ${track.title}`
                    }
                    className="p-1.5 rounded-lg text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:bg-[var(--cadence-surface-high)] cursor-pointer"
                  >
                    {track.archived ? (
                      <ArchiveRestore className="w-3.5 h-3.5" />
                    ) : (
                      <Archive className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteConfirm({
                        kind: 'track',
                        id: track.id,
                        title: track.title,
                      })
                    }
                    aria-label={`Delete ${track.title}`}
                    className="p-1.5 rounded-lg text-[var(--cadence-text-muted)] hover:text-[var(--cadence-rose)] hover:bg-[var(--cadence-surface-high)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Milestones List */}
      <section className="rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--cadence-border)] flex items-center justify-between">
          <h2 className="font-display text-base font-bold tracking-tight">
            Milestones ({filteredMilestones.length})
          </h2>
          {trackFilter !== 'ALL' && trackById[trackFilter] && (
            <span className="text-xs text-[var(--cadence-text-muted)]">
              Filtered to {trackById[trackFilter].title}
            </span>
          )}
        </div>

        {filteredMilestones.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-medium">No milestones match the active filters</p>
            <button
              type="button"
              onClick={openCreateMilestone}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--cadence-primary)] text-[#0B0F14] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Milestone</span>
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--cadence-border)]">
            {filteredMilestones.map((ms) => {
              const parentTrack = trackById[ms.trackId];
              const hex = parentTrack
                ? theme === 'dark'
                  ? ACCENT_HEX[parentTrack.accentColor]
                  : ACCENT_LIGHT_HEX[parentTrack.accentColor]
                : 'var(--cadence-primary)';

              return (
                <li
                  key={ms.id}
                  className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-[var(--cadence-surface-high)]/40 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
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
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        ms.completed
                          ? 'bg-[var(--cadence-primary)] border-[var(--cadence-primary)] text-[#0B0F14]'
                          : 'border-[var(--cadence-outline)] hover:border-[var(--cadence-primary)]'
                      }`}
                    >
                      {ms.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>

                    <div className="min-w-0 space-y-1">
                      <div
                        className={`text-sm font-semibold ${
                          ms.completed
                            ? 'line-through text-[var(--cadence-text-muted)]'
                            : 'text-[var(--cadence-text)]'
                        }`}
                      >
                        {ms.title}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-[var(--cadence-text-muted)] flex-wrap">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: hex }}
                          />
                          <span>{parentTrack?.title || ms.trackId}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{DOMAIN_LABELS[ms.domain]}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            ms.priority === 'HIGH'
                              ? 'font-semibold text-[var(--cadence-secondary)]'
                              : ''
                          }
                        >
                          {PRIORITY_LABELS[ms.priority]} Priority
                        </span>
                        {ms.targetDateKey && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">
                              Target {ms.targetDateKey}
                            </span>
                          </>
                        )}
                      </div>

                      {ms.notes && (
                        <p className="text-xs text-[var(--cadence-text-muted)] leading-relaxed">
                          {ms.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditMilestone(ms)}
                      aria-label={`Edit ${ms.title}`}
                      className="p-2 rounded-lg text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] hover:bg-[var(--cadence-surface-high)] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteConfirm({
                          kind: 'milestone',
                          id: ms.id,
                          title: ms.title,
                        })
                      }
                      aria-label={`Delete ${ms.title}`}
                      className="p-2 rounded-lg text-[var(--cadence-text-muted)] hover:text-[var(--cadence-rose)] hover:bg-[var(--cadence-surface-high)] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Track Create/Edit Modal */}
      {trackModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold">
                {editingTrack ? 'Edit Focus Track' : 'New Focus Track'}
              </h3>
              <button
                type="button"
                onClick={() => setTrackModalOpen(false)}
                aria-label="Close track form"
                className="p-2 rounded-xl text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveTrack(e)} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                  Track Title
                </span>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={trackTitle}
                  onChange={(e) => setTrackTitle(e.target.value)}
                  placeholder="e.g. Distributed Systems"
                  className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[var(--cadence-primary)]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                    Domain
                  </span>
                  <select
                    value={trackDomain}
                    onChange={(e) => setTrackDomain(e.target.value as Domain)}
                    className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3 py-2.5 text-sm focus:outline-none focus:border-[var(--cadence-primary)]"
                  >
                    {DOMAINS.map((d) => (
                      <option key={d} value={d}>
                        {DOMAIN_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                    Sort Order
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={trackSortOrder}
                    onChange={(e) => setTrackSortOrder(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3.5 py-2.5 font-mono-tabular text-sm focus:outline-none focus:border-[var(--cadence-primary)]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                    Min Daily Minutes
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    step={15}
                    value={trackMinM}
                    onChange={(e) => setTrackMinM(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3.5 py-2.5 font-mono-tabular text-sm focus:outline-none focus:border-[var(--cadence-primary)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                    Max Daily Minutes
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    step={15}
                    value={trackMaxM}
                    onChange={(e) => setTrackMaxM(Number(e.target.value) || 0)}
                    className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3.5 py-2.5 font-mono-tabular text-sm focus:outline-none focus:border-[var(--cadence-primary)]"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                  Accent Color
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  {ACCENT_COLORS.map((c) => {
                    const hex =
                      theme === 'dark' ? ACCENT_HEX[c] : ACCENT_LIGHT_HEX[c];
                    const selected = trackAccent === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setTrackAccent(c)}
                        aria-label={`Select ${c} accent`}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                          selected ? 'ring-2 ring-offset-2 ring-[var(--cadence-text)] scale-105' : ''
                        }`}
                        style={{ backgroundColor: hex }}
                      >
                        {selected && <Check className="w-4 h-4 text-[#0B0F14] stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={trackFlexible}
                  onChange={(e) => setTrackFlexible(e.target.checked)}
                  className="w-4 h-4 accent-[var(--cadence-primary)]"
                />
                <span>Flexible block (fills remaining time in day)</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--cadence-border)]">
                <button
                  type="button"
                  onClick={() => setTrackModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--cadence-border)] text-xs font-medium text-[var(--cadence-text-muted)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTrack}
                  className="px-5 py-2 rounded-xl bg-[var(--cadence-primary)] text-[#0B0F14] text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  {savingTrack ? 'Saving...' : editingTrack ? 'Update Track' : 'Create Track'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Milestone Create/Edit Modal */}
      {msModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold">
                {editingMs ? 'Edit Milestone' : 'New Milestone'}
              </h3>
              <button
                type="button"
                onClick={() => setMsModalOpen(false)}
                aria-label="Close milestone form"
                className="p-2 rounded-xl text-[var(--cadence-text-muted)] hover:text-[var(--cadence-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveMilestone(e)} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                  Parent Focus Track
                </span>
                <select
                  value={msTrackId}
                  required
                  onChange={(e) => {
                    const id = e.target.value;
                    setMsTrackId(id);
                    const tr = trackById[id];
                    if (tr) setMsDomain(tr.domain);
                  }}
                  className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3 py-2.5 text-sm focus:outline-none focus:border-[var(--cadence-primary)]"
                >
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                  Milestone Title
                </span>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder="e.g. Ship consistent hashing lab"
                  className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[var(--cadence-primary)]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                  Notes
                </span>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={msNotes}
                  onChange={(e) => setMsNotes(e.target.value)}
                  placeholder="Scope, key criteria, or links..."
                  className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[var(--cadence-primary)] resize-y"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                    Domain
                  </span>
                  <select
                    value={msDomain}
                    onChange={(e) => setMsDomain(e.target.value as Domain)}
                    className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3 py-2.5 text-sm focus:outline-none focus:border-[var(--cadence-primary)]"
                  >
                    {DOMAINS.map((d) => (
                      <option key={d} value={d}>
                        {DOMAIN_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                    Priority
                  </span>
                  <select
                    value={msPriority}
                    onChange={(e) => setMsPriority(e.target.value as Priority)}
                    className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3 py-2.5 text-sm focus:outline-none focus:border-[var(--cadence-primary)]"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--cadence-text-muted)]">
                    Target Date
                  </span>
                  <input
                    type="date"
                    value={msTargetDate}
                    onChange={(e) => setMsTargetDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--cadence-outline)] bg-[var(--cadence-surface-high)] px-3 py-2.5 font-mono-tabular text-xs focus:outline-none focus:border-[var(--cadence-primary)]"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--cadence-border)]">
                <button
                  type="button"
                  onClick={() => setMsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[var(--cadence-border)] text-xs font-medium text-[var(--cadence-text-muted)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMs}
                  className="px-5 py-2 rounded-xl bg-[var(--cadence-primary)] text-[#0B0F14] text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  {savingMs ? 'Saving...' : editingMs ? 'Update Milestone' : 'Create Milestone'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--cadence-border)] bg-[var(--cadence-surface)] p-6 space-y-4">
            <h3 className="font-display text-lg font-bold">
              Delete {deleteConfirm.kind === 'track' ? 'focus track' : 'milestone'}?
            </h3>
            <p className="text-sm text-[var(--cadence-text-muted)]">
              Are you sure you want to permanently remove{' '}
              <strong className="text-[var(--cadence-text)]">
                {deleteConfirm.title}
              </strong>
              ?
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 rounded-xl border border-[var(--cadence-border)] text-xs font-medium text-[var(--cadence-text-muted)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-[var(--cadence-rose)] text-[#0B0F14] text-xs font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
