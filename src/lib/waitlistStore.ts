import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { FieldValue, Timestamp, type Firestore, type Query, type Transaction } from 'firebase-admin/firestore';
import type { SubjectId } from '../types/domain';
import { getFirebaseAdminApp, getFirebaseAdminFirestore } from './firebaseAdmin';

if (typeof window !== 'undefined') {
  throw new Error('Server-only module');
}
import {
  buildGuardianConfirmPath,
  generateGuardianConfirmToken,
  generateUniquePromoCode,
  hashPromoCode,
  hashWaitlistValue,
  isValidStatusToken,
  normalizePromoCode,
  WAITLIST_CAMPAIGN,
  WAITLIST_OFFER_CODE,
  WAITLIST_POLICY_VERSION,
  WAITLIST_PROMO_LABEL,
  WAITLIST_TOKEN_TTL_MS,
  type ValidatedGuardianConfirmInput,
  type ValidatedWaitlistInput,
  type WaitlistEntryRecord,
  type WaitlistGrade,
  type WaitlistPromoCodeStatus,
  type WaitlistRole,
  type WaitlistStatus,
  type WaitlistStorageMode,
  type WaitlistTokenRecord,
} from './waitlist';

export class WaitlistStoreError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export type WaitlistRegistrationResult = {
  ok: true;
  promoReserved: boolean;
  promoCodeLabel: typeof WAITLIST_PROMO_LABEL;
  storageMode: WaitlistStorageMode;
} & (
  | { status: 'pending_guardian'; confirmPath: string; alreadyRegistered: boolean; statusToken?: string }
  | { status: 'confirmed'; welcomeEmailPending: boolean } & (
      | { alreadyRegistered: true; promoCode?: never }
      | { alreadyRegistered: false; promoCode: string }
    )
);

export interface WaitlistPublicStats {
  offerCode: typeof WAITLIST_OFFER_CODE;
  storageMode: WaitlistStorageMode;
  totalConfirmed: number;
}

export type GuardianConfirmPreview = {
  ok: true;
  state: 'pending_guardian';
  maskedEmail: string;
  studentNickname?: string;
  subjects: SubjectId[];
  grade: WaitlistGrade;
  promoReserved: boolean;
  storageMode: WaitlistStorageMode;
} | { ok: false; status: 'expired' | 'used'; error: string };

export interface GuardianConfirmResult {
  ok: true;
  status: 'confirmed';
  promoReserved: boolean;
  promoCodeLabel: typeof WAITLIST_PROMO_LABEL;
  maskedEmail: string;
  email: string;
  emailHash: string;
  promoCode: string;
  storageMode: WaitlistStorageMode;
}

export interface WaitlistStoreOptions {
  localFilePath?: string;
  forceLocalPreview?: boolean;
  now?: () => number;
  nodeEnv?: string;
}

interface StoredWaitlistEntry extends WaitlistEntryRecord {
  activeGuardianTokenHash?: string;
  welcomeEmailPending?: boolean;
  welcomeEmailLease?: { id: string; expiresAt: number } | null;
  guardianStatusToken?: string;
}

interface LocalPreviewStoreData {
  entries: Record<string, StoredWaitlistEntry>;
  tokens: Record<string, WaitlistTokenRecord>;
  promoCodes: Record<string, WaitlistPromoCodeRecord>;
  totalConfirmed: number;
}

interface WaitlistPromoCodeRecord extends Readonly<typeof WAITLIST_CAMPAIGN> {
  promoCode: string;
  promoCodeHash: string;
  emailHash: string;
  offerCode: typeof WAITLIST_OFFER_CODE;
  status: Exclude<WaitlistPromoCodeStatus, 'pending_guardian'>;
  createdAt: number;
  createdAtTimestamp?: Timestamp;
  redeemedAt?: number;
  redeemedByUid?: string;
}

const DEFAULT_LOCAL_STORE_PATH = path.join(process.cwd(), '.next', 'cache', 'waitlist-dev-store.json');

let localStoreLock: Promise<unknown> = Promise.resolve();

function withLocalStoreLock<T>(task: () => Promise<T>): Promise<T> {
  const next = localStoreLock.then(task, task);
  localStoreLock = next.catch(() => undefined);
  return next;
}

