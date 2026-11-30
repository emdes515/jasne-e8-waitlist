'use client';

import React, { useId, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  History,
  Lightbulb,
  MessageSquareText,
  PencilLine,
} from 'lucide-react';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { TactileButton } from '../ui/TactileButton';

const WaitlistSessionPreview = dynamic(
  () => import('./WaitlistSessionPreview').then((mod) => mod.WaitlistSessionPreview),
  {
    ssr: false,
    loading: () => (
      <div
        className="min-h-[var(--session-preview-height)] rounded-2xl border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 sm:p-5"
        aria-hidden="true"
      >
        <div className="mb-4 h-5 w-40 rounded bg-[var(--bg-elevated)]" />
        <div className="h-20 rounded-xl bg-[var(--accent-primary)]/10 sm:h-16" />
        <div className="my-3 h-56 rounded-xl bg-[var(--bg-elevated)]" />
        <div className="h-36 rounded-xl bg-[var(--info)]/8" />
      </div>
    ),
  },
);

const BENEFITS = [
  {
    icon: Lightbulb,
    title: 'Najpierw zasada i\u00A0typowa pułapka',
    detail:
      'Przed każdym zadaniem dostajesz krótką ściągę z\u00A0regułą CKE i\u00A0miejscem, w\u00A0którym ósmoklasiści najczęściej tracą punkty.',
  },
  {
    icon: PencilLine,
    title: 'Liczysz w\u00A0notatniku krok po\u00A0kroku',
    detail:
      'Wpisujesz obliczenia na\u00A0klawiaturze matematycznej albo argumentację w\u00A0zadaniu otwartym, tak jak na\u00A0egzaminie.',
  },
  {
    icon: MessageSquareText,
    title: 'Lumi wskazuje konkretny błąd',
    detail:
      'AI\u00A0Tutor sprawdza Twój tok rozumowania i\u00A0podpowiada dokładnie przy tym kroku, w\u00A0którym potrzebujesz wsparcia.',
  },
  {
    icon: History,
    title: 'Powtórki w\u00A010\u00A0minut dziennie',
    detail:
      'Każda pomyłka trafia do\u00A0Banku błędów i\u00A0wraca w\u00A0krótkich powtórkach, aż opanujesz dany typ zadań.',
  },
] as const;

const FREE_PLAN_ITEMS = [
  'Lekcje i\u00A0zadania startowe z\u00A0matematyki, polskiego i\u00A0angielskiego',
  'Bank błędów i\u00A0odrabianie serc w\u00A0Misji ratunkowej',
  'Nauka bez reklam i\u00A0bez podawania karty płatniczej',
] as const;

const PASS_E8_PRO_ITEMS = [
  'Wszystko z\u00A0darmowego konta ucznia',
  'Matematyka, polski i\u00A0angielski bez limitu serc od\u00A0premiery',
  'AI\u00A0Tutor sprawdzający krok po\u00A0kroku własne obliczenia i\u00A0argumentację',
  'Pełne arkusze próbne E8 z\u00A0zegarem oraz nagrania audio z\u00A0angielskiego',
] as const;

const FAQ_ITEMS = [
  {
    q: 'Czy zapis na\u00A0listę startową coś kosztuje albo włącza subskrypcję?',
    a: 'Zapis jest całkowicie bezpłatny i\u00A0nie wymaga karty. Po\u00A0potwierdzeniu maila od\u00A0razu otrzymujesz indywidualny kod (J8-XXXX-XXXX) na\u00A0-50% na\u00A0pierwsze 2\u00A0miesiące Pass\u00A0E8\u00A0Pro po\u00A0premierze.',
  },
  {
    q: 'Co dokładnie będzie dostępne w\u00A0dniu premiery?',
    a: 'Od\u00A0pierwszego dnia ruszamy z\u00A0trzema przedmiotami E8: matematyką, językiem polskim i\u00A0językiem angielskim. Od\u00A0razu skorzystasz też z\u00A0AI\u00A0Tutora Lumi, pełnych arkuszy próbnych z\u00A0zegarem i\u00A0nagrań audio.',
  },
  {
    q: 'Dlaczego uczeń poniżej 16\u00A0lat potrzebuje zgody rodzica?',
    a: 'Zgodnie z\u00A0art.\u00A08 RODO w\u00A0Polsce samodzielny zapis jest możliwy od\u00A016.\u00A0roku życia. Młodsi uczniowie wpisują e-mail rodzica lub opiekuna, który zatwierdza udział i\u00A0kod zniżkowy jednym kliknięciem.',
  },
  {
    q: 'Czy będzie można uczyć się też na\u00A0darmowym koncie?',
    a: 'Tak. Darmowe konto zostaje z\u00A0Tobą na\u00A0stałe i\u00A0zawiera lekcje startowe, Bank błędów oraz Misję ratunkową. Pass\u00A0E8\u00A0Pro odblokowuje naukę bez limitu serc, pełną pulę zadań i\u00A0arkusze próbne.',
  },
] as const;

