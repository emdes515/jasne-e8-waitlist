import { NextResponse } from 'next/server';
import {
  isValidConfirmToken,
  validateGuardianConfirmInput,
} from '../../../../src/lib/waitlist';
import { readWaitlistRequestBody } from '../../../../src/lib/waitlistRequestBody';
import {
  checkSharedWaitlistRateLimit,
  checkWaitlistEmailCooldown,
  checkWaitlistGlobalMailBudget,
  getClientIpKey,
} from '../../../../src/lib/waitlistRateLimit';
import { sendWaitlistAdminNotificationEmail, sendWaitlistEmail } from '../../../../src/lib/waitlistMailer';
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
    headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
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

  const rawText = await readWaitlistRequestBody(request);
  if (rawText === null) return json({ ok: false, error: 'Żądanie przekracza dozwolony rozmiar.' }, 413);
  if (!rawText) return json({ ok: false, error: 'Brak danych potwierdzenia.' }, 400);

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
  let mailPermitted = false;
  try {
    const claim = await claimWaitlistWelcomeEmail(emailHash);
    if (claim.status === 'claimed') {
      claimId = claim.id;
      const emailAllowed = await checkWaitlistEmailCooldown(emailHash);
      const globalBudgetAllowed = emailAllowed === true ? await checkWaitlistGlobalMailBudget() : false;
      mailPermitted = emailAllowed === true && globalBudgetAllowed === true;
      if (mailPermitted) {
        const mailResult = await sendWaitlistEmail({
          to: email,
          kind: 'welcome_confirmed',
          promoReserved: result.promoReserved,
          promoCode: claim.promoCode ?? result.promoCode,
        });
        emailSent = mailResult.sent;
      }
    } else if (claim.status === 'done') {
      emailSent = true;
    }
  } catch {
    emailSent = false;
  } finally {
    if (claimId) {
      await finishWaitlistWelcomeEmail(emailHash, claimId, emailSent).catch(() => undefined);
      if (mailPermitted) {
        await sendWaitlistAdminNotificationEmail({
          maskedEmail: result.maskedEmail,
          role: 'student_under_16',
          status: 'confirmed',
          promoCode: result.promoCode,
          source: 'guardian_confirm',
        }).catch(() => undefined);
      }
    }
  }

  return json({ ...result, emailSent });
}