async function readLocalStore(filePath: string): Promise<LocalPreviewStoreData> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalPreviewStoreData>;
    return {
      entries: parsed.entries && typeof parsed.entries === 'object' ? parsed.entries : {},
      tokens: parsed.tokens && typeof parsed.tokens === 'object' ? parsed.tokens : {},
      promoCodes: parsed.promoCodes && typeof parsed.promoCodes === 'object' ? parsed.promoCodes : {},
      totalConfirmed:
        typeof parsed.totalConfirmed === 'number' && Number.isFinite(parsed.totalConfirmed)
          ? parsed.totalConfirmed
          : 0,
    };
  } catch {
    return { entries: {}, tokens: {}, promoCodes: {}, totalConfirmed: 0 };
  }
}

async function writeLocalStore(filePath: string, data: LocalPreviewStoreData): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function buildRegistrationEntry(
  input: ValidatedWaitlistInput,
  nowMs: number,
  existing?: StoredWaitlistEntry,
): StoredWaitlistEntry {
  const studentNickname = input.studentNickname ?? existing?.studentNickname;
  return {
    ...existing,
    ...WAITLIST_CAMPAIGN,
    emailHash: input.emailHash,
    email: input.email,
    maskedEmail: input.maskedEmail,
    role: input.role,
    grade: input.grade,
    subjects: input.subjects,
    ...(studentNickname ? { studentNickname } : {}),
    status: input.status,
    offerCode: WAITLIST_OFFER_CODE,
    policyVersion: WAITLIST_POLICY_VERSION,
    waitlistNoticeAccepted: input.waitlistNoticeAccepted,
    guardianAuthorityConfirmed: input.guardianAuthorityConfirmed,
    age16PlusConfirmed: input.age16PlusConfirmed,
    promoEmailAccepted: input.promoEmailAccepted,
    promoReserved: input.promoReserved,
    promoCodeStatus: input.status === 'pending_guardian' ? 'pending_guardian' : 'reserved',
    createdAt: existing?.createdAt ?? nowMs,
    updatedAt: nowMs,
  };
}

async function reservePromoCode(
  emailHash: string,
  nowMs: number,
  exists: (promoCode: string) => boolean | Promise<boolean>,
): Promise<WaitlistPromoCodeRecord> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const promoCode = generateUniquePromoCode();
    if (await exists(promoCode)) continue;
    return {
      ...WAITLIST_CAMPAIGN,
      promoCode,
      promoCodeHash: hashPromoCode(promoCode),
      emailHash,
      offerCode: WAITLIST_OFFER_CODE,
      status: 'reserved',
      createdAt: nowMs,
    };
  }
  throw new WaitlistStoreError(503, 'promo_code_unavailable', 'Nie udało się zarezerwować kodu. Spróbuj ponownie za chwilę.');
}

async function reserveFirestorePromoCode(db: Firestore, tx: Transaction, emailHash: string, nowMs: number) {
  const promo = await reservePromoCode(emailHash, nowMs, async (code) => (
    await tx.get(db.collection('waitlist_promo_codes').doc(code))
  ).exists);
  tx.create(db.collection('waitlist_promo_codes').doc(promo.promoCode), {
    ...promo,
    createdAtTimestamp: Timestamp.fromMillis(promo.createdAt),
  });
  return promo;
}

function buildConfirmedEntry(entry: StoredWaitlistEntry, promo: WaitlistPromoCodeRecord, nowMs: number) {
  const confirmed: StoredWaitlistEntry = {
    ...entry,
    ...WAITLIST_CAMPAIGN,
    status: 'confirmed',
    promoCode: promo.promoCode,
    promoCodeHash: promo.promoCodeHash,
    promoCodeStatus: 'reserved',
    promoReserved: true,
    welcomeEmailPending: true,
    confirmedAt: entry.confirmedAt ?? nowMs,
    updatedAt: nowMs,
  };
  delete confirmed.activeGuardianTokenHash;
  delete confirmed.expiresAt;
  delete confirmed.expiresAtTimestamp;
  delete confirmed.welcomeEmailLease;
  return confirmed;
}

function firestoreEntry(entry: StoredWaitlistEntry) {
  return {
    ...entry,
    createdAtTimestamp: Timestamp.fromMillis(entry.createdAt),
    updatedAtTimestamp: Timestamp.fromMillis(entry.updatedAt),
    ...(entry.confirmedAt !== undefined ? { confirmedAtTimestamp: Timestamp.fromMillis(entry.confirmedAt) } : {}),
    ...(entry.expiresAt !== undefined ? { expiresAtTimestamp: Timestamp.fromMillis(entry.expiresAt) } : {}),
  };
}

function incrementConfirmed(db: Firestore, tx: Transaction, nowMs: number) {
  tx.set(db.doc('meta/waitlist_stats'), {
    totalConfirmed: FieldValue.increment(1),
    offerCode: WAITLIST_OFFER_CODE,
    updatedAt: nowMs,
  }, { merge: true });
}

