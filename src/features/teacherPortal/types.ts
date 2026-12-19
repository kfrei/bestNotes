/**
 * ExplainBoards Teacher Portal & Student Worksheet Submissions Types + Normalizers
 */

export type SchoolSocioProfile =
  | 'urban_high'
  | 'suburban_middle'
  | 'island_remote'
  | 'rural'
  | 'zep_roma';

export type StudentGender = 'boy' | 'girl' | 'unspecified';
export type StudentHomeLanguage = 'greek' | 'bilingual_other' | 'unspecified';
export type ClassInterventionArm = 'mixed' | 'control' | 'hint' | 'agent';

export const SCHOOL_PROFILE_LABELS: Record<SchoolSocioProfile, string> = {
  urban_high: 'Αστικό · Βόρεια Προάστια / Υψηλό SES',
  suburban_middle: 'Ημιαστικό / Μεσοαστικό',
  island_remote: 'Νησιωτικό / Παραμεθόριο (π.χ. Κυκλάδες)',
  rural: 'Αγροτικό / Ορεινό',
  zep_roma: 'ΖΕΠ / Διαπολιτισμικό (π.χ. Ρομά)',
};

export interface ClassEquityProfile {
  gradeLevel?: 'A_GYM' | 'B_GYM' | 'G_GYM' | 'LYKEIO' | 'OTHER';
  /** Optional override when a specific class differs from the school's default profile */
  schoolProfileOverride?: SchoolSocioProfile | '';
  interventionArm?: ClassInterventionArm;
  zepOrVulnerable?: boolean;
  notes?: string;
}

export interface TeacherResearchProfile {
  schoolProfile: SchoolSocioProfile | '';
  askStudentGenderOnce: boolean;
  askStudentHomeLangOnce: boolean;
  classProfiles: Record<string, ClassEquityProfile>;
}

export interface StudentDemographicMeta {
  gender?: StudentGender;
  homeLanguage?: StudentHomeLanguage;
  schoolProfile?: SchoolSocioProfile;
  gradeLevel?: string;
}

export interface TeacherProfile {
  uid: string;
  displayName: string;
  school: string;
  specialty: string;
  nickname: string;
  nicknameLower: string;
  classes: string[];
  researchProfile?: TeacherResearchProfile;
  updatedAt: string;
}

export interface ResolvedTeacherPublicInfo {
  teacherUid: string;
  nickname: string;
  nicknameLower: string;
  displayName: string;
  school: string;
  specialty: string;
  classes: string[];
  researchProfile?: TeacherResearchProfile;
}

export interface StudentWorksheetIdentity {
  mode: 'guest' | 'student';
  teacherUid: string;
  teacherNickname: string;
  teacherName: string;
  studentCode: string;
  studentCodeNorm: string;
  classSection: string;
  classSectionNorm: string;
  studentProfile?: StudentDemographicMeta;
}

export interface AlbertRecordedTurn {
  role: 'student' | 'albert';
  text: string;
}

export interface StepAnswerRecord {
  blockId: string;
  stepNumber: number;
  blockTitle: string;
  blockKind: string;
  status: 'correct' | 'wrong' | 'answered';
  attempts: number;
  answerSummary: string;
  updatedAt: string;
  /** True when the student opened Albert's guiding hint for this question */
  albertHintOpened?: boolean;
  /** Number of student-Albert Q&A turns on this question */
  albertTurnsCount?: number;
  /** Full recorded Socratic dialogue between student and Albert */
  albertTranscript?: AlbertRecordedTurn[];
}

export interface WorksheetSubmission {
  id: string;
  teacherUid: string;
  teacherNickname: string;
  worksheetSlug: string;
  worksheetTitle: string;
  studentCode: string;
  studentCodeNorm: string;
  classSection: string;
  classSectionNorm: string;
  answers: Record<string, StepAnswerRecord>;
  answeredCount: number;
  correctCount: number;
  totalGradable: number;
  submitted: boolean;
  submittedAt?: string;
  studentProfile?: StudentDemographicMeta;
  createdAt: string;
  updatedAt: string;
}

const LATIN_TO_GREEK_CLASS_MAP: Record<string, string> = {
  A: 'Α',
  B: 'Β',
  G: 'Γ',
  C: 'Γ',
  D: 'Δ',
  E: 'Ε',
  Z: 'Ζ',
  H: 'Η',
  I: 'Ι',
  K: 'Κ',
  L: 'Λ',
  M: 'Μ',
  N: 'Ν',
  O: 'Ο',
  P: 'Ρ',
  S: 'Σ',
  T: 'Τ',
  Y: 'Υ',
  X: 'Χ',
};

/**
 * Normalizes Greek/Latin class section labels so `α1`, `Α1`, `a1`, `A1`, ` α 1 `
 * ALL resolve identically to `Α1` (and `b2` / `β2` / `Β2` -> `Β2`, `g1` / `γ1` -> `Γ1`).
 */
export function normalizeClassSection(raw: string): string {
  const cleaned = (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '')
    .toUpperCase();
  if (!cleaned) return '';
  let out = '';
  for (const ch of cleaned) {
    out += LATIN_TO_GREEK_CLASS_MAP[ch] ?? ch;
  }
  return out.slice(0, 24);
}

/** Normalizes a teacher nickname to lowercase ASCII/safe key (e.g. `freiderikosK` -> `freiderikosk`). */
export function normalizeTeacherNickname(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/^@+/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 40);
}

/** Normalizes a student nickname/code for deterministic matching across worksheets. */
export function normalizeStudentCode(raw: string): string {
  return (raw || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9α-ω._-]/g, '')
    .slice(0, 48);
}

export function buildWorksheetSubmissionDocId(
  teacherUid: string,
  worksheetSlug: string,
  studentCodeNorm: string,
  classSectionNorm: string
): string {
  const safeSlug = (worksheetSlug || 'ws')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 48);
  const safeStudent = (studentCodeNorm || 'student')
    .replace(/[^a-zA-Z0-9α-ωΑ-Ω_-]/g, '')
    .slice(0, 36);
  const safeClass = (classSectionNorm || 'all')
    .replace(/[^a-zA-Z0-9α-ωΑ-Ω_-]/g, '')
    .slice(0, 16);
  return `${teacherUid.slice(0, 32)}__${safeSlug}__${safeClass}__${safeStudent}`.slice(0, 160);
}
