import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { NextRequest } from 'next/server';
import nextConfig from '../../next.config';
import { middleware } from '../../middleware';
import { generateGuardianConfirmToken, isValidConfirmToken, isValidStatusToken, normalizeEmail } from './waitlist';
import { parseWaitlistMailFrom, sendWaitlistEmail } from './waitlistMailer';

test('Token statusu i token zgody mają rozłączne formaty', () => {
  const { token } = generateGuardianConfirmToken();
  const statusToken = randomUUID();
  assert.equal(isValidConfirmToken(token), true);
  assert.equal(isValidStatusToken(statusToken), true);
  assert.equal(isValidConfirmToken(statusToken), false);
  assert.equal(isValidStatusToken(token), false);
  for (const value of [null, 42, '', `${token}\n`, `${statusToken}\n`, 'x'.repeat(1024)]) {
    assert.equal(isValidConfirmToken(value), false);
    assert.equal(isValidStatusToken(value), false);
  }
});

test('API statusu zwraca wyłącznie stan zgłoszenia i ogranicza zapytania', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'jasne-waitlist-security-'));
  const statusRoute = new URL('../../app/api/waitlist/status/route.ts', import.meta.url).href;
  const confirmRoute = new URL('../../app/api/waitlist/confirm/route.ts', import.meta.url).href;
  const registerRoute = new URL('../../app/api/waitlist/route.ts', import.meta.url).href;
  const limiter = new URL('./waitlistRateLimit.ts', import.meta.url).href;
  const store = new URL('./waitlistStore.ts', import.meta.url).href;
  const validation = new URL('./waitlist.ts', import.meta.url).href;
  try {
    execFileSync(process.execPath, ['--eval', `
      import assert from 'node:assert/strict';
      import { randomUUID } from 'node:crypto';
      import { GET as status } from ${JSON.stringify(statusRoute)};
      import { GET as preview, POST as consent } from ${JSON.stringify(confirmRoute)};
      import { POST as register } from ${JSON.stringify(registerRoute)};
      import { checkWaitlistRateLimit, checkSharedWaitlistRateLimit, getClientIpKey } from ${JSON.stringify(limiter)};
      import { registerWaitlistEntry, confirmGuardianWaitlistEntry } from ${JSON.stringify(store)};
      import { validateWaitlistRegistrationInput, validateGuardianConfirmInput, WAITLIST_TOKEN_TTL_MS } from ${JSON.stringify(validation)};

      const base = 'http://localhost';
      const url = base + '/api/waitlist/status';
      const confirmUrl = base + '/api/waitlist/confirm';
      const ip = '192.0.2.1';
      const headers = { 'x-forwarded-for': ip };
      const get = (token, addressHeaders = headers) => status(new Request(url + '?token=' + encodeURIComponent(token), { headers: addressHeaders }));
      const noStore = (res) => {
        assert.equal(res.headers.get('cache-control'), 'private, no-store');
        assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
        assert.equal(res.headers.get('access-control-allow-origin'), null);
      };
      const post = (url, body) => new Request(url, { method: 'POST', headers, body });
      const pending = validateWaitlistRegistrationInput({
        role: 'student_under_16', guardianEmail: 'fixture@example.invalid', studentNickname: 'Dane testowe',
      });
      assert.equal(pending.ok, true);
      const record = await registerWaitlistEntry(pending.data);
      const statusToken = record.statusToken;
      const confirmToken = new URL(record.confirmPath, base).searchParams.get('token');
      const flags = { guardianAuthorityConfirmed: true, waitlistNoticeAccepted: true, promoEmailAccepted: true };

      for (const value of ['', statusToken + '\\n', 'x'.repeat(1024), confirmToken]) {
        const res = await get(value);
        assert.equal(res.status, 400);
        noStore(res);
      }
      assert.equal((await status(new Request(url + '?token=' + statusToken + '&token=' + statusToken, { headers }))).status, 400);
      const missing = await get(randomUUID());
      assert.equal(missing.status, 404);
      noStore(missing);
      const before = await get(statusToken);
      assert.equal(before.status, 200);
      noStore(before);
      assert.deepEqual(await before.json(), { ok: true, status: 'pending_guardian' });

      assert.equal((await preview(new Request(confirmUrl + '?token=' + statusToken, { headers }))).status, 400);
      assert.equal((await consent(post(confirmUrl, JSON.stringify({ ...flags, token: statusToken })))).status, 400);
      const valid = validateGuardianConfirmInput({ ...flags, token: confirmToken });
      assert.equal(valid.ok, true);
      const confirmations = await Promise.allSettled([
        confirmGuardianWaitlistEntry(valid.data), confirmGuardianWaitlistEntry(valid.data),
      ]);
      assert.equal(confirmations.filter(({ status }) => status === 'fulfilled').length, 1);
      const accepted = confirmations.find(({ status }) => status === 'fulfilled');
      assert.ok(accepted?.value.promoCode);
      const refused = confirmations.find(({ status }) => status === 'rejected');
      assert.equal(refused?.reason.code, 'already_used');
      const after = await get(statusToken);
      assert.equal(after.status, 200);
      noStore(after);
      assert.deepEqual(await after.json(), { ok: true, status: 'confirmed' });
      const expired = await registerWaitlistEntry(validateWaitlistRegistrationInput({
        role: 'student_under_16', guardianEmail: 'expired@example.invalid',
      }).data, { now: () => Date.now() - WAITLIST_TOKEN_TTL_MS });
      assert.equal((await get(expired.statusToken)).status, 404);

      const deniedIp = '192.0.2.2';
      for (let count = 0; count < 60; count++) {
        assert.equal(checkWaitlistRateLimit('waitlist:status:get', deniedIp, 60), true);
      }
      const limited = await get(statusToken, { 'x-forwarded-for': deniedIp });
      assert.equal(limited.status, 429);
      noStore(limited);

      for (const [handler, url] of [[register, base + '/api/waitlist'], [consent, confirmUrl]]) {
        const oversized = post(url, 'ą'.repeat(2049));
        assert.equal(oversized.headers.has('content-length'), false);
        assert.equal((await handler(oversized)).status, 413);
      }

      process.env.NODE_ENV = 'production';
      assert.equal(getClientIpKey(new Request(url, { headers })), 'unknown');
      process.env.VERCEL = '1';
      assert.equal(getClientIpKey(new Request(url, { headers: { ...headers, 'x-vercel-forwarded-for': '192.0.2.3' } })), '192.0.2.3');
      assert.equal(await checkSharedWaitlistRateLimit('waitlist:status:get', ip, 60), null);
      const unavailable = await get(statusToken);
      assert.equal(unavailable.status, 503);
      noStore(unavailable);
    `], { cwd: dir, env: { SystemRoot: process.env.SystemRoot, NODE_ENV: 'test' }, stdio: 'pipe' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Mailer odrzuca niedozwolone znaki odbiorcy i escapuje dane w HTML', async () => {
  assert.equal(normalizeEmail('  uczen+e8@example.invalid  '), 'uczen+e8@example.invalid');
  for (const value of ['uczen@example.invalid\r\n', 'ucz\nen@example.invalid', 'ucz,en@example.invalid', 'uczen@-example.invalid']) {
    assert.equal(normalizeEmail(value), null);
    assert.deepEqual(await sendWaitlistEmail({ to: value, kind: 'welcome_confirmed', promoReserved: false }), {
      provider: 'none', sent: false,
    });
  }
  assert.doesNotMatch(parseWaitlistMailFrom('Jasne.\r\n <kontakt@example.invalid>').formattedFrom, /[\r\n]/);

  const keys = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'RESEND_API_KEY'];
  const savedEnv = keys.map((key) => process.env[key]);
  const originalFetch = globalThis.fetch;
  const messages: Array<{ html: string }> = [];
  try {
    keys.forEach((key) => { delete process.env[key]; });
    process.env.RESEND_API_KEY = 'test-fixture';
    globalThis.fetch = async (_, options) => {
      messages.push(JSON.parse(String(options?.body)));
      return new Response(null, { status: 201 });
    };
    await sendWaitlistEmail({
      to: 'fixture@example.invalid', kind: 'welcome_confirmed', promoReserved: true, promoCode: '<test>"&',
    });
    await sendWaitlistEmail({
      to: 'fixture@example.invalid', kind: 'guardian_confirm', promoReserved: false,
      confirmUrl: 'https://example.invalid/waitlist/potwierdz?one=1&two="test"',
    });
    assert.ok(messages[0].html.includes('&lt;test&gt;&quot;&amp;'));
    assert.equal(messages[0].html.includes('<test>'), false);
    assert.ok(messages[1].html.includes('one=1&amp;two=&quot;test&quot;'));
  } finally {
    globalThis.fetch = originalFetch;
    keys.forEach((key, index) => {
      const value = savedEnv[index];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    });
  }
});

