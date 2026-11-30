import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { brandGold, brandPhoto, brandThemes } from '../src/lib/brandTokens';

export const alt =
  'Jasne. E8 — Przygotuj się do E8 bez stresu. Matematyka, polski i angielski z AI Tutorem Lumi · -50% na start';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const NOCTURNE_BG = '#070A0F';
const NOCTURNE_CARD = '#0F1624';

function loadFont(relativePath: string) {
  return readFile(path.join(process.cwd(), relativePath));
}

export default async function SocialImage() {
  const [
    jakartaLatin800,
    jakartaLatinExt800,
    jakartaLatin700,
    jakartaLatinExt700,
    interLatin500,
    interLatinExt500,
    interLatin700,
    interLatinExt700,
  ] = await Promise.all([
    loadFont('node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-800-normal.woff'),
    loadFont('node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-ext-800-normal.woff'),
    loadFont('node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff'),
    loadFont('node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-ext-700-normal.woff'),
    loadFont('node_modules/@fontsource/inter/files/inter-latin-500-normal.woff'),
    loadFont('node_modules/@fontsource/inter/files/inter-latin-ext-500-normal.woff'),
    loadFont('node_modules/@fontsource/inter/files/inter-latin-700-normal.woff'),
    loadFont('node_modules/@fontsource/inter/files/inter-latin-ext-700-normal.woff'),
  ]);

  const { textPrimary, textSecondary, borderSubtle, borderEdge } = brandThemes.nocturne;
  const displayFont = '"Plus Jakarta Sans", "Plus Jakarta Sans Ext"';
  const bodyFont = '"Inter", "Inter Ext"';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          background: `linear-gradient(135deg, ${NOCTURNE_BG} 0%, #0B111E 55%, ${NOCTURNE_CARD} 100%)`,
          color: textPrimary,
          fontFamily: bodyFont,
          padding: '54px 64px',
          justifyContent: 'space-between',
          alignItems: 'center',
          overflow: 'hidden',
        }}
      >
        {/* Górny pasek akcentu marki */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 8,
            background: `linear-gradient(90deg, ${brandPhoto.gold} 0%, ${brandGold.highlight} 50%, ${brandGold.shadow} 100%)`,
            display: 'flex',
          }}
        />

        {/* Delikatna poświata wokół Lumi */}
        <div
          style={{
            position: 'absolute',
            right: -28,
            top: 30,
            width: 540,
            height: 540,
            borderRadius: 9999,
            background:
              'radial-gradient(circle, rgba(232,196,64,0.18) 0%, rgba(232,196,64,0.04) 45%, rgba(7,10,15,0) 72%)',
            display: 'flex',
          }}
        />

        {/* Lewa kolumna: marka, obietnica i CTA */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            height: '100%',
            width: 690,
          }}
        >
          {/* Logo Jasne. + odznaka E8 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <svg width="58" height="58" viewBox="0 0 80 80" fill="none">
              <defs>
                <linearGradient id="ogGold" x1="18" y1="8" x2="62" y2="72" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor={brandGold.highlight} />
                  <stop offset="55%" stopColor={brandGold.primary} />
                  <stop offset="100%" stopColor={brandGold.shadow} />
                </linearGradient>
              </defs>
              <path
                d="M 40 7.5 C 27.6 7.5, 19.0 16.4, 19.0 27.5 C 19.0 34.4, 22.8 39.2, 26.2 43.2 C 27.9 45.2, 28.6 47.4, 28.9 49.4 C 29.1 50.6, 29.9 51.3, 31.2 51.3 L 48.8 51.3 C 50.1 51.3, 50.9 50.6, 51.1 49.4 C 51.4 47.4, 52.1 45.2, 53.8 43.2 C 57.2 39.2, 61.0 34.4, 61.0 27.5 C 61.0 16.4, 52.4 7.5, 40 7.5 Z"
                stroke="url(#ogGold)"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 38.4 17.5 C 38.4 14.8, 35.0 13.6, 32.4 14.9 C 30.2 13.9, 26.8 15.8, 27.2 18.8 C 24.4 20.1, 23.9 24.3, 26.4 26.6 C 24.5 29.4, 25.6 33.8, 28.9 34.8 C 29.4 37.9, 33.3 39.8, 36.2 38.2 C 37.5 38.2, 38.4 37.2, 38.4 35.7 L 38.4 17.5 Z"
                stroke="url(#ogGold)"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 41.6 17.5 C 41.6 14.8, 45.0 13.6, 47.6 14.9 C 49.8 13.9, 53.2 15.8, 52.8 18.8 C 55.6 20.1, 56.1 24.3, 53.6 26.6 C 55.5 29.4, 54.4 33.8, 51.1 34.8 C 50.6 37.9, 46.7 39.8, 43.8 38.2 C 42.5 38.2, 41.6 37.2, 41.6 35.7 L 41.6 17.5 Z"
                stroke="url(#ogGold)"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M 34.8 19.6 C 32.6 19.6, 31.3 21.3, 32.2 23.1" stroke="url(#ogGold)" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 45.2 19.6 C 47.4 19.6, 48.7 21.3, 47.8 23.1" stroke="url(#ogGold)" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 27.6 26.7 C 29.8 26.4, 31.4 27.7, 31.4 29.6" stroke="url(#ogGold)" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 52.4 26.7 C 50.2 26.4, 48.6 27.7, 48.6 29.6" stroke="url(#ogGold)" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 35.4 31.4 C 33.6 31.4, 32.5 32.9, 33.3 34.4" stroke="url(#ogGold)" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 44.6 31.4 C 46.4 31.4, 47.5 32.9, 46.7 34.4" stroke="url(#ogGold)" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="29.4" y1="57.2" x2="50.6" y2="54.5" stroke="url(#ogGold)" strokeWidth="3.6" strokeLinecap="round" />
              <line x1="31.3" y1="63.0" x2="48.7" y2="60.8" stroke="url(#ogGold)" strokeWidth="3.6" strokeLinecap="round" />
              <path
                d="M 35.8 66.8 L 44.2 65.8 C 43.9 68.8, 42.2 70.6, 40 70.6 C 37.8 70.6, 36.1 69.0, 35.8 66.8 Z"
                fill="url(#ogGold)"
              />
            </svg>

            <span
              style={{
                fontFamily: displayFont,
                fontSize: 48,
                fontWeight: 800,
                color: brandGold.highlight,
                letterSpacing: '-0.03em',
              }}
            >
              Jasne.
            </span>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: brandPhoto.gold,
                color: NOCTURNE_BG,
                borderBottom: `4px solid ${brandGold.shadow}`,
                borderRadius: 10,
                padding: '6px 14px',
                fontFamily: displayFont,
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: '0.02em',
                marginLeft: 4,
              }}
            >
              E8
            </div>
          </div>

          {/* Główny nagłówek + podtytuł */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                fontFamily: displayFont,
                fontSize: 64,
                fontWeight: 800,
                lineHeight: 1.06,
                letterSpacing: '-0.03em',
                color: textPrimary,
              }}
            >
              <span>Przygotuj się do E8</span>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <span style={{ color: brandGold.highlight, whiteSpace: 'nowrap' }}>bez stresu</span>
                <svg width="295" height="14" viewBox="0 0 295 14" fill="none" style={{ marginTop: 4 }}>
                  <path
                    d="M 3 10.5 Q 147 2 292 9.5"
                    stroke={brandPhoto.gold}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            <div
              style={{
                fontSize: 27,
                fontWeight: 500,
                lineHeight: 1.4,
                color: '#CBD5E1',
                maxWidth: 640,
              }}
            >
              Matematyka, polski i angielski z AI Tutorem Lumi
            </div>
          </div>

          {/* Pasek oferty i domeny */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: brandPhoto.gold,
                color: NOCTURNE_BG,
                borderBottom: `5px solid ${brandGold.shadow}`,
                borderRadius: 14,
                padding: '12px 24px',
                fontFamily: displayFont,
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: '-0.01em',
              }}
            >
              -50% na start · Pass E8 Pro
            </div>
            <span
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: textSecondary,
                letterSpacing: '0.01em',
              }}
            >
              www.e8jasne.pl
            </span>
          </div>
        </div>

        {/* Prawa karta: maskotka Lumi w stylu Tactile 3D */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: 350,
            height: 450,
            borderRadius: 34,
            background: `linear-gradient(180deg, #131C31 0%, ${NOCTURNE_CARD} 100%)`,
            border: `2px solid ${borderSubtle}`,
            borderBottom: `8px solid ${borderEdge}`,
            padding: '28px 26px 32px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: 'rgba(232,196,64,0.14)',
              border: '1px solid rgba(232,196,64,0.4)',
              borderRadius: 999,
              padding: '7px 18px',
              fontSize: 20,
              fontWeight: 700,
              color: brandGold.highlight,
            }}
          >
            AI Tutor Lumi
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
            }}
          >
            <div
              style={{
                position: 'absolute',
                width: 210,
                height: 210,
                borderRadius: 9999,
                background:
                  'radial-gradient(circle, rgba(242,202,36,0.22) 0%, rgba(242,202,36,0) 70%)',
                display: 'flex',
              }}
            />
            <svg width="224" height="214" viewBox="-10 -8 220 210" fill="none">
              <defs>
                <radialGradient id="ogLumiGrad" cx="38%" cy="30%" r="68%">
                  <stop offset="0%" stopColor={brandGold.coreLight} />
                  <stop offset="45%" stopColor={brandGold.primary} />
                  <stop offset="100%" stopColor={brandPhoto.gold} />
                </radialGradient>
                <radialGradient id="ogCheekGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FB7185" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#FB7185" stopOpacity="0" />
                </radialGradient>
              </defs>
              <ellipse cx="100" cy="184" rx="42" ry="8.5" fill={borderEdge} opacity="0.45" />
              <circle
                cx="100"
                cy="104"
                r="76"
                stroke={brandPhoto.gold}
                strokeWidth="3.5"
                strokeDasharray="12 8"
                opacity="0.22"
              />
              <ellipse
                cx="36"
                cy="88"
                rx="13"
                ry="9"
                transform="rotate(-15 36 88)"
                fill={brandGold.primary}
                stroke={brandGold.solarEdge}
                strokeWidth="4"
              />
              <ellipse
                cx="164"
                cy="88"
                rx="13"
                ry="9"
                transform="rotate(15 164 88)"
                fill={brandGold.primary}
                stroke={brandGold.solarEdge}
                strokeWidth="4"
              />
              <path
                d="M100 30 C115 48 152 72 152 115 C152 146 130 166 100 166 C70 166 48 146 48 115 C48 72 85 48 100 30 Z"
                fill="url(#ogLumiGrad)"
                stroke={brandGold.solarEdge}
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <path
                d="M66 144 C76 156 124 156 134 144"
                stroke={brandGold.highlight}
                strokeOpacity="0.6"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M100 16 C108 27 112 36 100 44 C88 36 92 27 100 16 Z"
                fill={brandGold.coreLight}
                stroke={brandGold.solarEdge}
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <ellipse
                cx="78"
                cy="72"
                rx="14"
                ry="7"
                transform="rotate(-25 78 72)"
                fill="#FFFFFF"
                opacity="0.55"
              />
              <ellipse cx="68" cy="118" rx="11" ry="6.5" fill="url(#ogCheekGrad)" />
              <ellipse cx="132" cy="118" rx="11" ry="6.5" fill="url(#ogCheekGrad)" />
              <path
                d="M70 104 Q80 92 90 104"
                stroke="#0F172A"
                strokeWidth="5.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M110 104 Q120 92 130 104"
                stroke="#0F172A"
                strokeWidth="5.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M88 120 Q100 135 112 120 Z"
                fill="#0F172A"
                stroke="#0F172A"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M35 52 L38 44 L41 52 L49 55 L41 58 L38 66 L35 58 L27 55 Z" fill={brandGold.primary} />
              <path d="M162 46 L164 40 L166 46 L172 48 L166 50 L164 56 L162 50 L156 48 Z" fill={brandGold.primary} />
            </svg>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <span
              style={{
                fontFamily: displayFont,
                fontSize: 25,
                fontWeight: 800,
                color: textPrimary,
                letterSpacing: '-0.02em',
              }}
            >
              10 min dziennie
            </span>
            <span style={{ fontSize: 19, fontWeight: 500, color: textSecondary }}>
              Zadania CKE krok po kroku
            </span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Plus Jakarta Sans', data: jakartaLatin800, weight: 800, style: 'normal' },
        { name: 'Plus Jakarta Sans Ext', data: jakartaLatinExt800, weight: 800, style: 'normal' },
        { name: 'Plus Jakarta Sans', data: jakartaLatin700, weight: 700, style: 'normal' },
        { name: 'Plus Jakarta Sans Ext', data: jakartaLatinExt700, weight: 700, style: 'normal' },
        { name: 'Inter', data: interLatin500, weight: 500, style: 'normal' },
        { name: 'Inter Ext', data: interLatinExt500, weight: 500, style: 'normal' },
        { name: 'Inter', data: interLatin700, weight: 700, style: 'normal' },
        { name: 'Inter Ext', data: interLatinExt700, weight: 700, style: 'normal' },
      ],
    },
  );
}
