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

test('Per-emailHash cooldown blokuje list-bombing z wielu IP i chroni token potwierdzenia', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'jasne-waitlist-cooldown-'));
  const registerRoute = new URL('../../app/api/waitlist/route.ts', import.meta.url).href;
  const confirmRoute = new URL('../../app/api/waitlist/confirm/route.ts', import.meta.url).href;
  const limiter = new URL('./waitlistRateLimit.ts', import.meta.url).href;
  const waitlistMod = new URL('./waitlist.ts', import.meta.url).href;
  const storeMod = new URL('./waitlistStore.ts', import.meta.url).href;
  try {
    execFileSync(process.execPath, ['--eval', `
      import assert from 'node:assert/strict';
      import { POST as register } from ${JSON.stringify(registerRoute)};
      import { POST as confirm } from ${JSON.stringify(confirmRoute)};
      import { checkWaitlistEmailCooldown } from ${JSON.stringify(limiter)};
      import { hashEmail, validateWaitlistRegistrationInput } from ${JSON.stringify(waitlistMod)};
      import { registerWaitlistEntry } from ${JSON.stringify(storeMod)};

      process.env.RESEND_API_KEY = 'test-resend-key';
      let resendCalls = 0;
      globalThis.fetch = async (url) => {
        if (String(url) === 'https://api.resend.com/emails') {
          resendCalls += 1;
          return new Response(null, { status: 201 });
        }
        throw new Error('Unexpected fetch: ' + String(url));
      };

      const targetEmail = 'victim@example.invalid';
      const makePost = (ip, body) => new Request('http://localhost/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
        body: JSON.stringify(body),
      });

      const r1 = await register(makePost('198.51.100.1', {
        role: 'student_under_16',
        guardianEmail: targetEmail,
      }));
      assert.equal(r1.status, 200);
      assert.equal((await r1.json()).emailSent, true);

      const r2 = await register(makePost('198.51.100.2', {
        role: 'student_under_16',
        guardianEmail: targetEmail,
      }));
      assert.equal(r2.status, 200);
      assert.equal((await r2.json()).emailSent, true);

      // 3. próba z zupełnie innego IP dla tego samego emailHash musi zostać zablokowana (429) bez wysyłki maila.
      const r3 = await register(makePost('198.51.100.3', {
        role: 'student_under_16',
        guardianEmail: targetEmail,
      }));
      assert.equal(r3.status, 429);
      assert.equal(resendCalls, 2);

      // Bezpośredni checkWaitlistEmailCooldown odrzuca pusty hash i izoluje inne adresy.
      assert.equal(await checkWaitlistEmailCooldown('   '), false);
      assert.equal(await checkWaitlistEmailCooldown(hashEmail('other@example.invalid'), 1), true);
      assert.equal(await checkWaitlistEmailCooldown(hashEmail('other@example.invalid'), 1), false);

      // Gdy emailHash wyczerpał cooldown (2/2), potwierdzenie opiekuna przez /api/waitlist/confirm
      // nadal utrwala zgodę i zwraca kod promocyjny, ale nie wysyła 3. maila (emailSent: false).
      const directPending = validateWaitlistRegistrationInput({
        role: 'student_under_16',
        guardianEmail: 'confirm-throttled@example.invalid',
      });
      assert.ok(directPending.ok && !directPending.honeypot);
      const storedPending = await registerWaitlistEntry(directPending.data);
      assert.equal(storedPending.status, 'pending_guardian');
      const token = new URL('http://localhost' + storedPending.confirmPath).searchParams.get('token');
      assert.equal(await checkWaitlistEmailCooldown(directPending.data.emailHash, 2), true);
      assert.equal(await checkWaitlistEmailCooldown(directPending.data.emailHash, 2), true);

      const confirmRes = await confirm(new Request('http://localhost/api/waitlist/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.4' },
        body: JSON.stringify({
          token,
          guardianAuthorityConfirmed: true,
          waitlistNoticeAccepted: true,
          promoEmailAccepted: true,
        }),
      }));
      assert.equal(confirmRes.status, 200);
      const confirmBody = await confirmRes.json();
      assert.equal(confirmBody.ok, true);
      assert.equal(confirmBody.status, 'confirmed');
      assert.match(confirmBody.promoCode, /^J8-/);
      assert.equal(confirmBody.emailSent, false);
      assert.equal(resendCalls, 2);
    `], { cwd: dir, env: { SystemRoot: process.env.SystemRoot, NODE_ENV: 'test' }, stdio: 'pipe' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Globalny bezpiecznik wysyłek (waitlist:global_mail_budget) blokuje masowy drenaż i respektuje bezpieczne limity', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'jasne-waitlist-budget-'));
  const registerRoute = new URL('../../app/api/waitlist/route.ts', import.meta.url).href;
  const limiter = new URL('./waitlistRateLimit.ts', import.meta.url).href;
  try {
    execFileSync(process.execPath, ['--eval', `
      import assert from 'node:assert/strict';
      import { POST as register } from ${JSON.stringify(registerRoute)};
      import {
        WAITLIST_GLOBAL_MAIL_BUDGET_MAX,
        getWaitlistGlobalMailBudgetLimit,
      } from ${JSON.stringify(limiter)};

      assert.equal(WAITLIST_GLOBAL_MAIL_BUDGET_MAX, 200);
      assert.equal(getWaitlistGlobalMailBudgetLimit({}), 200);
      assert.equal(getWaitlistGlobalMailBudgetLimit({ WAITLIST_GLOBAL_MAIL_BUDGET_MAX: '0' }), 200);
      assert.equal(getWaitlistGlobalMailBudgetLimit({ WAITLIST_GLOBAL_MAIL_BUDGET_MAX: '-5' }), 200);
      assert.equal(getWaitlistGlobalMailBudgetLimit({ WAITLIST_GLOBAL_MAIL_BUDGET_MAX: '999999' }), 200);
      assert.equal(getWaitlistGlobalMailBudgetLimit({ WAITLIST_GLOBAL_MAIL_BUDGET_MAX: '50' }), 50);

      process.env.WAITLIST_GLOBAL_MAIL_BUDGET_MAX = '2';
      process.env.RESEND_API_KEY = 'test-resend-key';
      let resendCalls = 0;
      globalThis.fetch = async (url) => {
        if (String(url) === 'https://api.resend.com/emails') {
          resendCalls += 1;
          return new Response(null, { status: 201 });
        }
        throw new Error('Unexpected fetch: ' + String(url));
      };

      const sendFrom = (ip, email) => register(new Request('http://localhost/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
        body: JSON.stringify({
          role: 'parent_guardian',
          email,
          waitlistNoticeAccepted: true,
          guardianAuthorityConfirmed: true,
          promoEmailAccepted: true,
        }),
      }));

      assert.equal((await sendFrom('203.0.113.1', 'u1@example.invalid')).status, 200);
      assert.equal((await sendFrom('203.0.113.2', 'u2@example.invalid')).status, 200);
      const blocked = await sendFrom('203.0.113.3', 'u3@example.invalid');
      assert.equal(blocked.status, 429);
      assert.equal(resendCalls, 2);

      // W produkcji bez skonfigurowanego współdzielonego licznika endpoint zwraca kontrolowane 503.
      process.env.NODE_ENV = 'production';
      const unavailable = await sendFrom('203.0.113.4', 'u4@example.invalid');
      assert.equal(unavailable.status, 503);
    `], { cwd: dir, env: { SystemRoot: process.env.SystemRoot, NODE_ENV: 'test' }, stdio: 'pipe' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Opcjonalna weryfikacja Cloudflare Turnstile działa fail-closed po ustawieniu TURNSTILE_SECRET_KEY', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'jasne-waitlist-turnstile-'));
  const registerRoute = new URL('../../app/api/waitlist/route.ts', import.meta.url).href;
  try {
    execFileSync(process.execPath, ['--eval', `
      import assert from 'node:assert/strict';
      import { POST as register } from ${JSON.stringify(registerRoute)};

      process.env.RESEND_API_KEY = 'test-resend-key';
      const calls = [];
      let turnstileMode = 'ok';
      globalThis.fetch = async (url, init) => {
        const target = String(url);
        if (target === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
          calls.push(JSON.parse(String(init?.body)));
          if (turnstileMode === 'http_500') return new Response(null, { status: 500 });
          if (turnstileMode === 'network_error') throw new Error('network down');
          if (turnstileMode === 'rejected') return Response.json({ success: false, 'error-codes': ['invalid-input-response'] });
          return Response.json({ success: true });
        }
        if (target === 'https://api.resend.com/emails') {
          return new Response(null, { status: 201 });
        }
        throw new Error('Unexpected fetch: ' + target);
      };

      const makeReq = (ip, extra = {}, email = 'turnstile@example.invalid') => new Request('http://localhost/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
        body: JSON.stringify({
          role: 'student_16_plus',
          email,
          waitlistNoticeAccepted: true,
          age16PlusConfirmed: true,
          promoEmailAccepted: true,
          ...extra,
        }),
      });

      // 1. Brak TURNSTILE_SECRET_KEY -> działa płynnie bez tokenu i bez wywołania Cloudflare.
      delete process.env.TURNSTILE_SECRET_KEY;
      assert.equal((await register(makeReq('198.51.100.20', {}, 'no-secret@example.invalid'))).status, 200);
      assert.equal(calls.length, 0);

      // 2. Ustawiony TURNSTILE_SECRET_KEY -> brak lub błędny token odrzucone fail-closed.
      process.env.TURNSTILE_SECRET_KEY = 'turnstile-test-secret';
      assert.equal((await register(makeReq('198.51.100.21'))).status, 400);
      assert.equal((await register(makeReq('198.51.100.21', { turnstileToken: '   ' }))).status, 400);
      assert.equal((await register(makeReq('198.51.100.21', { turnstileToken: 'x'.repeat(2049) }))).status, 400);
      assert.equal(calls.length, 0);

      turnstileMode = 'rejected';
      assert.equal((await register(makeReq('198.51.100.22', { turnstileToken: 'bad-token' }))).status, 403);

      turnstileMode = 'http_500';
      assert.equal((await register(makeReq('198.51.100.23', { turnstileToken: 'cf-500-token' }))).status, 503);

      turnstileMode = 'network_error';
      assert.equal((await register(makeReq('198.51.100.24', { turnstileToken: 'cf-net-token' }))).status, 503);

      // 3. Poprawny token przechodzi weryfikację i przekazuje remoteip do Cloudflare.
      turnstileMode = 'ok';
      const okRes = await register(makeReq('198.51.100.25', { turnstileToken: 'valid-token-123' }, 'valid-ts@example.invalid'));
      assert.equal(okRes.status, 200);
      const lastCall = calls.at(-1);
      assert.deepEqual(lastCall, {
        secret: 'turnstile-test-secret',
        response: 'valid-token-123',
        remoteip: '198.51.100.25',
      });
    `], { cwd: dir, env: { SystemRoot: process.env.SystemRoot, NODE_ENV: 'test' }, stdio: 'pipe' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Endpoint /api/firebase-health limituje zapytania per IP (max 10/60s)', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'jasne-firebase-health-'));
  const healthRoute = new URL('../../app/api/firebase-health/route.ts', import.meta.url).href;
  try {
    execFileSync(process.execPath, ['--eval', `
      import assert from 'node:assert/strict';
      import { GET as health } from ${JSON.stringify(healthRoute)};

      const callFrom = (ip) => health(new Request('http://localhost/api/firebase-health', {
        headers: { 'x-forwarded-for': ip },
      }));

      for (let i = 0; i < 10; i++) {
        const res = await callFrom('192.0.2.50');
        assert.notEqual(res.status, 429);
      }

      const blocked = await callFrom('192.0.2.50');
      assert.equal(blocked.status, 429);
      assert.equal(blocked.headers.get('cache-control'), 'private, no-store');
      assert.equal(blocked.headers.get('retry-after'), '60');

      const otherIp = await callFrom('192.0.2.51');
      assert.notEqual(otherIp.status, 429);
    `], { cwd: dir, env: { SystemRoot: process.env.SystemRoot, NODE_ENV: 'test' }, stdio: 'pipe' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Moduły serwerowe posiadają strażnika blokującego wykonanie po stronie przeglądarki', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'jasne-server-only-'));
  const modules = [
    new URL('./firebaseAdmin.ts', import.meta.url).href,
    new URL('./waitlistMailer.ts', import.meta.url).href,
    new URL('./waitlistStore.ts', import.meta.url).href,
    new URL('./waitlistRateLimit.ts', import.meta.url).href,
  ];
  try {
    for (const modUrl of modules) {
      execFileSync(process.execPath, ['--eval', `
        import assert from 'node:assert/strict';
        globalThis.window = {};
        await assert.rejects(() => import(${JSON.stringify(modUrl)}), /Server-only module/);
      `], { cwd: dir, env: { SystemRoot: process.env.SystemRoot, NODE_ENV: 'test' }, stdio: 'pipe' });
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
