/** Kanoniczne wartości sRGB marki JASNE E8. Zasoby statyczne odwzorowują je bezpośrednio. */
export const brandPhoto = {
  gold: '#E8C440',
  paper: '#ECECEB',
} as const;

export const brandGold = {
  highlight: '#F7D74C',
  primary: '#F2CA24',
  solarPrimary: '#ECC42A',
  shadow: '#B5920A',
  solarEdge: '#9E7C00',
  ink: '#735800',
  coreLight: '#FFF3AB',
} as const;

/** Role interfejsu odzwierciedlone w app/globals.css. */
export const brandThemes = {
  nocturne: {
    canvas: '#080C16',
    surface: '#11192B',
    elevated: '#19243D',
    borderSubtle: '#24324E',
    borderControl: '#64748B',
    borderEdge: '#050811',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    accentPrimary: brandGold.primary,
    accentEdge: brandGold.shadow,
    onAccent: '#080C16',
    accentText: brandGold.highlight,
    dangerText: '#FB7185',
  },
  solar: {
    canvas: '#FAF8F2',
    surface: '#FFFFFF',
    elevated: '#F7F5EE',
    borderSubtle: '#E5E1D5',
    borderControl: '#817965',
    borderEdge: '#D3CCBC',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    accentPrimary: brandGold.solarPrimary,
    accentEdge: brandGold.solarEdge,
    onAccent: '#0F172A',
    accentText: brandGold.ink,
    dangerText: '#BE123C',
  },
} as const;
