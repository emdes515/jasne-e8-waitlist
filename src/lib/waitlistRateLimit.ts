import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { Timestamp } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, getFirebaseAdminFirestore } from './firebaseAdmin';

if (typeof window !== 'undefined') {
  throw new Error('Server-only module');
}

export const WAITLIST_EMAIL_COOLDOWN_MAX = 2;
export const WAITLIST_EMAIL_COOLDOWN_WINDOW_MS = 10 * 60 * 1000;
export const WAITLIST_GLOBAL_MAIL_BUDGET_MAX = 200;
export const WAITLIST_GLOBAL_MAIL_BUDGET_WINDOW_MS = 60 * 60 * 1000;
const WAITLIST_GLOBAL_MAIL_BUDGET_CAP = 2000;
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TURNSTILE_MAX_TOKEN_LENGTH = 2048;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateLimitBucket>();

/** Extracts a normalized client IP key from Next.js request headers. */
export function getClientIpKey(request: Request): string {
  const forwardedFor = process.env.VERCEL === '1'
    ? request.headers.get('x-vercel-forwarded-for') ?? request.headers.get('x-forwarded-for')
    : process.env.NODE_ENV !== 'production' ? request.headers.get('x-forwarded-for') : null;
  const ip = forwardedFor?.split(',')[0]?.trim() ?? '';
  return isIP(ip) ? ip.toLowerCase() : 'unknown';
}

/**
 * Lokalny licznik z oknem rozpoczynającym się od pierwszego żądania.
 * Returns true when the request is allowed, false when limit is exceeded.
 */
export function checkWaitlistRateLimit(
  scope: string,
  ipKey: string,
  maxRequests = 12,
  windowMs = 10 * 60 * 1000,
  nowMs = Date.now(),
): boolean {
  if (!Number.isFinite(maxRequests) || maxRequests <= 0) return false;

  const key = JSON.stringify([scope, ipKey]);

  if (buckets.size > 1000) {
    for (const [entryKey, bucket] of buckets.entries()) {
      if (bucket.resetAt <= nowMs) {
        buckets.delete(entryKey);
      }
    }
    if (buckets.size > 5000) {
      for (const entryKey of buckets.keys()) {
        buckets.delete(entryKey);
        if (buckets.size <= 4000) break;
      }
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= nowMs) {
    buckets.set(key, { count: 1, resetAt: nowMs + windowMs });
    return true;
  }

  if (existing.count >= maxRequests) {
    return false;
  }

  existing.count += 1;
  return true;
}

/** Zwraca null, gdy współdzielony licznik jest niedostępny. */
export async function checkSharedWaitlistRateLimit(
  scope: string,
  key: string,
  maxRequests: number,
  windowMs = 10 * 60 * 1000,
): Promise<boolean | null> {
  if (!Number.isFinite(maxRequests) || maxRequests <= 0) return false;

  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    return process.env.NODE_ENV === 'production' ? null : checkWaitlistRateLimit(scope, key, maxRequests, windowMs);
  }

  const bucketKey = createHash('sha256').update(JSON.stringify([scope, key])).digest('hex');
  try {
    const db = getFirebaseAdminFirestore(adminApp);
    const bucketRef = db.doc(`waitlist_ratelimits/${bucketKey}`);
    return await db.runTransaction(async (transaction) => {
      const now = Date.now();
      const bucket = (await transaction.get(bucketRef)).data() as Partial<RateLimitBucket> | undefined;
      const active =
        bucket !== undefined &&
        typeof bucket.resetAt === 'number' &&
        Number.isFinite(bucket.resetAt) &&
        bucket.resetAt > now;
      const count =
        active && typeof bucket.count === 'number' && Number.isFinite(bucket.count) && bucket.count >= 0
          ? bucket.count
          : 0;
      if (count >= maxRequests) return false;

      const resetAt = active && typeof bucket.resetAt === 'number' ? bucket.resetAt : now + windowMs;
      transaction.set(bucketRef, { count: count + 1, resetAt, expiresAtTimestamp: Timestamp.fromMillis(resetAt) });
      return true;
    });
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : error instanceof Error ? error.name : 'unknown';
    console.warn(`[waitlistRateLimit] Shared limiter unavailable (${scope}):`, code);
    return process.env.NODE_ENV === 'production' ? null : checkWaitlistRateLimit(scope, key, maxRequests, windowMs);
  }
}

