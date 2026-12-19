/**
 * Lightweight runtime store for the active Student Worksheet Session (Guest vs Student).
 * Tracks step answers + attempt counts in memory, remembers Student nickname/class in localStorage,
 * and syncs live progress + final "Υποβολή Φύλλου" to Firestore when mode === 'student'.
 */

import { upsertStudentWorksheetSubmission } from './teacherPortalService';
import type { AlbertRecordedTurn, StepAnswerRecord, StudentWorksheetIdentity } from './types';

const SAVED_STUDENT_PREFS_KEY = 'explainboards_student_prefs_v1';
const SUBMISSION_CREATED_AT_PREFIX = 'explainboards_ws_sub_created_';

export interface SavedStudentPrefs {
  teacherNickname: string;
  studentCode: string;
  classSection: string;
  gender?: 'boy' | 'girl' | 'unspecified';
  homeLanguage?: 'greek' | 'bilingual_other' | 'unspecified';
}

export interface ActiveStudentWorksheetSession {
  identity: StudentWorksheetIdentity | null;
  worksheetSlug: string;
  worksheetTitle: string;
  totalGradable: number;
  answers: Record<string, StepAnswerRecord>;
  submitted: boolean;
  isSubmitting: boolean;
  lastSavedAt?: string;
}

let state: ActiveStudentWorksheetSession = {
  identity: null,
  worksheetSlug: '',
  worksheetTitle: '',
  totalGradable: 0,
  answers: {},
  submitted: false,
  isSubmitting: false,
};

const listeners = new Set<() => void>();
let autoSyncTimer: ReturnType<typeof setTimeout> | null = null;

function notify(): void {
  listeners.forEach((fn) => fn());
}