function buildTokenRecord(
  tokenHash: string,
  input: ValidatedWaitlistInput,
  nowMs: number,
  expiresAt: number,
): WaitlistTokenRecord {
  return {
    tokenHash,
    emailHash: input.emailHash,
    maskedEmail: input.maskedEmail,
    grade: input.grade,
    subjects: input.subjects,
    ...(input.studentNickname ? { studentNickname: input.studentNickname } : {}),
    createdAt: nowMs,
    expiresAt,
  };
}

function getActiveBackend(options?: WaitlistStoreOptions) {
  if (options?.forceLocalPreview) {
    return {
      mode: 'local_preview' as const,
      filePath: options.localFilePath ?? DEFAULT_LOCAL_STORE_PATH,
    };
  }

  const adminApp = getFirebaseAdminApp();
  if (adminApp) {
    return { mode: 'firestore' as const, adminApp };
  }

  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV;
  if (nodeEnv === 'production') {
    throw new WaitlistStoreError(
      503,
      'store_unavailable',
      'Zapis na listę startową jest chwilowo niedostępny. Spróbuj ponownie za chwilę.',
    );
  }

  return {
    mode: 'local_preview' as const,
    filePath: options?.localFilePath ?? DEFAULT_LOCAL_STORE_PATH,
  };
}

function hasPendingWelcomeEmail(entry: StoredWaitlistEntry): boolean {
  if (entry.welcomeEmailPending === true) return true;
  if (entry.welcomeEmailPending === false) return false;
  return entry.promoCodeStatus !== 'sent' && entry.promoCodeStatus !== 'redeemed' && entry.promoCodeStatus !== 'expired';
}

