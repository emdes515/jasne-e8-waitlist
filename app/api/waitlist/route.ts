import { NextResponse } from 'next/server';
import { getFirebaseAdminApp } from '../../../src/lib/firebaseAdmin';
import {
  WAITLIST_MAX_BODY_BYTES,
  WAITLIST_PROMO_LABEL,
  validateWaitlistRegistrationInput,
} from '../../../src/lib/waitlist';
import {
  checkSharedWaitlistRateLimit,
  checkWaitlistEmailCooldown,
  checkWaitlistGlobalMailBudget,
  getClientIpKey,
  verifyWaitlistTurnstileToken,
} from '../../../src/lib/waitlistRateLimit';
import { getWaitlistSiteOrigin, sendWaitlistAdminNotificationEmail, sendWaitlistEmail } from '../../../src/lib/waitlistMailer';
import {
  claimWaitlistWelcomeEmail,
  finishWaitlistWelcomeEmail,
  getWaitlistPublicStats,
  registerWaitlistEntry,
  WaitlistStoreError,
} from '../../../src/lib/waitlistStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

async function checkRateLimit(
  request: Request,
  method: 'get' | 'post',
  maxRequests: number,
  ipKey = getClientIpKey(request),
) {
  const allowed = await checkSharedWaitlistRateLimit(`waitlist:${method}`, ipKey, maxRequests);
  if (allowed === null) {
    return json({ ok: false, error: 'Lista startowa jest chwilowo niedostępna. Spróbuj ponownie za chwilę.' }, 503);
  }
  if (!allowed) {
    return json({ ok: false, error: 'Zbyt wiele prób w krótkim czasie. Odczekaj kilka minut i spróbuj ponownie.' }, 429);
  }
}

export async function GET(request: Request) {
  const rateLimitResponse = await checkRateLimit(request, 'get', 60);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const stats = await getWaitlistPublicStats();
    return json(stats);
  } catch (error) {
    if (error instanceof WaitlistStoreError) {
      return json({ ok: false, error: error.message }, error.status);
    }
    return json({ ok: false, error: 'Nie udało się pobrać statusu listy startowej.' }, 503);
  }
}

export async function POST(request: Request) {
  const clientIp = getClientIpKey(request);
  const rateLimitResponse = await checkRateLimit(request, 'post', 12, clientIp);
  if (rateLimitResponse) return rateLimitResponse;

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > WAITLIST_MAX_BODY_BYTES) {
    return json({ ok: false, error: 'Zgłoszenie przekracza dozwolony rozmiar.' }, 413);
  }

  const rawText = await request.text().catch(() => '');
  if (!rawText || Buffer.byteLength(rawText, 'utf8') > WAITLIST_MAX_BODY_BYTES) {
    return json(
      {
        ok: false,
        error: rawText ? 'Zgłoszenie przekracza dozwolony rozmiar.' : 'Brak danych zgłoszenia.',
      },
      rawText ? 413 : 400,
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return json({ ok: false, error: 'Nieprawidłowy format JSON.' }, 400);
  }

  const validated = validateWaitlistRegistrationInput(body);
  if (!validated.ok) {
    return json({ ok: false, error: validated.error }, validated.status);
  }

  if (validated.honeypot) {
    return json({
      ok: true,
      status: 'confirmed',
      promoReserved: false,
      promoCodeLabel: WAITLIST_PROMO_LABEL,
      alreadyRegistered: false,
      storageMode: getFirebaseAdminApp() ? 'firestore' : 'local_preview',
    });
  }

  const turnstileToken =
    body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>).turnstileToken
      : undefined;
  const turnstile = await verifyWaitlistTurnstileToken(turnstileToken, clientIp);
  if (!turnstile.ok) {
    return json({ ok: false, error: turnstile.error }, turnstile.status);
  }

  const emailAllowed = await checkWaitlistEmailCooldown(validated.data.emailHash);
  if (emailAllowed === null) {
    return json({ ok: false, error: 'Lista startowa jest chwilowo niedostępna. Spróbuj ponownie za chwilę.' }, 503);
  }
  if (!emailAllowed) {
    return json({ ok: false, error: 'Wysłaliśmy już wiadomość na ten adres. Odczekaj kilka minut i spróbuj ponownie.' }, 429);
  }

  const globalBudgetAllowed = await checkWaitlistGlobalMailBudget();
  if (globalBudgetAllowed === null) {
    return json({ ok: false, error: 'Lista startowa jest chwilowo niedostępna. Spróbuj ponownie za chwilę.' }, 503);
  }
  if (!globalBudgetAllowed) {
    return json({ ok: false, error: 'Chwilowo obsługujemy bardzo dużo zgłoszeń. Spróbuj ponownie za kilka minut.' }, 429);
  }

  try {
    const origin = getWaitlistSiteOrigin(request.url);
    const result = await registerWaitlistEntry(validated.data);
    const { email, emailHash } = validated.data;
    const claim = result.status === 'confirmed' && result.welcomeEmailPending
      ? await claimWaitlistWelcomeEmail(emailHash)
      : undefined;
    if (claim?.status === 'busy') {
      return json({ ok: false, error: 'Wysyłka wiadomości jeszcze trwa. Spróbuj ponownie za chwilę.' }, 503);
    }
    let mailResult: Awaited<ReturnType<typeof sendWaitlistEmail>> | undefined;
    try {
      mailResult = result.status === 'pending_guardian'
        ? await sendWaitlistEmail({
          to: email, kind: 'guardian_confirm', confirmUrl: new URL(result.confirmPath, origin).href, promoReserved: false,
        })
        : claim?.status === 'claimed'
          ? await sendWaitlistEmail({
            to: email,
            kind: 'welcome_confirmed',
            promoReserved: result.promoReserved,
            promoCode: claim.promoCode,
          })
          : undefined;
    } finally {
      if (claim?.status === 'claimed') {
        await finishWaitlistWelcomeEmail(emailHash, claim.id, mailResult?.sent === true).catch(() => undefined);
      }
    }
    if (mailResult && !mailResult.sent && (process.env.NODE_ENV === 'production' || mailResult.provider !== 'none')) {
      return json({ ok: false, error: 'Nie udało się wysłać wiadomości e-mail. Spróbuj ponownie za chwilę.' }, 503);
    }

    if (!result.alreadyRegistered) {
      await sendWaitlistAdminNotificationEmail({
        maskedEmail: validated.data.maskedEmail,
        role: validated.data.role,
        status: result.status,
        promoCode: result.status === 'confirmed' ? result.promoCode : undefined,
        source: 'waitlist',
      }).catch(() => undefined);
    }

    return json({
      ok: result.ok,
      status: result.status,
      promoReserved: result.promoReserved,
      promoCodeLabel: result.promoCodeLabel,
      ...(result.status === 'confirmed' && !result.alreadyRegistered ? { promoCode: result.promoCode } : {}),
      ...(result.status === 'pending_guardian' && result.statusToken ? { statusToken: result.statusToken } : {}),
      alreadyRegistered: result.alreadyRegistered,
      storageMode: result.storageMode,
      emailSent: mailResult?.sent ?? (claim?.status === 'done'),
    });
  } catch (error) {
    if (error instanceof WaitlistStoreError) {
      return json({ ok: false, error: error.message }, error.status);
    }
    const code = error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : error instanceof Error ? error.name : 'unknown';
    console.error('[waitlist] POST unhandled error:', code);
    return json(
      { ok: false, error: 'Nie udało się zapisać zgłoszenia. Spróbuj ponownie za chwilę.' },
      503,
    );
  }
}
