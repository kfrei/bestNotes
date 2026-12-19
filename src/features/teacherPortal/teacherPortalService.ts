/**
 * Firestore persistence layer for Teacher Profiles, Unique Teacher Nicknames,
 * and Student Worksheet Submissions.
 */

import { loadFirebase } from '../../services/firebaseLazy';
import {
  buildWorksheetSubmissionDocId,
  normalizeClassSection,
  normalizeTeacherNickname,
  type ResolvedTeacherPublicInfo,
  type StepAnswerRecord,
  type StudentDemographicMeta,
  type StudentWorksheetIdentity,
  type TeacherProfile,
  type TeacherResearchProfile,
  type WorksheetSubmission,
} from './types';

function parseResearchProfile(raw: unknown): TeacherResearchProfile | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const p = JSON.parse(raw) as Partial<TeacherResearchProfile>;
    return {
      schoolProfile: (p.schoolProfile as TeacherResearchProfile['schoolProfile']) || '',
      askStudentGenderOnce: Boolean(p.askStudentGenderOnce),
      askStudentHomeLangOnce: Boolean(p.askStudentHomeLangOnce),
      classProfiles: p.classProfiles && typeof p.classProfiles === 'object' ? p.classProfiles : {},
    };
  } catch {
    return undefined;
  }
}

function parseStudentProfile(raw: unknown): StudentDemographicMeta | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const p = JSON.parse(raw) as StudentDemographicMeta;
    if (!p || typeof p !== 'object') return undefined;
    return p;
  } catch {
    return undefined;
  }
}

