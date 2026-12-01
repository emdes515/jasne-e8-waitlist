import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getWaitlistBaseUrl, getWaitlistSiteOrigin, parseWaitlistMailFrom, sendWaitlistEmail } from './waitlistMailer';
import { checkWaitlistRateLimit } from './waitlistRateLimit';
import {
  generateUniquePromoCode,
  hashEmail,
  hashPromoCode,
  hashWaitlistValue,
  maskEmail,
  normalizeEmail,
  normalizePromoCode,
  sanitizeNickname,
  validateGuardianConfirmInput,
  validateWaitlistRegistrationInput,
  WAITLIST_TOKEN_TTL_MS,
} from './waitlist';
import {
  claimWaitlistWelcomeEmail,
  confirmGuardianWaitlistEntry,
  findWaitlistEntryByPromoCode,
  finishWaitlistWelcomeEmail,
  getGuardianConfirmationPreview,
  getWaitlistPublicStats,
  queryWaitlistEntries,
  registerWaitlistEntry,
  WaitlistStoreError,
} from './waitlistStore';

test('normalizeEmail i hashEmail normalizują wielkość liter i białe znaki', () => {
  const email = normalizeEmail('  Mateusz.Kowalski@Domena.PL ');
  assert.equal(email, 'mateusz.kowalski@domena.pl');
  assert.equal(hashEmail('  Mateusz.Kowalski@Domena.PL '), hashEmail('mateusz.kowalski@domena.pl'));
  assert.equal(normalizeEmail('niepoprawny-email'), null);
  assert.equal(normalizeEmail('a@b..pl'), null);
});

test('maskEmail ukrywa środek lokalnej części i nigdy nie zwraca pełnego adresu', () => {
  assert.equal(maskEmail('marta@domena.pl'), 'm***a@domena.pl');
  assert.equal(maskEmail('ab@domena.pl'), 'a***@domena.pl');
  assert.equal(maskEmail('x@domena.pl'), 'x***@domena.pl');
  assert.notEqual(maskEmail('marta@domena.pl'), 'marta@domena.pl');
});

