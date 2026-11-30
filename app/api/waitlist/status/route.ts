import { NextResponse } from 'next/server';
import { checkSharedWaitlistRateLimit, getClientIpKey } from '../../../../src/lib/waitlistRateLimit';
import { getWaitlistEntryStatusByToken, WaitlistStoreError } from '../../../../src/lib/waitlistStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function json(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function GET(request: Request) {
  const allowed = await checkSharedWaitlistRateLimit('waitlist:status:get', getClientIpKey(request), 60);
  if (allowed === null) {
    return json({ ok: false, error: 'Sprawdzenie statusu jest chwilowo niedostępne.' }, 503);
  }
  if (!allowed) {
    return json({ ok: false, error: 'Zbyt wiele zapytań. Odczekaj chwilę.' }, 429);
  }

  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token')?.trim() ?? '';
  if (!token) {
    return json({ ok: false, error: 'Brak tokenu statusu.' }, 400);
  }

  try {
    const result = await getWaitlistEntryStatusByToken(token);
    if (!result) {
      return json({ ok: false, error: 'Nie znaleziono zgłoszenia.' }, 404);
    }
    return json(result);
  } catch (error) {
    if (error instanceof WaitlistStoreError) {
      return json({ ok: false, error: error.message }, error.status);
    }
    return json({ ok: false, error: 'Nie udało się pobrać statusu zgłoszenia.' }, 503);
  }
}