export function subscribeStudentWorksheetSession(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getStudentWorksheetSession(): ActiveStudentWorksheetSession {
  return state;
}

export function readSavedStudentPrefs(): SavedStudentPrefs {
  if (typeof window === 'undefined') {
    return { teacherNickname: '', studentCode: '', classSection: '' };
  }
  try {
    const raw = localStorage.getItem(SAVED_STUDENT_PREFS_KEY);
    if (!raw) return { teacherNickname: '', studentCode: '', classSection: '' };
    const parsed = JSON.parse(raw);
    return {
      teacherNickname: typeof parsed?.teacherNickname === 'string' ? parsed.teacherNickname : '',
      studentCode: typeof parsed?.studentCode === 'string' ? parsed.studentCode : '',
      classSection: typeof parsed?.classSection === 'string' ? parsed.classSection : '',
      gender:
        parsed?.gender === 'boy' || parsed?.gender === 'girl' || parsed?.gender === 'unspecified'
          ? parsed.gender
          : undefined,
      homeLanguage:
        parsed?.homeLanguage === 'greek' ||
        parsed?.homeLanguage === 'bilingual_other' ||
        parsed?.homeLanguage === 'unspecified'
          ? parsed.homeLanguage
          : undefined,
    };
  } catch {
    return { teacherNickname: '', studentCode: '', classSection: '' };
  }
}

export function writeSavedStudentPrefs(prefs: SavedStudentPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SAVED_STUDENT_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function initStudentWorksheetContext(params: {
  worksheetSlug: string;
  worksheetTitle: string;
  totalGradable: number;
}): void {
  const changedSlug = state.worksheetSlug !== params.worksheetSlug;
  state = {
    ...state,
    worksheetSlug: params.worksheetSlug,
    worksheetTitle: params.worksheetTitle,
    totalGradable: params.totalGradable,
    ...(changedSlug ? { answers: {}, submitted: false } : {}),
  };
  notify();
}

export function setActiveStudentIdentity(identity: StudentWorksheetIdentity | null): void {
  state = {
    ...state,
    identity,
    submitted: false,
  };
  if (identity && identity.mode === 'student') {
    writeSavedStudentPrefs({
      teacherNickname: identity.teacherNickname,
      studentCode: identity.studentCode,
      classSection: identity.classSection,
      gender: identity.studentProfile?.gender,
      homeLanguage: identity.studentProfile?.homeLanguage,
    });
  }
  notify();
}

function getOrCreateStableCreatedAt(slug: string, studentNorm: string): string {
  const key = `${SUBMISSION_CREATED_AT_PREFIX}${slug.slice(0, 32)}_${studentNorm.slice(0, 24)}`;
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const nowIso = new Date().toISOString();
    localStorage.setItem(key, nowIso);
    return nowIso;
  } catch {
    return new Date().toISOString();
  }
}

function scheduleStudentProgressSync(): void {
  // Auto-sync live progress to Firestore for Students (never for Guests!)
  if (state.identity?.mode !== 'student' || !state.worksheetSlug) return;
  if (autoSyncTimer) clearTimeout(autoSyncTimer);
  autoSyncTimer = setTimeout(() => {
    if (state.identity?.mode !== 'student') return;
    const createdAtIso = getOrCreateStableCreatedAt(
      state.worksheetSlug,
      state.identity.studentCodeNorm
    );
    void upsertStudentWorksheetSubmission({
      identity: state.identity,
      worksheetSlug: state.worksheetSlug,
      worksheetTitle: state.worksheetTitle,
      answers: state.answers,
      totalGradable: state.totalGradable,
      submitted: state.submitted,
      createdAtIso,
    })
      .then(() => {
        state = { ...state, lastSavedAt: new Date().toISOString() };
        notify();
      })
      .catch((err) => console.warn('[StudentSession] Live progress sync skipped:', err));
  }, 800);
}

/**
 * Records a student's answer/check for a worksheet block, incrementing attempt count
 * and debouncing live progress sync to Firestore when logged in as a Student.
 */
export function recordStudentStepAnswer(input: {
  blockId: string;
  stepNumber?: number;
  blockTitle?: string;
  blockKind?: string;
  status: 'correct' | 'wrong' | 'answered';
  answerSummary?: string;
}): void {
  const prev = state.answers[input.blockId];
  const nextRecord: StepAnswerRecord = {
    blockId: input.blockId,
    stepNumber: input.stepNumber ?? prev?.stepNumber ?? 0,
    blockTitle: input.blockTitle || prev?.blockTitle || '',
    blockKind: input.blockKind || prev?.blockKind || '',
    status: input.status,
    attempts: (prev?.attempts || 0) + 1,
    answerSummary: (input.answerSummary || prev?.answerSummary || '').slice(0, 280),
    updatedAt: new Date().toISOString(),
    ...(prev?.albertHintOpened ? { albertHintOpened: true } : {}),
    ...(prev?.albertTurnsCount ? { albertTurnsCount: prev.albertTurnsCount } : {}),
    ...(prev?.albertTranscript?.length ? { albertTranscript: prev.albertTranscript } : {}),
  };

  state = {
    ...state,
    answers: {
      ...state.answers,
      [input.blockId]: nextRecord,
    },
  };
  notify();
  scheduleStudentProgressSync();
}

/**
 * Records student usage of Albert (Hint opened and/or Socratic Q&A dialogue transcript)
 * inside the same step answer record so it appears directly in Teacher Portal statistics.
 */
export function recordStudentAlbertActivity(input: {
  blockId: string;
  stepNumber?: number;
  blockTitle?: string;
  blockKind?: string;
  hintOpened?: boolean;
  transcript?: AlbertRecordedTurn[];
}): void {
  const prev = state.answers[input.blockId];
  const compactTranscript = input.transcript
    ? input.transcript.slice(-20).map((t) => ({
        role: t.role,
        text: String(t.text || '').trim().slice(0, 320),
      }))
    : prev?.albertTranscript;
  const turnsCount = compactTranscript
    ? compactTranscript.filter((t) => t.role === 'student').length
    : prev?.albertTurnsCount || 0;

  const nextRecord: StepAnswerRecord = {
    blockId: input.blockId,
    stepNumber: input.stepNumber ?? prev?.stepNumber ?? 0,
    blockTitle: input.blockTitle || prev?.blockTitle || '',
    blockKind: input.blockKind || prev?.blockKind || '',
    status: prev?.status || 'answered',
    attempts: prev?.attempts || 0,
    answerSummary: prev?.answerSummary || '',
    updatedAt: new Date().toISOString(),
    ...(input.hintOpened || prev?.albertHintOpened ? { albertHintOpened: true } : {}),
    ...(turnsCount > 0 ? { albertTurnsCount: turnsCount } : {}),
    ...(compactTranscript && compactTranscript.length > 0
      ? { albertTranscript: compactTranscript }
      : {}),
  };

  state = {
    ...state,
    answers: {
      ...state.answers,
      [input.blockId]: nextRecord,
    },
  };
  notify();
  scheduleStudentProgressSync();
}

/** Final explicit "Υποβολή Φύλλου" action by the student */
export async function submitCurrentStudentWorksheet(): Promise<{
  ok: boolean;
  answeredCount: number;
  correctCount: number;
  totalGradable: number;
}> {
  const records = Object.values(state.answers);
  const answeredCount = records.length;
  const correctCount = records.filter((r) => r.status === 'correct').length;

  const activeIdentity = state.identity;
  if (!activeIdentity || activeIdentity.mode !== 'student') {
    return {
      ok: false,
      answeredCount,
      correctCount,
      totalGradable: state.totalGradable,
    };
  }

  if (autoSyncTimer) {
    clearTimeout(autoSyncTimer);
    autoSyncTimer = null;
  }

  state = { ...state, isSubmitting: true };
  notify();
  try {
    const createdAtIso = getOrCreateStableCreatedAt(
      state.worksheetSlug,
      activeIdentity.studentCodeNorm
    );
    await upsertStudentWorksheetSubmission({
      identity: activeIdentity,
      worksheetSlug: state.worksheetSlug,
      worksheetTitle: state.worksheetTitle,
      answers: state.answers,
      totalGradable: state.totalGradable,
      submitted: true,
      createdAtIso,
    });
    state = {
      ...state,
      submitted: true,
      isSubmitting: false,
      lastSavedAt: new Date().toISOString(),
    };
    notify();
    return {
      ok: true,
      answeredCount,
      correctCount,
      totalGradable: state.totalGradable,
    };
  } catch (err) {
    state = { ...state, isSubmitting: false };
    notify();
    throw err;
  }
}
