import { normalizeEmail, WAITLIST_PROMO_LABEL } from './waitlist';

if (typeof window !== 'undefined') {
  throw new Error('Server-only module');
}

const siteOrigin = 'https://e8jasne.pl';
const contactEmail = 'kontakt@e8jasne.pl';
const emailFontSans =
  "'Plus Jakarta Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const emailFontMono =
  "'SFMono-Regular',Consolas,'Liberation Mono',Menlo,Courier,monospace";

const footerText = [
  `Zespół Jasne. · ${siteOrigin}`,
  `Polityka prywatności: ${siteOrigin}/prywatnosc`,
  `Regulamin: ${siteOrigin}/prywatnosc#regulamin`,
  `Zgodę możesz wycofać w każdej chwili, pisząc na ${contactEmail}.`,
];

const footerHtml = `
  <tr>
    <td class="email-footer" bgcolor="#070A0F" style="background-color:#070A0F;padding:20px 32px 24px 32px;border-top:1px solid #1E293B;font-family:${emailFontSans};font-size:12px;line-height:1.65;color:#94A3B8;">
      <p style="margin:0 0 6px 0;color:#94A3B8;">
        <strong style="color:#E8C440;font-weight:700;">Jasne.</strong> &middot;
        <a href="${siteOrigin}" target="_blank" rel="noopener noreferrer" style="color:#CBD5E1;text-decoration:underline;">e8jasne.pl</a> &middot;
        <a href="${siteOrigin}/prywatnosc" target="_blank" rel="noopener noreferrer" style="color:#CBD5E1;text-decoration:underline;">Polityka prywatności</a> &middot;
        <a href="${siteOrigin}/prywatnosc#regulamin" target="_blank" rel="noopener noreferrer" style="color:#CBD5E1;text-decoration:underline;">Regulamin</a>
      </p>
      <p style="margin:0;color:#94A3B8;">
        Zgodę możesz wycofać w każdej chwili, pisząc na
        <a href="mailto:${contactEmail}" style="color:#E8C440;text-decoration:underline;">${contactEmail}</a>.
      </p>
    </td>
  </tr>
`.trim();

/** Zwraca kanoniczny adres bazowy HTTPS używany do grafik i linków w wiadomościach e-mail. */
export function getWaitlistBaseUrl(env: Readonly<Partial<NodeJS.ProcessEnv>> = process.env): string {
  const configured = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.origin;
    } catch {
      // Niepoprawny adres w konfiguracji — przejście na kanoniczny origin.
    }
  }
  return siteOrigin;
}

export function getWaitlistSiteOrigin(requestUrl: string, env: Readonly<Partial<NodeJS.ProcessEnv>> = process.env): string {
  const configured = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.origin;
    } catch {
      // Niepoprawny adres w konfiguracji — przejście na kanoniczny origin.
    }
  }

  if (env.NODE_ENV !== 'production') {
    try {
      const url = new URL(requestUrl);
      if (url.hostname === 'localhost') return url.origin;
    } catch {
      // Brak poprawnego URL żądania — użyj kanonicznego originu.
    }
  }
  return siteOrigin;
}

export type MailProvider = 'smtp' | 'resend' | 'brevo' | 'none';

export type SendWaitlistEmailInput = {
  to: string;
  promoReserved: boolean;
} & (
  | { kind: 'guardian_confirm'; confirmUrl: string }
  | { kind: 'welcome_confirmed'; promoCode?: string }
);