export async function registerWaitlistEntry(
  input: ValidatedWaitlistInput,
  options?: WaitlistStoreOptions,
): Promise<WaitlistRegistrationResult> {
  const nowMs = options?.now?.() ?? Date.now();
  const backend = getActiveBackend(options);
  const common = { ok: true as const, promoCodeLabel: WAITLIST_PROMO_LABEL, storageMode: backend.mode };

  function duplicate(entry: StoredWaitlistEntry): WaitlistRegistrationResult {
    return {
      ...common,
      status: 'confirmed',
      promoReserved: Boolean(entry.promoReserved),
      alreadyRegistered: true,
      welcomeEmailPending: hasPendingWelcomeEmail(entry),
    };
  }

  function pending(existing?: StoredWaitlistEntry) {
    const generated = generateGuardianConfirmToken(nowMs);
    const statusToken = existing?.guardianStatusToken ?? randomUUID();
    const result: WaitlistRegistrationResult = {
      ...common,
      status: 'pending_guardian',
      promoReserved: false,
      confirmPath: buildGuardianConfirmPath(generated.token),
      alreadyRegistered: Boolean(existing),
      statusToken,
    };
    return {
      result,
      entry: {
        ...buildRegistrationEntry(input, nowMs, existing),
        activeGuardianTokenHash: generated.tokenHash,
        expiresAt: generated.expiresAt,
        guardianStatusToken: statusToken,
      },
      token: buildTokenRecord(generated.tokenHash, input, nowMs, generated.expiresAt),
    };
  }

  function confirmed(promoCode: string): WaitlistRegistrationResult {
    return {
      ...common,
      status: 'confirmed',
      promoReserved: true,
      alreadyRegistered: false,
      welcomeEmailPending: true,
      promoCode,
    };
  }

function assertNotPendingGuardianBypass(
  existing: StoredWaitlistEntry | undefined,
  nextStatus: WaitlistStatus,
  nowMs: number,
) {
  if (
    existing?.status === 'pending_guardian' &&
    typeof existing.expiresAt === 'number' &&
    existing.expiresAt > nowMs &&
    nextStatus !== 'pending_guardian'
  ) {
    throw new WaitlistStoreError(
      409,
      'guardian_confirmation_pending',
      'Ten adres oczekuje na potwierdzenie rodzica lub opiekuna z linka wysłanego na e-mail.',
    );
  }
}

  if (backend.mode === 'local_preview') {
    return withLocalStoreLock(async () => {
      const store = await readLocalStore(backend.filePath);
      const existing = store.entries[input.emailHash];
      if (existing?.status === 'confirmed') {
        if (existing.promoReserved && !existing.promoCode) {
          const promo = await reservePromoCode(input.emailHash, nowMs, (code) => Object.hasOwn(store.promoCodes, code));
          const promoCodeStatus = existing.welcomeEmailPending === false ? 'sent' : 'reserved';
          store.promoCodes[promo.promoCode] = { ...promo, status: promoCodeStatus };
          const healed: StoredWaitlistEntry = {
            ...existing,
            promoCode: promo.promoCode,
            promoCodeHash: promo.promoCodeHash,
            promoCodeStatus,
            updatedAt: nowMs,
          };
          store.entries[input.emailHash] = healed;
          await writeLocalStore(backend.filePath, store);
          return duplicate(healed);
        }
        return duplicate(existing);
      }
      assertNotPendingGuardianBypass(existing, input.status, nowMs);

      if (input.status === 'pending_guardian') {
        const { entry, token, result } = pending(existing);
        store.entries[input.emailHash] = entry;
        store.tokens[token.tokenHash] = token;
        await writeLocalStore(backend.filePath, store);
        return result;
      }

      const promo = await reservePromoCode(input.emailHash, nowMs, (code) => Object.hasOwn(store.promoCodes, code));
      const entry = buildRegistrationEntry(input, nowMs, existing);
      store.entries[input.emailHash] = buildConfirmedEntry(entry, promo, nowMs);
      store.promoCodes[promo.promoCode] = promo;
      store.totalConfirmed += 1;
      await writeLocalStore(backend.filePath, store);
      return confirmed(promo.promoCode);
    });
  }

  const db = getFirebaseAdminFirestore(backend.adminApp);
  const entryRef = db.doc(`waitlist_entries/${input.emailHash}`);
  return db.runTransaction(async (tx) => {
    const existing = (await tx.get(entryRef)).data() as StoredWaitlistEntry | undefined;
    if (existing?.status === 'confirmed') {
      if (existing.promoReserved && !existing.promoCode) {
        const promo = await reservePromoCode(input.emailHash, nowMs, async (code) => (
          await tx.get(db.collection('waitlist_promo_codes').doc(code))
        ).exists);
        const promoCodeStatus = existing.welcomeEmailPending === false ? 'sent' : 'reserved';
        tx.create(db.collection('waitlist_promo_codes').doc(promo.promoCode), {
          ...promo,
          status: promoCodeStatus,
          createdAtTimestamp: Timestamp.fromMillis(promo.createdAt),
        });
        tx.update(entryRef, {
          promoCode: promo.promoCode,
          promoCodeHash: promo.promoCodeHash,
          promoCodeStatus,
          updatedAt: nowMs,
          updatedAtTimestamp: Timestamp.fromMillis(nowMs),
        });
        return duplicate({ ...existing, promoCode: promo.promoCode, promoCodeHash: promo.promoCodeHash, promoCodeStatus });
      }
      return duplicate(existing);
    }
    assertNotPendingGuardianBypass(existing, input.status, nowMs);

    if (input.status === 'pending_guardian') {
      const { entry, token, result } = pending(existing);
      tx.set(entryRef, firestoreEntry(entry));
      tx.create(db.collection('waitlist_tokens').doc(token.tokenHash), {
        ...token,
        createdAtTimestamp: Timestamp.fromMillis(token.createdAt),
        expiresAtTimestamp: Timestamp.fromMillis(token.expiresAt),
      });
      return result;
    }

    const promo = await reserveFirestorePromoCode(db, tx, input.emailHash, nowMs);
    const entry = buildRegistrationEntry(input, nowMs, existing);
    tx.set(entryRef, firestoreEntry(buildConfirmedEntry(entry, promo, nowMs)));
    incrementConfirmed(db, tx, nowMs);
    return confirmed(promo.promoCode);
  });
}

type WelcomeEmailClaim = { status: 'done' | 'busy' } | { status: 'claimed'; id: string; promoCode?: string };

function buildPromoRecordForEntry(entry: StoredWaitlistEntry, promoCode: string, status: WaitlistPromoCodeRecord['status']): WaitlistPromoCodeRecord {
  return {
    ...WAITLIST_CAMPAIGN,
    promoCode,
    promoCodeHash: entry.promoCodeHash ?? hashPromoCode(promoCode),
    emailHash: entry.emailHash,
    offerCode: WAITLIST_OFFER_CODE,
    status,
    createdAt: entry.confirmedAt ?? entry.createdAt,
  };
}

