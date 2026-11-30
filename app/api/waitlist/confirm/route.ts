import { NextResponse } from 'next/server';
import {
  isValidConfirmToken,
  validateGuardianConfirmInput,
  WAITLIST_MAX_BODY_BYTES,
} from '../../../../src/lib/waitlist';
import { checkSharedWaitlistRateLimit, getClientIpKey } from '../../../../src/lib/waitlistRateLimit';
import { sendWaitlistEmail } from '../../../../src/lib/waitlistMailer';
import {
  claimWaitlistWelcomeEmail,
  confirmGuardianWaitlistEntry,
  finishWaitlistWelcomeEmail,
  getGuardianConfirmationPreview,
  WaitlistStoreError,
} from '../../../../src/lib/waitlistStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

async function checkRateLimit(request: Request, method: 'get' | 'post', maxRequests: number) {
  const allowed = await checkSharedWaitlistRateLimit(`waitlist:confirm:${method}`, getClientIpKey(request), maxRequests);
  if (allowed === null) {
    return json({ ok: false, error: 'Potwierdzenie zgłoszenia jest chwilowo niedostępne.' }, 503);
  }
  if (!allowed) {
    return json({ ok: false, error: 'Zbyt wiele prób potwierdzenia. Odczekaj kilka minut i spróbuj ponownie.' }, 429);
  }
}

export async function GET(request: Request) {
  const rateLimitResponse = await checkRateLimit(request, 'get', 40);
  if (rateLimitResponse) return rateLimitResponse;

  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');

  if (!isValidConfirmToken(token)) {
    return json({ ok: false, error: 'Brak prawidłowego tokenu potwierdzenia.' }, 400);
  }

  try {
    const preview = await getGuardianConfirmationPreview(token);
    return json(preview, preview.ok ? 200 : preview.status === 'expired' ? 410 : 409);
  } catch (error) {
    if (error instanceof WaitlistStoreError) {
      return json({ ok: false, error: error.message, code: error.code }, error.status);
    }
    return json({ ok: false, error: 'Nie udało się zweryfikować linku potwierdzającego.' }, 503);
  }
}

export async function POST(request: Request) {
  const rateLimitResponse = await checkRateLimit(request, 'post', 20);
  if (rateLimitResponse) return rateLimitResponse;

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > WAITLIST_MAX_BODY_BYTES) {
    return json({ ok: false, error: 'Żądanie przekracza dozwolony rozmiar.' }, 413);
  }

  const rawText = await request.text().catch(() => '');
  if (!rawText || Buffer.byteLength(rawText, 'utf8') > WAITLIST_MAX_BODY_BYTES) {
    return json(
      {
        ok: false,
        error: rawText ? 'Żądanie przekracza dozwolony rozmiar.' : 'Brak danych potwierdzenia.',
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

  const validated = validateGuardianConfirmInput(body);
  if (!validated.ok) {
    return json({ ok: false, error: validated.error }, validated.status);
  }

  let confirmation: Awaited<ReturnType<typeof confirmGuardianWaitlistEntry>>;
  try {
    confirmation = await confirmGuardianWaitlistEntry(validated.data);
  } catch (error) {
    if (error instanceof WaitlistStoreError) {
      return json({ ok: false, error: error.message, code: error.code }, error.status);
    }
    return json({ ok: false, error: 'Nie udało się potwierdzić zgłoszenia.' }, 503);
  }

  const { email, emailHash, ...result } = confirmation;
  let emailSent = false;
  let claimId: string | undefined;
  try {
    const claim = await claimWaitlistWelcomeEmail(emailHash);
    if (claim.status === 'claimed') {
      claimId = claim.id;
      const mailResult = await sendWaitlistEmail({
        to: email,
        kind: 'welcome_confirmed',
        promoReserved: result.promoReserved,
        promoCode: claim.promoCode ?? result.promoCode,
      });
      emailSent = mailResult.sent;
    } else if (claim.status === 'done') {
      emailSent = true;
    }
  } catch {
    emailSent = false;
  } finally {
    if (claimId) {
      await finishWaitlistWelcomeEmail(emailHash, claimId, emailSent).catch(() => undefined);
    }
  }

  return json({ ...result, emailSent });
}