export interface SendWaitlistEmailResult {
  sent: boolean;
  provider: MailProvider;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const APP_HIGHLIGHTS = [
  'Prawdziwe zadania CKE z matematyki, języka polskiego i angielskiego',
  'Podpowiedzi maskotki Lumi krok po kroku dokładnie w chwili, gdy utkniesz',
  'Krótkie sesje po 10 minut dziennie oraz automatyczny Bank błędów',
] as const;

function renderSectionDivider(): string {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:24px 0;border-collapse:collapse;">
      <tr>
        <td height="1" style="height:1px;padding:0;border-top:1px solid #1E293B;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
    </table>
  `.trim();
}

function renderEmailShell(params: {
  title: string;
  preheader: string;
  baseUrl: string;
  bodyHtml: string;
}): string {
  const headerBannerUrl = escapeHtml(`${params.baseUrl}/email/jasne-email-header.png`);

  return `<!DOCTYPE html>
<html lang="pl" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>${escapeHtml(params.title)}</title>
  <style>
    @media only screen and (max-width:600px) {
      .email-wrap { padding:16px 12px !important; }
      .email-pad { padding:24px 20px !important; }
      .email-footer { padding:20px 20px 24px 20px !important; }
      .email-h1 { font-size:21px !important; }
      .email-code { font-size:22px !important; letter-spacing:0.10em !important; }
      .email-cta-table { width:100% !important; }
      .email-cta { display:block !important; width:100% !important; box-sizing:border-box !important; text-align:center !important; }
    }
  </style>
</head>
<body bgcolor="#070A0F" style="margin:0;padding:0;background-color:#070A0F;color:#F8FAFC;font-family:${emailFontSans};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#070A0F;mso-hide:all;">
    ${escapeHtml(params.preheader)}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#070A0F" style="background-color:#070A0F;width:100%;border-collapse:collapse;">
    <tr>
      <td align="center" class="email-wrap" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0F1624" style="max-width:560px;width:100%;margin:0 auto;background-color:#0F1624;border:1px solid #1E293B;border-radius:16px;overflow:hidden;border-collapse:separate;">
          <tr>
            <td height="3" bgcolor="#E8C440" style="height:3px;background-color:#E8C440;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td bgcolor="#0F1624" style="padding:0;background-color:#0F1624;border-bottom:1px solid #1E293B;line-height:0;font-size:0;">
              <a href="${escapeHtml(params.baseUrl)}" target="_blank" rel="noopener noreferrer" style="display:block;text-decoration:none;">
                <img src="${headerBannerUrl}" width="560" height="160" alt="Jasne. — Egzamin ósmoklasisty" style="display:block;width:100%;max-width:560px;height:auto;border:0;outline:none;text-decoration:none;">
              </a>
            </td>
          </tr>
          <tr>
            <td class="email-pad" style="padding:32px 32px 28px 32px;font-family:${emailFontSans};color:#F8FAFC;">
              ${params.bodyHtml}
            </td>
          </tr>
          ${footerHtml}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
}

function renderFeatureCard(heading: string, baseUrl: string): string {
  const lumiBadgeUrl = escapeHtml(`${baseUrl}/email/lumi-badge.png`);
  const rows = APP_HIGHLIGHTS.map(
    (item, idx) => `
      <tr>
        <td width="20" valign="top" style="padding:${idx === 0 ? '0' : '10px'} 8px 0 0;font-family:${emailFontSans};font-size:13px;line-height:1.55;font-weight:700;color:#E8C440;">&#10003;</td>
        <td valign="top" style="padding:${idx === 0 ? '0' : '10px'} 0 0 0;font-family:${emailFontSans};font-size:13px;line-height:1.6;color:#CBD5E1;">${escapeHtml(item)}</td>
      </tr>
    `,
  ).join('');

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#131C2E" style="width:100%;background-color:#131C2E;border:1px solid #1E293B;border-radius:14px;border-collapse:separate;">
      <tr>
        <td style="padding:20px 22px;font-family:${emailFontSans};">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 16px 0;border-collapse:collapse;">
            <tr>
              <td width="44" valign="middle" style="padding:0 12px 0 0;">
                <img src="${lumiBadgeUrl}" width="44" height="44" alt="Maskotka Lumi" style="display:block;border:0;outline:none;text-decoration:none;border-radius:10px;">
              </td>
              <td valign="middle" style="padding:0;">
                <p style="margin:0;font-size:15px;line-height:1.35;font-weight:700;color:#F8FAFC;">
                  ${escapeHtml(heading)}
                </p>
                <p style="margin:2px 0 0 0;font-size:12px;line-height:1.45;color:#94A3B8;">
                  Nauka dopasowana do ósmoklasisty
                </p>
              </td>
            </tr>
          </table>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">
            ${rows}
          </table>
        </td>
      </tr>
    </table>
  `.trim();
}

function buildGuardianEmail(confirmUrl: string, baseUrl = getWaitlistBaseUrl()): {
  subject: string;
  text: string;
  html: string;
} {
  const safeUrl = escapeHtml(confirmUrl);
  const title = 'Potwierdź zapis na listę startową Jasne.';

  return {
    subject: title,
    text: [
      'Cześć!',
      '',
      'Ten adres został podany jako e-mail rodzica lub opiekuna przy zapisie ucznia na listę startową aplikacji Jasne. (Egzamin ósmoklasisty).',
      '',
      'Aby potwierdzić zapis, otwórz poniższy link (ważny 7 dni). Po potwierdzeniu wyślemy indywidualny kod na Pass E8 Pro ze zniżką 50% na pierwsze 2 miesiące.',
      confirmUrl,
      '',
      'Co zyskuje uczeń w aplikacji Jasne.:',
      ...APP_HIGHLIGHTS.map((item) => `- ${item}`),
      '',
      'Jeśli to nie Ty ani Twoje dziecko zgłaszało zapis, po prostu zignoruj tę wiadomość.',
      '',
      ...footerText,
    ].join('\n'),
    html: renderEmailShell({
      title,
      baseUrl,
      preheader:
        'Potwierdź udział ucznia w liście startowej i odbierz kod -50% na pierwsze 2 miesiące Pass E8 Pro.',
      bodyHtml: `
        <h1 class="email-h1" style="margin:0 0 12px 0;font-family:${emailFontSans};font-size:23px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:#F8FAFC;">
          Potwierdź zapis na listę startową
        </h1>
        <p style="margin:0 0 24px 0;font-family:${emailFontSans};font-size:15px;line-height:1.65;color:#CBD5E1;">
          Ten adres został podany jako e-mail rodzica lub opiekuna przy zapisie ucznia do aplikacji
          <strong style="color:#F8FAFC;">Jasne.</strong> Po potwierdzeniu wyślemy kod na
          <strong style="color:#F7D74C;">Pass E8 Pro ze zniżką 50% na pierwsze 2&nbsp;miesiące</strong>.
        </p>

        <table role="presentation" class="email-cta-table" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px 0;border-collapse:separate;">
          <tr>
            <td align="center" bgcolor="#E8C440" style="background-color:#E8C440;border:1px solid #B5920A;border-bottom:3px solid #B5920A;border-radius:12px;">
              <a class="email-cta" href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 26px;font-family:${emailFontSans};font-size:15px;font-weight:800;line-height:1.2;color:#0B0F17;text-decoration:none;">
                Potwierdź zapis na liście
              </a>
            </td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0;border-collapse:collapse;">
          <tr>
            <td style="padding:0;font-family:${emailFontSans};font-size:12px;line-height:1.6;color:#94A3B8;">
              Link jest ważny przez <strong style="color:#CBD5E1;">7 dni</strong>. Jeśli przycisk nie działa, skopiuj poniższy adres do przeglądarki:<br>
              <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#E8C440;text-decoration:underline;word-break:break-all;">${safeUrl}</a>
            </td>
          </tr>
        </table>

        ${renderSectionDivider()}

        ${renderFeatureCard('Co zyskuje uczeń w aplikacji Jasne.', baseUrl)}

        <p style="margin:20px 0 0 0;font-family:${emailFontSans};font-size:12px;line-height:1.6;color:#94A3B8;">
          Jeśli to nie Ty ani Twoje dziecko zgłaszało zapis, po prostu zignoruj tę wiadomość.
        </p>
      `.trim(),
    }),
  };
}

function buildWelcomeEmail(
  promoReserved: boolean,
  promoCode?: string,
  baseUrl = getWaitlistBaseUrl(),
): {
  subject: string;
  text: string;
  html: string;
} {
  const promoLine = promoReserved
    ? `Zarezerwowaliśmy dla Ciebie ofertę ${WAITLIST_PROMO_LABEL}.`
    : 'Powiadomimy Cię w dniu premiery aplikacji.';
  const nextStepText =
    'Wyślemy Ci kolejnego maila, kiedy aplikacja Jasne. będzie gotowa — wtedy użyjesz tego kodu, aby aktywować -50% na pierwsze 2 miesiące Pass E8 Pro.';
  const subject = promoReserved
    ? `Jesteś na liście startowej Jasne. | ${WAITLIST_PROMO_LABEL}`
    : 'Jesteś na liście startowej Jasne.';
  const safeCode = promoCode ? escapeHtml(promoCode) : '';

  const promoCardHtml = promoReserved && safeCode
    ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#131C2E" style="width:100%;margin:0;background-color:#131C2E;border:1px solid rgba(232,196,64,0.28);border-radius:16px;border-collapse:separate;">
        <tr>
          <td style="padding:22px 22px 20px 22px;font-family:${emailFontSans};">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 14px 0;border-collapse:collapse;">
              <tr>
                <td align="center" style="padding:0;">
                  <span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:rgba(232,196,64,0.1);border:1px solid rgba(232,196,64,0.24);font-family:${emailFontSans};font-size:12px;line-height:1.3;font-weight:700;color:#F7D74C;">
                    Pass E8 Pro &middot; -50% na pierwsze 2&nbsp;miesiące
                  </span>
                </td>
              </tr>
            </table>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#090D16" style="width:100%;background-color:#090D16;border:1px dashed rgba(232,196,64,0.48);border-radius:12px;border-collapse:separate;">
              <tr>
                <td align="center" style="padding:18px 16px;">
                  <span class="email-code" style="display:inline-block;font-family:${emailFontMono};font-size:26px;line-height:1.25;font-weight:800;letter-spacing:0.12em;color:#F8FAFC;user-select:all;-webkit-user-select:all;-moz-user-select:all;cursor:text;white-space:nowrap;">${safeCode}</span>
                </td>
              </tr>
            </table>
            <p style="margin:10px 0 0 0;text-align:center;font-family:${emailFontSans};font-size:12px;line-height:1.5;color:#94A3B8;">
              Kliknij lub przytrzymaj kod, aby go zaznaczyć i skopiować.
            </p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:16px 0 0 0;border-collapse:collapse;">
              <tr>
                <td style="padding:16px 0 0 0;border-top:1px solid #1E293B;text-align:center;font-family:${emailFontSans};font-size:13px;line-height:1.6;color:#CBD5E1;">
                  Wyślemy Ci kolejnego maila, kiedy aplikacja Jasne. będzie gotowa — wtedy użyjesz tego kodu, aby aktywować -50% na pierwsze 2&nbsp;miesiące Pass E8 Pro.
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `.trim()
    : '';

  const introHtml = promoReserved && safeCode
    ? 'Dziękujemy za zapis. Twoja zniżka na start jest już zarezerwowana. Poniżej znajdziesz swój kod.'
    : `Dziękujemy za zapis. ${escapeHtml(promoLine)}`;

  return {
    subject,
    text: [
      'Cześć!',
      '',
      'Potwierdzamy Twój zapis na listę startową Jasne. (Egzamin ósmoklasisty).',
      promoLine,
      ...(promoReserved && promoCode ? ['', `Twój kod: ${promoCode}`, nextStepText] : []),
      '',
      'W aplikacji czekają na Ciebie:',
      ...APP_HIGHLIGHTS.map((item) => `- ${item}`),
      '',
      'Bez zobowiązań i bez podawania karty płatniczej. Odezwiemy się w dniu premiery.',
      '',
      ...footerText,
    ].join('\n'),
    html: renderEmailShell({
      title: subject,
      baseUrl,
      preheader: promoReserved && safeCode
        ? `Kod ${safeCode} na -50% w Pass E8 Pro jest gotowy. Zachowaj go do dnia premiery.`
        : 'Potwierdzamy Twój zapis na listę startową Jasne. Odezwiemy się w dniu premiery.',
      bodyHtml: `
        <h1 class="email-h1" style="margin:0 0 12px 0;font-family:${emailFontSans};font-size:23px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:#F8FAFC;">
          Masz miejsce na liście startowej
        </h1>
        <p style="margin:0 0 24px 0;font-family:${emailFontSans};font-size:15px;line-height:1.65;color:#CBD5E1;">
          ${introHtml}
        </p>

        ${promoCardHtml}

        ${promoCardHtml ? renderSectionDivider() : ''}

        ${renderFeatureCard('Co czeka na Ciebie po starcie', baseUrl)}

        <p style="margin:20px 0 0 0;font-family:${emailFontSans};font-size:12px;line-height:1.6;color:#94A3B8;">
          Bez zobowiązań i bez podawania karty płatniczej. Odezwiemy się w dniu premiery.
        </p>
      `.trim(),
    }),
  };
}

async function sendViaResend(params: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      text: params.text,
      html: params.html,
    }),
  });
  if (!res.ok) throw Object.assign(new Error(), { code: 'HTTP_ERROR', responseCode: res.status });
}

