import crypto from 'node:crypto';
import type { Timestamp } from 'firebase-admin/firestore';
import type { SubjectId } from '../types/domain';
import { CURRENT_PRIVACY_POLICY_VERSION } from './legalAgeGate';

export type WaitlistRole = 'parent_guardian' | 'student_under_16' | 'student_16_plus';
export type WaitlistGrade = 'grade8' | 'grade7' | 'other';
export type WaitlistStatus = 'pending_guardian' | 'confirmed';
export type WaitlistStorageMode = 'firestore' | 'local_preview';
export type WaitlistPromoCodeStatus = 'pending_guardian' | 'reserved' | 'sent' | 'redeemed' | 'expired';

export const WAITLIST_OFFER_CODE = 'E8PASS_50_2M' as const;
export const WAITLIST_PROMO_LABEL = 'Pass E8 Pro -50% (2 mies.)' as const;
export const WAITLIST_CAMPAIGN = {
  campaignId: 'waitlist_launch_2026',
  discountPercent: 50,
  discountMonths: 2,
} as const;
export const WAITLIST_POLICY_VERSION = CURRENT_PRIVACY_POLICY_VERSION;
export const WAITLIST_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const WAITLIST_MAX_BODY_BYTES = 4096;

const VALID_ROLES: readonly WaitlistRole[] = [
  'parent_guardian',
  'student_under_16',
  'student_16_plus',
];

const VALID_GRADES: readonly WaitlistGrade[] = ['grade8', 'grade7', 'other'];
const VALID_SUBJECTS: readonly SubjectId[] = ['math', 'polish', 'english'];

const EMAIL_LOCAL_PATTERN = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const EMAIL_DOMAIN_PATTERN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])$/;
const CONFIRM_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/;
const STATUS_TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PROMO_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const PROMO_CODE_FLEX_PATTERN = /^J8-?([2-9A-HJ-NP-Z]{4})-?([2-9A-HJ-NP-Z]{4})$/;

export interface ValidatedWaitlistInput {
  role: WaitlistRole;
  grade: WaitlistGrade;
  subjects: SubjectId[];
  studentNickname?: string;
  email: string;
  emailHash: string;
  maskedEmail: string;
  status: WaitlistStatus;
  waitlistNoticeAccepted: boolean;
  guardianAuthorityConfirmed: boolean;
  age16PlusConfirmed: boolean;
  promoEmailAccepted: boolean;
  promoReserved: boolean;
}

export type WaitlistValidationResult =
  | { ok: true; honeypot: true }
  | { ok: true; honeypot: false; data: ValidatedWaitlistInput }
  | { ok: false; status: number; error: string };

export interface ValidatedGuardianConfirmInput {
  token: string;
  tokenHash: string;
  guardianAuthorityConfirmed: true;
  waitlistNoticeAccepted: true;
  promoEmailAccepted: true;
}

export type GuardianConfirmValidationResult =
  | { ok: true; data: ValidatedGuardianConfirmInput }
  | { ok: false; status: number; error: string };

export interface WaitlistEntryRecord extends Readonly<typeof WAITLIST_CAMPAIGN> {
  emailHash: string;
  email: string;
  maskedEmail: string;
  role: WaitlistRole;
  grade: WaitlistGrade;
  subjects: SubjectId[];
  studentNickname?: string;
  status: WaitlistStatus;
  offerCode: typeof WAITLIST_OFFER_CODE;
  policyVersion: string;
  waitlistNoticeAccepted: boolean;
  guardianAuthorityConfirmed: boolean;
  age16PlusConfirmed: boolean;
  promoEmailAccepted: boolean;
  promoReserved: boolean;
  promoCode?: string;
  promoCodeHash?: string;
  promoCodeStatus: WaitlistPromoCodeStatus;
  createdAt: number;
  updatedAt: number;
  confirmedAt?: number;
  expiresAt?: number;
  createdAtTimestamp?: Timestamp;
  updatedAtTimestamp?: Timestamp;
  confirmedAtTimestamp?: Timestamp;
  expiresAtTimestamp?: Timestamp;
  redeemedAt?: number;
  redeemedByUid?: string;
}

export interface WaitlistTokenRecord {
  tokenHash: string;
  emailHash: string;
  maskedEmail: string;
  grade: WaitlistGrade;
  subjects: SubjectId[];
  studentNickname?: string;
  createdAt: number;
  expiresAt: number;
  usedAt?: number;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

/** Normalizes and validates an email address, returning null when invalid. */
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (/[\u0000-\u001F\u007F]/.test(raw)) return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 254) return null;

  const [local, domain, ...extra] = trimmed.split('@');
  if (!local || !domain || extra.length > 0) return null;
  if (local.length > 64 || !EMAIL_LOCAL_PATTERN.test(local) || !EMAIL_DOMAIN_PATTERN.test(domain)) return null;

  return trimmed;
}

