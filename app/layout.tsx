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

const siteTitle = 'JASNE E8 | Przygotowanie do egzaminu ósmoklasisty';
const siteDescription =
  'Dołącz do listy startowej JASNE E8 i zarezerwuj 50% zniżki na pierwsze dwa miesiące Pass E8 Pro.';

const initializeTheme = `(() => {
  const valid = (theme) => theme === 'light' || theme === 'dark';
  const read = (storage, key) => {
    try { return window[storage].getItem(key); } catch { return null; }
  };
  const path = location.pathname;
  let theme = 'dark';
  if (path === '/app' || path.startsWith('/app/')) {
    for (const key of ['jasne-e8-app:state', 'jasne_e8_state']) {
      try {
        const saved = JSON.parse(read('localStorage', key))?.theme;
        if (valid(saved)) { theme = saved; break; }
      } catch {}
    }
  } else if (['/', '/waitlist/potwierdz', '/pro', '/prywatnosc'].includes(path.replace(/\\/$/, '') || '/')) {
    const key = 'jasne-waitlist-theme';
    const session = read('sessionStorage', key);
    const local = read('localStorage', key);
    theme = valid(session) ? session : valid(local) ? local
      : window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = theme;
})();`;

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#080C16' },
    { media: '(prefers-color-scheme: light)', color: '#FAF8F2' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL('https://e8jasne.pl'),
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
    <html lang="pl" suppressHydrationWarning>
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