test('Generator tworzy kody J8 z alfabetu bez mylących znaków, a hash normalizuje zapis', () => {
  const code = generateUniquePromoCode();
  assert.match(code, /^J8-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  assert.equal(hashPromoCode(` ${code.toLowerCase()} `), hashWaitlistValue(code));
});

test('sanitizeNickname czyści znaki sterujące i przycina ksywkę do 32 znaków', () => {
  assert.equal(sanitizeNickname('  Kuba   8B <script> '), 'Kuba 8B script');
  assert.equal(sanitizeNickname('A'.repeat(40)), 'A'.repeat(32));
  assert.equal(sanitizeNickname('   '), undefined);
});

test('Walidacja parent_guardian wymaga zgody opiekuna, akceptacji zasad i zgody na wiadomość', () => {
  const missingGuardian = validateWaitlistRegistrationInput({
    role: 'parent_guardian',
    grade: 'grade8',
    subjects: ['math', 'polish'],
    email: 'rodzic@domena.pl',
    waitlistNoticeAccepted: true,
    guardianAuthorityConfirmed: false,
    promoEmailAccepted: true,
  });
  assert.equal(missingGuardian.ok, false);

  const withoutPromo = validateWaitlistRegistrationInput({
    role: 'parent_guardian',
    grade: 'grade8',
    subjects: ['math'],
    email: 'rodzic@domena.pl',
    waitlistNoticeAccepted: true,
    guardianAuthorityConfirmed: true,
    promoEmailAccepted: false,
  });
  assert.deepEqual(withoutPromo, {
    ok: false,
    status: 400,
    error: 'Zaznacz zgodę na wiadomość o premierze i kod -50%, aby zapisać się na listę startową.',
  });

  const withPromo = validateWaitlistRegistrationInput({
    role: 'parent_guardian',
    grade: 'grade8',
    subjects: ['math', 'english'],
    studentNickname: 'Zosia8A',
    email: 'rodzic@domena.pl',
    waitlistNoticeAccepted: true,
    guardianAuthorityConfirmed: true,
    promoEmailAccepted: true,
  });
  assert.equal(withPromo.ok, true);
  if (withPromo.ok && !withPromo.honeypot) {
    assert.equal(withPromo.data.status, 'confirmed');
    assert.equal(withPromo.data.promoReserved, true);
    assert.equal(withPromo.data.studentNickname, 'Zosia8A');
  }
});

test('Walidacja student_16_plus wymaga potwierdzenia 16+, akceptacji zasad i zgody na wiadomość', () => {
  const missingAge = validateWaitlistRegistrationInput({
    role: 'student_16_plus',
    grade: 'other',
    subjects: ['english'],
    email: 'uczen16@domena.pl',
    waitlistNoticeAccepted: true,
    age16PlusConfirmed: false,
  });
  assert.equal(missingAge.ok, false);

  for (const promoEmailAccepted of [undefined, false, 'true']) {
    assert.deepEqual(validateWaitlistRegistrationInput({
      role: 'student_16_plus',
      email: 'uczen16@domena.pl',
      waitlistNoticeAccepted: true,
      age16PlusConfirmed: true,
      promoEmailAccepted,
    }), {
      ok: false,
      status: 400,
      error: 'Zaznacz zgodę na wiadomość o premierze i kod -50%, aby zapisać się na listę startową.',
    });
  }

  const valid = validateWaitlistRegistrationInput({
    role: 'student_16_plus',
    grade: 'grade8',
    subjects: ['math', 'polish'],
    email: 'uczen16@domena.pl',
    waitlistNoticeAccepted: true,
    age16PlusConfirmed: true,
    promoEmailAccepted: true,
  });
  assert.equal(valid.ok, true);
  if (valid.ok && !valid.honeypot) {
    assert.equal(valid.data.status, 'confirmed');
    assert.equal(valid.data.promoReserved, true);
  }
});

test('Walidacja student_under_16 nigdy nie przyjmuje wiążącej zgody marketingowej od dziecka i wymusza pending_guardian', () => {
  const result = validateWaitlistRegistrationInput({
    role: 'student_under_16',
    grade: 'grade8',
    subjects: ['math', 'polish', 'english'],
    studentNickname: 'Franek8C',
    guardianEmail: 'mama@domena.pl',
    promoEmailAccepted: true, // Próba wymuszenia po stronie klienta musi zostać zignorowana
  });

  assert.equal(result.ok, true);
  assert.ok(result.ok && !result.honeypot);
  if (result.ok && !result.honeypot) {
    assert.equal(result.data.status, 'pending_guardian');
    assert.equal(result.data.promoEmailAccepted, false);
    assert.equal(result.data.promoReserved, false);
    assert.equal(result.data.email, 'mama@domena.pl');
  }
});

test('Honeypot website zwraca cichy sukces bez przechodzenia do zapisu', () => {
  const result = validateWaitlistRegistrationInput({
    role: 'parent_guardian',
    grade: 'grade8',
    subjects: ['math'],
    email: 'bot@spam.pl',
    website: 'https://spam.example.com',
  });

  assert.deepEqual(result, { ok: true, honeypot: true });
});

test('Pełne flow pending_guardian -> podgląd zmaskowany -> potwierdzenie opiekuna -> blokada ponownego użycia tokenu', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'jasne-waitlist-'));
  const localFilePath = path.join(tempDir, 'waitlist.json');
  const t0 = 1_764_500_000_000;

  try {
    const validated = validateWaitlistRegistrationInput({
      role: 'student_under_16',
      grade: 'grade8',
      subjects: ['math', 'polish'],
      studentNickname: 'Maja8B',
      guardianEmail: 'tata.kowalski@domena.pl',
    });
    assert.ok(validated.ok && !validated.honeypot);
    if (!validated.ok || validated.honeypot) return;

    const reg = await registerWaitlistEntry(validated.data, {
      forceLocalPreview: true,
      localFilePath,
      now: () => t0,
    });

    assert.ok(reg.status === 'pending_guardian');
    assert.equal(reg.promoReserved, false);
    assert.ok(reg.confirmPath?.startsWith('/waitlist/potwierdz?token='));

    const token = new URL(`https://jasne.local${reg.confirmPath}`).searchParams.get('token') ?? '';
    assert.ok(token.length >= 24);

    // Token w pliku lokalnym jest zapisany wyłącznie jako hash SHA-256, nigdy jawnie
    const rawStore = await fs.readFile(localFilePath, 'utf8');
    assert.equal(rawStore.includes(token), false);
    assert.equal(rawStore.includes(hashWaitlistValue(token)), true);
    const pendingEntry = JSON.parse(rawStore).entries[validated.data.emailHash];
    assert.equal(pendingEntry.promoCodeStatus, 'pending_guardian');
    assert.equal(pendingEntry.expiresAt, t0 + WAITLIST_TOKEN_TTL_MS);
    assert.equal(Object.hasOwn(pendingEntry, 'promoCode'), false);

    const statsBefore = await getWaitlistPublicStats({
      forceLocalPreview: true,
      localFilePath,
    });
    assert.equal(statsBefore.totalConfirmed, 0);

    const preview = await getGuardianConfirmationPreview(token, {
      forceLocalPreview: true,
      localFilePath,
      now: () => t0 + 1000,
    });
    assert.ok(preview.ok);
    assert.equal(preview.state, 'pending_guardian');
    assert.equal(preview.maskedEmail, 't***i@domena.pl');
    assert.equal(preview.studentNickname, 'Maja8B');
    assert.deepEqual(preview.subjects, ['math', 'polish']);

    const confirmValidation = validateGuardianConfirmInput({
      token,
      guardianAuthorityConfirmed: true,
      waitlistNoticeAccepted: true,
      promoEmailAccepted: true,
    });
    assert.ok(confirmValidation.ok);
    if (!confirmValidation.ok) return;

    const confirmed = await confirmGuardianWaitlistEntry(confirmValidation.data, {
      forceLocalPreview: true,
      localFilePath,
      now: () => t0 + 2000,
    });
    assert.equal(confirmed.status, 'confirmed');
    assert.equal(confirmed.promoReserved, true);
    assert.match(confirmed.promoCode, /^J8-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    assert.equal(confirmed.maskedEmail, 't***i@domena.pl');
    assert.equal(confirmed.email, 'tata.kowalski@domena.pl');
    const saved = JSON.parse(await fs.readFile(localFilePath, 'utf8'));
    const storedEntry = saved.entries[validated.data.emailHash];
    assert.equal(storedEntry.createdAt, t0);
    assert.equal(storedEntry.confirmedAt, t0 + 2000);
    assert.equal(Object.hasOwn(storedEntry, 'expiresAt'), false);
    assert.deepEqual(saved.promoCodes[confirmed.promoCode], {
      promoCode: confirmed.promoCode,
      promoCodeHash: hashPromoCode(confirmed.promoCode),
      emailHash: validated.data.emailHash,
      offerCode: 'E8PASS_50_2M',
      campaignId: 'waitlist_launch_2026',
      discountPercent: 50,
      discountMonths: 2,
      status: 'reserved',
      createdAt: t0 + 2000,
    });

    const statsAfter = await getWaitlistPublicStats({
      forceLocalPreview: true,
      localFilePath,
    });
    assert.equal(statsAfter.totalConfirmed, 1);

    // Zużyty token nie ujawnia już danych zgłoszenia.
    const previewAfter = await getGuardianConfirmationPreview(token, {
      forceLocalPreview: true,
      localFilePath,
      now: () => t0 + 3000,
    });
    assert.deepEqual(previewAfter, {
      ok: false,
      status: 'used',
      error: 'Ten link potwierdzający został już wykorzystany lub zastąpiony.',
    });

    // Ponowny POST z tym samym tokenem musi zwrócić 409 already_used
    await assert.rejects(
      () =>
        confirmGuardianWaitlistEntry(confirmValidation.data, {
          forceLocalPreview: true,
          localFilePath,
          now: () => t0 + 4000,
        }),
      (err: unknown) => err instanceof WaitlistStoreError && err.status === 409 && err.code === 'already_used',
    );
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test('Token po 7 dniach zwraca status expired bez danych w GET oraz 410 token_expired w POST', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'jasne-waitlist-exp-'));
  const localFilePath = path.join(tempDir, 'waitlist.json');
  const t0 = 1_764_500_000_000;

  try {
    const validated = validateWaitlistRegistrationInput({
      role: 'student_under_16',
      grade: 'grade7',
      subjects: ['english'],
      studentNickname: 'Uczeń7',
      guardianEmail: 'opiekun@domena.pl',
    });
    assert.ok(validated.ok && !validated.honeypot);
    if (!validated.ok || validated.honeypot) return;

    const reg = await registerWaitlistEntry(validated.data, {
      forceLocalPreview: true,
      localFilePath,
      now: () => t0,
    });
    assert.ok(reg.status === 'pending_guardian');
    const token = new URL(`https://jasne.local${reg.confirmPath}`).searchParams.get('token') ?? '';

    const afterExpiry = t0 + WAITLIST_TOKEN_TTL_MS;
    const preview = await getGuardianConfirmationPreview(token, {
      forceLocalPreview: true,
      localFilePath,
      now: () => afterExpiry,
    });
    assert.deepEqual(preview, {
      ok: false,
      status: 'expired',
      error: 'Link potwierdzający wygasł (ważny 7 dni). Poproś ucznia o nowe zgłoszenie.',
    });

    const confirmPayload = {
      token,
      guardianAuthorityConfirmed: true,
      waitlistNoticeAccepted: true,
    };
    assert.deepEqual(validateGuardianConfirmInput({ ...confirmPayload, promoEmailAccepted: false }), {
      ok: false,
      status: 400,
      error: 'Zaznacz zgodę na wiadomość o premierze i kod -50%, aby potwierdzić zapis.',
    });
    const confirmValidation = validateGuardianConfirmInput({ ...confirmPayload, promoEmailAccepted: true });
    assert.ok(confirmValidation.ok);
    if (!confirmValidation.ok) return;

    await assert.rejects(
      () =>
        confirmGuardianWaitlistEntry(confirmValidation.data, {
          forceLocalPreview: true,
          localFilePath,
          now: () => afterExpiry,
        }),
      (err: unknown) => err instanceof WaitlistStoreError && err.status === 410 && err.code === 'token_expired',
    );
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test('Ponowna rejestracja potwierdzonego e-maila zachowuje profil i zgody oraz umożliwia ponowienie niedostarczonego maila', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'jasne-waitlist-idem-'));
  const localFilePath = path.join(tempDir, 'waitlist.json');

  try {
    const first = validateWaitlistRegistrationInput({
      role: 'parent_guardian',
      grade: 'grade8',
      subjects: ['math'],
      studentNickname: 'Pierwszy',
      email: 'rodzic.test@domena.pl',
      waitlistNoticeAccepted: true,
      guardianAuthorityConfirmed: true,
      promoEmailAccepted: true,
    });
    assert.ok(first.ok && !first.honeypot);
    if (!first.ok || first.honeypot) return;

    const r1 = await registerWaitlistEntry(first.data, {
      forceLocalPreview: true,
      localFilePath,
    });
    assert.ok(r1.status === 'confirmed');
    assert.equal(r1.alreadyRegistered, false);
    assert.equal(r1.promoReserved, true);
    assert.match(r1.promoCode ?? '', /^J8-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    assert.equal(r1.welcomeEmailPending, true);
    const original = await fs.readFile(localFilePath, 'utf8');

    const second = validateWaitlistRegistrationInput({
      role: 'parent_guardian',
      grade: 'grade7',
      subjects: ['math', 'english'],
      studentNickname: 'Drugi',
      email: 'rodzic.test@domena.pl',
      waitlistNoticeAccepted: true,
      guardianAuthorityConfirmed: true,
      promoEmailAccepted: true,
    });
    assert.ok(second.ok && !second.honeypot);
    if (!second.ok || second.honeypot) return;

    const r2 = await registerWaitlistEntry(second.data, {
      forceLocalPreview: true,
      localFilePath,
    });
    assert.ok(r2.status === 'confirmed');
    assert.equal(r2.alreadyRegistered, true);
    assert.equal(r2.promoReserved, true);
    assert.equal(Object.hasOwn(r2, 'promoCode'), false);
    assert.equal(r2.welcomeEmailPending, true);
    assert.equal(await fs.readFile(localFilePath, 'utf8'), original);

    const options = { forceLocalPreview: true, localFilePath };
    const [claim, concurrent] = await Promise.all([
      claimWaitlistWelcomeEmail(first.data.emailHash, options),
      claimWaitlistWelcomeEmail(first.data.emailHash, options),
    ]);
    assert.ok(claim.status === 'claimed');
    assert.equal(concurrent.status, 'busy');
    await finishWaitlistWelcomeEmail(first.data.emailHash, claim.id, false, options);
    const retry = await claimWaitlistWelcomeEmail(first.data.emailHash, options);
    assert.ok(retry.status === 'claimed');
    assert.equal(retry.promoCode, r1.promoCode);
    await finishWaitlistWelcomeEmail(first.data.emailHash, retry.id, true, options);
    const r3 = await registerWaitlistEntry(second.data, { forceLocalPreview: true, localFilePath });
    assert.ok(r3.status === 'confirmed');
    assert.equal(r3.welcomeEmailPending, false);
    const delivered = JSON.parse(await fs.readFile(localFilePath, 'utf8'));
    assert.equal(delivered.entries[first.data.emailHash].promoCodeStatus, 'sent');
    assert.equal(delivered.promoCodes[retry.promoCode!].status, 'sent');

    const stats = await getWaitlistPublicStats({
      forceLocalPreview: true,
      localFilePath,
    });
    assert.equal(stats.totalConfirmed, 1);

    const differentUser = validateWaitlistRegistrationInput({
      role: 'student_16_plus', email: 'uczen@domena.pl', waitlistNoticeAccepted: true,
      age16PlusConfirmed: true, promoEmailAccepted: true,
    });
    assert.ok(differentUser.ok && !differentUser.honeypot);
    const other = await registerWaitlistEntry(differentUser.data, options);
    assert.ok(other.status === 'confirmed' && !other.alreadyRegistered);
    assert.notEqual(other.promoCode, r1.promoCode);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test('Prosty payload bez grade i subjects przyjmuje domyślne wartości i przechodzi walidację', () => {
  const adultOr16Plus = validateWaitlistRegistrationInput({
    role: 'student_16_plus',
    email: 'uczen16@domena.pl',
    waitlistNoticeAccepted: true,
    age16PlusConfirmed: true,
    promoEmailAccepted: true,
  });
  assert.equal(adultOr16Plus.ok, true);
  if (adultOr16Plus.ok && !adultOr16Plus.honeypot) {
    assert.equal(adultOr16Plus.data.grade, 'grade8');
    assert.deepEqual(adultOr16Plus.data.subjects, ['math', 'polish', 'english']);
    assert.equal(adultOr16Plus.data.status, 'confirmed');
    assert.equal(adultOr16Plus.data.promoReserved, true);
  }

  const under16 = validateWaitlistRegistrationInput({
    role: 'student_under_16',
    guardianEmail: 'opiekun@domena.pl',
  });
  assert.equal(under16.ok, true);
  if (under16.ok && !under16.honeypot) {
    assert.equal(under16.data.grade, 'grade8');
    assert.deepEqual(under16.data.subjects, ['math', 'polish', 'english']);
    assert.equal(under16.data.status, 'pending_guardian');
    assert.equal(under16.data.promoReserved, false);
  }

  const invalidGrade = validateWaitlistRegistrationInput({
    role: 'student_16_plus',
    grade: 'invalid_grade',
    email: 'uczen16@domena.pl',
    waitlistNoticeAccepted: true,
    age16PlusConfirmed: true,
  });
  assert.equal(invalidGrade.ok, false);

  const emptySubjects = validateWaitlistRegistrationInput({
    role: 'student_16_plus',
    subjects: [],
    email: 'uczen16@domena.pl',
    waitlistNoticeAccepted: true,
    age16PlusConfirmed: true,
  });
  assert.equal(emptySubjects.ok, false);
});

test('Nowe zgłoszenie opiekuna zastępuje poprzedni token, a aktywny token nie zmienia potwierdzonych zgód', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'jasne-waitlist-rotation-'));
  const options = { forceLocalPreview: true, localFilePath: path.join(tempDir, 'waitlist.json') };
  const email = 'opiekun@domena.pl';

  try {
    const pending = validateWaitlistRegistrationInput({ role: 'student_under_16', guardianEmail: email });
    assert.ok(pending.ok && !pending.honeypot);
    const first = await registerWaitlistEntry(pending.data, options);
    const second = await registerWaitlistEntry(pending.data, options);
    assert.ok(first.status === 'pending_guardian' && second.status === 'pending_guardian');
    assert.equal(second.alreadyRegistered, true);
    assert.notEqual(first.confirmPath, second.confirmPath);

    function confirmInput(confirmPath: string) {
      const token = new URL(confirmPath, 'https://e8jasne.pl').searchParams.get('token');
      const validation = validateGuardianConfirmInput({
        token, guardianAuthorityConfirmed: true, waitlistNoticeAccepted: true, promoEmailAccepted: true,
      });
      assert.ok(validation.ok);
      return validation.data;
    }

    const obsolete = confirmInput(first.confirmPath);
    assert.deepEqual(await getGuardianConfirmationPreview(obsolete.token, options), {
      ok: false, status: 'used', error: 'Ten link potwierdzający został już wykorzystany lub zastąpiony.',
    });
    await assert.rejects(confirmGuardianWaitlistEntry(obsolete, options), { code: 'already_used' });

    const active = confirmInput(second.confirmPath);
    assert.equal((await getGuardianConfirmationPreview(active.token, options)).ok, true);
    const direct = validateWaitlistRegistrationInput({
      role: 'parent_guardian', email, guardianAuthorityConfirmed: true, waitlistNoticeAccepted: true,
      promoEmailAccepted: true,
    });
    assert.ok(direct.ok && !direct.honeypot);
    await assert.rejects(registerWaitlistEntry(direct.data, options), { code: 'guardian_confirmation_pending' });
    await confirmGuardianWaitlistEntry(active, options);
    const saved = await fs.readFile(options.localFilePath, 'utf8');
    await assert.rejects(confirmGuardianWaitlistEntry(active, options), { code: 'already_used' });
    assert.equal(await fs.readFile(options.localFilePath, 'utf8'), saved);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test('Adres linków jest kanoniczny na produkcji, a localhost działa lokalnie bez konfiguracji', () => {
  const requestUrl = 'https://niezaufany.example/api/waitlist';
  assert.equal(getWaitlistSiteOrigin(requestUrl, { NODE_ENV: 'production' }), 'https://e8jasne.pl');
  assert.equal(getWaitlistSiteOrigin(requestUrl, { NODE_ENV: 'development' }), 'https://e8jasne.pl');
  assert.equal(getWaitlistSiteOrigin(requestUrl, { NEXT_PUBLIC_SITE_URL: ' https://e8jasne.pl/ ' }), 'https://e8jasne.pl');
  assert.equal(getWaitlistSiteOrigin('http://localhost:3000/api/waitlist', { NODE_ENV: 'development' }), 'http://localhost:3000');
  assert.equal(getWaitlistSiteOrigin('http://localhost:3000/api/waitlist', { NODE_ENV: 'production' }), 'https://e8jasne.pl');
  assert.equal(getWaitlistBaseUrl({}), 'https://e8jasne.pl');
  assert.equal(getWaitlistBaseUrl({ NEXT_PUBLIC_SITE_URL: 'https://www.e8jasne.pl/' }), 'https://www.e8jasne.pl');
});

const mailEnvKeys = [
  'SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS',
  'RESEND_API_KEY', 'BREVO_API_KEY', 'WAITLIST_MAIL_FROM',
];

test('Szablony poczty używają Pass E8 Pro, kanonicznego adresu i oddzielają zapis od promocji', async () => {
  const envKeys = mailEnvKeys;
  const savedEnv = envKeys.map((key) => [key, process.env[key]] as const);
  const originalFetch = globalThis.fetch;
  const deliveries: { from: string; subject: string; text: string; html: string }[] = [];
  try {
    for (const key of envKeys) delete process.env[key];
    process.env.RESEND_API_KEY = 'test-key';
    globalThis.fetch = async (_url, init) => {
      deliveries.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 200 });
    };

    const to = 'opiekun@domena.pl';
    await sendWaitlistEmail({ to, kind: 'guardian_confirm', confirmUrl: 'https://e8jasne.pl/waitlist/potwierdz?token=test', promoReserved: false });
    await sendWaitlistEmail({ to, kind: 'welcome_confirmed', promoReserved: true, promoCode: 'J8-A234-B567' });
    await sendWaitlistEmail({ to, kind: 'welcome_confirmed', promoReserved: false });

    assert.equal(deliveries.length, 3);
    for (const delivery of deliveries) {
      assert.equal(delivery.from, 'Jasne. <kontakt@e8jasne.pl>');
      assert.match(delivery.html, /<table[^>]+role="presentation"/);
      assert.match(delivery.html, /bgcolor="#070A0F"/);
      assert.match(delivery.html, /https:\/\/e8jasne\.pl\/email\/jasne-email-header\.png/);
      assert.match(delivery.html, /https:\/\/e8jasne\.pl\/email\/lumi-badge\.png/);
      assert.match(delivery.html, /alt="Jasne\. — Egzamin ósmoklasisty"/);
      assert.doesNotMatch(delivery.html, /<svg|data:image\/svg|<script/i);
      for (const content of [delivery.text, delivery.html]) {
        assert.match(content, /https:\/\/e8jasne\.pl\/prywatnosc#regulamin/);
        assert.match(content, /kontakt@e8jasne\.pl/);
        assert.doesNotMatch(content, /E8Pass|Jasne\.\?/i);
      }
    }
    assert.match(deliveries[0].html, /bgcolor="#E8C440"/);
    assert.match(deliveries[0].html, /https:\/\/e8jasne\.pl\/waitlist\/potwierdz\?token=test/);
    assert.match(deliveries[0].html, /7 dni/);
    for (const delivery of deliveries.slice(0, 2)) {
      assert.match(delivery.text, /Pass E8 Pro/);
      assert.match(delivery.html, /Pass E8 Pro/);
    }
    assert.match(deliveries[1].subject, /Pass E8 Pro/);
    assert.match(deliveries[1].text, /Twój kod: J8-A234-B567/);
    assert.match(deliveries[1].text, /Wyślemy Ci kolejnego maila, kiedy aplikacja Jasne\. będzie gotowa/);
    assert.doesNotMatch(deliveries[1].text, /#rezerwacja/);
    assert.equal(deliveries[1].html.match(/J8-A234-B567/g)?.length, 2); // raz w preheaderze, raz w ramce kodu
    assert.match(deliveries[1].html, /user-select:all/);
    assert.match(deliveries[1].html, /Kliknij lub przytrzymaj kod, aby go zaznaczyć i skopiować\./);
    assert.match(deliveries[1].html, /Wyślemy Ci kolejnego maila, kiedy aplikacja Jasne\. będzie gotowa/);
    assert.doesNotMatch(deliveries[1].html, /Otwórz swój kod|#rezerwacja|Kod rezerwacji:/);
    assert.equal(deliveries[2].subject, 'Jesteś na liście startowej Jasne.');
    assert.doesNotMatch(deliveries[2].html, /Pass E8 Pro/);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of savedEnv) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('SMTP używa uwierzytelnionej skrzynki i STARTTLS, a odrzucenie uruchamia kolejne kanały bez ujawniania danych', async () => {
  const nodemailer = (await import('nodemailer')).default;
  const originalTransport = nodemailer.createTransport;
  const originalFetch = globalThis.fetch;
  const originalError = console.error;
  const savedEnv = mailEnvKeys.map((key) => [key, process.env[key]] as const);
  const logs: unknown[][] = [];
  const requests: string[] = [];
  const to = 'test-odbiorca@example.com';
  const confirmUrl = 'https://e8jasne.pl/waitlist/potwierdz?token=testowy-sekret';
  const smtpUser = 'nadawca@e8jasne.pl';
  const smtpPass = 'testowe-haslo';
  const resendKey = 'testowy-klucz-resend';
  const alternateFrom = 'Jasne. <alternatywny@e8jasne.pl>';
  let transportOptions: unknown;
  let message: unknown;

  try {
    for (const key of mailEnvKeys) delete process.env[key];
    Object.assign(process.env, {
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_USER: smtpUser,
      SMTP_PASS: smtpPass,
      WAITLIST_MAIL_FROM: alternateFrom,
      RESEND_API_KEY: resendKey,
      BREVO_API_KEY: 'testowy-klucz-brevo',
    });
    nodemailer.createTransport = ((options: unknown) => {
      transportOptions = options;
      return {
        sendMail: async (mail: unknown) => {
          message = mail;
          return { accepted: [], rejected: [to] };
        },
      };
    }) as typeof nodemailer.createTransport;
    console.error = (...args: unknown[]) => { logs.push(args); };
    globalThis.fetch = async (url) => {
      requests.push(String(url));
      if (requests.length === 1) {
        throw Object.assign(new Error(`${to} ${confirmUrl} ${resendKey}`), {
          code: resendKey,
          command: confirmUrl,
        });
      }
      return new Response(null, { status: 201 });
    };

    const result = await sendWaitlistEmail({ to, kind: 'guardian_confirm', confirmUrl, promoReserved: false });
    assert.deepEqual(result, { sent: true, provider: 'brevo' });
    assert.deepEqual(transportOptions, {
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      requireTLS: true,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      auth: { user: smtpUser, pass: smtpPass },
    });
    assert.ok(message && typeof message === 'object');
    assert.deepEqual(message && 'envelope' in message && message.envelope, { from: smtpUser, to });
    assert.equal('from' in message && message.from, `Jasne. <${smtpUser}>`);
    assert.deepEqual(requests, ['https://api.resend.com/emails', 'https://api.brevo.com/v3/smtp/email']);
    assert.equal(logs.length, 2);
    assert.equal(logs[0][0], '[waitlist-mailer] delivery failed');
    assert.match(JSON.stringify(logs), /ERECIPIENT/);
    for (const secret of [to, confirmUrl, smtpPass, resendKey]) {
      assert.equal(JSON.stringify(logs).includes(secret), false);
    }
  } finally {
    nodemailer.createTransport = originalTransport;
    globalThis.fetch = originalFetch;
    console.error = originalError;
    for (const [key, value] of savedEnv) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('Lokalny limit oddziela zakresy i resetuje licznik po zamknięciu okna', () => {
  assert.equal(checkWaitlistRateLimit('waitlist:get:test', '127.0.0.1', 1, 100, 1000), true);
  assert.equal(checkWaitlistRateLimit('waitlist:get:test', '127.0.0.1', 1, 100, 1099), false);
  assert.equal(checkWaitlistRateLimit('waitlist:post:test', '127.0.0.1', 1, 100, 1099), true);
  assert.equal(checkWaitlistRateLimit('waitlist:get:test', '127.0.0.1', 1, 100, 1100), true);
  assert.equal(checkWaitlistRateLimit('waitlist:get:test', '127.0.0.1', 0, 100, 1100), false);
});

test('parseWaitlistMailFrom oraz SMTP obsługują cytowane nadawcy, goły e-mail, port 465 i nie-mailowy SMTP_USER', async () => {
  assert.deepEqual(parseWaitlistMailFrom(undefined), {
    fromName: 'Jasne.',
    fromEmail: 'kontakt@e8jasne.pl',
    formattedFrom: 'Jasne. <kontakt@e8jasne.pl>',
  });
  assert.deepEqual(parseWaitlistMailFrom('zespol@e8jasne.pl'), {
    fromName: 'Jasne.',
    fromEmail: 'zespol@e8jasne.pl',
    formattedFrom: 'Jasne. <zespol@e8jasne.pl>',
  });
  assert.deepEqual(parseWaitlistMailFrom('"Jasne." <kontakt@e8jasne.pl>'), {
    fromName: 'Jasne.',
    fromEmail: 'kontakt@e8jasne.pl',
    formattedFrom: 'Jasne. <kontakt@e8jasne.pl>',
  });
  assert.deepEqual(parseWaitlistMailFrom('"Jasne. E8 <kontakt@e8jasne.pl>"'), {
    fromName: 'Jasne. E8',
    fromEmail: 'kontakt@e8jasne.pl',
    formattedFrom: 'Jasne. E8 <kontakt@e8jasne.pl>',
  });
  assert.equal(
    getWaitlistSiteOrigin('https://niezaufany.example/api/waitlist', { NEXT_PUBLIC_SITE_URL: 'e8jasne.pl' }),
    'https://e8jasne.pl',
  );

  const nodemailer = (await import('nodemailer')).default;
  const originalTransport = nodemailer.createTransport;
  const savedEnv = mailEnvKeys.map((key) => [key, process.env[key]] as const);
  let transportOptions: unknown;
  let sentMessage: unknown;

  try {
    for (const key of mailEnvKeys) delete process.env[key];
    Object.assign(process.env, {
      SMTP_HOST: 'smtp.home.pl',
      SMTP_PORT: '465',
      SMTP_SECURE: ' ',
      SMTP_USER: 'apikey',
      SMTP_PASS: 'sekret',
      WAITLIST_MAIL_FROM: '"Jasne." <kontakt@e8jasne.pl>',
    });
    nodemailer.createTransport = ((options: unknown) => {
      transportOptions = options;
      return {
        sendMail: async (mail: unknown) => {
          sentMessage = mail;
          return { accepted: ['uczen@domena.pl'], rejected: [] };
        },
      };
    }) as typeof nodemailer.createTransport;

    const res = await sendWaitlistEmail({
      to: 'uczen@domena.pl',
      kind: 'welcome_confirmed',
      promoReserved: true,
      promoCode: 'J8-A234-B567',
    });
    assert.deepEqual(res, { sent: true, provider: 'smtp' });
    assert.deepEqual(transportOptions, {
      host: 'smtp.home.pl',
      port: 465,
      secure: true,
      requireTLS: false,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      auth: { user: 'apikey', pass: 'sekret' },
    });
    assert.deepEqual(sentMessage && typeof sentMessage === 'object' && 'envelope' in sentMessage && sentMessage.envelope, {
      from: 'kontakt@e8jasne.pl',
      to: 'uczen@domena.pl',
    });
    assert.equal(sentMessage && typeof sentMessage === 'object' && 'from' in sentMessage && sentMessage.from, 'Jasne. <kontakt@e8jasne.pl>');
  } finally {
    nodemailer.createTransport = originalTransport;
    for (const [key, value] of savedEnv) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('Starszy wpis bez promoCode, wygasły lock wysyłki oraz wyszukiwanie kodów i filtrowanie działają stabilnie', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'jasne-waitlist-heal-'));
  const localFilePath = path.join(tempDir, 'waitlist.json');
  const email = 'legacy@domena.pl';
  const legacyHash = hashEmail(email);
  let now = 1_764_500_000_000;
  const options = { forceLocalPreview: true, localFilePath, now: () => now };

  try {
    await fs.writeFile(
      localFilePath,
      JSON.stringify({
        entries: {
          [legacyHash]: {
            campaignId: 'waitlist_launch_2026',
            discountPercent: 50,
            discountMonths: 2,
            emailHash: legacyHash,
            email,
            maskedEmail: maskEmail(email),
            role: 'parent_guardian',
            grade: 'grade8',
            subjects: ['math'],
            status: 'confirmed',
            offerCode: 'E8PASS_50_2M',
            policyVersion: '2026-11-30',
            waitlistNoticeAccepted: true,
            guardianAuthorityConfirmed: true,
            age16PlusConfirmed: false,
            promoEmailAccepted: true,
            promoReserved: true,
            promoCodeStatus: 'reserved',
            welcomeEmailPending: true,
            welcomeEmailLease: { id: 'stuck-worker', expiresAt: now + 10_000 },
            createdAt: now - 5000,
            updatedAt: now - 5000,
            confirmedAt: now - 5000,
          },
        },
        tokens: {},
        promoCodes: {},
        totalConfirmed: 1,
      }),
      'utf8',
    );

    // W trakcie aktywnej dzierżawy inny worker otrzymuje status busy.
    assert.deepEqual(await claimWaitlistWelcomeEmail(legacyHash, options), { status: 'busy' });

    // Po wygaśnięciu dzierżawy nowy worker przejmuje wysyłkę i generuje brakujący kod J8-.
    now += 15_000;
    const claimed = await claimWaitlistWelcomeEmail(legacyHash, options);
    assert.equal(claimed.status, 'claimed');
    if (claimed.status !== 'claimed') return;
    assert.match(claimed.promoCode ?? '', /^J8-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);

    // Stary worker nie może nadpisać ani zamknąć dzierżawy nowego workera.
    await finishWaitlistWelcomeEmail(legacyHash, 'stuck-worker', true, options);
    assert.deepEqual(await claimWaitlistWelcomeEmail(legacyHash, options), { status: 'busy' });

    await finishWaitlistWelcomeEmail(legacyHash, claimed.id, true, options);

    assert.equal(normalizePromoCode(` ${claimed.promoCode!.toLowerCase().replace(/-/g, ' – ')} `), claimed.promoCode);
    assert.equal(normalizePromoCode(claimed.promoCode!.replace(/-/g, '').toLowerCase()), claimed.promoCode);
    const found = await findWaitlistEntryByPromoCode(`  ${claimed.promoCode!.toLowerCase()}  `, options);
    assert.equal(found?.emailHash, legacyHash);
    assert.equal(found?.promoCodeStatus, 'sent');

    const queried = await queryWaitlistEntries(
      { status: 'confirmed', role: 'parent_guardian', grade: 'grade8', promoCodeStatus: 'sent' },
      options,
    );
    assert.equal(queried.length, 1);
    assert.equal(queried[0].emailHash, legacyHash);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});

test('POST /api/waitlist/confirm zachowuje potwierdzenie opiekuna i pozwala ponowić mail przy błędzie wysyłki', async () => {
  const storePath = path.join(process.cwd(), '.next', 'cache', 'waitlist-dev-store.json');
  const previousStore = await fs.readFile(storePath, 'utf8').catch(() => null);
  const savedEnv = [
    ['NODE_ENV', process.env.NODE_ENV],
    ['FIREBASE_SERVICE_ACCOUNT_JSON', process.env.FIREBASE_SERVICE_ACCOUNT_JSON],
    ['FIREBASE_PROJECT_ID', process.env.FIREBASE_PROJECT_ID],
    ['RESEND_API_KEY', process.env.RESEND_API_KEY],
    ...mailEnvKeys.map((key) => [key, process.env[key]] as const),
  ] as const;
  const originalFetch = globalThis.fetch;

  try {
    await fs.rm(storePath, { force: true });
    delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    delete process.env.FIREBASE_PROJECT_ID;
    for (const key of mailEnvKeys) delete process.env[key];
    process.env.RESEND_API_KEY = 'failing-key';
    globalThis.fetch = async () => {
      throw new Error('temporary network outage');
    };

    const validated = validateWaitlistRegistrationInput({
      role: 'student_under_16',
      grade: 'grade8',
      subjects: ['math'],
      guardianEmail: 'confirm.blip@domena.pl',
    });
    assert.ok(validated.ok && !validated.honeypot);
    if (!validated.ok || validated.honeypot) return;

    const reg = await registerWaitlistEntry(validated.data, { forceLocalPreview: true, localFilePath: storePath });
    assert.ok(reg.status === 'pending_guardian');
    const token = new URL(`https://e8jasne.pl${reg.confirmPath}`).searchParams.get('token') ?? '';

    const { POST } = await import('../../app/api/waitlist/confirm/route');
    const req = new Request('https://e8jasne.pl/api/waitlist/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        guardianAuthorityConfirmed: true,
        waitlistNoticeAccepted: true,
        promoEmailAccepted: true,
      }),
    });

    const response = await POST(req);
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { ok: boolean; status: string; promoCode?: string; emailSent: boolean };
    assert.equal(payload.ok, true);
    assert.equal(payload.status, 'confirmed');
    assert.equal(payload.emailSent, false);
    assert.match(payload.promoCode ?? '', /^J8-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);

    // Dzierżawa musi być zwolniona, a ponowna próba wysłania maila powitalnego od razu możliwa.
    const retryClaim = await claimWaitlistWelcomeEmail(validated.data.emailHash, {
      forceLocalPreview: true,
      localFilePath: storePath,
    });
    assert.equal(retryClaim.status, 'claimed');
    if (retryClaim.status === 'claimed') {
      assert.equal(retryClaim.promoCode, payload.promoCode);
    }
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of savedEnv) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    if (previousStore === null) {
      await fs.rm(storePath, { force: true });
    } else {
      await fs.mkdir(path.dirname(storePath), { recursive: true });
      await fs.writeFile(storePath, previousStore, 'utf8');
    }
  }
});