async function sendViaBrevo(params: {
  apiKey: string;
  fromEmail: string;
  fromName: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: {
      'api-key': params.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: params.fromName, email: params.fromEmail },
      to: [{ email: params.to }],
      subject: params.subject,
      textContent: params.text,
      htmlContent: params.html,
    }),
  });
  if (!res.ok) throw Object.assign(new Error(), { code: 'HTTP_ERROR', responseCode: res.status });
}

function stripMatchingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function parseWaitlistMailFrom(
  rawFrom: string | undefined,
  fallbackEmail = contactEmail,
): { fromName: string; fromEmail: string; formattedFrom: string } {
  const cleaned = (rawFrom ?? '').replace(/[\r\n\u0000-\u001F\u007F]/g, '').trim();
  const unwrapped =
    /^"[^"]*<[^>]+>"$/.test(cleaned) ||
    /^'[^']*<[^>]+>'$/.test(cleaned) ||
    /^"[^"@]+@[^"@]+"$/.test(cleaned) ||
    /^'[^'@]+@[^'@]+'$/.test(cleaned)
      ? stripMatchingQuotes(cleaned)
      : cleaned;

  const match = unwrapped.match(/^(.*?)<([^>]+)>$/);
  if (match) {
    const rawName = stripMatchingQuotes(match[1]).replace(/\\(["'])/g, '$1').replace(/[<>]/g, '').trim();
    const fromName = rawName || 'Jasne.';
    const fromEmail = normalizeEmail(stripMatchingQuotes(match[2])) ?? fallbackEmail;
    return { fromName, fromEmail, formattedFrom: `${fromName} <${fromEmail}>` };
  }

  const fromEmail = normalizeEmail(unwrapped) ?? fallbackEmail;
  return { fromName: 'Jasne.', fromEmail, formattedFrom: `Jasne. <${fromEmail}>` };
}

async function sendViaSmtp(params: {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  envelopeFrom: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const nodemailer = (await import('nodemailer')).default;
  const transporter = nodemailer.createTransport({
    host: params.host,
    port: params.port,
    secure: params.secure,
    requireTLS: !params.secure,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: {
      user: params.user,
      pass: params.pass,
    },
  });

  const info = await transporter.sendMail({
    from: params.from,
    to: params.to,
    envelope: { from: params.envelopeFrom, to: params.to },
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
  if ((info.rejected?.length ?? 0) > 0 || (info.pending?.length ?? 0) > 0 || (info.accepted?.length ?? 0) === 0) {
    throw Object.assign(new Error(), { code: 'ERECIPIENT' });
  }
}

type DeliveryProvider = Exclude<MailProvider, 'none'>;

const deliveryMessages = new Map<string, string>([
  ['EAUTH', 'Uwierzytelnianie SMTP nie powiodło się.'],
  ['ECONNECTION', 'Nawiązanie połączenia SMTP nie powiodło się.'],
  ['ECONNREFUSED', 'Serwer SMTP odrzucił połączenie.'],
  ['ECONNRESET', 'Połączenie SMTP zostało przerwane.'],
  ['ETIMEDOUT', 'Przekroczono limit czasu SMTP.'],
  ['ESOCKET', 'Błąd połączenia SMTP.'],
  ['ETLS', 'Negocjacja TLS nie powiodła się.'],
  ['EENVELOPE', 'Serwer SMTP odrzucił kopertę.'],
  ['EMESSAGE', 'Serwer SMTP odrzucił wiadomość.'],
  ['ERECIPIENT', 'Serwer SMTP nie zaakceptował odbiorcy.'],
  ['EDNS', 'Nie udało się rozwiązać nazwy serwera SMTP.'],
  ['ENOTFOUND', 'Nie znaleziono hosta serwera SMTP.'],
  ['EAI_AGAIN', 'Tymczasowy błąd DNS przy łączeniu z SMTP.'],
  ['HTTP_ERROR', 'API operatora zwróciło błąd HTTP.'],
  ['TimeoutError', 'Przekroczono limit czasu API operatora.'],
  ['AbortError', 'Przerwano żądanie do API operatora.'],
  ['CONFIG', 'Konfiguracja SMTP jest niepełna.'],
]);
const smtpCommands = new Set(['CONN', 'EHLO', 'HELO', 'STARTTLS', 'AUTH', 'AUTH PLAIN', 'AUTH LOGIN', 'MAIL FROM', 'RCPT TO', 'DATA']);

function logDeliveryFailure(provider: DeliveryProvider, error: unknown) {
  const details = error && typeof error === 'object'
    ? error as { code?: unknown; name?: unknown; responseCode?: unknown; command?: unknown }
    : {};
  const rawCode = typeof details.code === 'string' ? details.code : details.name;
  const code = typeof rawCode === 'string' && deliveryMessages.has(rawCode) ? rawCode : 'UNKNOWN';
  const { responseCode, command } = details;
  // Komunikaty operatorów mogą zawierać dane odbiorcy, sekrety i odnośniki.
  console.error('[waitlist-mailer] delivery failed', {
    provider,
    code,
    responseCode: typeof responseCode === 'number' && Number.isInteger(responseCode) &&
      responseCode >= 100 && responseCode <= 599 ? responseCode : undefined,
    command: typeof command === 'string' && smtpCommands.has(command) ? command : undefined,
    message: deliveryMessages.get(code) ?? 'Wysyłka wiadomości nie powiodła się.',
  });
}

async function tryDelivery(provider: DeliveryProvider, deliver: () => Promise<void>): Promise<boolean> {
  try {
    await deliver();
    return true;
  } catch (error) {
    logDeliveryFailure(provider, error);
    return false;
  }
}

/**
 * Wysyła wiadomość e-mail listy startowej przez skonfigurowanego providera (SMTP / Resend / Brevo).
 * Gdy brak konfiguracji w środowisku lokalnym, nie blokuje zapisu i zwraca sent=false.
 */
async function deliverEmailContent(
  to: string,
  content: { subject: string; text: string; html: string },
  kindLabel: string,
): Promise<SendWaitlistEmailResult> {
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpPortRaw = Number(process.env.SMTP_PORT?.trim() || '465');
  const smtpPort = Number.isInteger(smtpPortRaw) && smtpPortRaw >= 1 && smtpPortRaw <= 65535 ? smtpPortRaw : 465;
  const smtpSecureRaw = process.env.SMTP_SECURE?.trim().toLowerCase();
  const smtpSecure = smtpSecureRaw === 'true' ? true : smtpSecureRaw === 'false' ? false : smtpPort === 465;

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const { fromName, fromEmail, formattedFrom } = parseWaitlistMailFrom(process.env.WAITLIST_MAIL_FROM, contactEmail);
  const smtpSenderEmail = normalizeEmail(smtpUser) ?? fromEmail;
  let provider: MailProvider = 'none';

  if (smtpHost && smtpUser && smtpPass) {
    provider = 'smtp';
    const sent = await tryDelivery(provider, () => sendViaSmtp({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      user: smtpUser,
      pass: smtpPass,
      from: `${fromName} <${smtpSenderEmail}>`,
      envelopeFrom: smtpSenderEmail,
      to,
      ...content,
    }));
    if (sent) return { sent, provider };
  } else if (smtpHost || smtpUser || smtpPass) {
    provider = 'smtp';
    logDeliveryFailure(provider, { code: 'CONFIG' });
  }

  if (resendKey) {
    provider = 'resend';
    const sent = await tryDelivery(provider, () => sendViaResend({
      apiKey: resendKey,
      from: formattedFrom,
      to,
      ...content,
    }));
    if (sent) return { sent, provider };
  }

  if (brevoKey) {
    provider = 'brevo';
    const sent = await tryDelivery(provider, () => sendViaBrevo({
      apiKey: brevoKey,
      fromEmail,
      fromName,
      to,
      ...content,
    }));
    if (sent) return { sent, provider };
  }

  if (provider === 'none' && process.env.NODE_ENV !== 'production') {
    console.info(`[waitlist-mailer] Tryb lokalny. Pominięto wiadomość typu ${kindLabel}.`);
  }

  return { sent: false, provider };
}

export async function sendWaitlistEmail(
  input: SendWaitlistEmailInput,
): Promise<SendWaitlistEmailResult> {
  const to = normalizeEmail(input.to);
  if (!to) return { sent: false, provider: 'none' };

  const content =
    input.kind === 'guardian_confirm'
      ? buildGuardianEmail(input.confirmUrl)
      : buildWelcomeEmail(input.promoReserved, input.promoCode);

  return deliverEmailContent(to, content, input.kind);
}

const ROLE_LABELS_PL: Record<string, string> = {
  parent_guardian: 'Rodzic / Opiekun (18+)',
  student_16_plus: 'Uczeń 16+',
  student_under_16: 'Uczeń <16 lat',
};

export async function sendWaitlistAdminNotificationEmail(input: {
  maskedEmail: string;
  role: string;
  status: 'confirmed' | 'pending_guardian';
  promoCode?: string;
  source: 'waitlist' | 'guardian_confirm';
}): Promise<SendWaitlistEmailResult> {
  const to = normalizeEmail(process.env.WAITLIST_ADMIN_NOTIFY_EMAIL ?? '');
  if (!to) return { sent: false, provider: 'none' };

  const roleLabel = ROLE_LABELS_PL[input.role] ?? input.role;
  const statusLabel =
    input.status === 'confirmed'
      ? input.source === 'guardian_confirm'
        ? 'Potwierdzony przez rodzica (<16)'
        : 'Potwierdzony na liście startowej'
      : 'Oczekuje na potwierdzenie rodzica (<16)';
  const safeMasked = escapeHtml(input.maskedEmail);
  const safeRole = escapeHtml(roleLabel);
  const safeStatus = escapeHtml(statusLabel);
  const safeCode = input.promoCode ? escapeHtml(input.promoCode) : '—';
  const subject =
    input.status === 'confirmed'
      ? `[Jasne. Waitlista] Nowy potwierdzony zapis (${roleLabel})`
      : `[Jasne. Waitlista] Nowe zgłoszenie <16 (czeka na rodzica)`;

  const text = [
    'Nowe zgłoszenie na listę startową Jasne. E8:',
    `Status: ${statusLabel}`,
    `Rola: ${roleLabel}`,
    `Adres (zamaskowany): ${input.maskedEmail}`,
    `Kod -50%: ${input.promoCode ?? '—'}`,
  ].join('\n');

  const html = renderEmailShell({
    title: subject,
    preheader: `${statusLabel} · ${roleLabel} · ${input.maskedEmail}`,
    baseUrl: getWaitlistBaseUrl(),
    bodyHtml: `
      <h1 class="email-h1" style="margin:0 0 12px 0;font-family:${emailFontSans};font-size:21px;line-height:1.25;font-weight:800;color:#F8FAFC;">
        Nowy zapis na listę startową
      </h1>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#131C2E" style="width:100%;background-color:#131C2E;border:1px solid #1E293B;border-radius:14px;border-collapse:separate;">
        <tr>
          <td style="padding:18px 20px;font-family:${emailFontSans};font-size:14px;line-height:1.7;color:#CBD5E1;">
            <div><strong style="color:#E8C440;">Status:</strong> ${safeStatus}</div>
            <div><strong style="color:#E8C440;">Rola:</strong> ${safeRole}</div>
            <div><strong style="color:#E8C440;">Adres:</strong> <span style="font-family:${emailFontMono};color:#F8FAFC;">${safeMasked}</span></div>
            <div><strong style="color:#E8C440;">Kod -50%:</strong> <span style="font-family:${emailFontMono};color:#F8FAFC;">${safeCode}</span></div>
          </td>
        </tr>
      </table>
    `.trim(),
  });

  return deliverEmailContent(to, { subject, text, html }, 'admin_notify');
}
