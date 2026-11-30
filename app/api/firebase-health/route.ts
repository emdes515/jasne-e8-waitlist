import { getFirebaseAdminApp, getFirebaseAdminFirestore } from '../../../src/lib/firebaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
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

  return Response.json(
    { status: healthy ? 'ok' : 'degraded' },
    { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
