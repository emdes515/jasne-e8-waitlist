import type { Metadata } from 'next';
import Link from 'next/link';
import { MotionConfig } from 'motion/react';
import { ArrowDown, ArrowRight, BookOpen, Check, Headphones, Heart, Lightbulb, ShieldCheck, Target } from 'lucide-react';
import { LumiMascot } from '../../src/components/mascot/LumiMascot';
import { FreeAccountAction, WaitlistPageFooter, WaitlistPageHeader, WaitlistThemeSync } from './FreeAccountAction';
import { ShareGuardianInfoButton } from './ShareGuardianInfoButton';
import styles from './pro.module.css';

const proTitle = 'Plany nauki i Pass E8 Pro | Jasne. E8';
const proDescription =
  'Porównaj darmowe konto ucznia i Pass E8 Pro: matematyka, polski, angielski, arkusze E8, nagrania audio i pomoc AI Tutora Lumi krok po kroku.';

export const metadata: Metadata = {
  title: proTitle,
  description: proDescription,
  alternates: { canonical: '/pro' },
  openGraph: {
    title: proTitle,
    description: proDescription,
    url: 'https://www.e8jasne.pl/pro',
    siteName: 'Jasne.',
    locale: 'pl_PL',
    type: 'website',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'Jasne. E8 — Przygotuj się do E8 bez stresu',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: proTitle,
    description: proDescription,
    images: ['/twitter-image'],
  },
};

const freeFeatures = [
  'Lekcje i zadania z matematyki, języka polskiego i języka angielskiego',
  'Zapisane zadania i powtórki z Banku błędów',
  'Odzyskiwanie serc w Misji ratunkowej',
  'Start bez podawania karty płatniczej',
];

const proFeatures = [
  { icon: Heart, title: 'Nielimitowane próby w sesji', detail: 'Rozwiązywanie zadań bez limitu serc.' },
  { icon: Lightbulb, title: 'AI Tutor krok po kroku', detail: 'Wskazówki i omówienie toku rozwiązania przy trudniejszych zadaniach.' },
  { icon: Headphones, title: 'Pełne arkusze E8 i nagrania audio', detail: 'Całe zestawy egzaminacyjne, w tym zadania ze słuchu z języka angielskiego.' },
  { icon: Target, title: 'Powtórki dopasowane do błędów', detail: 'Zestawy zadań z tematów, które wymagają utrwalenia przed egzaminem.' },
];

export default function ProPage() {
  return (
    <MotionConfig reducedMotion="user">
      <WaitlistThemeSync />
      <div className={styles.page}>
        <a href="#main-content" className={styles.skipLink}>Przejdź do treści</a>
        <WaitlistPageHeader page="pro" />
        <main id="main-content" className={styles.content} tabIndex={-1}>
          <section className={styles.hero} aria-labelledby="pro-title">
            <div className={styles.heroCopy}>
              <h1 id="pro-title">Przygotuj się do <em>egzaminu ósmoklasisty</em></h1>
              <p>
                Od premiery możesz ćwiczyć matematykę, język polski i język angielski. Pass E8 Pro obejmuje też
                pełne arkusze, nagrania audio i pomoc AI Tutora krok po kroku.
              </p>
              <a href="#plany" className={styles.jump}>Porównaj plany <ArrowDown size={17} aria-hidden="true" /></a>
            </div>
            <div className={styles.art} aria-hidden="true">
              <div className={styles.mascot}><LumiMascot mood="happy" size="xl" /></div>
            </div>
          </section>

          <section id="plany" aria-labelledby="plans-title">
            <h2 id="plans-title" className={styles.sectionTitle}>Dwa plany nauki od premiery</h2>
            <div className={styles.plans}>
              <article className={styles.card}>
                <div className={styles.cardTop}>
                  <span className={styles.icon}><BookOpen size={22} aria-hidden="true" /></span>
                </div>
                <h3>Bezpłatne konto ucznia</h3>
                <p className={styles.cardSubtitle}>Lekcje, zadania i powtórki</p>
                <ul className={styles.features}>
                  {freeFeatures.map((feature) => (
                    <li key={feature}><Check size={19} aria-hidden="true" /><span>{feature}</span></li>
                  ))}
                </ul>
                <FreeAccountAction />
              </article>
              <article className={`${styles.card} ${styles.proCard}`}>
                <div className={styles.cardTop}>
                  <span className={styles.icon}><Target size={22} aria-hidden="true" /></span>
                  <span className={styles.status}>50% zniżki z listy startowej</span>
                </div>
                <h3>Pass E8 Pro</h3>
                <p className={styles.cardSubtitle}>Wszystko z bezpłatnego konta oraz dodatkowe funkcje</p>
                <ul className={styles.features}>
                  {proFeatures.map(({ icon: Icon, title, detail }) => (
                    <li key={title}>
                      <Icon size={19} aria-hidden="true" />
                      <div><strong>{title}</strong><p>{detail}</p></div>
                    </li>
                  ))}
                </ul>
                <p className={styles.note}>
                  Po potwierdzonym zapisie otrzymasz indywidualny kod (J8-XXXX-XXXX). Od premiery daje 50%
                  zniżki na pierwsze 2 miesiące.
                </p>
                <Link href="/#rezerwacja" className={`${styles.jump} mt-3`}>
                  Zarezerwuj -50% na liście startowej <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link href="/prywatnosc#regulamin" className={styles.textLink}>Regulamin listy startowej</Link>
              </article>
            </div>
          </section>

          <section id="opiekunowie" aria-labelledby="guardians-title" className="mt-8">
            <article className={styles.card}>
              <h2 id="guardians-title" className="text-lg font-extrabold font-display">
                Informacje dla opiekunów
              </h2>
              <p className={styles.cardSubtitle}>
                Od premiery pierwszą lekcję będzie można wypróbować bez konta. Postępy zostaną na urządzeniu.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Zapis ucznia poniżej 16 lat potwierdza rodzic lub opiekun prawny. Do zakupu Pass E8 Pro po premierze
                trzeba mieć ukończone 18 lat. Dla młodszego ucznia zakupu dokonuje rodzic lub opiekun prawny.
              </p>
              <div className="flex flex-wrap items-start gap-3 pt-3">
                <ShareGuardianInfoButton />
                <Link
                  href="/prywatnosc#wiek"
                  className={styles.secondaryAction}
                >
                  <ShieldCheck size={17} aria-hidden="true" />
                  Zasady wieku i zgody
                </Link>
              </div>
            </article>
          </section>
        </main>
        <WaitlistPageFooter />
      </div>
    </MotionConfig>
  );
}
