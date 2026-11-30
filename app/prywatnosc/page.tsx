import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { CURRENT_PRIVACY_POLICY_VERSION } from '../../src/lib/legalAgeGate';
import { WaitlistPageFooter, WaitlistPageHeader, WaitlistThemeSync } from '../pro/FreeAccountAction';
import styles from '../pro/pro.module.css';

const privacyTitle = 'Prywatność i regulamin listy startowej | Jasne. E8';
const privacyDescription =
  'Zasady listy startowej Jasne. E8, rezerwacji kodu -50% na Pass E8 Pro, zgody opiekuna poniżej 16 lat oraz przetwarzania danych zgodnie z RODO.';

export const metadata: Metadata = {
  title: privacyTitle,
  description: privacyDescription,
  alternates: { canonical: '/prywatnosc' },
  openGraph: {
    title: privacyTitle,
    description: privacyDescription,
    url: 'https://www.e8jasne.pl/prywatnosc',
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
    title: privacyTitle,
    description: privacyDescription,
    images: ['/twitter-image'],
  },
};

const ageRules = [
  {
    title: 'Poniżej 13 lat',
    detail: 'Zapis potwierdza rodzic lub opiekun prawny. Po premierze to on zakłada konto ucznia. Osoby poniżej 13 lat nie mają zdolności do czynności prawnych (art. 12 Kodeksu cywilnego).',
  },
  {
    title: '13–15 lat',
    detail: 'Zapis potwierdza rodzic lub opiekun prawny. Założenie konta ucznia również wymaga jego udziału. Ograniczona zdolność do czynności prawnych (art. 15 i 20 Kodeksu cywilnego) nie zmienia wymogu zgody opiekuna z art. 8 RODO.',
  },
  {
    title: '16–17 lat',
    detail: 'Możesz samodzielnie zapisać się na listę i wyrazić zgodę na przetwarzanie danych. Po premierze możesz założyć bezpłatne konto. Pass E8 Pro kupuje dla Ciebie rodzic lub opiekun prawny.',
  },
  {
    title: 'Od 18 lat',
    detail: 'Możesz samodzielnie zapisać się na listę, założyć konto i po premierze kupić Pass E8 Pro. Jako rodzic lub opiekun prawny możesz też potwierdzić zapis ucznia i kupić dla niego dostęp.',
  },
];

const rights = [
  'Dostęp do danych i uzyskanie ich kopii',
  'Sprostowanie danych',
  'Usunięcie danych',
  'Ograniczenie przetwarzania',
  'Przeniesienie danych w przypadkach przewidzianych w RODO',
  'Sprzeciw wobec przetwarzania danych na potrzeby marketingu bezpośredniego',
  'Wycofanie zgody w dowolnym momencie',
  'Skarga do Prezesa Urzędu Ochrony Danych Osobowych',
];

const sectionTitle = 'font-display text-xl font-extrabold tracking-tight sm:text-2xl';
const text = 'text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base';