/** Computes a lowercase SHA-256 hex digest for identifiers and tokens. */
export function hashWaitlistValue(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/** Computes the canonical SHA-256 email hash used as Firestore document ID. */
export function hashEmail(email: string): string {
  return hashWaitlistValue(email.trim().toLowerCase());
}

export function normalizePromoCode(code: string): string | null {
  if (typeof code !== 'string') return null;
  const compact = code
    .trim()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, '')
    .toUpperCase();
  const match = PROMO_CODE_FLEX_PATTERN.exec(compact);
  return match ? `J8-${match[1]}-${match[2]}` : null;
}

export function hashPromoCode(code: string): string {
  const canonical = normalizePromoCode(code) ?? (typeof code === 'string' ? code.trim().toUpperCase() : '');
  return hashWaitlistValue(canonical);
}

/** Generuje losowego kandydata. Unikalność kodu zapewnia transakcja zapisu. */
export function generateUniquePromoCode(): string {
  const chars = Array.from(crypto.randomBytes(8), (byte) => PROMO_CODE_ALPHABET[byte & 31]).join('');
  return `J8-${chars.slice(0, 4)}-${chars.slice(4)}`;
}

/** Masks an email address for public/preview responses (e.g. m***a@domena.pl). */
export function maskEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.indexOf('@');
  if (atIndex <= 0) return '***';

  const local = normalized.slice(0, atIndex);
  const domain = normalized.slice(atIndex + 1);
  if (!domain) return '***';

  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

/** Sanitizes an optional student nickname, enforcing max 32 characters. */
export function sanitizeNickname(raw: unknown): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') return undefined;

  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32)
    .trim();

  return cleaned.length > 0 ? cleaned : undefined;
}

/** Validates and deduplicates selected E8 subjects (at least 1 required). */
export function validateSubjects(raw: unknown): SubjectId[] | null {
  if (!Array.isArray(raw)) return null;
  const unique: SubjectId[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !VALID_SUBJECTS.includes(item as SubjectId)) {
      return null;
    }
    if (!unique.includes(item as SubjectId)) {
      unique.push(item as SubjectId);
    }
  }
  return unique.length >= 1 ? unique : null;
}

export function isValidWaitlistRole(raw: unknown): raw is WaitlistRole {
  return typeof raw === 'string' && VALID_ROLES.includes(raw as WaitlistRole);
}

export function isValidWaitlistGrade(raw: unknown): raw is WaitlistGrade {
  return typeof raw === 'string' && VALID_GRADES.includes(raw as WaitlistGrade);
}

export function isValidConfirmToken(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.length === 32 && CONFIRM_TOKEN_PATTERN.test(raw);
}

export function isValidStatusToken(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.length === 36 && STATUS_TOKEN_PATTERN.test(raw);
}

