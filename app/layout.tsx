import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import '@fontsource/plus-jakarta-sans/latin-ext-700.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-ext-800.css';
import '@fontsource/plus-jakarta-sans/latin-800.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-ext-500.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-ext-600.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-ext-700.css';
import '@fontsource/inter/latin-700.css';
import './globals.css';
import { brandThemes } from '../src/lib/brandTokens';

const siteTitle = 'Jasne. E8 | Przygotowanie do egzaminu ósmoklasisty';
const siteDescription =
  'Przygotuj się do egzaminu ósmoklasisty z matematyki, polskiego i angielskiego. Zapisz się na listę startową i odbierz -50% na Pass E8 Pro.';

const initializeTheme = `(() => {
  for (const storage of ['sessionStorage', 'localStorage']) {
    try { window[storage].removeItem('jasne-waitlist-theme'); } catch {}
  }
  const root = document.documentElement;
  root.classList.add('dark');
  root.dataset.theme = 'dark';
})();`;

export const viewport: Viewport = {
  themeColor: brandThemes.nocturne.canvas,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://www.e8jasne.pl'),
  title: siteTitle,
  applicationName: 'JASNE E8',
  description: siteDescription,
  appleWebApp: {
    capable: true,
    title: 'JASNE E8',
    statusBarStyle: 'black-translucent',
  },
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    url: 'https://www.e8jasne.pl/',
    siteName: 'Jasne.',
    locale: 'pl_PL',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: siteTitle,
    description: siteDescription,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pl" className="dark" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initializeTheme }} />
      </head>
      <body suppressHydrationWarning>
        {children}
        {process.env.NODE_ENV === 'production' && (
          <Script id="register-service-worker" strategy="lazyOnload">
            {`if (window.isSecureContext && 'serviceWorker' in navigator) {
              navigator.serviceWorker.register('/sw.js').catch((error) => {
                console.warn('Nie udało się zarejestrować Service Workera.', error);
              });
            }`}
          </Script>
        )}
      </body>
    </html>
  );
}
