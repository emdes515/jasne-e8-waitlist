import { ImageResponse } from 'next/og';
import { brandThemes } from '../src/lib/brandTokens';

export const alt = 'Jasne. — Egzamin ósmoklasisty. Lista startowa · Pass E8 Pro -50%';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function SocialImage() {
  const { canvas, textPrimary, accentPrimary, accentText } = brandThemes.nocturne;

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 88px',
        background: canvas,
        borderTop: `12px solid ${accentPrimary}`,
        color: textPrimary,
      }}
    >
      <div style={{ color: accentText, fontSize: 112, fontWeight: 700, letterSpacing: '-0.06em' }}>
        Jasne.
      </div>
      <div style={{ fontSize: 68, letterSpacing: '-0.04em', marginTop: 14 }}>
        — Egzamin ósmoklasisty
      </div>
      <div style={{ fontSize: 36, color: accentText, marginTop: 56 }}>
        Lista startowa · Pass E8 Pro -50%
      </div>
    </div>,
    size,
  );
}