export async function fetchTeacherProfile(uid: string): Promise<TeacherProfile | null> {
  if (!uid) return null;
  try {
    const { db, doc, getDoc } = await loadFirebase();
    const snap = await getDoc(doc(db, 'teacher_profiles', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<TeacherProfile> & { researchProfileJson?: string };
    return {
      uid: d.uid || uid,
      displayName: d.displayName || '',
      school: d.school || '',
      specialty: d.specialty || '',
      nickname: d.nickname || '',
      nicknameLower: d.nicknameLower || normalizeTeacherNickname(d.nickname || ''),
      classes: Array.isArray(d.classes) ? d.classes.map(String) : [],
      researchProfile: parseResearchProfile(d.researchProfileJson),
      updatedAt: d.updatedAt || '',
    };
  } catch (err) {
    console.warn('[TeacherPortal] fetchTeacherProfile error:', err);
    return null;
  }
}

export async function checkTeacherNicknameAvailability(
  rawNickname: string,
  currentUid?: string | null
): Promise<{ available: boolean; normalized: string; reason?: string }> {
  const normalized = normalizeTeacherNickname(rawNickname);
  if (normalized.length < 3) {
    return {
      available: false,
      normalized,
      reason: 'Το nickname πρέπει να έχει τουλάχιστον 3 λατινικούς χαρακτήρες (π.χ. freiderikosK).',
    };
  }
  try {
    const { db, doc, getDoc } = await loadFirebase();
    const snap = await getDoc(doc(db, 'teacher_nicknames', normalized));
    if (!snap.exists()) {
      return { available: true, normalized };
    }
    const existing = snap.data() as { teacherUid?: string };
    if (currentUid && existing?.teacherUid === currentUid) {
      return { available: true, normalized };
    }
    return {
      available: false,
      normalized,
      reason: `Το nickname «${rawNickname.trim()}» χρησιμοποιείται ήδη από άλλον καθηγητή.`,
    };
  } catch (err: any) {
    return {
      available: false,
      normalized,
      reason: err?.message || 'Αδυναμία ελέγχου διαθεσιμότητας.',
    };
  }
}

export async function saveTeacherProfileWithUniqueNickname(
  uid: string,
  input: {
    displayName: string;
    school: string;
    specialty: string;
    nickname: string;
    classes: string[];
    researchProfile?: TeacherResearchProfile;
  },
  previousNicknameLower?: string
): Promise<TeacherProfile> {
  const cleanNickname = input.nickname.trim().replace(/^@+/, '').slice(0, 40);
  const nicknameLower = normalizeTeacherNickname(cleanNickname);
  if (nicknameLower.length < 3) {
    throw new Error('Το nickname πρέπει να έχει τουλάχιστον 3 λατινικούς χαρακτήρες (π.χ. freiderikosK).');
  }

  const avail = await checkTeacherNicknameAvailability(cleanNickname, uid);
  if (!avail.available) {
    throw new Error(avail.reason || 'Το nickname χρησιμοποιείται ήδη.');
  }

  const { db, doc, setDoc, deleteDoc } = await loadFirebase();
  const nowIso = new Date().toISOString();
  const cleanClasses = Array.from(
    new Set(
      (input.classes || [])
        .map((c) => normalizeClassSection(c))
        .filter(Boolean)
    )
  ).slice(0, 40);

  const profile: TeacherProfile = {
    uid,
    displayName: (input.displayName || 'Καθηγητής').trim().slice(0, 120),
    school: (input.school || '').trim().slice(0, 160),
    specialty: (input.specialty || '').trim().slice(0, 120),
    nickname: cleanNickname,
    nicknameLower,
    classes: cleanClasses,
    ...(input.researchProfile ? { researchProfile: input.researchProfile } : {}),
    updatedAt: nowIso,
  };

  // 1. Claim unique nickname document in `teacher_nicknames/{nicknameLower}`
  await setDoc(doc(db, 'teacher_nicknames', nicknameLower), {
    nicknameLower,
    nickname: cleanNickname,
    teacherUid: uid,
    teacherName: profile.displayName,
    school: profile.school,
    specialty: profile.specialty,
    updatedAt: nowIso,
  });

  // 2. Release old nickname if teacher renamed it
  if (previousNicknameLower && previousNicknameLower !== nicknameLower) {
    try {
      await deleteDoc(doc(db, 'teacher_nicknames', previousNicknameLower));
    } catch {
      // ignore cleanup error
    }
  }

  // 3. Save `teacher_profiles/{uid}` (serialize researchProfile to JSON string for strict Firestore schema)
  const firestoreDoc: Record<string, unknown> = {
    uid: profile.uid,
    displayName: profile.displayName,
    school: profile.school,
    specialty: profile.specialty,
    nickname: profile.nickname,
    nicknameLower: profile.nicknameLower,
    classes: profile.classes,
    updatedAt: profile.updatedAt,
    ...(input.researchProfile
      ? { researchProfileJson: JSON.stringify(input.researchProfile).slice(0, 15500) }
      : {}),
  };
  await setDoc(doc(db, 'teacher_profiles', uid), firestoreDoc, { merge: true });
  return profile;
}

export async function resolveTeacherByNickname(
  rawNickname: string
): Promise<ResolvedTeacherPublicInfo | null> {
  const lower = normalizeTeacherNickname(rawNickname);
  if (lower.length < 2) return null;
  try {
    const { db, doc, getDoc } = await loadFirebase();
    const nickSnap = await getDoc(doc(db, 'teacher_nicknames', lower));
    if (!nickSnap.exists()) return null;
    const nickData = nickSnap.data() as {
      teacherUid: string;
      nickname: string;
      teacherName?: string;
      school?: string;
      specialty?: string;
    };
    const profile = await fetchTeacherProfile(nickData.teacherUid);
    return {
      teacherUid: nickData.teacherUid,
      nickname: profile?.nickname || nickData.nickname,
      nicknameLower: lower,
      displayName: profile?.displayName || nickData.teacherName || nickData.nickname,
      school: profile?.school || nickData.school || '',
      specialty: profile?.specialty || nickData.specialty || '',
      classes: profile?.classes || [],
      researchProfile: profile?.researchProfile,
    };
  } catch (err) {
    console.warn('[TeacherPortal] resolveTeacherByNickname error:', err);
    return null;
  }
}

export async function upsertStudentWorksheetSubmission(params: {
  identity: StudentWorksheetIdentity;
  worksheetSlug: string;
  worksheetTitle: string;
  answers: Record<string, StepAnswerRecord>;
  totalGradable: number;
  submitted: boolean;
  createdAtIso?: string;
}): Promise<WorksheetSubmission | null> {
  const { identity, worksheetSlug, worksheetTitle, answers, totalGradable, submitted } = params;
  if (identity.mode !== 'student' || !identity.teacherUid || !identity.studentCodeNorm) {
    return null;
  }
  const { db, doc, getDoc, setDoc } = await loadFirebase();
  const docId = buildWorksheetSubmissionDocId(
    identity.teacherUid,
    worksheetSlug,
    identity.studentCodeNorm,
    identity.classSectionNorm
  );
  const nowIso = new Date().toISOString();
  const ref = doc(db, 'worksheet_submissions', docId);

  let existingCreatedAt = params.createdAtIso || nowIso;
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const d = existing.data() as { createdAt?: string };
      if (d?.createdAt) existingCreatedAt = d.createdAt;
    }
  } catch {
    // Student cannot read worksheet_submissions (privacy!), so `getDoc` may throw permission-denied.
    // Deterministic `createdAt` stored in localStorage handles updates cleanly!
  }

  const records = Object.values(answers);
  const answeredCount = records.length;
  const correctCount = records.filter((r) => r.status === 'correct').length;
  const answersJson = JSON.stringify(answers).slice(0, 118000);

  const payload: Record<string, unknown> = {
    id: docId,
    teacherUid: identity.teacherUid,
    teacherNickname: identity.teacherNickname.slice(0, 40),
    worksheetSlug: (worksheetSlug || 'worksheet').slice(0, 256),
    worksheetTitle: (worksheetTitle || 'Φύλλο Εργασίας').slice(0, 200),
    studentCode: identity.studentCode.slice(0, 60),
    studentCodeNorm: identity.studentCodeNorm.slice(0, 60),
    classSection: identity.classSection.slice(0, 40),
    classSectionNorm: identity.classSectionNorm.slice(0, 40),
    answersJson,
    answeredCount,
    correctCount,
    totalGradable: Math.max(0, totalGradable),
    submitted: Boolean(submitted),
    ...(submitted ? { submittedAt: nowIso } : {}),
    ...(identity.studentProfile
      ? { studentProfileJson: JSON.stringify(identity.studentProfile).slice(0, 950) }
      : {}),
    createdAt: existingCreatedAt,
    updatedAt: nowIso,
  };

  await setDoc(ref, payload, { merge: true });

  return {
    id: docId,
    teacherUid: identity.teacherUid,
    teacherNickname: identity.teacherNickname,
    worksheetSlug,
    worksheetTitle,
    studentCode: identity.studentCode,
    studentCodeNorm: identity.studentCodeNorm,
    classSection: identity.classSection,
    classSectionNorm: identity.classSectionNorm,
    answers,
    answeredCount,
    correctCount,
    totalGradable,
    submitted,
    submittedAt: submitted ? nowIso : undefined,
    createdAt: existingCreatedAt,
    updatedAt: nowIso,
  };
}

