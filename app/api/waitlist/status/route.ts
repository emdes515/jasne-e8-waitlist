import { NextResponse } from 'next/server';
import { isValidStatusToken } from '../../../../src/lib/waitlist';
import { checkSharedWaitlistRateLimit, getClientIpKey } from '../../../../src/lib/waitlistRateLimit';
import { getWaitlistEntryStatusByToken, WaitlistStoreError } from '../../../../src/lib/waitlistStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const [token, ...duplicates] = searchParams.getAll('token');
  if (duplicates.length > 0 || !isValidStatusToken(token)) {
    return json({ ok: false, error: 'Brak prawidłowego tokenu statusu.' }, 400);
  }

  const allowed = await checkSharedWaitlistRateLimit('waitlist:status:get', getClientIpKey(request), 60);
  if (allowed === null) {
    return json({ ok: false, error: 'Sprawdzenie statusu jest chwilowo niedostępne.' }, 503);
  }
  if (!allowed) {
    return json({ ok: false, error: 'Zbyt wiele zapytań. Odczekaj chwilę.' }, 429);
  }

  try {
    const result = await getWaitlistEntryStatusByToken(token);
    if (!result) {
      return json({ ok: false, error: 'Nie znaleziono zgłoszenia.' }, 404);
    }
    return json({ ok: true, status: result.status });
  } catch (error) {
    if (error instanceof WaitlistStoreError) {
      return json({ ok: false, error: error.message }, error.status);
    }
    return json({ ok: false, error: 'Nie udało się pobrać statusu zgłoszenia.' }, 503);
  }
}