export async function claimWaitlistWelcomeEmail(
  emailHash: string,
  options?: WaitlistStoreOptions,
): Promise<WelcomeEmailClaim> {
  const now = options?.now?.() ?? Date.now();
  const backend = getActiveBackend(options);

  function isLeaseActive(entry: StoredWaitlistEntry): boolean {
    const expiresAt = entry.welcomeEmailLease?.expiresAt;
    return typeof expiresAt === 'number' && Number.isFinite(expiresAt) && expiresAt > now;
  }

  if (backend.mode === 'local_preview') {
    return withLocalStoreLock(async () => {
      const store = await readLocalStore(backend.filePath);
      const entry = store.entries[emailHash];
      if (!entry || entry.status !== 'confirmed' || !hasPendingWelcomeEmail(entry)) {
        return { status: 'done' };
      }
      if (isLeaseActive(entry)) return { status: 'busy' };

      const id = randomUUID();
      let promoCode = entry.promoCode;
      if (entry.promoReserved && !promoCode) {
        const promo = await reservePromoCode(emailHash, now, (code) => Object.hasOwn(store.promoCodes, code));
        store.promoCodes[promo.promoCode] = promo;
        promoCode = promo.promoCode;
        entry.promoCode = promo.promoCode;
        entry.promoCodeHash = promo.promoCodeHash;
        entry.promoCodeStatus = 'reserved';
        entry.updatedAt = now;
      }
      entry.welcomeEmailLease = { id, expiresAt: now + 60_000 };
      await writeLocalStore(backend.filePath, store);
      return { status: 'claimed', id, promoCode };
    });
  }

  const db = getFirebaseAdminFirestore(backend.adminApp);
  const entryRef = db.doc(`waitlist_entries/${emailHash}`);
  return db.runTransaction(async (tx) => {
    const entry = (await tx.get(entryRef)).data() as StoredWaitlistEntry | undefined;
    if (!entry || entry.status !== 'confirmed' || !hasPendingWelcomeEmail(entry)) {
      return { status: 'done' };
    }
    if (isLeaseActive(entry)) return { status: 'busy' };

    const id = randomUUID();
    const patch: Record<string, unknown> = {
      welcomeEmailLease: { id, expiresAt: now + 60_000 },
    };
    let promoCode = entry.promoCode;
    if (entry.promoReserved && !promoCode) {
      const promo = await reserveFirestorePromoCode(db, tx, emailHash, now);
      promoCode = promo.promoCode;
      patch.promoCode = promo.promoCode;
      patch.promoCodeHash = promo.promoCodeHash;
      patch.promoCodeStatus = 'reserved';
      patch.updatedAt = now;
      patch.updatedAtTimestamp = Timestamp.fromMillis(now);
    }
    tx.update(entryRef, patch);
    return { status: 'claimed', id, promoCode };
  });
}

export async function finishWaitlistWelcomeEmail(
  emailHash: string,
  id: string,
  sent: boolean,
  options?: WaitlistStoreOptions,
) {
  const now = options?.now?.() ?? Date.now();
  const backend = getActiveBackend(options);

  function shouldMarkPromoSent(entry: StoredWaitlistEntry): boolean {
    return (
      sent &&
      Boolean(entry.promoCode) &&
      entry.promoCodeStatus !== 'redeemed' &&
      entry.promoCodeStatus !== 'expired'
    );
  }

  if (backend.mode === 'local_preview') {
    await withLocalStoreLock(async () => {
      const store = await readLocalStore(backend.filePath);
      const entry = store.entries[emailHash];
      if (!entry || entry.welcomeEmailLease?.id !== id) return;

      entry.welcomeEmailPending = !sent;
      entry.welcomeEmailLease = null;
      if (shouldMarkPromoSent(entry) && entry.promoCode) {
        entry.promoCodeStatus = 'sent';
        entry.updatedAt = now;
        const promo = store.promoCodes[entry.promoCode];
        if (promo) {
          promo.status = 'sent';
        } else {
          store.promoCodes[entry.promoCode] = buildPromoRecordForEntry(entry, entry.promoCode, 'sent');
        }
      }
      await writeLocalStore(backend.filePath, store);
    });
    return;
  }

  const db = getFirebaseAdminFirestore(backend.adminApp);
  const entryRef = db.doc(`waitlist_entries/${emailHash}`);
  await db.runTransaction(async (tx) => {
    const entry = (await tx.get(entryRef)).data() as StoredWaitlistEntry | undefined;
    if (!entry || entry.welcomeEmailLease?.id !== id) return;

    const markSent = shouldMarkPromoSent(entry);
    const promoRef = markSent && entry.promoCode ? db.collection('waitlist_promo_codes').doc(entry.promoCode) : null;
    const promoSnap = promoRef ? await tx.get(promoRef) : null;

    tx.update(entryRef, {
      welcomeEmailPending: !sent,
      welcomeEmailLease: null,
      ...(markSent
        ? { promoCodeStatus: 'sent', updatedAt: now, updatedAtTimestamp: Timestamp.fromMillis(now) }
        : {}),
    });
    if (promoRef && promoSnap && entry.promoCode) {
      if (promoSnap.exists) {
        tx.update(promoRef, { status: 'sent' });
      } else {
        const promoRecord = buildPromoRecordForEntry(entry, entry.promoCode, 'sent');
        tx.create(promoRef, {
          ...promoRecord,
          createdAtTimestamp: Timestamp.fromMillis(promoRecord.createdAt),
        });
      }
    }
  });
}