export async function fetchTeacherSubmissions(teacherUid: string): Promise<WorksheetSubmission[]> {
  if (!teacherUid) return [];
  try {
    const { db, collection, query, where, getDocs } = await loadFirebase();
    const q = query(
      collection(db, 'worksheet_submissions'),
      where('teacherUid', '==', teacherUid)
    );
    const snap = await getDocs(q);
    const list: WorksheetSubmission[] = [];
    snap.forEach((d) => {
      const raw = d.data() as any;
      let parsedAnswers: Record<string, StepAnswerRecord> = {};
      if (typeof raw.answersJson === 'string') {
        try {
          parsedAnswers = JSON.parse(raw.answersJson);
        } catch {
          parsedAnswers = {};
        }
      }
      list.push({
        id: raw.id || d.id,
        teacherUid: raw.teacherUid || teacherUid,
        teacherNickname: raw.teacherNickname || '',
        worksheetSlug: raw.worksheetSlug || '',
        worksheetTitle: raw.worksheetTitle || 'Φύλλο Εργασίας',
        studentCode: raw.studentCode || 'Μαθητής',
        studentCodeNorm: raw.studentCodeNorm || '',
        classSection: raw.classSection || '',
        classSectionNorm: raw.classSectionNorm || normalizeClassSection(raw.classSection || ''),
        answers: parsedAnswers,
        answeredCount: Number(raw.answeredCount) || 0,
        correctCount: Number(raw.correctCount) || 0,
        totalGradable: Number(raw.totalGradable) || 0,
        submitted: Boolean(raw.submitted),
        submittedAt: raw.submittedAt,
        studentProfile: parseStudentProfile(raw.studentProfileJson),
        createdAt: raw.createdAt || raw.updatedAt || '',
        updatedAt: raw.updatedAt || '',
      });
    });
    return list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  } catch (err) {
    console.warn('[TeacherPortal] fetchTeacherSubmissions error:', err);
    return [];
  }
}

export async function deleteTeacherSubmission(submissionId: string): Promise<void> {
  if (!submissionId) return;
  const { db, doc, deleteDoc } = await loadFirebase();
  await deleteDoc(doc(db, 'worksheet_submissions', submissionId));
}
