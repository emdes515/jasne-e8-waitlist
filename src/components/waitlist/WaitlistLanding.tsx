'use client';

import React from 'react';
import Link from 'next/link';
import { MotionConfig } from 'motion/react';
import { ArrowDown, Check } from 'lucide-react';
import { JasneLogo } from '../brand/JasneLogo';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { useWaitlistTheme } from './useWaitlistTheme';
import { WaitlistFormSection } from './WaitlistFormSection';
import { WaitlistBenefitsBento } from './WaitlistBenefitsBento';

const HERO_POINTS = [
  'Zadania otwarte i\u00A0zamknięte w\u00A0formacie arkusza CKE',
  'Podpowiedzi Lumi dokładnie przy kroku, w\u00A0którym utkniesz',
  'Krótkie sesje po\u00A010\u00A0minut z\u00A0matematyki, polskiego i\u00A0angielskiego',
  'Bank błędów, który wraca do\u00A0trudniejszych zadań przed egzaminem',
] as const;

export function WaitlistLanding() {
  useWaitlistTheme();
  const prefersReduced = useHydrationSafeReducedMotion();

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-svh bg-[var(--bg-canvas)] text-[var(--text-primary)] selection:bg-[var(--accent-primary)]/25 selection:text-[var(--text-primary)]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2.5 focus:text-xs focus:font-extrabold focus:text-[var(--on-accent)]"
        >
          Przejdź do&nbsp;treści
        </a>

        {/* Nawigacja */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
          <div className="mx-auto max-w-6xl px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
            <JasneLogo
              size="sm"
              animated="ignition"
              showSubtitle
              hideSubtitleOnMobile
              interactive
              ariaLabel="Jasne. E8 — wróć na górę strony"
              onClick={() => {
                window.scrollTo({
                  top: 0,
                  behavior: prefersReduced ? 'auto' : 'smooth',
                });
              }}
              className="shrink-0"
            />

            <nav aria-label="Nawigacja główna" className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <a
                href="#co-daje-pass-e8-pro"
                className="min-h-[44px] px-2 sm:px-3 inline-flex items-center whitespace-nowrap text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Pass E8 Pro
              </a>
              <a
                href="#faq"
                className="min-h-[44px] px-2 sm:px-3 inline-flex items-center whitespace-nowrap text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                FAQ
              </a>
            </nav>
          </div>
        </header>

        <main id="main-content">
          {/* Hero: 2 kolumny above-the-fold (obietnica + bezpośredni formularz) */}
          <section
            id="rezerwacja"
            aria-labelledby="hero-heading"
            className="scroll-mt-20 pt-8 pb-12 sm:pt-12 sm:pb-16 lg:py-16 border-b border-[var(--border-subtle)]"
          >
            <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-5">
                <h1
                  id="hero-heading"
                  className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold font-display tracking-[-0.025em] leading-[1.09] text-[var(--text-primary)] text-balance"
                >
                  Przygotuj się do&nbsp;E8 bez stresu.
                  <span className="relative mt-1 block w-fit pb-2 text-[var(--accent-text)]">
                    Krok po&nbsp;kroku z&nbsp;Lumi.
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 320 12"
                      preserveAspectRatio="none"
                      fill="none"
                      className="pointer-events-none absolute -bottom-0.5 left-0 h-2.5 w-full"
                    >
                      <path
                        className="waitlist-hero-underline"
                        d="M 2 9.5 Q 160 2 318 8.5"
                        pathLength={1}
                        stroke="var(--accent-primary)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </h1>

                <p className="text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] max-w-[54ch]">
                  Krótkie lekcje z&nbsp;matematyki, języka polskiego i&nbsp;angielskiego w&nbsp;stylu CKE, z&nbsp;pomocą
                  AI&nbsp;Tutora Lumi od&nbsp;dnia premiery. Dołącz do&nbsp;listy startowej za&nbsp;darmo i&nbsp;odbierz
                  kod{' '}
                  <strong className="font-bold text-[var(--text-primary)]">
                    -50% na&nbsp;pierwsze 2&nbsp;miesiące Pass&nbsp;E8&nbsp;Pro
                  </strong>.
                </p>

                <ul className="space-y-2.5 pt-1 text-sm font-medium text-[var(--text-primary)]">
                  {HERO_POINTS.map((point) => (
                    <li key={point} className="flex items-center gap-2.5">
                      <Check
                        className="w-4 h-4 shrink-0 text-[var(--success-text)]"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                <a
                  href="#podglad-sesji"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-sm font-display text-sm font-bold text-[var(--accent-text)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-text)]"
                >
                  Wypróbuj zadanie z&nbsp;Lumi
                  <ArrowDown aria-hidden="true" className="size-4 shrink-0" />
                </a>
              </div>

              <div className="lg:col-span-6">
                <WaitlistFormSection />
              </div>
            </div>
          </section>

          {/* Sekcja Co daje Pass E8 Pro + krótkie FAQ */}
          <WaitlistBenefitsBento />
        </main>

        {/* Stopka */}
        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-8 sm:py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-md">
              <JasneLogo size="sm" animated="none" showSubtitle />
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Zapis na&nbsp;listę startową e8jasne.pl nie jest umową ani subskrypcją. Indywidualny kod
                rabatowy -50% dotyczy pierwszych 2&nbsp;miesięcy Pass&nbsp;E8&nbsp;Pro po&nbsp;premierze.
              </p>
            </div>

            <nav
              aria-label="Linki w stopce"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-bold"
            >
              <Link
                href="/pro"
                className="min-h-[44px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline-offset-4 hover:underline"
              >
                Porównanie planów
              </Link>
              <Link
                href="/prywatnosc"
                className="min-h-[44px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline-offset-4 hover:underline"
              >
                Prywatność i&nbsp;RODO
              </Link>
              <a
                href="mailto:kontakt@e8jasne.pl"
                className="min-h-[44px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline-offset-4 hover:underline"
              >
                kontakt@e8jasne.pl
              </a>
            </nav>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
