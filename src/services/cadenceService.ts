import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_PROFILE_VALUES,
  STARTER_MILESTONES,
  STARTER_TRACKS,
} from '../constants/cadence';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { AccentColor, Domain, Priority } from '../types/cadence';

function sanitizeIdPart(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.slice(0, 64) || 'item';
}

function generateDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${sanitizeIdPart(prefix)}_${rand}`;
}

export async function ensureSeededUser(uid: string): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const tracksCol = collection(db, 'users', uid, 'tracks');

  try {
    const userSnap = await getDoc(userRef);
    const existingData = userSnap.exists() ? userSnap.data() : null;

    if (existingData && existingData.seededDefaults === true) {
      return;
    }

    const existingTracksSnap = await getDocs(query(tracksCol, limit(1)));
    const hasTracks = !existingTracksSnap.empty;

    if (existingData && hasTracks) {
      // Existing Android user whose tracks already exist; do not overwrite tracks
      return;
    }

    // Seed tracks first (batch 1), then milestones + profile seededDefaults: true (batch 2)
    if (!hasTracks) {
      const tracksBatch = writeBatch(db);
      for (const track of STARTER_TRACKS) {
        const trackRef = doc(db, 'users', uid, 'tracks', track.id);
        tracksBatch.set(trackRef, {
          userId: uid,
          title: track.title,
          domain: track.domain,
          minTargetMinutes: Math.round(track.minTargetMinutes),
          maxTargetMinutes: Math.round(track.maxTargetMinutes),
          accentColor: track.accentColor,
          sortOrder: Math.round(track.sortOrder),
          flexible: track.flexible,
          archived: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await tracksBatch.commit();
    }

    const secondBatch = writeBatch(db);
    for (const ms of STARTER_MILESTONES) {
      const msRef = doc(db, 'users', uid, 'milestones', ms.id);
      secondBatch.set(msRef, {
        userId: uid,
        trackId: ms.trackId,
        title: ms.title,
        notes: ms.notes,
        domain: ms.domain,
        priority: ms.priority,
        completed: false,
        targetDateKey: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (!userSnap.exists()) {
      secondBatch.set(userRef, {
        userId: uid,
        dayStartMinute: DEFAULT_PROFILE_VALUES.dayStartMinute,
        dayEndMinute: DEFAULT_PROFILE_VALUES.dayEndMinute,
        dailyTargetMinutes: DEFAULT_PROFILE_VALUES.dailyTargetMinutes,
        weeklyTargetDays: DEFAULT_PROFILE_VALUES.weeklyTargetDays,
        seededDefaults: true,
        activeTimerTrackId: '',
        activeTimerStartEpochMs: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      secondBatch.update(userRef, {
        seededDefaults: true,
        updatedAt: serverTimestamp(),
      });
    }

    await secondBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateScheduleProfile(
  uid: string,
  input: {
    dayStartMinute: number;
    dayEndMinute: number;
    dailyTargetMinutes: number;
    weeklyTargetDays: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      dayStartMinute: Math.max(0, Math.min(1439, Math.round(input.dayStartMinute))),
      dayEndMinute: Math.max(0, Math.min(1439, Math.round(input.dayEndMinute))),
      dailyTargetMinutes: Math.max(15, Math.min(1440, Math.round(input.dailyTargetMinutes))),
      weeklyTargetDays: Math.max(1, Math.min(7, Math.round(input.weeklyTargetDays))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function startTrackTimer(uid: string, trackId: string): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      activeTimerTrackId: trackId,
      activeTimerStartEpochMs: Math.round(Date.now()),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function discardActiveTimer(uid: string): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      activeTimerTrackId: '',
      activeTimerStartEpochMs: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function commitActiveTimer(
  uid: string,
  dateKey: string
): Promise<{ trackId: string; minutesAdded: number } | null> {
  const userPath = `users/${uid}`;
  const logPath = `users/${uid}/dailyLogs/${dateKey}`;
  const userRef = doc(db, 'users', uid);
  const logRef = doc(db, 'users', uid, 'dailyLogs', dateKey);

  try {
    return await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) return null;

      const profile = userSnap.data();
      const trackId = typeof profile.activeTimerTrackId === 'string' ? profile.activeTimerTrackId : '';
      const startEpochMs =
        typeof profile.activeTimerStartEpochMs === 'number' ? profile.activeTimerStartEpochMs : 0;

      if (!trackId || startEpochMs <= 0) {
        return null;
      }

      const elapsedMs = Math.max(0, Date.now() - startEpochMs);
      const minutesToAdd = Math.max(1, Math.ceil(elapsedMs / 60000));

      const logSnap = await tx.get(logRef);
      const existingData = logSnap.exists() ? logSnap.data() : null;
      const existingTrackMinutes: Record<string, number> =
        existingData && typeof existingData.trackMinutes === 'object' && existingData.trackMinutes !== null
          ? { ...(existingData.trackMinutes as Record<string, number>) }
          : {};

      const prevTrackMin = Math.max(0, Math.round(existingTrackMinutes[trackId] || 0));
      existingTrackMinutes[trackId] = prevTrackMin + minutesToAdd;

      const totalMinutes = Object.values(existingTrackMinutes).reduce(
        (sum, v) => sum + Math.max(0, Math.round(Number(v) || 0)),
        0
      );

      tx.update(userRef, {
        activeTimerTrackId: '',
        activeTimerStartEpochMs: 0,
        updatedAt: serverTimestamp(),
      });

      if (logSnap.exists()) {
        tx.update(logRef, {
          totalMinutes,
          trackMinutes: existingTrackMinutes,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(logRef, {
          userId: uid,
          dateKey,
          totalMinutes,
          trackMinutes: existingTrackMinutes,
          reflectionNote: '',
          focusRating: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return { trackId, minutesAdded: minutesToAdd };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} -> ${logPath}`);
  }
}

