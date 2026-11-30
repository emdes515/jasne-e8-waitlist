'use client';

import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { JasneBulbMark, JasneLogo } from '../brand/JasneLogo';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';

export type SplashVariant = 'boot' | 'lesson' | 'exam' | 'sync';

export interface AppSplashLoaderProps {
  variant?: SplashVariant;
  title?: string;
  subtitle?: string;
  progress?: number;
  previewBadge?: string;
  allowSkip?: boolean;
  onSkip?: () => void;
  fullscreen?: boolean;
  className?: string;
}

const EASE_OUT_CUBIC = [0.22, 1, 0.36, 1] as const;

const STATUS_MESSAGES: Record<SplashVariant, string> = {
  boot: 'Wczytuję postęp nauki…',
  lesson: 'Otwieram teorię i zadania…',
  exam: 'Przygotowuję miniarkusz E8…',
  sync: 'Synchronizuję materiały…',
};

/**
 * Znak Jasne. jest widoczny od pierwszej klatki. Animacja poświaty nie opóźnia treści.
 */
export function AppSplashLoader({
  variant = 'boot',
  title,
  subtitle,
  progress,
  previewBadge,
  allowSkip = false,
  onSkip,
  fullscreen = true,
  className = '',
}: AppSplashLoaderProps) {
  useEffect(() => {
    if (!allowSkip || !onSkip) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [allowSkip, onSkip]);

  const activeMessage = subtitle ?? STATUS_MESSAGES[variant];
  const progressRatio =
    typeof progress === 'number'
      ? Math.max(0.04, Math.min(1, progress / 100))
      : null;

  return (
    <div
      onClick={allowSkip && onSkip ? onSkip : undefined}
      className={`relative overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col items-center justify-center px-6 py-8 select-none ${
        fullscreen
          ? 'min-h-dvh w-full'
          : 'min-h-[380px] w-full rounded-3xl border border-[var(--border-subtle)]'
      } ${allowSkip && onSkip ? 'cursor-pointer' : ''} ${className}`}
    >
      <div className="relative flex w-full max-w-sm flex-col items-center text-center">
        {previewBadge && (
          <span className="mb-3 px-3 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-secondary)]">
            {previewBadge}
          </span>
        )}
        <div className="relative isolate mb-5 inline-flex">
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0.4, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.38, ease: EASE_OUT_CUBIC }}
            className="pointer-events-none absolute left-8 top-7 -z-10 size-36 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--accent-primary)_16%,transparent),transparent_70%)] motion-reduce:hidden"
          />
          <JasneLogo size="lg" animated="none" showSubtitle />
        </div>

        <div role="status" className="space-y-1.5">
          {title && (
            <h2 className="text-xl sm:text-2xl font-extrabold font-display tracking-tight text-[var(--text-primary)] text-balance">
              {title}
            </h2>
          )}

          <p className="text-xs sm:text-sm font-medium text-[var(--text-secondary)]">
            {activeMessage}
          </p>
        </div>

        {/* Włosowaty pasek wolframowy (wyłącznie transform: scaleX / translateX na GPU) */}
        <div
          aria-hidden="true"
          className="mt-5 w-32 sm:w-36 h-[3px] rounded-full bg-[var(--border-subtle)]/75 overflow-hidden relative"
        >
          {progressRatio !== null ? (
            <div
              className="h-full w-full rounded-full bg-[var(--accent-primary)] transition-transform duration-150 ease-out motion-reduce:transition-none"
              style={{
                transform: `scaleX(${progressRatio})`,
                transformOrigin: 'left center',
              }}
            />
          ) : (
            <div className="bulb-filament-sweep absolute inset-y-0 left-0 w-1/2 rounded-full bg-[var(--accent-primary)]" />
          )}
        </div>

        {/* Dyskretna opcja pominięcia */}
        {allowSkip && onSkip && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            className="mt-4 min-h-[44px] cursor-pointer rounded-xl px-4 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]"
          >
            Pomiń animację
          </button>
        )}
      </div>
    </div>
  );
}

