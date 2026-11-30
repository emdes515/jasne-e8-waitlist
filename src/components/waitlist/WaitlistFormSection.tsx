'use client';

import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Mail,
} from 'lucide-react';
import type { LumiMood } from '../../types/domain';
import type { WaitlistRole, WaitlistStatus, WaitlistStorageMode } from '../../lib/waitlist';
import { LumiMascot } from '../mascot/LumiMascot';
import { TactileButton } from '../ui/TactileButton';
import { SPRING_SNAPPY } from '../../lib/motionPresets';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';

interface SubmitSuccessState {
  status: WaitlistStatus;
  promoReserved: boolean;
  promoCode?: string;
  alreadyRegistered: boolean;
  emailSent: boolean;
  restoredFromLocal?: boolean;
}

const WAITLIST_STORAGE_KEY = 'jasne_waitlist_submission_v1';
const WAITLIST_STORAGE_EVENT = 'jasne-waitlist-storage-change';
const PENDING_GUARDIAN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredWaitlistSubmission {
  status: WaitlistStatus;
  promoReserved: boolean;
  promoCode?: string;
  savedAt: number;
}

let cachedStorageRaw: string | null | undefined;
let cachedStorageSnapshot: SubmitSuccessState | null = null;

function parseStoredWaitlistSubmission(raw: string | null): SubmitSuccessState | null {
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
    };
  } catch {
    return null;
  }
}