export default function PrivacyPage() {
  return (
    <div className={styles.page}>
      <WaitlistThemeSync />
      <a href="#main-content" className={styles.skipLink}>Przejdź do treści</a>
      <WaitlistPageHeader page="privacy" />

      <main id="main-content" className={styles.content} tabIndex={-1}>
        <div className={`${styles.legalCard} ${styles.legalIntro} p-5 sm:p-8 lg:p-10`}>
          <h1 className={styles.legalTitle}>Prywatność i regulamin</h1>
          <p className={`${text} mt-3 max-w-[64ch]`}>
            Sprawdź, jak działa lista startowa JASNE E8, kiedy potrzebna jest zgoda opiekuna i jak przetwarzamy Twoje dane.
          </p>
          <nav aria-label="Na tej stronie" className="mt-3 flex flex-wrap gap-x-5">
            <a href="#regulamin" className={styles.textLink}>Regulamin listy</a>
            <a href="#wiek" className={styles.textLink}>Wiek i zgoda opiekuna</a>
            <a href="#prywatnosc" className={styles.textLink}>Informacja RODO</a>
          </nav>
        </div>

        <section id="regulamin" aria-labelledby="regulamin-title" className={`${styles.legalCard} mt-6 p-5 sm:p-8`}>
          <h2 id="regulamin-title" className={`${sectionTitle} flex items-start gap-2.5`}>
            <ShieldCheck size={22} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--accent-text)]" />
            Regulamin listy startowej (v{CURRENT_PRIVACY_POLICY_VERSION})
          </h2>
          <ol className={`${text} mt-4 max-w-[72ch] list-decimal space-y-3 pl-5 marker:font-bold marker:text-[var(--accent-text)]`}>
            <li>
              Lista startowa to bezpłatna usługa e-mail. Obejmuje wiadomość o premierze JASNE E8
              (matematyka, język polski, język angielski i AI Tutor) oraz indywidualny kod rezerwacyjny
              (J8-XXXX-XXXX) na 50% zniżki na pierwsze 2 miesiące Pass E8 Pro.
            </li>
            <li>
              Zapis na listę wymaga jednej zgody na wiadomość o premierze oraz wysyłkę kodu -50%
              (art. 398 Prawa komunikacji elektronicznej). Zapis nie powoduje naliczenia opłat ani
              uruchomienia automatycznej subskrypcji.
            </li>
            <li>
              Kod udostępniamy po potwierdzonym zapisie i wysyłamy e-mailem. Od premiery można go użyć
              jeden raz przy zakupie Pass E8 Pro. Aby dokonać zakupu, trzeba mieć ukończone 18 lat. Dla
              młodszego ucznia zakupu dokonuje rodzic lub opiekun prawny.
            </li>
            <li>
              Zapis ucznia poniżej 16 lat potwierdza rodzic lub opiekun prawny za pomocą linku w e-mailu.
              Zgłoszenie wygasa po 7 dniach, jeśli opiekun go nie potwierdzi.
            </li>
            <li>
              Możesz w każdej chwili wycofać zgodę i zrezygnować z listy. Wystarczy napisać na
              {' '}<a href="mailto:kontakt@e8jasne.pl" className={styles.contactLink}>kontakt@e8jasne.pl</a>.
              Wtedy przestaniemy wysyłać wiadomości z listy, w tym kod, jeśli jeszcze go nie wysłaliśmy.
            </li>
          </ol>
          <Link href="/#rezerwacja" className={`${styles.jump} mt-4`}>
            Wróć do zapisu <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>

        <section id="wiek" aria-labelledby="wiek-title" className="mt-8 sm:mt-10">
          <h2 id="wiek-title" className={sectionTitle}>Wiek i zgoda opiekuna</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {ageRules.map(({ title, detail }) => (
              <article key={title} className={`${styles.legalCard} p-4 sm:p-5`}>
                <h3 className="font-display font-extrabold">{title}</h3>
                <p className={`${text} mt-1`}>{detail}</p>
              </article>
            ))}
          </div>
          <Link href="/pro#opiekunowie" className={`${styles.textLink} mt-3`}>
            Informacje dla opiekunów <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>

        <section id="prywatnosc" aria-labelledby="rodo-title" className="mt-8 sm:mt-10">
          <h2 id="rodo-title" className={sectionTitle}>Informacja o przetwarzaniu danych (art. 13 RODO)</h2>
          <div className={`${styles.legalCard} mt-4 grid gap-6 p-5 sm:grid-cols-2 sm:p-8`}>
            <div>
              <h3 className="font-display font-extrabold">Administrator i kontakt</h3>
              <p className={`${text} mt-1`}>
                Za przetwarzanie danych odpowiada operator JASNE E8 (e8jasne.pl). Sprawy dotyczące danych,
                wycofania zgody i reklamacji dotyczących listy startowej możesz zgłosić na
                {' '}<a href="mailto:kontakt@e8jasne.pl" className={styles.contactLink}>kontakt@e8jasne.pl</a>.
              </p>
            </div>
            <div>
              <h3 className="font-display font-extrabold">Dane listy startowej</h3>
              <p className={`${text} mt-1`}>
                Zapisujemy adres e-mail, wybraną rolę i wynikający z niej przedział wieku, informacje o zgodach
                i ich potwierdzeniu, wersję regulaminu, czas zapisu oraz indywidualny kod rezerwacyjny na 50% zniżki.
                Przy zgłoszeniu ucznia poniżej 16 lat używamy adresu e-mail opiekuna do potwierdzenia zapisu.
              </p>
            </div>
            <div>
              <h3 className="font-display font-extrabold">Cel i podstawa prawna</h3>
              <p className={`${text} mt-1`}>
                Dane listy przetwarzamy na podstawie zgody (art. 6 ust. 1 lit. a RODO), żeby obsłużyć zapis
                oraz wysłać wiadomość o premierze JASNE E8 i kod -50% na Pass E8 Pro. Przy zapisie ucznia
                poniżej 16 lat zgodę wyraża lub potwierdza rodzic lub opiekun prawny (art. 8 RODO). Zgoda na
                przesyłanie tej informacji pocztą elektroniczną wynika z art. 398 Prawa komunikacji
                elektronicznej.
              </p>
            </div>
            <div>
              <h3 className="font-display font-extrabold">Dostawcy usług i transfery poza EOG</h3>
              <p className={`${text} mt-1`}>
                Korzystamy z Google/Firebase (Cloud Firestore w regionie europe-central2 w Warszawie), Vercel
                (hosting) oraz dostawcy poczty wybranego z home.pl SMTP, Resend lub Brevo. Dane mogą być
                przekazywane poza Europejski Obszar Gospodarczy. Podstawą takiego transferu może być decyzja
                Komisji Europejskiej stwierdzająca odpowiedni stopień ochrony lub standardowe klauzule umowne.
                Informacje o podstawie konkretnego transferu i kopię zabezpieczeń można uzyskać pod adresem kontaktowym.
              </p>
            </div>
            <div>
              <h3 className="font-display font-extrabold">Okres przechowywania i warunki zapisu</h3>
              <p className={`${text} mt-1`}>
                Dane przetwarzamy w celu obsługi listy do zakończenia wysyłki wiadomości związanych z premierą
                lub do wcześniejszego wycofania zgody. Link do potwierdzenia zapisu przez opiekuna jest ważny
                przez 7 dni. Podanie adresu e-mail i wyrażenie zgody na wiadomość o premierze oraz kod -50%
                jest dobrowolne, lecz niezbędne do zapisu na listę startową i otrzymania kodu rezerwacyjnego.
              </p>
            </div>
            <div>
              <h3 className="font-display font-extrabold">Dane konta ucznia od premiery</h3>
              <p className={`${text} mt-1`}>
                Aby obsługiwać konto (art. 6 ust. 1 lit. b RODO), przetwarzamy adres e-mail, nazwę profilu,
                przedział wieku, zapis zgód i postępy w nauce. Pierwsza lekcja będzie dostępna bez konta,
                z zapisem postępów na urządzeniu. Do zapisu na listę i korzystania z konta nie prosimy o PESEL,
                datę urodzenia ani skany dokumentów.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="rights-title" className={`${styles.legalCard} mt-6 p-5 sm:p-8`}>
          <h2 id="rights-title" className={sectionTitle}>Twoje prawa</h2>
          <ul className={`${text} mt-3 grid list-disc gap-x-8 gap-y-1 pl-5 sm:grid-cols-2`}>
            {rights.map((right) => <li key={right}>{right}</li>)}
          </ul>
          <p className={`${text} mt-3`}>
            Wycofanie zgody nie wpływa na zgodność z prawem przetwarzania przed jej wycofaniem. W sprawie praw
            ucznia poniżej 16 lat może się z nami skontaktować jego rodzic lub opiekun prawny.
          </p>
          <p className={`${text} mt-2`}>
            Dane z listy startowej nie służą do profilowania. Na ich podstawie nie podejmujemy zautomatyzowanych
            decyzji, które wywołują skutki prawne lub podobnie istotnie wpływają na uczestników.
          </p>
        </section>
      </main>
      <WaitlistPageFooter />
    </div>
  );
}
