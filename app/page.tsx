import type { Metadata } from 'next';
import React from 'react';
import { WaitlistLanding } from '../src/components/waitlist/WaitlistLanding';

const title = 'Jasne. E8 | Przygotuj się do egzaminu ósmoklasisty';
const description =
  'Przygotuj się do egzaminu ósmoklasisty w 10 minut dziennie. Matematyka, polski i angielski z AI Tutorem Lumi. Zapisz się za darmo i odbierz -50% na start.';

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://www.e8jasne.pl/#organization',
      name: 'Jasne.',
      alternateName: 'JASNE E8',
      url: 'https://www.e8jasne.pl/',
      email: 'kontakt@e8jasne.pl',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.e8jasne.pl/icons/icon-512.png',
        width: 512,
        height: 512,
      },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': 'https://www.e8jasne.pl/#app',
      name: 'Jasne. E8',
      url: 'https://www.e8jasne.pl/',
      image: 'https://www.e8jasne.pl/opengraph-image',
      description,
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web, iOS, Android',
      inLanguage: 'pl',
      publisher: {
        '@id': 'https://www.e8jasne.pl/#organization',
      },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'PLN',
        description:
          'Bezpłatne konto ucznia oraz rezerwacja -50% na pierwsze 2 miesiące Pass E8 Pro na liście startowej.',
      },
    },
  ],
};

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: {
    title,
    description,
    url: 'https://www.e8jasne.pl/',
    siteName: 'Jasne.',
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
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />
      <WaitlistLanding />
    </>
  );
}
