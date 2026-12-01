import { getFirebaseAdminApp, getFirebaseAdminFirestore } from '../../../src/lib/firebaseAdmin';
import { checkSharedWaitlistRateLimit, getClientIpKey } from '../../../src/lib/waitlistRateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEALTH_CACHE_TTL_MS = 15_000;
let cachedHealth: { healthy: boolean; expiresAt: number } | null = null;

export async function GET(request: Request) {
  const allowed = await checkSharedWaitlistRateLimit(
    'firebase:health:get',
    getClientIpKey(request),
    10,
    60_000,
  );
  if (allowed === null) {
    return Response.json(
      { status: 'degraded' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
  if (!allowed) {
    return Response.json(
      { ok: false, status: 'rate_limited', error: 'Zbyt wiele zapytań. Odczekaj chwilę.' },
      { status: 429, headers: { 'Cache-Control': 'private, no-store', 'Retry-After': '60' } },
    );
  }

  const now = Date.now();
  if (cachedHealth && cachedHealth.expiresAt > now) {
    return Response.json(
      { status: 'ok' },
      { status: 200, headers: { 'Cache-Control': 'public, max-age=15, s-maxage=15' } },
    );
  }

  let healthy = false;
  try {
    const adminApp = getFirebaseAdminApp();
    if (adminApp) {
      const db = getFirebaseAdminFirestore(adminApp);
      healthy = (await db.doc('meta/content_manifest').get()).exists;
    }
  } catch {
    // Szczegóły połączenia nie należą do publicznej odpowiedzi.
  }

  if (healthy) {
    cachedHealth = { healthy: true, expiresAt: now + HEALTH_CACHE_TTL_MS };
    return Response.json(
      { status: 'ok' },
      { status: 200, headers: { 'Cache-Control': 'public, max-age=15, s-maxage=15' } },
    );
  }

  cachedHealth = null;
  return Response.json(
    { status: 'degraded' },
    { status: 503, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
