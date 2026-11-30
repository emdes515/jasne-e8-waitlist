import { normalizeEmail, WAITLIST_PROMO_LABEL } from './waitlist';

const siteOrigin = 'https://e8jasne.pl';
const contactEmail = 'kontakt@e8jasne.pl';

const footerText = [
  `Zespół Jasne. · ${siteOrigin}`,
  `Polityka prywatności: ${siteOrigin}/prywatnosc`,
  `Regulamin: ${siteOrigin}/prywatnosc#regulamin`,
  `Zgodę możesz wycofać w każdej chwili, pisząc na ${contactEmail}.`,
];

const footerHtml = `
  <div style="padding:14px 28px;border-top:1px solid #24324E;font-size:12px;line-height:1.5;color:#94A3B8;">
    Jasne. · <a href="${siteOrigin}" style="color:inherit;">e8jasne.pl</a> ·
    <a href="${siteOrigin}/prywatnosc" style="color:inherit;">Polityka prywatności</a> ·
    <a href="${siteOrigin}/prywatnosc#regulamin" style="color:inherit;">Regulamin</a><br>
    Zgodę możesz wycofać w każdej chwili, pisząc na <a href="mailto:${contactEmail}" style="color:inherit;">${contactEmail}</a>.
  </div>
`;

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

function buildGuardianEmail(confirmUrl: string): {
  subject: string;
  text: string;
  html: string;
} {
  const safeUrl = escapeHtml(confirmUrl);
  return {
    subject: 'Potwierdź zapis na listę startową Jasne.',
    text: [
      'Cześć!',
      '',
      'Ten adres został podany jako e-mail rodzica lub opiekuna przy zapisie na listę startową aplikacji Jasne. (Egzamin ósmoklasisty).',
      '',
      'Aby potwierdzić zapis, otwórz poniższy link (ważny 7 dni). Po potwierdzeniu otrzymasz kod na Pass E8 Pro ze zniżką 50% na pierwsze 2 miesiące.',
      confirmUrl,
      '',
      'Co daje aplikacja Jasne?',
      '- Prawdziwe zadania z arkuszy CKE (matematyka, polski, angielski)',
      '- AI Tutor, który podpowiada krok po kroku i ocenia rozwiązania',
      '- Krótkie sesje po 10 minut dziennie i Bank błędów',
      '',
      'Jeśli to nie Ty lub Twoje dziecko zgłaszało zapis, po prostu zignoruj tę wiadomość.',
      '',
      ...footerText,
    ].join('\n'),
    html: `
      <div style="font-family:'Plus Jakarta Sans',Inter,Arial,sans-serif;background:#080C16;color:#F8FAFC;padding:36px 16px;">
        <div style="max-width:540px;margin:0 auto;background:#11192B;border:1px solid #24324E;border-radius:20px;overflow:hidden;">
          <div style="height:4px;background:#FFB800;"></div>
          <div style="padding:32px 28px;">
            <div style="margin:0 0 18px;">
              <span style="font-size:22px;font-weight:800;color:#FFC933;letter-spacing:-0.02em;">Jasne.</span>
              <span style="display:block;font-size:12px;color:#94A3B8;margin-top:2px;">Egzamin ósmoklasisty</span>
            </div>
            <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#F8FAFC;">Potwierdź zapis na listę startową</h1>
            <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#CBD5E1;">
              Ten adres został podany jako e-mail rodzica lub opiekuna przy zapisie do aplikacji <strong style="color:#F8FAFC;">Jasne.</strong>
              Po potwierdzeniu otrzymasz kod na <strong style="color:#FFC933;">Pass E8 Pro ze zniżką 50% na pierwsze 2 miesiące</strong>.
            </p>
            <div style="margin:24px 0;">
              <a href="${safeUrl}" style="display:inline-block;background:#FFB800;color:#080C16;text-decoration:none;font-weight:800;font-size:14px;padding:14px 24px;border-radius:14px;border-bottom:3px solid #B45309;">
                Otwórz formularz potwierdzenia
              </a>
            </div>
            <div style="background:#080C16;border:1px solid #24324E;border-radius:14px;padding:16px;margin:20px 0 0;">
              <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#FFC933;">Co zyskuje uczeń w aplikacji Jasne?</p>
              <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.65;color:#94A3B8;">
                <li>Prawdziwe zadania CKE z matematyki, polskiego i angielskiego</li>
                <li>AI Tutor, który prowadzi krok po kroku i ocenia rozwiązania</li>
                <li>Krótkie sesje po 10 minut dziennie oraz automatyczny Bank błędów</li>
              </ul>
            </div>
            <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#94A3B8;">
              Link jest ważny przez 7 dni. Jeśli nie zgłaszałeś(-aś) zapisu, po prostu zignoruj tę wiadomość.
            </p>
          </div>
          ${footerHtml}
        </div>
      </div>
    `.trim(),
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

  return {
    subject: promoReserved ? `Jesteś na liście startowej Jasne. | ${WAITLIST_PROMO_LABEL}` : 'Jesteś na liście startowej Jasne.',
    text: [
      'Cześć!',
      '',
      'Potwierdzamy Twój zapis na listę startową Jasne. (Egzamin ósmoklasisty).',
      promoLine,
      ...(reservation ? [reservation] : []),
      '',
      'W aplikacji czekają na Ciebie:',
      '- Prawdziwe zadania CKE z matematyki, polskiego i angielskiego',
      '- AI Tutor, który pomaga krok po kroku i ocenia zadania',
      '- Krótkie sesje po 10 minut dziennie',
      '',
      'Bez zobowiązań i bez podawania karty — odezwiemy się na start.',
      '',
      ...footerText,
    ].join('\n'),
    html: `
      <div style="font-family:'Plus Jakarta Sans',Inter,Arial,sans-serif;background:#080C16;color:#F8FAFC;padding:36px 16px;">
        <div style="max-width:540px;margin:0 auto;background:#11192B;border:1px solid #24324E;border-radius:20px;overflow:hidden;">
          <div style="height:4px;background:#FFB800;"></div>
          <div style="padding:32px 28px;">
            <div style="margin:0 0 18px;">
              <span style="font-size:22px;font-weight:800;color:#FFC933;letter-spacing:-0.02em;">Jasne.</span>
              <span style="display:block;font-size:12px;color:#94A3B8;margin-top:2px;">Egzamin ósmoklasisty</span>
            </div>
            <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#F8FAFC;">Miejsce na liście startowej potwierdzone</h1>
            <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#CBD5E1;">
              Dziękujemy za zapis! ${escapeHtml(promoLine)}
            </p>
            ${reservation ? `<p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#FFC933;">${escapeHtml(reservation)}</p>` : ''}
            <div style="background:#080C16;border:1px solid #24324E;border-radius:14px;padding:16px;margin:0 0 18px;">
              <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:#FFC933;">Co czeka na Ciebie po starcie?</p>
              <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.65;color:#94A3B8;">
                <li>Prawdziwe zadania CKE z matematyki, polskiego i angielskiego</li>
                <li>AI Tutor, który podpowiada krok po kroku i ocenia rozwiązania</li>
                <li>Krótkie sesje po 10 minut dziennie i Bank błędów</li>
              </ul>
            </div>
            <p style="margin:0;font-size:12px;line-height:1.5;color:#94A3B8;">
              Bez zobowiązań i bez podawania karty.
            </p>
          </div>
          ${footerHtml}
        </div>
      </div>
    `.trim(),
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
