import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PROFILE_VALUES } from '../constants/cadence';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { ensureSeededUser } from '../services/cadenceService';
import type {
  DailyLog,
  FocusTrack,
  Milestone,
  UserScheduleProfile,
} from '../types/cadence';

export function useCadenceData() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserScheduleProfile | null>(null);
  const [tracks, setTracks] = useState<FocusTrack[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const seededUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setTracks([]);
        setMilestones([]);
        setDailyLogs([]);
        setDataLoading(false);
        seededUidRef.current = null;
      } else {
        setDataLoading(true);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;

    let cancelled = false;
    if (seededUidRef.current !== uid) {
      seededUidRef.current = uid;
      setSeeding(true);
      void ensureSeededUser(uid)
        .catch((err) => {
          console.error('Seeding error:', err);
        })
        .finally(() => {
          if (!cancelled) setSeeding(false);
        });
    }

    const userDocPath = `users/${uid}`;
    const tracksPath = `users/${uid}/tracks`;
    const milestonesPath = `users/${uid}/milestones`;
    const logsPath = `users/${uid}/dailyLogs`;

    let profileLoaded = false;
    let tracksLoaded = false;
    const markReady = () => {
      if (profileLoaded && tracksLoaded && !cancelled) {
        setDataLoading(false);
      }
    };

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        profileLoaded = true;
        if (snap.exists()) {
          const d = snap.data();
          setProfile({
            userId: String(d.userId || uid),
            dayStartMinute:
              typeof d.dayStartMinute === 'number'
                ? d.dayStartMinute
                : DEFAULT_PROFILE_VALUES.dayStartMinute,
            dayEndMinute:
              typeof d.dayEndMinute === 'number'
                ? d.dayEndMinute
                : DEFAULT_PROFILE_VALUES.dayEndMinute,
            dailyTargetMinutes:
              typeof d.dailyTargetMinutes === 'number'
                ? d.dailyTargetMinutes
                : DEFAULT_PROFILE_VALUES.dailyTargetMinutes,
            weeklyTargetDays:
              typeof d.weeklyTargetDays === 'number'
                ? d.weeklyTargetDays
                : DEFAULT_PROFILE_VALUES.weeklyTargetDays,
            seededDefaults: Boolean(d.seededDefaults),
            activeTimerTrackId:
              typeof d.activeTimerTrackId === 'string' ? d.activeTimerTrackId : '',
            activeTimerStartEpochMs:
              typeof d.activeTimerStartEpochMs === 'number' ? d.activeTimerStartEpochMs : 0,
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          });
        } else {
          setProfile({
            userId: uid,
            dayStartMinute: DEFAULT_PROFILE_VALUES.dayStartMinute,
            dayEndMinute: DEFAULT_PROFILE_VALUES.dayEndMinute,
            dailyTargetMinutes: DEFAULT_PROFILE_VALUES.dailyTargetMinutes,
            weeklyTargetDays: DEFAULT_PROFILE_VALUES.weeklyTargetDays,
            seededDefaults: false,
            activeTimerTrackId: '',
            activeTimerStartEpochMs: 0,
          });
        }
        markReady();
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userDocPath);
      }
    );

    const tracksQuery = query(
      collection(db, 'users', uid, 'tracks'),
      where('userId', '==', uid),
      limit(100)
    );
    const unsubTracks = onSnapshot(
      tracksQuery,
      (snapshot) => {
        tracksLoaded = true;
        const list: FocusTrack[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            userId: String(d.userId || uid),
            title: String(d.title || 'Untitled Track'),
            domain: d.domain || 'CAREER',
            minTargetMinutes: Number(d.minTargetMinutes ?? 0),
            maxTargetMinutes: Number(d.maxTargetMinutes ?? 0),
            accentColor: d.accentColor || 'teal',
            sortOrder: Number(d.sortOrder ?? 0),
            flexible: Boolean(d.flexible),
            archived: Boolean(d.archived),
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          };
        });
        list.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
        setTracks(list);
        markReady();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, tracksPath);
      }
    );

    const milestonesQuery = query(
      collection(db, 'users', uid, 'milestones'),
      where('userId', '==', uid),
      limit(300)
    );
    const unsubMilestones = onSnapshot(
      milestonesQuery,
      (snapshot) => {
        const list: Milestone[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            userId: String(d.userId || uid),
            trackId: String(d.trackId || ''),
            title: String(d.title || ''),
            notes: String(d.notes || ''),
            domain: d.domain || 'CAREER',
            priority: d.priority || 'MEDIUM',
            completed: Boolean(d.completed),
            targetDateKey: String(d.targetDateKey || ''),
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          };
        });
        const prioWeight: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
        list.sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          const pw = (prioWeight[a.priority] ?? 1) - (prioWeight[b.priority] ?? 1);
          if (pw !== 0) return pw;
          return a.title.localeCompare(b.title);
        });
        setMilestones(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, milestonesPath);
      }
    );

    const logsQuery = query(
      collection(db, 'users', uid, 'dailyLogs'),
      where('userId', '==', uid),
      limit(366)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snapshot) => {
        const list: DailyLog[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const rawMap =
            typeof d.trackMinutes === 'object' && d.trackMinutes !== null
              ? (d.trackMinutes as Record<string, unknown>)
              : {};
          const trackMinutes: Record<string, number> = {};
          for (const [k, v] of Object.entries(rawMap)) {
            trackMinutes[k] = Math.max(0, Math.round(Number(v) || 0));
          }
          return {
            id: docSnap.id,
            userId: String(d.userId || uid),
            dateKey: String(d.dateKey || docSnap.id),
            totalMinutes: Math.max(0, Math.round(Number(d.totalMinutes) || 0)),
            trackMinutes,
            reflectionNote: String(d.reflectionNote || ''),
            focusRating: Math.max(0, Math.min(5, Math.round(Number(d.focusRating) || 0))),
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          };
        });
        list.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
        setDailyLogs(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, logsPath);
      }
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubTracks();
      unsubMilestones();
      unsubLogs();
    };
  }, [authReady, uid]);

  const dailyLogsByDate = useMemo(() => {
    const map: Record<string, DailyLog> = {};
    for (const log of dailyLogs) {
      map[log.dateKey] = log;
    }
    return map;
  }, [dailyLogs]);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Sign out error:', err);
    }
  }, []);

  return {
    authReady,
    user,
    authLoading,
    authError,
    profile,
    tracks,
    milestones,
    dailyLogs,
    dailyLogsByDate,
    dataLoading: dataLoading || seeding,
    signInWithGoogle,
    signOutUser,
  };
}