export async function getWaitlistPublicStats(
  options?: WaitlistStoreOptions,
): Promise<WaitlistPublicStats> {
  const backend = getActiveBackend(options);

  if (backend.mode === 'local_preview') {
    const store = await readLocalStore(backend.filePath);
    const confirmedCount = Object.values(store.entries).filter(
      (entry) => entry.status === 'confirmed',
    ).length;
    return {
      offerCode: WAITLIST_OFFER_CODE,
      storageMode: 'local_preview',
      totalConfirmed: Math.max(store.totalConfirmed, confirmedCount),
    };
  }

  const db = getFirebaseAdminFirestore(backend.adminApp);
  const snap = await db.doc('meta/waitlist_stats').get();
  const rawTotal = snap.data()?.totalConfirmed;
  const totalConfirmed =
    typeof rawTotal === 'number' && Number.isFinite(rawTotal) && rawTotal >= 0 ? rawTotal : 0;

  return {
    offerCode: WAITLIST_OFFER_CODE,
    storageMode: 'firestore',
    totalConfirmed,
  };
}

const usedTokenMessage = 'Ten link potwierdzający został już wykorzystany lub zastąpiony.';
const expiredTokenMessage = 'Link potwierdzający wygasł (ważny 7 dni). Poproś ucznia o nowe zgłoszenie.';

function isInactiveGuardianToken(token: WaitlistTokenRecord, entry?: StoredWaitlistEntry): boolean {
  return token.usedAt !== undefined || entry?.status === 'confirmed' ||
    Boolean(entry?.activeGuardianTokenHash && entry.activeGuardianTokenHash !== token.tokenHash);
}

function buildGuardianPreview(
  token: WaitlistTokenRecord,
  entry: StoredWaitlistEntry | undefined,
  nowMs: number,
  storageMode: WaitlistStorageMode,
): GuardianConfirmPreview {
  if (isInactiveGuardianToken(token, entry)) {
    return { ok: false, status: 'used', error: usedTokenMessage };
  }
  if (token.expiresAt <= nowMs) {
    return { ok: false, status: 'expired', error: expiredTokenMessage };
  }
  if (!entry) {
    throw new WaitlistStoreError(404, 'entry_missing', 'Nie znaleziono zgłoszenia powiązanego z tym linkiem.');
  }

  const studentNickname = entry.studentNickname ?? token.studentNickname;
  return {
    ok: true,
    state: 'pending_guardian',
    maskedEmail: entry.maskedEmail ?? token.maskedEmail,
    ...(studentNickname ? { studentNickname } : {}),
    subjects: entry.subjects ?? token.subjects,
    grade: entry.grade ?? token.grade,
    promoReserved: false,
    storageMode,
  };
}

export async function getGuardianConfirmationPreview(
  token: string,
  options?: WaitlistStoreOptions,
): Promise<GuardianConfirmPreview> {
  const nowMs = options?.now?.() ?? Date.now();
  const tokenHash = hashWaitlistValue(token);
  const backend = getActiveBackend(options);

  if (backend.mode === 'local_preview') {
    const store = await readLocalStore(backend.filePath);
    const tokenDoc = store.tokens[tokenHash];
    if (!tokenDoc) {
      throw new WaitlistStoreError(404, 'invalid_token', 'Link potwierdzający jest nieprawidłowy lub został usunięty.');
    }
    return buildGuardianPreview(tokenDoc, store.entries[tokenDoc.emailHash], nowMs, backend.mode);
  }

  const db = getFirebaseAdminFirestore(backend.adminApp);
  const tokenSnap = await db.doc(`waitlist_tokens/${tokenHash}`).get();
  const tokenDoc = tokenSnap.data() as WaitlistTokenRecord | undefined;
  if (!tokenDoc) {
    throw new WaitlistStoreError(404, 'invalid_token', 'Link potwierdzający jest nieprawidłowy lub został usunięty.');
  }
  if (isInactiveGuardianToken(tokenDoc) || tokenDoc.expiresAt <= nowMs) {
    return buildGuardianPreview(tokenDoc, undefined, nowMs, backend.mode);
  }

  const entrySnap = await db.doc(`waitlist_entries/${tokenDoc.emailHash}`).get();
  return buildGuardianPreview(tokenDoc, entrySnap.data() as StoredWaitlistEntry | undefined, nowMs, backend.mode);
}

