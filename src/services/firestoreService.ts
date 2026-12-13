import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DailyRunSummary,
  DailyScoreEntry,
  PLAYER_TRACKS,
  PlayerProfile,
  PlayerTrack,
  UserPrivateState,
} from '../types/game';
import { QuoteDailyScoreEntry, QuoteDailySummary } from '../types/quote';
import {
  AssociationDailyScoreEntry,
  AssociationDailySummary,
} from '../types/association';
import { getYesterdayUtcDateKey } from '../engine/pictureEngine';

const DATE_KEY_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
  return cleaned.length >= 2 ? cleaned : 'Player';
}

function sanitizeHeadline(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 64);
}

function sanitizeTrack(raw: string): PlayerTrack {
  return (PLAYER_TRACKS as string[]).includes(raw) ? (raw as PlayerTrack) : 'Global';
}

export function deriveInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase().slice(0, 3);
}

export async function fetchUserProfile(uid: string): Promise<PlayerProfile | null> {
  if (!ID_REGEX.test(uid)) return null;
  const path = `profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid),
      displayName: String(d.displayName),
      headline: String(d.headline ?? ''),
      track: sanitizeTrack(String(d.track ?? 'Global')),
      avatarInitials: String(d.avatarInitials ?? 'P'),
      currentStreak: Number(d.currentStreak ?? 0),
      bestStreak: Number(d.bestStreak ?? 0),
      totalSolved: Number(d.totalSolved ?? 0),
      bestScore: Number(d.bestScore ?? 0),
      avgScore: Number(d.avgScore ?? 0),
      lastPlayedDate: String(d.lastPlayedDate ?? '1970-01-01'),
      isPublic: Boolean(d.isPublic),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchMyDailyScore(
  dateKey: string,
  uid: string
): Promise<DailyScoreEntry | null> {
  if (!DATE_KEY_REGEX.test(dateKey) || !ID_REGEX.test(uid)) return null;
  const scoreId = `${dateKey}_${uid}`;
  const path = `daily_scores/${scoreId}`;
  try {
    const snap = await getDoc(doc(db, 'daily_scores', scoreId));
    if (!snap.exists()) return null;
    return mapDailyScoreDoc(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureAndUpdateProfileIdentity(
  user: User,
  displayName: string,
  headline: string,
  track: PlayerTrack
): Promise<PlayerProfile> {
  const uid = user.uid;
  const path = `profiles/${uid}`;
  const cleanName = sanitizeDisplayName(displayName);
  const cleanHeadline = sanitizeHeadline(headline);
  const cleanTrack = sanitizeTrack(track);
  const initials = deriveInitials(cleanName);

  try {
    const existing = await fetchUserProfile(uid);
    if (!existing) {
      const payload = {
        uid,
        displayName: cleanName,
        headline: cleanHeadline,
        track: cleanTrack,
        avatarInitials: initials,
        currentStreak: 0,
        bestStreak: 0,
        totalSolved: 0,
        bestScore: 0,
        avgScore: 0,
        lastPlayedDate: '1970-01-01',
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'profiles', uid), payload);
      return {
        uid,
        displayName: cleanName,
        headline: cleanHeadline,
        track: cleanTrack,
        avatarInitials: initials,
        currentStreak: 0,
        bestStreak: 0,
        totalSolved: 0,
        bestScore: 0,
        avgScore: 0,
        lastPlayedDate: '1970-01-01',
        isPublic: true,
      };
    }

    await updateDoc(doc(db, 'profiles', uid), {
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      avatarInitials: initials,
      updatedAt: serverTimestamp(),
    });
    return {
      ...existing,
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      avatarInitials: initials,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function publishDailyResultAtomic(
  user: User,
  summary: DailyRunSummary,
  displayName: string,
  headline: string,
  track: PlayerTrack
): Promise<{ profile: PlayerProfile; entry: DailyScoreEntry; alreadySubmitted: boolean }> {
  const uid = user.uid;
  const dateKey = summary.dateKey;
  const scoreId = `${dateKey}_${uid}`;
  const cleanName = sanitizeDisplayName(displayName);
  const cleanHeadline = sanitizeHeadline(headline);
  const cleanTrack = sanitizeTrack(track);
  const initials = deriveInitials(cleanName);

  const existingScore = await fetchMyDailyScore(dateKey, uid);
  const existingProfile = await fetchUserProfile(uid);

  if (existingScore) {
    const profile =
      existingProfile ??
      (await ensureAndUpdateProfileIdentity(user, cleanName, cleanHeadline, cleanTrack));
    return { profile, entry: existingScore, alreadySubmitted: true };
  }

  const yesterday = getYesterdayUtcDateKey(dateKey);
  let nextStreak = 1;
  if (existingProfile) {
    if (existingProfile.lastPlayedDate === dateKey) {
      nextStreak = Math.max(1, existingProfile.currentStreak);
    } else if (existingProfile.lastPlayedDate === yesterday) {
      nextStreak = Math.min(10000, existingProfile.currentStreak + 1);
    } else {
      nextStreak = 1;
    }
  }

  const prevSolved = existingProfile?.totalSolved ?? 0;
  const prevAvg = existingProfile?.avgScore ?? 0;
  const prevBestScore = existingProfile?.bestScore ?? 0;
  const prevBestStreak = existingProfile?.bestStreak ?? 0;

  const clampedScore = Math.max(100, Math.min(1000, Math.round(summary.score)));
  const totalSolved = Math.min(100000, prevSolved + 1);
  const avgScore = Math.max(
    0,
    Math.min(1000, Math.round((prevAvg * prevSolved + clampedScore) / totalSolved))
  );
  const bestScore = Math.max(prevBestScore, clampedScore);
  const bestStreak = Math.max(prevBestStreak, nextStreak);

  const stageTimes: [number, number, number] = [
    Math.max(1000, Math.min(1800000, Math.round(summary.stages[0]?.timeMs ?? 1000))),
    Math.max(1000, Math.min(1800000, Math.round(summary.stages[1]?.timeMs ?? 1000))),
    Math.max(1000, Math.min(1800000, Math.round(summary.stages[2]?.timeMs ?? 1000))),
  ];
  const totalTimeMs = Math.max(
    3000,
    Math.min(3600000, stageTimes[0] + stageTimes[1] + stageTimes[2])
  );
  const totalMoves = Math.max(3, Math.min(500, Math.round(summary.totalMoves)));
  const parMoves = Math.max(3, Math.min(200, Math.round(summary.parMoves)));
  const hintsUsed = Math.max(0, Math.min(20, Math.round(summary.hintsUsed)));

  const path = `daily_scores/${scoreId}`;
  try {
    const batch = writeBatch(db);
    const profileRef = doc(db, 'profiles', uid);
    const scoreRef = doc(db, 'daily_scores', scoreId);

    if (!existingProfile) {
      batch.set(profileRef, {
        uid,
        displayName: cleanName,
        headline: cleanHeadline,
        track: cleanTrack,
        avatarInitials: initials,
        currentStreak: nextStreak,
        bestStreak,
        totalSolved,
        bestScore,
        avgScore,
        lastPlayedDate: dateKey,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(profileRef, {
        displayName: cleanName,
        headline: cleanHeadline,
        track: cleanTrack,
        avatarInitials: initials,
        currentStreak: nextStreak,
        bestStreak,
        totalSolved,
        bestScore,
        avgScore,
        lastPlayedDate: dateKey,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(scoreRef, {
      scoreId,
      uid,
      dateKey,
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      score: clampedScore,
      totalTimeMs,
      totalMoves,
      parMoves,
      hintsUsed,
      stageTimesMs: stageTimes,
      streakAtSubmit: nextStreak,
      isPublic: true,
      status: 'submitted',
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    syncPrivateCompletedDate(uid, dateKey).catch(() => {});

    const profile: PlayerProfile = {
      uid,
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      avatarInitials: initials,
      currentStreak: nextStreak,
      bestStreak,
      totalSolved,
      bestScore,
      avgScore,
      lastPlayedDate: dateKey,
      isPublic: true,
    };

    const entry: DailyScoreEntry = {
      scoreId,
      uid,
      dateKey,
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      score: clampedScore,
      totalTimeMs,
      totalMoves,
      parMoves,
      hintsUsed,
      stageTimesMs: stageTimes,
      streakAtSubmit: nextStreak,
      isPublic: true,
      status: 'submitted',
    };

    return { profile, entry, alreadySubmitted: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncPrivateCompletedDate(
  uid: string,
  dateKey: string,
  soundEnabled = true
): Promise<UserPrivateState | null> {
  if (!ID_REGEX.test(uid) || !DATE_KEY_REGEX.test(dateKey)) return null;
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        soundEnabled,
        completedDates: [dateKey],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { uid, soundEnabled, completedDates: [dateKey] };
    }
    const existing = snap.data();
    const dates: string[] = Array.isArray(existing.completedDates)
      ? existing.completedDates.filter((x): x is string => typeof x === 'string' && DATE_KEY_REGEX.test(x))
      : [];
    const nextDates = dates.includes(dateKey)
      ? dates
      : [dateKey, ...dates].slice(0, 366);
    await updateDoc(ref, {
      completedDates: nextDates,
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      soundEnabled: Boolean(existing.soundEnabled ?? true),
      completedDates: nextDates,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeDailyLeaderboard(
  dateKey: string,
  onData: (entries: DailyScoreEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `daily_scores`;
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    where('dateKey', '==', dateKey),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs
        .map((d) => mapDailyScoreDoc(d.data()))
        .sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (a.totalTimeMs !== b.totalTimeMs) return a.totalTimeMs - b.totalTimeMs;
          return a.totalMoves - b.totalMoves;
        });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeGlobalProfiles(
  onData: (profiles: PlayerProfile[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `profiles`;
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: PlayerProfile[] = snapshot.docs
        .map((snap) => {
          const d = snap.data();
          return {
            uid: String(d.uid),
            displayName: String(d.displayName),
            headline: String(d.headline ?? ''),
            track: sanitizeTrack(String(d.track ?? 'Global')),
            avatarInitials: String(d.avatarInitials ?? 'P'),
            currentStreak: Number(d.currentStreak ?? 0),
            bestStreak: Number(d.bestStreak ?? 0),
            totalSolved: Number(d.totalSolved ?? 0),
            bestScore: Number(d.bestScore ?? 0),
            avgScore: Number(d.avgScore ?? 0),
            lastPlayedDate: String(d.lastPlayedDate ?? '1970-01-01'),
            isPublic: Boolean(d.isPublic),
          };
        })
        .filter((p) => p.totalSolved > 0)
        .sort((a, b) => {
          if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
          if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
          return b.totalSolved - a.totalSolved;
        });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

function mapDailyScoreDoc(d: Record<string, unknown>): DailyScoreEntry {
  const rawStageTimes = Array.isArray(d.stageTimesMs) ? d.stageTimesMs : [1000, 1000, 1000];
  return {
    scoreId: String(d.scoreId ?? ''),
    uid: String(d.uid ?? ''),
    dateKey: String(d.dateKey ?? ''),
    displayName: String(d.displayName ?? 'Player'),
    headline: String(d.headline ?? ''),
    track: sanitizeTrack(String(d.track ?? 'Global')),
    score: Number(d.score ?? 100),
    totalTimeMs: Number(d.totalTimeMs ?? 3000),
    totalMoves: Number(d.totalMoves ?? 3),
    parMoves: Number(d.parMoves ?? 3),
    hintsUsed: Number(d.hintsUsed ?? 0),
    stageTimesMs: [
      Number(rawStageTimes[0] ?? 1000),
      Number(rawStageTimes[1] ?? 1000),
      Number(rawStageTimes[2] ?? 1000),
    ],
    streakAtSubmit: Number(d.streakAtSubmit ?? 1),
    isPublic: Boolean(d.isPublic ?? true),
    status: 'submitted',
  };
}

function mapQuoteDailyScoreDoc(d: Record<string, unknown>): QuoteDailyScoreEntry {
  const rawStageTimes = Array.isArray(d.stageTimesMs) ? d.stageTimesMs : [1000, 1000];
  return {
    scoreId: String(d.scoreId ?? ''),
    uid: String(d.uid ?? ''),
    dateKey: String(d.dateKey ?? ''),
    displayName: String(d.displayName ?? 'Player'),
    headline: String(d.headline ?? ''),
    track: sanitizeTrack(String(d.track ?? 'Global')),
    score: Number(d.score ?? 100),
    totalTimeMs: Number(d.totalTimeMs ?? 3000),
    totalMoves: Number(d.totalMoves ?? 3),
    parMoves: Number(d.parMoves ?? 3),
    hintsUsed: Number(d.hintsUsed ?? 0),
    stageTimesMs: [
      Number(rawStageTimes[0] ?? 1000),
      Number(rawStageTimes[1] ?? 1000),
    ],
    streakAtSubmit: Number(d.streakAtSubmit ?? 1),
    isPublic: Boolean(d.isPublic ?? true),
    status: 'submitted',
  };
}

export async function fetchMyQuoteDailyScore(
  dateKey: string,
  uid: string
): Promise<QuoteDailyScoreEntry | null> {
  if (!DATE_KEY_REGEX.test(dateKey) || !ID_REGEX.test(uid)) return null;
  const scoreId = `${dateKey}_${uid}`;
  const path = `quote_daily_scores/${scoreId}`;
  try {
    const snap = await getDoc(doc(db, 'quote_daily_scores', scoreId));
    if (!snap.exists()) return null;
    return mapQuoteDailyScoreDoc(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function publishQuoteDailyResultAtomic(
  user: User,
  summary: QuoteDailySummary,
  displayName: string,
  headline: string,
  track: PlayerTrack
): Promise<{ profile: PlayerProfile; entry: QuoteDailyScoreEntry; alreadySubmitted: boolean }> {
  const uid = user.uid;
  const dateKey = summary.dateKey;
  const scoreId = `${dateKey}_${uid}`;
  const cleanName = sanitizeDisplayName(displayName);
  const cleanHeadline = sanitizeHeadline(headline);
  const cleanTrack = sanitizeTrack(track);
  const initials = deriveInitials(cleanName);

  const existingScore = await fetchMyQuoteDailyScore(dateKey, uid);
  const existingProfile = await fetchUserProfile(uid);

  if (existingScore) {
    const profile =
      existingProfile ??
      (await ensureAndUpdateProfileIdentity(user, cleanName, cleanHeadline, cleanTrack));
    return { profile, entry: existingScore, alreadySubmitted: true };
  }

  const yesterday = getYesterdayUtcDateKey(dateKey);
  let nextStreak = 1;
  if (existingProfile) {
    if (existingProfile.lastPlayedDate === dateKey) {
      nextStreak = Math.max(1, existingProfile.currentStreak);
    } else if (existingProfile.lastPlayedDate === yesterday) {
      nextStreak = Math.min(10000, existingProfile.currentStreak + 1);
    } else {
      nextStreak = 1;
    }
  }

  const prevSolved = existingProfile?.totalSolved ?? 0;
  const prevAvg = existingProfile?.avgScore ?? 0;
  const prevBestScore = existingProfile?.bestScore ?? 0;
  const prevBestStreak = existingProfile?.bestStreak ?? 0;

  const clampedScore = Math.max(100, Math.min(1000, Math.round(summary.score)));
  const totalSolved = Math.min(100000, prevSolved + 1);
  const avgScore = Math.max(
    0,
    Math.min(1000, Math.round((prevAvg * prevSolved + clampedScore) / totalSolved))
  );
  const bestScore = Math.max(prevBestScore, clampedScore);
  const bestStreak = Math.max(prevBestStreak, nextStreak);

  const stageTimes: [number, number] = [
    Math.max(1000, Math.min(1800000, Math.round(summary.stages[0]?.timeMs ?? 1000))),
    Math.max(1000, Math.min(1800000, Math.round(summary.stages[1]?.timeMs ?? 1000))),
  ];
  const totalTimeMs = Math.max(3000, Math.min(3600000, stageTimes[0] + stageTimes[1]));
  const totalMoves = Math.max(3, Math.min(500, Math.round(summary.totalMoves)));
  const parMoves = Math.max(3, Math.min(200, Math.round(summary.parMoves)));
  const hintsUsed = Math.max(0, Math.min(20, Math.round(summary.hintsUsed)));

  const path = `quote_daily_scores/${scoreId}`;
  try {
    const batch = writeBatch(db);
    const profileRef = doc(db, 'profiles', uid);
    const scoreRef = doc(db, 'quote_daily_scores', scoreId);

    if (!existingProfile) {
      batch.set(profileRef, {
        uid,
        displayName: cleanName,
        headline: cleanHeadline,
        track: cleanTrack,
        avatarInitials: initials,
        currentStreak: nextStreak,
        bestStreak,
        totalSolved,
        bestScore,
        avgScore,
        lastPlayedDate: dateKey,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(profileRef, {
        displayName: cleanName,
        headline: cleanHeadline,
        track: cleanTrack,
        avatarInitials: initials,
        currentStreak: nextStreak,
        bestStreak,
        totalSolved,
        bestScore,
        avgScore,
        lastPlayedDate: dateKey,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(scoreRef, {
      scoreId,
      uid,
      dateKey,
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      score: clampedScore,
      totalTimeMs,
      totalMoves,
      parMoves,
      hintsUsed,
      stageTimesMs: stageTimes,
      streakAtSubmit: nextStreak,
      isPublic: true,
      status: 'submitted',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    syncPrivateCompletedDate(uid, dateKey).catch(() => {});

    const profile: PlayerProfile = {
      uid,
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      avatarInitials: initials,
      currentStreak: nextStreak,
      bestStreak,
      totalSolved,
      bestScore,
      avgScore,
      lastPlayedDate: dateKey,
      isPublic: true,
    };

    const entry: QuoteDailyScoreEntry = {
      scoreId,
      uid,
      dateKey,
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      score: clampedScore,
      totalTimeMs,
      totalMoves,
      parMoves,
      hintsUsed,
      stageTimesMs: stageTimes,
      streakAtSubmit: nextStreak,
      isPublic: true,
      status: 'submitted',
    };

    return { profile, entry, alreadySubmitted: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeQuoteDailyLeaderboard(
  dateKey: string,
  onData: (entries: QuoteDailyScoreEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `quote_daily_scores`;
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    where('dateKey', '==', dateKey),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs
        .map((d) => mapQuoteDailyScoreDoc(d.data()))
        .sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (a.totalTimeMs !== b.totalTimeMs) return a.totalTimeMs - b.totalTimeMs;
          return a.totalMoves - b.totalMoves;
        });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

function mapAssociationDailyScoreDoc(d: Record<string, unknown>): AssociationDailyScoreEntry {
  const rawStageTimes = Array.isArray(d.stageTimesMs) ? d.stageTimesMs : [1000, 1000];
  return {
    scoreId: String(d.scoreId ?? ''),
    uid: String(d.uid ?? ''),
    dateKey: String(d.dateKey ?? ''),
    displayName: String(d.displayName ?? 'Player'),
    headline: String(d.headline ?? ''),
    track: sanitizeTrack(String(d.track ?? 'Global')),
    score: Number(d.score ?? 100),
    totalTimeMs: Number(d.totalTimeMs ?? 3000),
    totalMoves: Number(d.totalMoves ?? 3),
    parMoves: Number(d.parMoves ?? 3),
    hintsUsed: Number(d.hintsUsed ?? 0),
    stageTimesMs: [
      Number(rawStageTimes[0] ?? 1000),
      Number(rawStageTimes[1] ?? 1000),
    ],
    streakAtSubmit: Number(d.streakAtSubmit ?? 1),
    isPublic: Boolean(d.isPublic ?? true),
    status: 'submitted',
  };
}

export async function fetchMyAssociationDailyScore(
  dateKey: string,
  uid: string
): Promise<AssociationDailyScoreEntry | null> {
  if (!DATE_KEY_REGEX.test(dateKey) || !ID_REGEX.test(uid)) return null;
  const scoreId = `${dateKey}_${uid}`;
  const path = `association_daily_scores/${scoreId}`;
  try {
    const snap = await getDoc(doc(db, 'association_daily_scores', scoreId));
    if (!snap.exists()) return null;
    return mapAssociationDailyScoreDoc(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function publishAssociationDailyResultAtomic(
  user: User,
  summary: AssociationDailySummary,
  displayName: string,
  headline: string,
  track: PlayerTrack
): Promise<{ profile: PlayerProfile; entry: AssociationDailyScoreEntry; alreadySubmitted: boolean }> {
  const uid = user.uid;
  const dateKey = summary.dateKey;
  const scoreId = `${dateKey}_${uid}`;
  const cleanName = sanitizeDisplayName(displayName);
  const cleanHeadline = sanitizeHeadline(headline);
  const cleanTrack = sanitizeTrack(track);
  const initials = deriveInitials(cleanName);

  const existingScore = await fetchMyAssociationDailyScore(dateKey, uid);
  const existingProfile = await fetchUserProfile(uid);

  if (existingScore) {
    const profile =
      existingProfile ??
      (await ensureAndUpdateProfileIdentity(user, cleanName, cleanHeadline, cleanTrack));
    return { profile, entry: existingScore, alreadySubmitted: true };
  }

  const yesterday = getYesterdayUtcDateKey(dateKey);
  let nextStreak = 1;
  if (existingProfile) {
    if (existingProfile.lastPlayedDate === dateKey) {
      nextStreak = Math.max(1, existingProfile.currentStreak);
    } else if (existingProfile.lastPlayedDate === yesterday) {
      nextStreak = Math.min(10000, existingProfile.currentStreak + 1);
    } else {
      nextStreak = 1;
    }
  }

  const prevSolved = existingProfile?.totalSolved ?? 0;
  const prevAvg = existingProfile?.avgScore ?? 0;
  const prevBestScore = existingProfile?.bestScore ?? 0;
  const prevBestStreak = existingProfile?.bestStreak ?? 0;

  const clampedScore = Math.max(100, Math.min(1000, Math.round(summary.score)));
  const totalSolved = Math.min(100000, prevSolved + 1);
  const avgScore = Math.max(
    0,
    Math.min(1000, Math.round((prevAvg * prevSolved + clampedScore) / totalSolved))
  );
  const bestScore = Math.max(prevBestScore, clampedScore);
  const bestStreak = Math.max(prevBestStreak, nextStreak);

  const stageTimes: [number, number] = [
    Math.max(1000, Math.min(1800000, Math.round(summary.stages[0]?.timeMs ?? 1000))),
    Math.max(1000, Math.min(1800000, Math.round(summary.stages[1]?.timeMs ?? 1000))),
  ];
  const totalTimeMs = Math.max(3000, Math.min(3600000, stageTimes[0] + stageTimes[1]));
  const totalMoves = Math.max(3, Math.min(500, Math.round(summary.totalMoves)));
  const parMoves = Math.max(3, Math.min(200, Math.round(summary.parMoves)));
  const hintsUsed = Math.max(0, Math.min(20, Math.round(summary.hintsUsed)));

  const path = `association_daily_scores/${scoreId}`;
  try {
    const batch = writeBatch(db);
    const profileRef = doc(db, 'profiles', uid);
    const scoreRef = doc(db, 'association_daily_scores', scoreId);

    if (!existingProfile) {
      batch.set(profileRef, {
        uid,
        displayName: cleanName,
        headline: cleanHeadline,
        track: cleanTrack,
        avatarInitials: initials,
        currentStreak: nextStreak,
        bestStreak,
        totalSolved,
        bestScore,
        avgScore,
        lastPlayedDate: dateKey,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(profileRef, {
        displayName: cleanName,
        headline: cleanHeadline,
        track: cleanTrack,
        avatarInitials: initials,
        currentStreak: nextStreak,
        bestStreak,
        totalSolved,
        bestScore,
        avgScore,
        lastPlayedDate: dateKey,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(scoreRef, {
      scoreId,
      uid,
      dateKey,
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      score: clampedScore,
      totalTimeMs,
      totalMoves,
      parMoves,
      hintsUsed,
      stageTimesMs: stageTimes,
      streakAtSubmit: nextStreak,
      isPublic: true,
      status: 'submitted',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    syncPrivateCompletedDate(uid, dateKey).catch(() => {});

    const profile: PlayerProfile = {
      uid,
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      avatarInitials: initials,
      currentStreak: nextStreak,
      bestStreak,
      totalSolved,
      bestScore,
      avgScore,
      lastPlayedDate: dateKey,
      isPublic: true,
    };

    const entry: AssociationDailyScoreEntry = {
      scoreId,
      uid,
      dateKey,
      displayName: cleanName,
      headline: cleanHeadline,
      track: cleanTrack,
      score: clampedScore,
      totalTimeMs,
      totalMoves,
      parMoves,
      hintsUsed,
      stageTimesMs: stageTimes,
      streakAtSubmit: nextStreak,
      isPublic: true,
      status: 'submitted',
    };

    return { profile, entry, alreadySubmitted: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeAssociationDailyLeaderboard(
  dateKey: string,
  onData: (entries: AssociationDailyScoreEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `association_daily_scores`;
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    where('dateKey', '==', dateKey),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs
        .map((d) => mapAssociationDailyScoreDoc(d.data()))
        .sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (a.totalTimeMs !== b.totalTimeMs) return a.totalTimeMs - b.totalTimeMs;
          return a.totalMoves - b.totalMoves;
        });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}