function getStoredWaitlistSnapshot(): SubmitSuccessState | null {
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

function subscribeWaitlistStorage(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleChange = () => onStoreChange();
  window.addEventListener('storage', handleChange);
  window.addEventListener(WAITLIST_STORAGE_EVENT, handleChange);
  return () => {
    window.removeEventListener('storage', handleChange);
    window.removeEventListener(WAITLIST_STORAGE_EVENT, handleChange);
  };
}

function writeStoredWaitlistSubmission(data: Pick<SubmitSuccessState, 'status' | 'promoReserved' | 'promoCode'>) {
  if (typeof window === 'undefined') return;
  try {
    const existing = getStoredWaitlistSnapshot();
    const promoCode = data.promoCode ?? (data.status === 'confirmed' ? existing?.promoCode : undefined);
    const payload: StoredWaitlistSubmission = {
      status: data.status,
      promoReserved: data.promoReserved,
      ...(promoCode ? { promoCode } : {}),
      savedAt: Date.now(),
    };
    window.localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new Event(WAITLIST_STORAGE_EVENT));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

const ROLE_OPTIONS: ReadonlyArray<{ id: WaitlistRole; label: string }> = [
  { id: 'parent_guardian', label: 'Jestem rodzicem' },
  { id: 'student_16_plus', label: 'Mam 16+ lat' },
  { id: 'student_under_16', label: 'Mniej niż 16\u00A0lat' },
];

const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DEFAULT_SUBMIT_LABEL = 'Zapisz się i\u00A0odbierz -50%';
const TERMS_PREFIX: Record<WaitlistRole, string> = {
  parent_guardian:
    'Potwierdzam, że jestem pełnoletnim rodzicem lub opiekunem prawnym, akceptuję ',
  student_16_plus: 'Potwierdzam ukończenie 16\u00A0lat, akceptuję ',
  student_under_16: 'Akceptuję ',
};
const TERMS_SUFFIX: Record<WaitlistRole, string> = {
  parent_guardian:
    ' oraz wyrażam zgodę na\u00A0wiadomość o\u00A0premierze i\u00A0kod -50% na\u00A0Pass E8 Pro (art.\u00A0398 PKE; wycofasz w\u00A0każdej chwili).',
  student_16_plus:
    ' oraz wyrażam zgodę na\u00A0wiadomość o\u00A0premierze i\u00A0kod -50% na\u00A0Pass E8 Pro (art.\u00A0398 PKE; wycofasz w\u00A0każdej chwili).',
  student_under_16:
    ' — rodzic lub opiekun potwierdzi udział oraz zgodę na\u00A0kod -50% linkiem z\u00A0e-maila.',
};

export function WaitlistFormSection() {
  const formId = useId();
  const prefersReduced = useHydrationSafeReducedMotion();

  const [role, setRole] = useState<WaitlistRole>('parent_guardian');
  const [email, setEmail] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [companyFax, setCompanyFax] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<'email' | 'terms' | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState<SubmitSuccessState | null>(null);
  const [showFormOverride, setShowFormOverride] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const storedSuccess = useSyncExternalStore(
    subscribeWaitlistStorage,
    getStoredWaitlistSnapshot,
    () => null,
  );
  const successData = submittedSuccess ?? (showFormOverride ? null : storedSuccess);

  const emailInputRef = useRef<HTMLInputElement>(null);
  const termsCheckboxRef = useRef<HTMLInputElement>(null);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isUnder16 = role === 'student_under_16';
  const activeEmail = isUnder16 ? guardianEmail : email;
  const hasValidEmailInput = SIMPLE_EMAIL_PATTERN.test(activeEmail.trim());
  const errorAlertId = `${formId}-error-alert`;
  const guardianEmailNoteId = `${formId}-guardian-email-note`;
  const emailDescription = [
    isUnder16 ? guardianEmailNoteId : null,
    errorMessage ? errorAlertId : null,
  ].filter(Boolean).join(' ') || undefined;
  const submitLabel = submitting
    ? 'Zapisuję…'
    : isUnder16
      ? 'Wyślij prośbę do\u00A0rodzica'
      : DEFAULT_SUBMIT_LABEL;

  useEffect(() => {
    if (submittedSuccess) {
      successHeadingRef.current?.focus();
    }
  }, [submittedSuccess]);

  const handleRoleChange = (nextRole: WaitlistRole) => {
    setRole(nextRole);
    setErrorMessage(null);
    setInvalidField(null);
  };

  const handleRadioKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIndex = (index + 1) % ROLE_OPTIONS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIndex = (index - 1 + ROLE_OPTIONS.length) % ROLE_OPTIONS.length;
    }
    if (nextIndex !== null) {
      e.preventDefault();
      handleRoleChange(ROLE_OPTIONS[nextIndex].id);
      radioRefs.current[nextIndex]?.focus();
    }
  };

  const triggerConfetti = async () => {
    if (prefersReduced) return;
    try {
      const confettiModule = await import('canvas-confetti');
      const confetti = confettiModule.default;
      confetti({
        particleCount: 50,
        spread: 64,
        origin: { y: 0.65 },
        colors: ['#F2CA24', '#10B981', '#38BDF8'],
        disableForReducedMotion: true,
      });
    } catch {
      // Decorative celebration only; ignore load failures
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInvalidField(null);

    if (!hasValidEmailInput) {
      setInvalidField('email');
      setErrorMessage(
        isUnder16
          ? 'Podaj poprawny adres e-mail rodzica lub opiekuna.'
          : 'Podaj poprawny adres e-mail.',
      );
      emailInputRef.current?.focus();
      return;
    }

    if (!termsAccepted) {
      setInvalidField('terms');
      setErrorMessage(
        role === 'parent_guardian'
          ? 'Zaznacz zgodę opiekuna, Regulamin i\u00A0wysyłkę kodu -50%, aby zapisać się na\u00A0listę.'
          : role === 'student_16_plus'
            ? 'Zaznacz potwierdzenie 16\u00A0lat, Regulamin i\u00A0zgodę na\u00A0kod -50%, aby zapisać się na\u00A0listę.'
            : 'Zaakceptuj Regulamin listy startowej i\u00A0Politykę prywatności.',
      );
      termsCheckboxRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        role === 'student_under_16'
          ? {
              role: 'student_under_16' as const,
              guardianEmail: guardianEmail.trim(),
              companyFax,
            }
          : role === 'parent_guardian'
            ? {
                role: 'parent_guardian' as const,
                email: email.trim(),
                waitlistNoticeAccepted: true,
                guardianAuthorityConfirmed: true,
                promoEmailAccepted: true,
                companyFax,
              }
            : {
                role: 'student_16_plus' as const,
                email: email.trim(),
                waitlistNoticeAccepted: true,
                age16PlusConfirmed: true,
                promoEmailAccepted: true,
                companyFax,
              };

      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = (await res.json().catch(() => null)) as
        | {
            ok?: boolean;
            error?: string;
            status?: WaitlistStatus;
            promoReserved?: boolean;
            promoCode?: string;
            alreadyRegistered?: boolean;
            emailSent?: boolean;
            storageMode?: WaitlistStorageMode;
          }
        | null;

      if (!res.ok || !json?.ok || !json.status) {
        setErrorMessage(
          json?.error ?? 'Nie udało się zapisać zgłoszenia. Sprawdź wpisane dane.',
        );
        return;
      }

      if (json.emailSent === false && json.storageMode === 'firestore' && !json.alreadyRegistered) {
        setErrorMessage(
          'Zapisano zgłoszenie, ale nie udało się wysłać wiadomości e-mail. Spróbuj ponownie za\u00A0chwilę lub napisz na\u00A0kontakt@e8jasne.pl.',
        );
        return;
      }

      const nextSuccess: SubmitSuccessState = {
        status: json.status,
        promoReserved: Boolean(json.promoReserved),
        promoCode: json.promoCode,
        alreadyRegistered: Boolean(json.alreadyRegistered),
        emailSent: Boolean(json.emailSent),
      };
      setSubmittedSuccess(nextSuccess);
      setShowFormOverride(false);
      writeStoredWaitlistSubmission(nextSuccess);

      if (json.status === 'confirmed' && !json.alreadyRegistered) {
        void triggerConfetti();
      }
    } catch {
      setErrorMessage('Brak połączenia z\u00A0serwerem. Spróbuj ponownie za\u00A0chwilę.');
    } finally {
      setSubmitting(false);
    }
  };

  const getLumiMood = (): LumiMood => {
    if (successData) {
      return successData.status === 'confirmed' ? 'celebrate' : 'supportive';
    }
    if (submitting) return 'thinking';
    if (hasValidEmailInput) return 'happy';
    return 'idle';
  };

  const lumiMood = getLumiMood();

  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-7">
      <div className="flex items-center gap-3.5 pb-5 border-b border-[var(--border-subtle)]">
        <LumiMascot mood={lumiMood} size="xs" />
        <div className="min-w-0">
          <h2
            id="waitlist-form-title"
            className="text-lg sm:text-xl font-extrabold font-display tracking-tight text-[var(--text-primary)]"
          >
            Zarezerwuj miejsce i&nbsp;-50% na&nbsp;start
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Bezpłatny zapis przed premierą. Twój indywidualny kod zniżkowy na&nbsp;Pass E8 Pro wyślemy od&nbsp;razu po&nbsp;potwierdzeniu.
          </p>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {successData ? (
          <motion.div
            key="waitlist-success"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            aria-live="polite"
            className="pt-5 space-y-5"
          >
            <div className="flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${
                  successData.status === 'confirmed'
                    ? 'bg-[var(--success)]/15 text-[var(--success-text)]'
                    : 'bg-[var(--info)]/15 text-[var(--info-text)]'
                }`}
              >
                {successData.status === 'confirmed' ? (
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Clock className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide border ${
                      successData.status === 'confirmed'
                        ? successData.alreadyRegistered
                          ? 'bg-[var(--accent-primary)]/12 text-[var(--accent-text)] border-[var(--accent-primary)]/30'
                          : 'bg-[var(--success)]/15 text-[var(--success-text)] border-[var(--success)]/30'
                        : 'bg-[var(--info)]/15 text-[var(--info-text)] border-[var(--info)]/30'
                    }`}
                  >
                    {successData.status === 'confirmed'
                      ? successData.alreadyRegistered
                        ? 'Już na liście'
                        : 'Miejsce zarezerwowane'
                      : 'Czeka na rodzica'}
                  </span>
                </div>
                <h3
                  ref={successHeadingRef}
                  tabIndex={-1}
                  className="mt-2 text-lg font-extrabold font-display text-[var(--text-primary)] outline-none"
                >
                  {successData.status === 'confirmed'
                    ? successData.restoredFromLocal
                      ? 'Jesteś już na\u00A0liście startowej'
                      : successData.alreadyRegistered
                        ? successData.emailSent
                          ? 'Twój zapis jest aktywny — wysłaliśmy zaległy e-mail'
                          : 'Ten adres jest już na\u00A0liście startowej'
                        : 'Sprawdź swoją skrzynkę'
                    : successData.alreadyRegistered
                      ? 'Wysłaliśmy już wiadomość do\u00A0rodzica'
                      : 'Wysłaliśmy wiadomość do\u00A0rodzica'}
                </h3>
                <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {successData.status === 'confirmed'
                    ? successData.alreadyRegistered && !successData.emailSent
                      ? successData.promoReserved
                        ? 'Nie wysłaliśmy kolejnego maila — Twoje miejsce oraz zniżka -50% na\u00A0pierwsze 2\u00A0miesiące Pass E8 Pro są już zapisane. Odezwiemy się w\u00A0dniu premiery.'
                        : 'Nie wysłaliśmy kolejnego maila — ten adres jest już zapisany na\u00A0liście startowej. Odezwiemy się w\u00A0dniu premiery.'
                      : successData.promoReserved
                        ? 'Wysłaliśmy potwierdzenie na\u00A0Twój adres e-mail. Zarezerwowany kod -50% na\u00A0pierwsze 2\u00A0miesiące Pass E8 Pro aktywujesz w\u00A0dniu premiery.'
                        : 'Zapisaliśmy Twój adres na\u00A0liście startowej. Odezwiemy się w\u00A0dniu premiery.'
                    : 'Wysłaliśmy na\u00A0e-mail rodzica lub opiekuna link do\u00A0potwierdzenia zapisu i\u00A0rezerwacji kodu -50% na\u00A0Pass E8 Pro.'}
                </p>
                {successData.status === 'confirmed' && successData.promoCode && (
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-control)] px-3.5 py-2.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[var(--text-secondary)] font-semibold">Twój kod -50%:</span>
                      <strong className="font-mono text-sm font-extrabold tracking-wider text-[var(--accent-text)]">
                        {successData.promoCode}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!successData.promoCode || typeof navigator === 'undefined') return;
                        void navigator.clipboard?.writeText(successData.promoCode).then(() => {
                          setCopiedCode(true);
                          window.setTimeout(() => setCopiedCode(false), 2000);
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-text)]/50 transition-colors cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[var(--success-text)]" aria-hidden="true" />
                          <span>Skopiowano</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                          <span>Kopiuj kod</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setSubmittedSuccess(null);
                  setShowFormOverride(true);
                  setCopiedCode(false);
                  setEmail('');
                  setGuardianEmail('');
                  setTermsAccepted(false);
                  setErrorMessage(null);
                  setInvalidField(null);
                }}
                className="min-h-[44px] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                Dodaj kolejny adres
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.form
            key="waitlist-form"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={handleSubmit}
            noValidate
            className="pt-5 space-y-5"
          >
            {/* Ukryty honeypot */}
            <div className="sr-only" aria-hidden="true">
              <label htmlFor={`${formId}-companyFax`}>Numer faksu</label>
              <input
                id={`${formId}-companyFax`}
                name="companyFax"
                type="text"
                tabIndex={-1}
                autoComplete="new-password"
                data-1p-ignore="true"
                data-lpignore="true"
                value={companyFax}
                onChange={(e) => setCompanyFax(e.target.value)}
              />
            </div>

            {/* Wybór roli i przedziału wieku */}
            <div
              role="radiogroup"
              aria-label="Kogo dotyczy zapis"
              className="grid grid-cols-1 sm:grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-control)]"
            >
              {ROLE_OPTIONS.map((opt, index) => {
                const active = role === opt.id;
                return (
                  <button
                    key={opt.id}
                    ref={(el) => {
                      radioRefs.current[index] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => handleRoleChange(opt.id)}
                    onKeyDown={(e) => handleRadioKeyDown(e, index)}
                    className={`relative min-h-[44px] px-2.5 py-2 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer ${
                      active
                        ? 'text-[var(--on-accent)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`${formId}-audience-pill`}
                        transition={prefersReduced ? { duration: 0.12 } : SPRING_SNAPPY}
                        className="absolute inset-0 rounded-lg bg-[var(--accent-primary)] border border-[var(--accent-primary-edge)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Pole e-mail */}
            <div>
              <label
                htmlFor={`${formId}-email`}
                className="block text-xs font-bold font-display text-[var(--text-primary)]"
              >
                {isUnder16 ? 'Adres e-mail rodzica lub opiekuna' : 'Adres e-mail'}
              </label>
              <div className="mt-1.5 relative">
                <Mail
                  className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={emailInputRef}
                  id={`${formId}-email`}
                  name="email"
                  type="email"
                  required
                  spellCheck={false}
                  autoComplete="email"
                  aria-invalid={invalidField === 'email' ? true : undefined}
                  aria-describedby={emailDescription}
                  value={activeEmail}
                  onChange={(e) => {
                    if (isUnder16) {
                      setGuardianEmail(e.target.value);
                    } else {
                      setEmail(e.target.value);
                    }
                    setErrorMessage(null);
                    setInvalidField(null);
                  }}
                  placeholder={
                    isUnder16 ? 'np. mama@domena.pl…' : 'np. imie@domena.pl…'
                  }
                  className="w-full min-h-[48px] rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-control)] focus:border-[var(--accent-text)] caret-[var(--accent-text)] pl-10 pr-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none transition-colors"
                />
              </div>
            </div>

            {/* Jedno kliknięcie: Regulamin, RODO i wymagana zgoda e-mail (stabilna wysokość dla 3 ról) */}
            <div className="space-y-2 text-xs leading-relaxed">
              <div className="flex items-start gap-2">
                <label
                  htmlFor={`${formId}-terms`}
                  className="min-h-[44px] min-w-[44px] -ml-2.5 inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <input
                    ref={termsCheckboxRef}
                    id={`${formId}-terms`}
                    type="checkbox"
                    checked={termsAccepted}
                    aria-invalid={invalidField === 'terms' ? true : undefined}
                    aria-describedby={errorMessage ? errorAlertId : undefined}
                    onChange={(e) => {
                      setTermsAccepted(e.target.checked);
                      setErrorMessage(null);
                      setInvalidField(null);
                    }}
                    className="w-4 h-4 rounded accent-[var(--accent-text)] cursor-pointer"
                  />
                </label>
                <div className="grid min-w-0 pt-2.5 text-[var(--text-secondary)]">
                  {/* Najdłuższa deklaracja wyznacza wysokość wiersza przy danej szerokości. */}
                  <div className="invisible col-start-1 row-start-1" aria-hidden="true">
                    {TERMS_PREFIX.parent_guardian}
                    <span className="font-semibold">Regulamin listy startowej</span>{' '}
                    i&nbsp;<span className="font-semibold">Politykę prywatności</span>
                    {TERMS_SUFFIX.parent_guardian}
                  </div>
                  <div className="col-start-1 row-start-1">
                    <label htmlFor={`${formId}-terms`} className="cursor-pointer">
                      {TERMS_PREFIX[role]}
                    </label>
                    <Link
                      href="/prywatnosc#regulamin"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[var(--accent-text)] underline underline-offset-4"
                    >
                      Regulamin listy startowej
                    </Link>{' '}
                    i&nbsp;
                    <Link
                      href="/prywatnosc"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[var(--accent-text)] underline underline-offset-4"
                    >
                      Politykę prywatności
                    </Link>
                    <label htmlFor={`${formId}-terms`} className="cursor-pointer">
                      {TERMS_SUFFIX[role]}
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid min-h-[2.75rem]">
                <p
                  id={guardianEmailNoteId}
                  className={`col-start-1 row-start-1 pl-[2.625rem] text-[var(--text-secondary)] ${isUnder16 ? '' : 'invisible'}`}
                >
                  Na&nbsp;ten e-mail wyślemy link do&nbsp;potwierdzenia zapisu i&nbsp;zgody na&nbsp;kod{' '}
                  <strong className="font-semibold text-[var(--text-primary)]">-50% na&nbsp;Pass E8 Pro</strong>.
                </p>
                <p
                  aria-hidden={isUnder16 || undefined}
                  className={`col-start-1 row-start-1 pl-[2.625rem] text-[var(--text-secondary)] ${isUnder16 ? 'invisible' : ''}`}
                >
                  Po&nbsp;zapisie otrzymasz indywidualny kod rezerwacyjny (J8-XXXX-XXXX){' '}
                  <strong className="font-semibold text-[var(--text-primary)]">-50% na&nbsp;Pass E8 Pro</strong>.
                </p>
              </div>
            </div>

            <TactileButton
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={submitting}
            >
              <span className="grid">
                <span aria-hidden="true" className="invisible col-start-1 row-start-1">
                  {DEFAULT_SUBMIT_LABEL}
                </span>
                <span className="col-start-1 row-start-1 self-center">{submitLabel}</span>
              </span>
              <ArrowRight className={`size-4 shrink-0 ${submitting ? 'invisible' : ''}`} aria-hidden="true" />
            </TactileButton>

            <div className="min-h-[calc(5lh+1.375rem)] text-xs leading-relaxed sm:min-h-[calc(4lh+1.375rem)]">
              {errorMessage && (
                <div
                  id={errorAlertId}
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[var(--danger)] bg-[var(--danger)]/12 px-3.5 py-2.5 font-semibold text-[var(--text-primary)]"
                >
                  <AlertCircle className="w-4 h-4 text-[var(--danger-text)] shrink-0" aria-hidden="true" />
                  <span className="min-w-0 wrap-anywhere">{errorMessage}</span>
                </div>
              )}
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
