import type { WaitlistStatus } from '../../lib/waitlist';

export interface WaitlistSuccessState {
  status: WaitlistStatus;
  promoReserved: boolean;
  promoCode?: string;
  alreadyRegistered: boolean;
  emailSent: boolean;
  restoredFromLocal?: boolean;
  guardianConfirmed?: boolean;
  statusToken?: string;
}

const WAITLIST_STORAGE_KEY = 'jasne_waitlist_submission_v1';
const WAITLIST_STORAGE_EVENT = 'jasne-waitlist-storage-change';
const PENDING_GUARDIAN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredWaitlistSubmission {
  status: WaitlistStatus;
  promoReserved: boolean;
  promoCode?: string;
  guardianConfirmed?: boolean;
  statusToken?: string;
  savedAt: number;
}

let cachedStorageRaw: string | null | undefined;
let cachedStorageSnapshot: WaitlistSuccessState | null = null;

function parseStoredWaitlistSubmission(raw: string | null): WaitlistSuccessState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredWaitlistSubmission> | null;
    if (!parsed || (parsed.status !== 'confirmed' && parsed.status !== 'pending_guardian')) {
      return null;
    }
    if (
      parsed.status === 'pending_guardian' &&
      typeof parsed.savedAt === 'number' &&
      Date.now() - parsed.savedAt > PENDING_GUARDIAN_TTL_MS
    ) {
      return null;
    }
    return {
      status: parsed.status,
      promoReserved: Boolean(parsed.promoReserved),
      promoCode: typeof parsed.promoCode === 'string' && parsed.promoCode.trim() ? parsed.promoCode : undefined,
      alreadyRegistered: true,
      emailSent: false,
      restoredFromLocal: true,
      guardianConfirmed: parsed.guardianConfirmed === true,
      statusToken: typeof parsed.statusToken === 'string' && parsed.statusToken.trim() ? parsed.statusToken : undefined,
    };
  } catch {
    return null;
  }
}

export function getStoredWaitlistSnapshot(): WaitlistSuccessState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WAITLIST_STORAGE_KEY);
    if (raw === cachedStorageRaw) return cachedStorageSnapshot;
    cachedStorageRaw = raw;
    cachedStorageSnapshot = parseStoredWaitlistSubmission(raw);
    return cachedStorageSnapshot;
  } catch {
    return null;
  }
}

export function subscribeWaitlistStorage(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleChange = () => onStoreChange();
  window.addEventListener('storage', handleChange);
  window.addEventListener(WAITLIST_STORAGE_EVENT, handleChange);
  return () => {
    window.removeEventListener('storage', handleChange);
    window.removeEventListener(WAITLIST_STORAGE_EVENT, handleChange);
  };
}

export function writeStoredWaitlistSubmission(
  data: Pick<WaitlistSuccessState, 'status' | 'promoReserved' | 'promoCode' | 'guardianConfirmed' | 'statusToken'>,
) {
  if (typeof window === 'undefined') return;
  try {
    const existing = getStoredWaitlistSnapshot();
    const promoCode = data.promoCode ?? (data.status === 'confirmed' ? existing?.promoCode : undefined);
    const payload: StoredWaitlistSubmission = {
      status: data.status,
      promoReserved: data.promoReserved,
      ...(promoCode ? { promoCode } : {}),
      ...(data.guardianConfirmed ? { guardianConfirmed: true } : {}),
      ...(data.status === 'pending_guardian' && data.statusToken ? { statusToken: data.statusToken } : {}),
      savedAt: Date.now(),
    };
    window.localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new Event(WAITLIST_STORAGE_EVENT));
  } catch {
    // Ignore storage quota or private mode failures
  }
}
