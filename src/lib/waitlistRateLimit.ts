import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { Timestamp } from 'firebase-admin/firestore';
import { getFirebaseAdminApp, getFirebaseAdminFirestore } from './firebaseAdmin';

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