test('Konfiguracja nagłówków blokuje ramki, obiekty i wysyłanie formularzy na obce domeny', async () => {
  const rules = await nextConfig.headers?.();
  assert.ok(rules);
  const headers = new Headers(rules.find(({ source }) => source === '/:path*')?.headers.map(({ key, value }) => [key, value]));
  const csp = headers.get('content-security-policy');
  assert.ok(csp);
  const directives = csp.split(';').map((directive) => directive.trim());
  for (const directive of ["default-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "form-action 'self'", "base-uri 'self'"]) {
    assert.ok(directives.includes(directive), directive);
  }
  if (process.env.NODE_ENV !== 'development') assert.doesNotMatch(csp, /'unsafe-eval'/);
  assert.equal(headers.get('x-frame-options'), 'DENY');
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=()');
  assert.equal(headers.get('access-control-allow-origin'), null);
  for (const path of ['/waitlist/potwierdz', '/api/waitlist/confirm', '/api/waitlist/status']) {
    assert.deepEqual(rules.find(({ source }) => source === path)?.headers, [{ key: 'Referrer-Policy', value: 'no-referrer' }]);
  }
});

test('Middleware obsługuje zasoby i chroni przekierowania ścieżek z tokenami', () => {
  const run = (path: string) => middleware(new NextRequest(`https://example.invalid${path}`));
  for (const path of ['/icons/icon-192.png', '/email/lumi-badge.png', '/api/waitlist/status']) {
    assert.equal(run(path).headers.get('x-middleware-next'), '1');
  }
  for (const path of ['/waitlist/potwierdz', '/api/waitlist/confirm', '/api/waitlist/status']) {
    const redirect = run(`${path}/?token=fixture`);
    assert.equal(redirect.status, 308);
    assert.equal(redirect.headers.get('location'), `https://example.invalid${path}?token=fixture`);
    assert.equal(redirect.headers.get('cache-control'), 'private, no-store');
    assert.equal(redirect.headers.get('referrer-policy'), 'no-referrer');
  }
  if (process.env.NEXT_PUBLIC_ENABLE_APP !== 'true') {
    assert.equal(run('/email-other/test.png').status, 404);
    assert.equal(run('/icons-other/test.png').status, 404);
    assert.equal(run('/app').status, 307);
  }
});

test('Lokalne reguły Firestore zabraniają klientom dostępu do danych waitlisty', async () => {
  const rules = await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8');
  for (const collection of ['entries', 'tokens', 'promo_codes', 'ratelimits']) {
    assert.match(rules, new RegExp(`match /waitlist_${collection}/\\{\\w+\\}\\s*\\{\\s*allow read, write: if false;\\s*\\}`));
  }
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});
