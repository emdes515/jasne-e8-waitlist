import type { Metadata } from 'next';
import React from 'react';
import { WaitlistLanding } from '../src/components/waitlist/WaitlistLanding';

const title = 'JASNE E8 — Przygotuj się do egzaminu ósmoklasisty (-50% na Pass E8 Pro)';
const description =
  'Przygotuj się do egzaminu ósmoklasisty w 10 minut dziennie z matematyki, polskiego i angielskiego. Dołącz do bezpłatnej listy startowej JASNE E8 i zarezerwuj -50% na pierwsze 2 miesiące Pass E8 Pro.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: {
    title,
    description,
    url: 'https://e8jasne.pl/',
    type: 'website',
    locale: 'pl_PL',
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
  },
};

export default function HomePage() {
  return <WaitlistLanding />;
}