export function WaitlistBenefitsBento() {
  const faqId = useId();
  const prefersReduced = useHydrationSafeReducedMotion();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const scrollToForm = () => {
    const target = document.getElementById('rezerwacja');
    target?.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  return (
    <div className="py-12 sm:py-16 space-y-16 sm:space-y-20">
      {/* Sekcja 1: Co daje Pass E8 Pro + porównanie konta darmowego z Pass E8 Pro */}
      <section
        id="co-daje-pass-e8-pro"
        aria-labelledby="pass-e8-pro-benefits-title"
        className="scroll-mt-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2
              id="pass-e8-pro-benefits-title"
              className="text-2xl sm:text-3xl font-extrabold font-display tracking-[-0.025em] text-[var(--text-primary)]"
            >
              Zobacz, jak wygląda zadanie w&nbsp;Jasne.
            </h2>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]">
              Kliknij gotową próbę albo wpisz obliczenia na&nbsp;klawiaturze matematycznej i&nbsp;sprawdź,
              jak Lumi reaguje na&nbsp;Twój tok rozwiązania.
            </p>
          </div>

          {/* 4 konkretne korzyści + interaktywny podgląd 10-minutowej sesji */}
          <div className="mt-8 pt-8 border-t border-[var(--border-subtle)] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <dl className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              {BENEFITS.map(({ icon: Icon, title, detail }) => (
                <div key={title} className="flex items-start gap-3.5">
                  <Icon
                    className="w-5 h-5 mt-0.5 shrink-0 text-[var(--accent-text)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <dt className="text-base font-extrabold font-display text-[var(--text-primary)]">
                      {title}
                    </dt>
                    <dd className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {detail}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>

            <div
              id="podglad-sesji"
              className="order-first min-w-0 scroll-mt-20 [--session-preview-height:42.75rem] min-[360px]:[--session-preview-height:40rem] min-[380px]:[--session-preview-height:38.5rem] sm:[--session-preview-height:36rem] lg:order-none lg:col-span-7"
            >
              <WaitlistSessionPreview />
            </div>
          </div>

          {/* Porównanie planów: Darmowe konto vs Pass E8 Pro */}
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            <article className="flex flex-col justify-between rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-7">
              <div>
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
                  <div>
                    <h3 className="text-lg font-extrabold font-display text-[var(--text-primary)]">
                      Darmowe konto
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Na&nbsp;start i&nbsp;codzienne powtórki
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-extrabold font-display tabular-nums text-[var(--text-primary)]">
                      0&nbsp;zł
                    </span>
                    <span className="block text-[11px] font-medium text-[var(--text-secondary)]">
                      na&nbsp;zawsze
                    </span>
                  </div>
                </div>

                <ul className="mt-5 space-y-3 text-sm text-[var(--text-secondary)]">
                  {FREE_PLAN_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 mt-0.5 shrink-0 text-[var(--success-text)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-6 pt-4 border-t border-[var(--border-subtle)]/70 text-xs text-[var(--text-secondary)]">
                Możesz zacząć za&nbsp;darmo i&nbsp;korzystać z&nbsp;niego tak długo, jak chcesz.
              </p>
            </article>

            <article className="relative flex flex-col justify-between rounded-2xl bg-gradient-to-b from-[var(--accent-primary)]/[0.09] to-[var(--bg-surface)] border-2 border-[var(--accent-text)]/80 p-6 sm:p-7">
              <div>
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--accent-text)]/25">
                  <div>
                    <div className="inline-flex items-center rounded-full bg-[var(--accent-primary)]/15 border border-[var(--accent-text)]/45 px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
                      Dla listy startowej
                    </div>
                    <h3 className="mt-2 text-xl font-extrabold font-display text-[var(--text-primary)]">
                      Pass E8 Pro
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Pełny dostęp od&nbsp;premiery
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-extrabold font-display tabular-nums text-[var(--accent-text)]">
                      -50%
                    </span>
                    <span className="block text-[11px] font-semibold text-[var(--text-primary)]">
                      na&nbsp;pierwsze 2&nbsp;mies.
                    </span>
                  </div>
                </div>

                <ul className="mt-5 space-y-3 text-sm text-[var(--text-primary)]">
                  {PASS_E8_PRO_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check
                        className="w-4 h-4 mt-0.5 shrink-0 text-[var(--accent-text)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-[var(--accent-text)]/20 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[var(--text-secondary)]">
                  Bez karty dzisiaj · kod ważny od&nbsp;premiery
                </span>
                <TactileButton variant="primary" size="sm" onClick={scrollToForm}>
                  <span>Zarezerwuj -50%</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </TactileButton>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Sekcja 2: Krótkie FAQ (4 pytania) */}
      <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2
            id="faq-title"
            className="text-2xl sm:text-3xl font-extrabold font-display tracking-[-0.025em] text-[var(--text-primary)]"
          >
            Najczęstsze pytania
          </h2>

          <div className="mt-6 divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `${faqId}-panel-${idx}`;
              const triggerId = `${faqId}-trigger-${idx}`;

              return (
                <div key={item.q}>
                  <h3>
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full min-h-[56px] py-4 flex items-center justify-between gap-4 text-left font-display text-sm sm:text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-colors cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[var(--accent-text)]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </h3>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={triggerId}
                        initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 pr-6 text-sm leading-relaxed text-[var(--text-secondary)] max-w-[65ch]">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