export async function confirmGuardianWaitlistEntry(
  input: ValidatedGuardianConfirmInput,
  options?: WaitlistStoreOptions,
): Promise<GuardianConfirmResult> {
  const nowMs = options?.now?.() ?? Date.now();
  const backend = getActiveBackend(options);

  function validateToken(token?: WaitlistTokenRecord): asserts token is WaitlistTokenRecord {
    if (!token) {
      throw new WaitlistStoreError(404, 'invalid_token', 'Link potwierdzający jest nieprawidłowy lub nie istnieje.');
    }
    if (isInactiveGuardianToken(token)) {
      throw new WaitlistStoreError(409, 'already_used', usedTokenMessage);
    }
    if (token.expiresAt <= nowMs) {
      throw new WaitlistStoreError(410, 'token_expired', expiredTokenMessage);
    }
  }

  function validateEntry(token: WaitlistTokenRecord, entry?: StoredWaitlistEntry): asserts entry is StoredWaitlistEntry {
    if (!entry) {
      throw new WaitlistStoreError(404, 'entry_missing', 'Nie znaleziono zgłoszenia powiązanego z tym linkiem.');
    }
    if (isInactiveGuardianToken(token, entry)) {
      throw new WaitlistStoreError(409, 'already_used', usedTokenMessage);
    }
  }

  function confirmed(entry: StoredWaitlistEntry, promoCode: string): GuardianConfirmResult {
    return {
      ok: true,
      status: 'confirmed',
      promoReserved: true,
      promoCodeLabel: WAITLIST_PROMO_LABEL,
      promoCode,
      maskedEmail: entry.maskedEmail,
      email: entry.email,
      emailHash: entry.emailHash,
      storageMode: backend.mode,
    };
  }

  function applyConsent(entry: StoredWaitlistEntry, promo: WaitlistPromoCodeRecord) {
    return buildConfirmedEntry({
      ...entry,
      policyVersion: WAITLIST_POLICY_VERSION,
      guardianAuthorityConfirmed: input.guardianAuthorityConfirmed,
      waitlistNoticeAccepted: input.waitlistNoticeAccepted,
      promoEmailAccepted: input.promoEmailAccepted,
    }, promo, nowMs);
  }

  if (backend.mode === 'local_preview') {
    return withLocalStoreLock(async () => {
      const store = await readLocalStore(backend.filePath);
      const token = store.tokens[input.tokenHash];
      validateToken(token);
      const entry = store.entries[token.emailHash];
      validateEntry(token, entry);
      const promo = await reservePromoCode(token.emailHash, nowMs, (code) => Object.hasOwn(store.promoCodes, code));
      store.entries[token.emailHash] = applyConsent(entry, promo);
      store.promoCodes[promo.promoCode] = promo;
      store.tokens[input.tokenHash] = { ...token, usedAt: nowMs };
      store.totalConfirmed += 1;
      await writeLocalStore(backend.filePath, store);
      return confirmed(entry, promo.promoCode);
    });
  }

  const db = getFirebaseAdminFirestore(backend.adminApp);
  const tokenRef = db.doc(`waitlist_tokens/${input.tokenHash}`);
  return db.runTransaction(async (tx) => {
    const token = (await tx.get(tokenRef)).data() as WaitlistTokenRecord | undefined;
    validateToken(token);
    const entryRef = db.doc(`waitlist_entries/${token.emailHash}`);
    const entry = (await tx.get(entryRef)).data() as StoredWaitlistEntry | undefined;
    validateEntry(token, entry);
    const promo = await reserveFirestorePromoCode(db, tx, token.emailHash, nowMs);
    tx.set(entryRef, firestoreEntry(applyConsent(entry, promo)));
    tx.update(tokenRef, { usedAt: nowMs });
    incrementConfirmed(db, tx, nowMs);
    return confirmed(entry, promo.promoCode);
  });
}

