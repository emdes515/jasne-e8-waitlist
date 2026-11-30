import { normalizeEmail, WAITLIST_PROMO_LABEL } from './waitlist';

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
    <td bgcolor="#070A0F" style="background-color:#070A0F;padding:18px 28px 22px 28px;border-top:1px solid #1E293B;font-family:${emailFontSans};font-size:12px;line-height:1.6;color:#94A3B8;">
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
  'AI Tutor Lumi, który podpowiada krok po kroku i ocenia rozwiązania',
  'Krótkie sesje po 10 minut dziennie oraz automatyczny Bank błędów',
] as const;

function renderEmailShell(params: {
  title: string;
  preheader: string;
  bodyHtml: string;
}): string {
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
      .email-wrap { padding:16px 10px !important; }
      .email-pad { padding:24px 20px !important; }
      .email-h1 { font-size:20px !important; }
      .email-code { font-size:20px !important; letter-spacing:0.06em !important; }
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
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0B0F17" style="max-width:560px;width:100%;margin:0 auto;background-color:#0B0F17;border:1px solid #24324E;border-radius:18px;overflow:hidden;border-collapse:separate;">
          <tr>
            <td height="4" bgcolor="#E8C440" style="height:4px;background-color:#E8C440;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td class="email-pad" style="padding:24px 28px 18px 28px;border-bottom:1px solid #1E293B;font-family:${emailFontSans};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                <tr>
                  <td valign="middle" style="padding:0;">
                    <span style="display:inline-block;font-family:${emailFontSans};font-size:23px;font-weight:800;line-height:1.1;color:#E8C440;letter-spacing:-0.03em;">Jasne.</span>
                    <span style="display:block;margin-top:3px;font-family:${emailFontSans};font-size:12px;line-height:1.3;font-weight:600;color:#94A3B8;">Egzamin ósmoklasisty</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="email-pad" style="padding:28px;font-family:${emailFontSans};color:#F8FAFC;">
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

function renderFeatureCard(heading: string): string {
  const rows = APP_HIGHLIGHTS.map(
    (item, idx) => `
      <tr>
        <td width="20" valign="top" style="padding:${idx === 0 ? '0' : '8px'} 8px 0 0;font-family:${emailFontSans};font-size:13px;line-height:1.5;font-weight:800;color:#E8C440;">&#10003;</td>
        <td valign="top" style="padding:${idx === 0 ? '0' : '8px'} 0 0 0;font-family:${emailFontSans};font-size:13px;line-height:1.55;color:#CBD5E1;">${escapeHtml(item)}</td>
      </tr>
    `,
  ).join('');

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#111827" style="width:100%;background-color:#111827;border:1px solid #24324E;border-radius:12px;border-collapse:separate;">
      <tr>
        <td style="padding:18px 18px 18px 18px;font-family:${emailFontSans};">
          <p style="margin:0 0 12px 0;font-size:13px;line-height:1.4;font-weight:700;color:#E8C440;">
            ${escapeHtml(heading)}
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">
            ${rows}
          </table>
        </td>
      </tr>
    </table>
  `.trim();
}

function buildGuardianEmail(confirmUrl: string): {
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
      'Aby potwierdzić zapis, otwórz poniższy link (ważny 7 dni). Po potwierdzeniu otrzymasz indywidualny kod na Pass E8 Pro ze zniżką 50% na pierwsze 2 miesiące.',
      confirmUrl,
      '',
      'Co daje aplikacja Jasne:',
      ...APP_HIGHLIGHTS.map((item) => `- ${item}`),
      '',
      'Jeśli to nie Ty ani Twoje dziecko zgłaszało zapis, po prostu zignoruj tę wiadomość.',
      '',
      ...footerText,
    ].join('\n'),
    html: renderEmailShell({
      title,
      preheader:
        'Potwierdź udział ucznia w liście startowej i odbierz kod -50% na pierwsze 2 miesiące Pass E8 Pro.',
      bodyHtml: `
        <h1 class="email-h1" style="margin:0 0 12px 0;font-family:${emailFontSans};font-size:22px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:#F8FAFC;">
          Potwierdź zapis na listę startową
        </h1>
        <p style="margin:0 0 20px 0;font-family:${emailFontSans};font-size:15px;line-height:1.65;color:#CBD5E1;">
          Ten adres został podany jako e-mail rodzica lub opiekuna przy zapisie ucznia do aplikacji
          <strong style="color:#F8FAFC;">Jasne.</strong> Po potwierdzeniu otrzymasz kod na
          <strong style="color:#E8C440;">Pass E8 Pro ze zniżką 50% na pierwsze 2 miesiące</strong>.
        </p>

        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px 0;border-collapse:collapse;">
          <tr>
            <td align="center" bgcolor="#E8C440" style="background-color:#E8C440;border-radius:12px;border-bottom:3px solid #B5920A;">
              <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 26px;font-family:${emailFontSans};font-size:15px;font-weight:800;line-height:1.2;color:#0B0F17;text-decoration:none;border-radius:12px;border:1px solid #E8C440;">
                Potwierdź zapis na liście
              </a>
            </td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0 0 22px 0;border-collapse:collapse;">
          <tr>
            <td style="padding:0;font-family:${emailFontSans};font-size:12px;line-height:1.6;color:#94A3B8;">
              Link jest ważny przez <strong style="color:#CBD5E1;">7 dni</strong>. Jeśli przycisk nie działa, skopiuj ten adres do przeglądarki:<br>
              <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#E8C440;text-decoration:underline;word-break:break-all;">${safeUrl}</a>
            </td>
          </tr>
        </table>

        ${renderFeatureCard('Co zyskuje uczeń w aplikacji Jasne')}

        <p style="margin:18px 0 0 0;font-family:${emailFontSans};font-size:12px;line-height:1.55;color:#94A3B8;">
          Jeśli to nie Ty ani Twoje dziecko zgłaszało zapis, po prostu zignoruj tę wiadomość.
        </p>
      `.trim(),
    }),
  };
}

function buildWelcomeEmail(promoReserved: boolean, promoCode?: string): {
  subject: string;
  text: string;
  html: string;
} {
  const promoLine = promoReserved
    ? `Zarezerwowaliśmy dla Ciebie ofertę ${WAITLIST_PROMO_LABEL}.`
    : 'Powiadomimy Cię w dniu premiery aplikacji.';
  const reservation = promoReserved && promoCode
    ? `Kod rezerwacji: ${promoCode}. Od premiery kod daje 50% zniżki na pierwsze 2 miesiące Pass E8 Pro.`
    : '';
  const subject = promoReserved
    ? `Jesteś na liście startowej Jasne. | ${WAITLIST_PROMO_LABEL}`
    : 'Jesteś na liście startowej Jasne.';
  const safeCode = promoCode ? escapeHtml(promoCode) : '';

  const promoCardHtml = promoReserved && safeCode
    ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#111827" style="width:100%;margin:0 0 20px 0;background-color:#111827;border:1px solid #E8C440;border-radius:14px;border-collapse:separate;">
        <tr>
          <td style="padding:20px;font-family:${emailFontSans};">
            <p style="margin:0 0 12px 0;font-size:13px;line-height:1.4;font-weight:700;color:#E8C440;">
              Pass E8 Pro &middot; -50% na pierwsze 2 miesiące
            </p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0B0F17" style="width:100%;background-color:#0B0F17;border:1px dashed #E8C440;border-radius:10px;border-collapse:separate;">
              <tr>
                <td align="center" style="padding:14px 16px;">
                  <span class="email-code" style="font-family:${emailFontMono};font-size:23px;line-height:1.2;font-weight:800;letter-spacing:0.08em;color:#F8FAFC;">
                    ${safeCode}
                  </span>
                </td>
              </tr>
            </table>
            <p style="margin:12px 0 0 0;font-size:13px;line-height:1.55;color:#CBD5E1;">
              Kod rezerwacji: ${safeCode}. Zachowaj tę wiadomość, ponieważ aktywujesz go w dniu premiery aplikacji.
            </p>
          </td>
        </tr>
      </table>
    `.trim()
    : '';

  return {
    subject,
    text: [
      'Cześć!',
      '',
      'Potwierdzamy Twój zapis na listę startową Jasne. (Egzamin ósmoklasisty).',
      promoLine,
      ...(reservation ? [reservation] : []),
      '',
      'W aplikacji czekają na Ciebie:',
      ...APP_HIGHLIGHTS.map((item) => `- ${item}`),
      '',
      'Bez zobowiązań i bez podawania karty. Odezwiemy się w dniu premiery.',
      '',
      ...footerText,
    ].join('\n'),
    html: renderEmailShell({
      title: subject,
      preheader: promoReserved && safeCode
        ? `Kod ${safeCode} na -50% w Pass E8 Pro jest gotowy. Aktywujesz go w dniu premiery.`
        : 'Potwierdzamy Twój zapis na listę startową Jasne. Odezwiemy się w dniu premiery.',
      bodyHtml: `
        <h1 class="email-h1" style="margin:0 0 12px 0;font-family:${emailFontSans};font-size:22px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:#F8FAFC;">
          Masz miejsce na liście startowej
        </h1>
        <p style="margin:0 0 20px 0;font-family:${emailFontSans};font-size:15px;line-height:1.65;color:#CBD5E1;">
          Dziękujemy za zapis. ${escapeHtml(promoLine)}
        </p>

        ${promoCardHtml}

        ${renderFeatureCard('Co czeka na Ciebie po starcie')}

        <p style="margin:18px 0 0 0;font-family:${emailFontSans};font-size:12px;line-height:1.55;color:#94A3B8;">
          Bez zobowiązań i bez podawania karty. Odezwiemy się w dniu premiery.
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
    requireTLS: !params.secure && params.port === 587,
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
export async function sendWaitlistEmail(
  input: SendWaitlistEmailInput,
): Promise<SendWaitlistEmailResult> {
  const content =
    input.kind === 'guardian_confirm'
      ? buildGuardianEmail(input.confirmUrl)
      : buildWelcomeEmail(input.promoReserved, input.promoCode);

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
  const smtpSenderEmail = smtpUser && normalizeEmail(smtpUser) ? smtpUser : fromEmail;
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
      to: input.to,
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
      to: input.to,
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
      to: input.to,
      ...content,
    }));
    if (sent) return { sent, provider };
  }

  if (provider === 'none' && process.env.NODE_ENV !== 'production') {
    console.info(`[waitlist-mailer] Tryb lokalny. Pominięto wiadomość typu ${input.kind}.`);
  }

  return { sent: false, provider };
}
