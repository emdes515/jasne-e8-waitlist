import { NextResponse, type NextRequest } from 'next/server';

const waitlistPaths = new Set([
  '/', '/pro', '/prywatnosc', '/waitlist/potwierdz',
  '/api/waitlist', '/api/waitlist/confirm', '/api/waitlist/status', '/api/firebase-health',
  '/robots.txt', '/sitemap.xml', '/manifest.webmanifest', '/opengraph-image', '/twitter-image',
  '/favicon.ico', '/icon.svg', '/apple-icon.png', '/sw.js', '/.well-known/assetlinks.json', '/_next/image',
]);

const tokenPaths = new Set(['/waitlist/potwierdz', '/api/waitlist/confirm', '/api/waitlist/status']);

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname.replace(/\/+$/, '') || '/';
  if (process.env.NEXT_PUBLIC_ENABLE_APP === 'true' || waitlistPaths.has(pathname) || pathname.startsWith('/icons/') || pathname.startsWith('/email/') || pathname.startsWith('/brand/')) {
    if (request.nextUrl.pathname !== pathname) {
      const canonicalUrl = new URL(request.url);
      canonicalUrl.pathname = pathname;
      return NextResponse.redirect(canonicalUrl, {
        status: 308,
        ...(tokenPaths.has(pathname) ? {
          headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
        } : {}),
      });
    }
    return NextResponse.next();
  }

  const headers = { 'Cache-Control': 'no-store' };
  if (/^\/(?:app|loading-preview)(?:\/|$)/.test(pathname)) {
    return NextResponse.redirect(new URL('/', request.url), { status: 307, headers });
  }

  if (/^\/api\/(?:ai|economy)(?:\/|$)/.test(pathname) || pathname === '/api/ranking' || pathname === '/api/study-reminder') {
    return NextResponse.json(
      { ok: false, error: 'Aplikacja ucznia będzie dostępna od premiery. Zapisz się na listę startową.' },
      { status: 503, headers },
    );
  }

  return new NextResponse(null, { status: 404, headers });
}

export const config = {
  matcher: ['/((?!_next/static/|_next/webpack-hmr$).*)'],
};