/** Validates incoming waitlist registration payloads across all 3 legal roles. */
export function validateWaitlistRegistrationInput(body: unknown): WaitlistValidationResult {
  const obj = asRecord(body);
  if (!obj) {
    return { ok: false, status: 400, error: 'Nieprawidłowy format zgłoszenia.' };
  }

  if (
    (typeof obj.companyFax === 'string' && obj.companyFax.trim().length > 0) ||
    (typeof obj.website === 'string' && obj.website.trim().length > 0)
  ) {
    return { ok: true, honeypot: true };
  }

  if (!isValidWaitlistRole(obj.role)) {
    return { ok: false, status: 400, error: 'Wybierz swoją rolę w zgłoszeniu.' };
  }

  let grade: WaitlistGrade = 'grade8';
  if (obj.grade !== undefined && obj.grade !== null) {
    if (!isValidWaitlistGrade(obj.grade)) {
      return { ok: false, status: 400, error: 'Wybierz klasę lub etap nauki.' };
    }
    grade = obj.grade;
  }

  let subjects: SubjectId[] = ['math', 'polish', 'english'];
  if (obj.subjects !== undefined && obj.subjects !== null) {
    const validatedSubjects = validateSubjects(obj.subjects);
    if (!validatedSubjects) {
      return { ok: false, status: 400, error: 'Wybierz co najmniej jeden przedmiot E8.' };
    }
    subjects = validatedSubjects;
  }

  if (
    obj.studentNickname !== undefined &&
    obj.studentNickname !== null &&
    typeof obj.studentNickname !== 'string'
  ) {
    return { ok: false, status: 400, error: 'Ksywka musi być tekstem.' };
  }
  const studentNickname = sanitizeNickname(obj.studentNickname);

  if (obj.role === 'student_under_16') {
    const guardianEmail = normalizeEmail(obj.guardianEmail ?? obj.email);
    if (!guardianEmail) {
      return {
        ok: false,
        status: 400,
        error: 'Podaj poprawny adres e-mail rodzica lub opiekuna prawnego.',
      };
    }

    return {
      ok: true,
      honeypot: false,
      data: {
        role: 'student_under_16',
        grade,
        subjects,
        ...(studentNickname ? { studentNickname } : {}),
        email: guardianEmail,
        emailHash: hashEmail(guardianEmail),
        maskedEmail: maskEmail(guardianEmail),
        status: 'pending_guardian',
        waitlistNoticeAccepted: false,
        guardianAuthorityConfirmed: false,
        age16PlusConfirmed: false,
        // RODO art. 8 + art. 398 PKE: osoba <16 lat nie może złożyć wiążącej zgody marketingowej.
        promoEmailAccepted: false,
        promoReserved: false,
      },
    };
  }

  const email = normalizeEmail(obj.email);
  if (!email) {
    return {
      ok: false,
      status: 400,
      error: 'Podaj poprawny adres e-mail.',
    };
  }

  if (obj.waitlistNoticeAccepted !== true) {
    return {
      ok: false,
      status: 400,
      error: 'Potwierdź zapoznanie się z zasadami listy startowej i informacją RODO.',
    };
  }

  const isGuardian = obj.role === 'parent_guardian';
  if (isGuardian && obj.guardianAuthorityConfirmed !== true) {
    return {
      ok: false,
      status: 400,
      error: 'Potwierdź, że jesteś pełnoletnim rodzicem lub opiekunem prawnym.',
    };
  }

  if (!isGuardian && obj.age16PlusConfirmed !== true) {
    return {
      ok: false,
      status: 400,
      error: 'Potwierdź ukończenie 16 lat, aby zapisać się samodzielnie.',
    };
  }

  if (obj.promoEmailAccepted !== true) {
    return {
      ok: false,
      status: 400,
      error: 'Zaznacz zgodę na wiadomość o premierze i kod -50%, aby zapisać się na listę startową.',
    };
  }
  return {
    ok: true,
    honeypot: false,
    data: {
      role: obj.role,
      grade,
      subjects,
      ...(studentNickname ? { studentNickname } : {}),
      email,
      emailHash: hashEmail(email),
      maskedEmail: maskEmail(email),
      status: 'confirmed',
      waitlistNoticeAccepted: true,
      guardianAuthorityConfirmed: isGuardian,
      age16PlusConfirmed: !isGuardian,
      promoEmailAccepted: true,
      promoReserved: true,
    },
  };
}

/** Generates a cryptographically secure guardian confirmation token and its SHA-256 hash. */
export function generateGuardianConfirmToken(nowMs = Date.now()): {
  token: string;
  tokenHash: string;
  expiresAt: number;
} {
  const token = crypto.randomBytes(24).toString('base64url');
  return {
    token,
    tokenHash: hashWaitlistValue(token),
    expiresAt: nowMs + WAITLIST_TOKEN_TTL_MS,
  };
}

/** Builds the relative confirmation path handed to a guardian for under-16 signups. */
export function buildGuardianConfirmPath(token: string): string {
  return `/waitlist/potwierdz?token=${encodeURIComponent(token)}`;
}

/** Validates guardian confirmation form submission on /waitlist/potwierdz. */
export function validateGuardianConfirmInput(body: unknown): GuardianConfirmValidationResult {
  const obj = asRecord(body);
  if (!obj) {
    return { ok: false, status: 400, error: 'Nieprawidłowe dane potwierdzenia.' };
  }

  if (!isValidConfirmToken(obj.token)) {
    return { ok: false, status: 400, error: 'Nieprawidłowy token potwierdzenia.' };
  }

  if (obj.guardianAuthorityConfirmed !== true) {
    return {
      ok: false,
      status: 400,
      error: 'Potwierdź, że jesteś rodzicem lub opiekunem prawnym ucznia poniżej 16 lat.',
    };
  }

  if (obj.waitlistNoticeAccepted !== true) {
    return {
      ok: false,
      status: 400,
      error: 'Potwierdź zgodę na udział ucznia w liście startowej i zasady RODO.',
    };
  }

  if (obj.promoEmailAccepted !== true) {
    return {
      ok: false,
      status: 400,
      error: 'Zaznacz zgodę na wiadomość o premierze i kod -50%, aby potwierdzić zapis.',
    };
  }

  return {
    ok: true,
    data: {
      token: obj.token,
      tokenHash: hashWaitlistValue(obj.token),
      guardianAuthorityConfirmed: true,
      waitlistNoticeAccepted: true,
      promoEmailAccepted: true,
    },
  };
}
