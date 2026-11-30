import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import {
  GuardianConfirmPending,
  GuardianConfirmShell,
  GuardianConfirmView,
} from '../../../src/components/waitlist/GuardianConfirmView';

export const metadata: Metadata = {
  title: 'Potwierdzenie opiekuna i rezerwacja Pass E8 Pro | JASNE E8',
  description:
    'Strona potwierdzenia zapisu ucznia poniżej 16 lat na listę startową JASNE E8 zgodnie z art. 8 RODO oraz rezerwacji zniżki -50% na Pass E8 Pro.',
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