/** Ogranicza liczbę wysyłek wiadomości na ten sam skrót adresu e-mail w oknie 10 minut. */
export async function checkWaitlistEmailCooldown(
  emailHash: string,
  maxAttempts = WAITLIST_EMAIL_COOLDOWN_MAX,
  windowMs = WAITLIST_EMAIL_COOLDOWN_WINDOW_MS,
): Promise<boolean | null> {
  const normalizedHash = emailHash.trim().toLowerCase();
  if (!normalizedHash) return false;
  return checkSharedWaitlistRateLimit('waitlist:email_cooldown', normalizedHash, maxAttempts, windowMs);
}

/** Zwraca bezpiecznie ograniczony limit godzinowego budżetu wysyłek e-mail. */
export function getWaitlistGlobalMailBudgetLimit(
  env: Readonly<Partial<NodeJS.ProcessEnv>> = process.env,
): number {
  const raw = env.WAITLIST_GLOBAL_MAIL_BUDGET_MAX?.trim();
  if (!raw) return WAITLIST_GLOBAL_MAIL_BUDGET_MAX;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > WAITLIST_GLOBAL_MAIL_BUDGET_CAP) {
    return WAITLIST_GLOBAL_MAIL_BUDGET_MAX;
  }
  return parsed;
}

/** Chroni operatora poczty przed masowym drenażem z rozproszonych adresów IP. */
export async function checkWaitlistGlobalMailBudget(
  maxEmails = getWaitlistGlobalMailBudgetLimit(),
  windowMs = WAITLIST_GLOBAL_MAIL_BUDGET_WINDOW_MS,
): Promise<boolean | null> {
  return checkSharedWaitlistRateLimit('waitlist:global_mail_budget', 'global', maxEmails, windowMs);
}

export interface TurnstileVerificationResult {
  ok: boolean;
  status: 200 | 400 | 403 | 503;
  error?: string;
}

/**
 * Opcjonalna weryfikacja tokenu Cloudflare Turnstile (aktywna wyłącznie przy ustawionym TURNSTILE_SECRET_KEY).
 * Działa w trybie fail-closed, gdy sekret jest skonfigurowany.
 */
export async function verifyWaitlistTurnstileToken(
  rawToken: unknown,
  remoteIp: string,
  secretKey = process.env.TURNSTILE_SECRET_KEY?.trim(),
): Promise<TurnstileVerificationResult> {
  if (!secretKey) {
    return { ok: true, status: 200 };
  }

  if (typeof rawToken !== 'string') {
    return {
      ok: false,
      status: 400,
      error: 'Potwierdź weryfikację antybotową i spróbuj ponownie.',
    };
  }

  const token = rawToken.trim();
  if (!token || token.length > TURNSTILE_MAX_TOKEN_LENGTH || /[\u0000-\u001F\u007F]/.test(token)) {
    return {
      ok: false,
      status: 400,
      error: 'Brak prawidłowego tokenu weryfikacji antybotowej.',
    };
  }

  try {
    const payload: Record<string, string> = {
      secret: secretKey,
      response: token,
    };
    if (remoteIp && remoteIp !== 'unknown') {
      payload.remoteip = remoteIp;
    }

    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return {
        ok: false,
        status: 503,
        error: 'Weryfikacja antybotowa jest chwilowo niedostępna. Spróbuj ponownie za chwilę.',
      };
    }

    const data = (await res.json().catch(() => null)) as { success?: unknown } | null;
    if (data?.success !== true) {
      return {
        ok: false,
        status: 403,
        error: 'Weryfikacja antybotowa nie powiodła się. Odśwież formularz i spróbuj ponownie.',
      };
    }

    return { ok: true, status: 200 };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Nie udało się połączyć z usługą weryfikacji antybotowej. Spróbuj ponownie za chwilę.',
    };
  }
}