export interface WaitlistQueryFilters {
  status?: WaitlistStatus;
  role?: WaitlistRole;
  grade?: WaitlistGrade;
  promoCodeStatus?: WaitlistPromoCodeStatus;
  limit?: number;
}

function getAdminWaitlistFirestore(): Firestore {
  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    throw new WaitlistStoreError(503, 'store_unavailable', 'Zapytania listy startowej wymagają Firebase Admin.');
  }
  return getFirebaseAdminFirestore(adminApp);
}

export async function queryWaitlistEntries(
  { status, role, grade, promoCodeStatus, limit = 100 }: WaitlistQueryFilters = {},
  options?: WaitlistStoreOptions,
): Promise<WaitlistEntryRecord[]> {
  const boundedLimit = Number.isFinite(limit) ? Math.max(1, Math.min(500, Math.trunc(limit))) : 100;
  if (options?.forceLocalPreview) {
    const store = await readLocalStore(options.localFilePath ?? DEFAULT_LOCAL_STORE_PATH);
    return Object.values(store.entries)
      .filter((entry) =>
        (status === undefined || entry.status === status) &&
        (role === undefined || entry.role === role) &&
        (grade === undefined || entry.grade === grade) &&
        (promoCodeStatus === undefined || entry.promoCodeStatus === promoCodeStatus),
      )
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, boundedLimit);
  }

  const db = getAdminWaitlistFirestore();
  let query: Query = db.collection('waitlist_entries');
  if (status !== undefined) query = query.where('status', '==', status);
  if (role !== undefined) query = query.where('role', '==', role);
  if (grade !== undefined) query = query.where('grade', '==', grade);
  if (promoCodeStatus !== undefined) query = query.where('promoCodeStatus', '==', promoCodeStatus);

  const snapshot = await query.orderBy('createdAtTimestamp', 'desc').limit(boundedLimit).get();
  return snapshot.docs.map((doc) => doc.data() as WaitlistEntryRecord);
}

export async function findWaitlistEntryByPromoCode(
  promoCode: string,
  options?: WaitlistStoreOptions,
): Promise<WaitlistEntryRecord | null> {
  const code = normalizePromoCode(promoCode);
  if (!code) return null;

  if (options?.forceLocalPreview) {
    const store = await readLocalStore(options.localFilePath ?? DEFAULT_LOCAL_STORE_PATH);
    const promo = store.promoCodes[code];
    if (promo) {
      const entry = store.entries[promo.emailHash];
      if (entry && normalizePromoCode(entry.promoCode ?? '') === code) return entry;
    }
    return (
      Object.values(store.entries).find((entry) => normalizePromoCode(entry.promoCode ?? '') === code) ??
      null
    );
  }

  const db = getAdminWaitlistFirestore();
  const entries = db.collection('waitlist_entries');
  const promo = (await db.collection('waitlist_promo_codes').doc(code).get()).data() as WaitlistPromoCodeRecord | undefined;
  if (promo) {
    const entry = (await entries.doc(promo.emailHash).get()).data() as WaitlistEntryRecord | undefined;
    if (entry && normalizePromoCode(entry.promoCode ?? '') === code) return entry;
  }

  const fallback = await entries.where('promoCode', '==', code).limit(1).get();
  return (fallback.docs[0]?.data() as WaitlistEntryRecord | undefined) ?? null;
}

export async function getWaitlistEntryStatusByToken(
  statusToken: string,
  options?: WaitlistStoreOptions,
): Promise<{ status: WaitlistStatus } | null> {
  if (!isValidStatusToken(statusToken)) return null;

  const backend = getActiveBackend(options);
  let entry: StoredWaitlistEntry | undefined;

  if (backend.mode === 'local_preview') {
    const store = await readLocalStore(backend.filePath);
    entry = Object.values(store.entries).find((item) => item.guardianStatusToken === statusToken);
  } else {
    const db = getFirebaseAdminFirestore(backend.adminApp);
    const snap = await db.collection('waitlist_entries').where('guardianStatusToken', '==', statusToken).limit(1).get();
    entry = snap.docs[0]?.data() as StoredWaitlistEntry | undefined;
  }

  if (!entry) return null;
  const expiresAt = entry.status === 'pending_guardian'
    ? entry.expiresAt ?? entry.updatedAt + WAITLIST_TOKEN_TTL_MS
    : (entry.confirmedAt ?? entry.updatedAt) + WAITLIST_TOKEN_TTL_MS;
  const nowMs = options?.now?.() ?? Date.now();
  return expiresAt > nowMs ? { status: entry.status } : null;
}
