'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MotionConfig, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { JasneLogo } from '../brand/JasneLogo';
import { LumiMascot } from '../mascot/LumiMascot';
import { BulbInlineLoader } from '../ui/BulbLoadingScreen';
import { TactileButton } from '../ui/TactileButton';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { useWaitlistTheme } from './useWaitlistTheme';
import { writeStoredWaitlistSubmission } from './waitlistStorage';

interface PreviewState {
  state: 'pending_guardian' | 'confirmed' | 'expired';
  maskedEmail: string;
  promoReserved: boolean;
  promoCode?: string;
}

const DEFAULT_CONFIRM_LABEL = 'Potwierdzam zapis i\u00A0rezerwuję -50%';

export function GuardianConfirmShell({ children }: { children: React.ReactNode }) {
  const prefersReduced = useHydrationSafeReducedMotion();
  useWaitlistTheme();

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[var(--accent-primary)]/25 selection:text-[var(--text-primary)] px-4 py-6 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-xl space-y-6">
          <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link
              href="/"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Lista startowa</span>
            </Link>
            <span className="text-[var(--border-subtle)]" aria-hidden="true">/</span>
            <JasneLogo size="sm" animated="none" showSubtitle />
          </header>

          <motion.main
            layout={prefersReduced ? false : 'size'}
            transition={{ layout: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } }}
            className="min-h-64 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8"
          >
            {children}
          </motion.main>
        </div>
      </div>
    </MotionConfig>
  );
}

export function GuardianConfirmPending() {
  return (
    <div className="grid min-h-48 place-items-center">
      <BulbInlineLoader message="Sprawdzam link potwierdzający…" size={36} />
    </div>
  );
}