export interface SessionTransitionLoaderProps {
  mode: 'lesson' | 'exam';
  title: string;
  subtitle?: string;
  durationMs?: number;
  onDone: () => void;
}

/**
 * Krótki, przerywalny ekran przejścia przy otwieraniu lekcji lub miniarkusza E8.
 */
export function SessionTransitionLoader({
  mode,
  title,
  subtitle,
  durationMs = 480,
  onDone,
}: SessionTransitionLoaderProps) {
  const prefersReduced = useHydrationSafeReducedMotion();
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const autostartParam =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';

    if (prefersReduced || autostartParam || durationMs <= 0) {
      if (!doneRef.current) {
        doneRef.current = true;
        onDoneRef.current();
      }
      return;
    }

    const timerId = window.setTimeout(() => {
      if (!doneRef.current) {
        doneRef.current = true;
        onDoneRef.current();
      }
    }, durationMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [durationMs, prefersReduced]);

  const handleSkip = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDoneRef.current();
  };

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: prefersReduced ? 0 : 0.16, ease: EASE_OUT_CUBIC }}
      className="fixed inset-0 z-50"
    >
      <AppSplashLoader
        variant={mode}
        title={title}
        subtitle={
          subtitle ??
          (mode === 'lesson'
            ? 'Otwieram teorię i zadania…'
            : '5 zadań · 15 minut · bez utraty serc')
        }
        allowSkip
        onSkip={handleSkip}
        fullscreen
      />
    </motion.div>
  );
}

export interface BulbContentSkeletonProps {
  label?: string;
  progressPercent?: number;
  className?: string;
}

/**
 * Czysty szkielet 1:1 odpowiadający układowi kart lekcji i działów bez zagnieżdżonych pudełek.
 */
export function BulbContentSkeleton({
  label = 'Ładuję materiały działu…',
  progressPercent,
  className = '',
}: BulbContentSkeletonProps) {
  const ratio =
    typeof progressPercent === 'number'
      ? Math.max(0.04, Math.min(1, progressPercent / 100))
      : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`study-panel p-5 sm:p-6 space-y-5 ${className}`}
    >
      {/* Nagłówek statusu zintegrowany bezpośrednio z kartą */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <JasneBulbMark size={24} animated="none" />
          <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">
            {label}
          </p>
        </div>
        {ratio !== null && typeof progressPercent === 'number' && (
          <div className="flex items-center gap-2 shrink-0">
            <div
              aria-hidden="true"
              className="w-16 h-[3px] rounded-full bg-[var(--border-subtle)] overflow-hidden"
            >
              <div
                className="h-full w-full rounded-full bg-[var(--accent-primary)] transition-transform duration-150 ease-out motion-reduce:transition-none"
                style={{
                  transform: `scaleX(${ratio})`,
                  transformOrigin: 'left center',
                }}
              />
            </div>
            <span className="text-[11px] font-bold tabular-nums text-[var(--text-secondary)]">
              {Math.round(progressPercent)}%
            </span>
          </div>
        )}
      </div>

      {/* Strukturalny szkielet treści */}
      <div aria-hidden="true" className="space-y-3.5 opacity-60">
        <div className="space-y-2">
          <div className="h-3.5 w-full rounded-md bg-[var(--bg-elevated)]" />
          <div className="h-3.5 w-4/5 rounded-md bg-[var(--bg-elevated)]" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="h-20 rounded-2xl bg-[var(--bg-elevated)]" />
          <div className="h-20 rounded-2xl bg-[var(--bg-elevated)]" />
        </div>
      </div>
    </div>
  );
}

/**
 * Lekki wskaźnik ładowania inline z sygnetem żarówki.
 */
export function BulbInlineLoader({
  message = 'Wczytuję…',
  size = 24,
  className = '',
}: {
  message?: string;
  size?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] ${className}`}
    >
      <JasneBulbMark size={size} animated="none" className="motion-safe:animate-pulse" />
      <span className="text-xs sm:text-sm font-semibold text-[var(--text-secondary)]">
        {message}
      </span>
    </div>
  );
}
