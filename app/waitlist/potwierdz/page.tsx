import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import {
  GuardianConfirmPending,
  GuardianConfirmShell,
  GuardianConfirmView,
} from '../../../src/components/waitlist/GuardianConfirmView';

const confirmTitle = 'Potwierdzenie opiekuna i rezerwacja Pass E8 Pro | Jasne. E8';
const confirmDescription =
  'Strona potwierdzenia zapisu ucznia poniżej 16 lat na listę startową Jasne. E8 zgodnie z art. 8 RODO oraz rezerwacji zniżki -50% na Pass E8 Pro.';

export const metadata: Metadata = {
  title: confirmTitle,
  description: confirmDescription,
  alternates: { canonical: '/waitlist/potwierdz' },
  openGraph: {
    title: confirmTitle,
    description: confirmDescription,
    url: 'https://www.e8jasne.pl/waitlist/potwierdz',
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
    title: confirmTitle,
    description: confirmDescription,
    images: ['/twitter-image'],
  },
  robots: {
    index: false,
    follow: false,
  },
};

function ConfirmFallback() {
  return (
    <GuardianConfirmShell>
      <GuardianConfirmPending />
    </GuardianConfirmShell>
  );
}

export default function GuardianConfirmPage() {
  return (
    <Suspense fallback={<ConfirmFallback />}>
      <GuardianConfirmView />
    </Suspense>
  );
}