export function GuardianConfirmView() {
  const formId = useId();
  const searchParams = useSearchParams();
  const [token] = useState(() => searchParams.get('token')?.trim() ?? '');
  const prefersReduced = useHydrationSafeReducedMotion();

  const [fetchResult, setFetchResult] = useState<{
    token: string;
    preview: PreviewState | null;
    error: string | null;
  } | null>(null);

  const [rodoConsentAccepted, setRodoConsentAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const rodoCheckboxRef = useRef<HTMLInputElement>(null);
  const confirmedHeadingRef = useRef<HTMLHeadingElement>(null);
  const errorAlertId = `${formId}-submit-error`;

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('token=')) {
      window.history.replaceState(null, '', '/waitlist/potwierdz');
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (!token) return;

    const loadPreview = async () => {
      try {
        const res = await fetch(`/api/waitlist/confirm?token=${encodeURIComponent(token)}`, {
          cache: 'no-store',
        });
        const json = (await res.json().catch(() => null)) as
          | (PreviewState & { ok?: boolean; error?: string })
          | null;

        if (!active) return;

        if (!res.ok || !json?.ok) {
          setFetchResult({
            token,
            preview: null,
            error: json?.error ?? 'Ten link potwierdzający jest nieprawidłowy lub nie istnieje.',
          });
          return;
        }

        setFetchResult({
          token,
          preview: {
            state: json.state,
            maskedEmail: json.maskedEmail,
            promoReserved: Boolean(json.promoReserved),
            promoCode: json.promoCode,
          },
          error: null,
        });
        if (json.state === 'confirmed') {
          writeStoredWaitlistSubmission({
            status: 'confirmed',
            promoReserved: Boolean(json.promoReserved),
            promoCode: json.promoCode,
            guardianConfirmed: true,
          });
        }
      } catch {
        if (active) {
          setFetchResult({
            token,
            preview: null,
            error: 'Nie udało się połączyć z\u00A0serwerem. Odśwież stronę za\u00A0chwilę.',
          });
        }
      }
    };

    void loadPreview();
    return () => {
      active = false;
    };
  }, [token]);

  const loading = Boolean(token) && fetchResult?.token !== token;
  const loadError = !token
    ? 'Brak tokenu potwierdzenia w\u00A0adresie strony. Poproś ucznia o\u00A0ponowne wygenerowanie linku.'
    : fetchResult?.token === token
      ? fetchResult.error
      : null;
  const preview = fetchResult?.token === token ? fetchResult.preview : null;
  const confirmLabel = submitting ? 'Zapisuję potwierdzenie…' : DEFAULT_CONFIRM_LABEL;

  useEffect(() => {
    if (preview?.state === 'confirmed') {
      confirmedHeadingRef.current?.focus();
    }
  }, [preview?.state]);

  const handleConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!rodoConsentAccepted) {
      setSubmitError(
        'Zaznacz zgodę opiekuna, Regulamin i\u00A0zgodę na\u00A0wiadomość z\u00A0kodem -50%, aby potwierdzić zapis.',
      );
      rodoCheckboxRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/waitlist/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          guardianAuthorityConfirmed: true,
          waitlistNoticeAccepted: true,
          promoEmailAccepted: true,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; promoReserved?: boolean; promoCode?: string; maskedEmail?: string }
        | null;

      if (!res.ok || !json?.ok) {
        setSubmitError(json?.error ?? 'Nie udało się zapisać potwierdzenia. Spróbuj ponownie.');
        return;
      }

      writeStoredWaitlistSubmission({
        status: 'confirmed',
        promoReserved: Boolean(json.promoReserved),
        promoCode: json.promoCode,
        guardianConfirmed: true,
      });

      setFetchResult((prev) =>
        prev?.preview
          ? {
              token,
              error: null,
              preview: {
                ...prev.preview,
                state: 'confirmed',
                promoReserved: Boolean(json.promoReserved),
                promoCode: json.promoCode,
                maskedEmail: json.maskedEmail ?? prev.preview.maskedEmail,
              },
            }
          : prev,
      );
    } catch {
      setSubmitError('Brak połączenia z\u00A0serwerem. Spróbuj ponownie za\u00A0chwilę.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GuardianConfirmShell>
      {loading ? (
        <GuardianConfirmPending />
      ) : loadError || !preview ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3.5">
            <span className="w-10 h-10 rounded-xl bg-[var(--danger)]/15 grid place-items-center shrink-0 text-[var(--danger-text)]">
              <AlertCircle className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold font-display">
                Nie można otworzyć potwierdzenia
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {loadError ?? 'Link potwierdzający jest nieprawidłowy.'}
              </p>
            </div>
          </div>

          <Link
            href="/#rezerwacja"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[var(--accent-primary)] text-[var(--on-accent)] border-2 border-[var(--accent-primary-edge)] shadow-[0_4px_0_0_var(--accent-primary-edge)] px-5 py-2.5 font-display text-sm font-extrabold transition-[filter,transform] hover:brightness-105 active:translate-y-0.5 motion-reduce:transition-none"
          >
            <span>Wróć do&nbsp;listy startowej</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      ) : preview.state === 'expired' ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3.5">
            <span className="w-10 h-10 rounded-xl bg-[var(--accent-primary)]/15 grid place-items-center shrink-0 text-[var(--accent-text)]">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold font-display">
                Link potwierdzający wygasł
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Link dla adresu{' '}
                <strong className="font-mono text-[var(--text-primary)]">
                  {preview.maskedEmail}
                </strong>{' '}
                wygasł po&nbsp;7&nbsp;dniach. Zgłoszenie można ponowić w&nbsp;formularzu
                głównym.
              </p>
            </div>
          </div>

          <Link
            href="/#rezerwacja"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[var(--accent-primary)] text-[var(--on-accent)] border-2 border-[var(--accent-primary-edge)] shadow-[0_4px_0_0_var(--accent-primary-edge)] px-5 py-2.5 font-display text-sm font-extrabold transition-[filter,transform] hover:brightness-105 active:translate-y-0.5 motion-reduce:transition-none"
          >
            <span>Przejdź do&nbsp;listy startowej</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      ) : preview.state === 'confirmed' ? (
        <motion.div
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          aria-live="polite"
          className="space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <LumiMascot mood="celebrate" size="sm" />
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--success-text)]">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Potwierdzone przez opiekuna</span>
              </div>
              <h1
                ref={confirmedHeadingRef}
                tabIndex={-1}
                className="mt-1.5 text-2xl font-extrabold font-display tracking-tight outline-none"
              >
                {preview.promoReserved
                  ? 'Zapis i\u00A0rabat -50% Pass E8 Pro są aktywne'
                  : 'Zapis na\u00A0listę startową jest aktywny'}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                Dla adresu{' '}
                <strong className="font-mono text-[var(--text-primary)]">
                  {preview.maskedEmail}
                </strong>{' '}
                zapisaliśmy udział w&nbsp;liście startowej JASNE E8
                {preview.promoReserved
                  ? ' oraz kod -50% na\u00A0pierwsze 2\u00A0miesiące Pass E8 Pro. Wyślemy Ci kolejnego maila, kiedy aplikacja będzie gotowa — wtedy użyjesz swojego kodu.'
                  : '. Wyślemy Ci kolejnego maila, kiedy aplikacja będzie gotowa.'}
              </p>
              {preview.promoCode && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-control)] px-3 py-1.5 text-xs">
                  <span className="text-[var(--text-secondary)] font-semibold">Twój kod:</span>
                  <strong className="font-mono font-extrabold tracking-wider text-[var(--accent-text)]">
                    {preview.promoCode}
                  </strong>
                </div>
              )}
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[var(--accent-primary)] text-[var(--on-accent)] border-2 border-[var(--accent-primary-edge)] shadow-[0_4px_0_0_var(--accent-primary-edge)] px-5 py-2.5 font-display text-sm font-extrabold transition-[filter,transform] hover:brightness-105 active:translate-y-0.5 motion-reduce:transition-none"
          >
            <span>Wróć na&nbsp;stronę główną</span>
          </Link>
        </motion.div>
      ) : (
        <form onSubmit={handleConfirmSubmit} noValidate className="space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-[-0.025em]">
                Potwierdź zapis ucznia na&nbsp;listę startową
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Uczeń poniżej 16&nbsp;lat wskazał adres{' '}
                <strong className="font-mono text-[var(--text-primary)]">
                  {preview.maskedEmail}
                </strong>{' '}
                do&nbsp;potwierdzenia zapisu na&nbsp;listę startową JASNE E8 (art.&nbsp;8 RODO).
              </p>
            </div>
            <LumiMascot mood="supportive" size="xs" className="hidden sm:inline-flex" />
          </div>

          {/* Jedno kliknięcie: zgoda opiekuna (art. 8 RODO), Regulamin oraz zgoda na kod -50% Pass E8 Pro (art. 398 PKE) */}
          <div className="space-y-2.5 pt-4 border-t border-[var(--border-subtle)] text-xs leading-relaxed">
            <div className="flex items-start gap-2">
              <label
                htmlFor={`${formId}-rodo`}
                className="min-h-[44px] min-w-[44px] -ml-2.5 inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <input
                  ref={rodoCheckboxRef}
                  id={`${formId}-rodo`}
                  type="checkbox"
                  checked={rodoConsentAccepted}
                  aria-invalid={submitError ? true : undefined}
                  aria-describedby={submitError ? errorAlertId : undefined}
                  onChange={(e) => {
                    setRodoConsentAccepted(e.target.checked);
                    setSubmitError(null);
                  }}
                  className="w-4 h-4 rounded accent-[var(--accent-text)] cursor-pointer"
                />
              </label>
              <div className="pt-2.5 text-[var(--text-primary)]">
                <label htmlFor={`${formId}-rodo`} className="cursor-pointer">
                  Potwierdzam, że jestem rodzicem lub opiekunem prawnym ucznia poniżej
                  16&nbsp;lat, akceptuję{' '}
                </label>
                <Link
                  href="/prywatnosc#regulamin"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--accent-text)] underline underline-offset-4"
                >
                  Regulamin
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
                <label htmlFor={`${formId}-rodo`} className="cursor-pointer">
                  {' '}(art.&nbsp;8 RODO) oraz wyrażam zgodę (art.&nbsp;398 PKE) na&nbsp;otrzymanie
                  informacji o&nbsp;premierze JASNE E8 i&nbsp;kodu{' '}
                  <strong className="text-[var(--accent-text)]">
                    -50% na&nbsp;pierwsze 2&nbsp;miesiące Pass E8 Pro
                  </strong>{' '}
                  (zgodę można wycofać w&nbsp;każdej chwili).
                </label>
              </div>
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
                {DEFAULT_CONFIRM_LABEL}
              </span>
              <span className="col-start-1 row-start-1 self-center">{confirmLabel}</span>
            </span>
            <ArrowRight className={`size-4 shrink-0 ${submitting ? 'invisible' : ''}`} aria-hidden="true" />
          </TactileButton>

          <div className="min-h-[calc(4lh+1.375rem)] text-xs leading-relaxed sm:min-h-[calc(3lh+1.375rem)]">
            {submitError && (
              <div
                id={errorAlertId}
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-[var(--danger)] bg-[var(--danger)]/12 px-3.5 py-2.5 font-semibold text-[var(--text-primary)]"
              >
                <AlertCircle className="w-4 h-4 text-[var(--danger-text)] shrink-0" aria-hidden="true" />
                <span className="min-w-0 wrap-anywhere">{submitError}</span>
              </div>
            )}
          </div>
        </form>
      )}
    </GuardianConfirmShell>
  );
}
