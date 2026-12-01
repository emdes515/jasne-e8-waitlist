import { cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase-admin/firestore';

if (typeof window !== 'undefined') {
  throw new Error('Server-only module');
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function stripMatchingOuterQuotes(value: string): string {
  if (
    value.length >= 2 &&
    ((value.startsWith("'") && value.endsWith("'")) ||
      (value.startsWith('"') && value.endsWith('"')))
  ) {
    return value.slice(1, -1).trim();
  }
  return value;
}

function normalizePrivateKey(raw: string): string {
  return raw.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n');
}

/** Parses and validates Firebase Admin credentials from JSON or split env vars. */
export function parseFirebaseAdminServiceAccount(
  env: NodeJS.ProcessEnv = process.env
): ServiceAccount | null {
  const rawJson = asNonEmptyString(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if (rawJson) {
    const cleanedJson = stripMatchingOuterQuotes(rawJson);
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleanedJson);
    } catch {
      return null;
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }

    const record = parsed as Record<string, unknown>;
    const projectId = asNonEmptyString(record.projectId ?? record.project_id);
    const clientEmail = asNonEmptyString(record.clientEmail ?? record.client_email);
    const rawPrivateKey = asNonEmptyString(record.privateKey ?? record.private_key);
    if (!projectId || !clientEmail || !rawPrivateKey) {
      return null;
    }

    return {
      projectId,
      clientEmail,
      privateKey: normalizePrivateKey(rawPrivateKey),
    };
  }

  const projectId = asNonEmptyString(env.FIREBASE_PROJECT_ID);
  const clientEmail = asNonEmptyString(env.FIREBASE_CLIENT_EMAIL);
  const rawPrivateKey = asNonEmptyString(env.FIREBASE_PRIVATE_KEY);
  if (!projectId || !clientEmail || !rawPrivateKey) {
    return null;
  }

  return {
    projectId: stripMatchingOuterQuotes(projectId),
    clientEmail: stripMatchingOuterQuotes(clientEmail),
    privateKey: normalizePrivateKey(stripMatchingOuterQuotes(rawPrivateKey)),
  };
}

/** Zwraca znormalizowany identyfikator bazy Firestore. */
export function getFirebaseAdminDatabaseId(env: NodeJS.ProcessEnv = process.env): string {
  const raw = asNonEmptyString(env.NEXT_PUBLIC_FIRESTORE_DATABASE_ID);
  if (!raw) return '(default)';
  return stripMatchingOuterQuotes(raw) || '(default)';
}

/** Returns the initialized default Firebase Admin app or null when unconfigured. */
export function getFirebaseAdminApp() {
  const existing = getApps().find((app) => app.name === '[DEFAULT]');
  if (existing) return existing;

  const serviceAccount = parseFirebaseAdminServiceAccount();
  if (!serviceAccount) return null;

  try {
    return initializeApp({ credential: cert(serviceAccount) });
  } catch {
    return null;
  }
}

/**
 * Zwraca instancję Firestore w trybie REST (`preferRest: true`), odpornym na zimne starty i gRPC na Vercel.
 */
export function getFirebaseAdminFirestore(app: App): Firestore {
  const databaseId = getFirebaseAdminDatabaseId();
  try {
    return initializeFirestore(app, { preferRest: true }, databaseId);
  } catch {
    return getFirestore(app, databaseId);
  }
}