export async function adjustTrackMinutes(
  uid: string,
  dateKey: string,
  trackId: string,
  deltaMinutes: number
): Promise<void> {
  const logPath = `users/${uid}/dailyLogs/${dateKey}`;
  const logRef = doc(db, 'users', uid, 'dailyLogs', dateKey);

  try {
    await runTransaction(db, async (tx) => {
      const logSnap = await tx.get(logRef);
      const existingData = logSnap.exists() ? logSnap.data() : null;
      const trackMinutes: Record<string, number> =
        existingData && typeof existingData.trackMinutes === 'object' && existingData.trackMinutes !== null
          ? { ...(existingData.trackMinutes as Record<string, number>) }
          : {};

      const current = Math.max(0, Math.round(trackMinutes[trackId] || 0));
      const next = Math.max(0, Math.min(1440, current + Math.round(deltaMinutes)));
      if (next === current && logSnap.exists()) {
        return;
      }
      trackMinutes[trackId] = next;

      const totalMinutes = Object.values(trackMinutes).reduce(
        (sum, v) => sum + Math.max(0, Math.round(Number(v) || 0)),
        0
      );

      if (logSnap.exists()) {
        tx.update(logRef, {
          totalMinutes,
          trackMinutes,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(logRef, {
          userId: uid,
          dateKey,
          totalMinutes,
          trackMinutes,
          reflectionNote: '',
          focusRating: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, logPath);
  }
}

export async function saveDailyReflection(
  uid: string,
  dateKey: string,
  reflectionNote: string,
  focusRating: number
): Promise<void> {
  const logPath = `users/${uid}/dailyLogs/${dateKey}`;
  const logRef = doc(db, 'users', uid, 'dailyLogs', dateKey);
  const cleanNote = reflectionNote.trim().slice(0, 4000);
  const cleanRating = Math.max(0, Math.min(5, Math.round(focusRating)));

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(logRef);
      if (snap.exists()) {
        tx.update(logRef, {
          reflectionNote: cleanNote,
          focusRating: cleanRating,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(logRef, {
          userId: uid,
          dateKey,
          totalMinutes: 0,
          trackMinutes: {},
          reflectionNote: cleanNote,
          focusRating: cleanRating,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, logPath);
  }
}

export async function createFocusTrack(
  uid: string,
  input: {
    title: string;
    domain: Domain;
    minTargetMinutes: number;
    maxTargetMinutes: number;
    accentColor: AccentColor;
    sortOrder: number;
    flexible: boolean;
  }
): Promise<string> {
  const id = generateDocId('track');
  const path = `users/${uid}/tracks/${id}`;
  const trackRef = doc(db, 'users', uid, 'tracks', id);
  const minT = Math.max(0, Math.min(1440, Math.round(input.minTargetMinutes)));
  const maxT = Math.max(minT, Math.min(1440, Math.round(input.maxTargetMinutes)));

  try {
    await setDoc(trackRef, {
      userId: uid,
      title: input.title.trim().slice(0, 120),
      domain: input.domain,
      minTargetMinutes: minT,
      maxTargetMinutes: maxT,
      accentColor: input.accentColor,
      sortOrder: Math.max(0, Math.round(input.sortOrder)),
      flexible: Boolean(input.flexible),
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFocusTrack(
  uid: string,
  trackId: string,
  input: {
    title: string;
    domain: Domain;
    minTargetMinutes: number;
    maxTargetMinutes: number;
    accentColor: AccentColor;
    sortOrder: number;
    flexible: boolean;
    archived: boolean;
  }
): Promise<void> {
  const path = `users/${uid}/tracks/${trackId}`;
  const trackRef = doc(db, 'users', uid, 'tracks', trackId);
  const minT = Math.max(0, Math.min(1440, Math.round(input.minTargetMinutes)));
  const maxT = Math.max(minT, Math.min(1440, Math.round(input.maxTargetMinutes)));

  try {
    await updateDoc(trackRef, {
      title: input.title.trim().slice(0, 120),
      domain: input.domain,
      minTargetMinutes: minT,
      maxTargetMinutes: maxT,
      accentColor: input.accentColor,
      sortOrder: Math.max(0, Math.round(input.sortOrder)),
      flexible: Boolean(input.flexible),
      archived: Boolean(input.archived),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFocusTrack(uid: string, trackId: string): Promise<void> {
  const path = `users/${uid}/tracks/${trackId}`;
  const trackRef = doc(db, 'users', uid, 'tracks', trackId);
  try {
    await deleteDoc(trackRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createMilestone(
  uid: string,
  input: {
    trackId: string;
    title: string;
    notes: string;
    domain: Domain;
    priority: Priority;
    targetDateKey: string;
  }
): Promise<string> {
  const id = generateDocId('ms');
  const path = `users/${uid}/milestones/${id}`;
  const msRef = doc(db, 'users', uid, 'milestones', id);

  try {
    await setDoc(msRef, {
      userId: uid,
      trackId: input.trackId,
      title: input.title.trim().slice(0, 200),
      notes: input.notes.trim().slice(0, 2000),
      domain: input.domain,
      priority: input.priority,
      completed: false,
      targetDateKey: /^\d{4}-\d{2}-\d{2}$/.test(input.targetDateKey) ? input.targetDateKey : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMilestone(
  uid: string,
  milestoneId: string,
  input: {
    trackId: string;
    title: string;
    notes: string;
    domain: Domain;
    priority: Priority;
    completed: boolean;
    targetDateKey: string;
  }
): Promise<void> {
  const path = `users/${uid}/milestones/${milestoneId}`;
  const msRef = doc(db, 'users', uid, 'milestones', milestoneId);

  try {
    await updateDoc(msRef, {
      trackId: input.trackId,
      title: input.title.trim().slice(0, 200),
      notes: input.notes.trim().slice(0, 2000),
      domain: input.domain,
      priority: input.priority,
      completed: Boolean(input.completed),
      targetDateKey: /^\d{4}-\d{2}-\d{2}$/.test(input.targetDateKey) ? input.targetDateKey : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleMilestoneCompleted(
  uid: string,
  milestoneId: string,
  completed: boolean
): Promise<void> {
  const path = `users/${uid}/milestones/${milestoneId}`;
  const msRef = doc(db, 'users', uid, 'milestones', milestoneId);

  try {
    await updateDoc(msRef, {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMilestone(uid: string, milestoneId: string): Promise<void> {
  const path = `users/${uid}/milestones/${milestoneId}`;
  const msRef = doc(db, 'users', uid, 'milestones', milestoneId);
  try {
    await deleteDoc(msRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
