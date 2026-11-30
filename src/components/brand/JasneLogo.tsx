'use client';

import React, { useId, useState } from 'react';
import { motion } from 'motion/react';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { SPRING_TACTILE } from '../../lib/motionPresets';

export type BulbAnimationMode = 'none' | 'subtle' | 'ignition' | 'loading';

export interface JasneBulbMarkProps {
  size?: number;
  animated?: BulbAnimationMode;
  framed?: boolean;
  sparkTrigger?: number;
  className?: string;
}

const EASE_OUT_CUBIC = [0.22, 1, 0.36, 1] as const;

/** Kontur żarówki otwartej (wzór: nowe logo Jasne.) */
const BULB_OUTLINE_PATH =
  'M 40 7.5 C 27.6 7.5, 19.0 16.4, 19.0 27.5 C 19.0 34.4, 22.8 39.2, 26.2 43.2 C 27.9 45.2, 28.6 47.4, 28.9 49.4 C 29.1 50.6, 29.9 51.3, 31.2 51.3 L 48.8 51.3 C 50.1 51.3, 50.9 50.6, 51.1 49.4 C 51.4 47.4, 52.1 45.2, 53.8 43.2 C 57.2 39.2, 61.0 34.4, 61.0 27.5 C 61.0 16.4, 52.4 7.5, 40 7.5 Z';

/** Lewa i prawa półkula mózgu (symetryczne względem x = 40) */
const BRAIN_LEFT_PATH =
  'M 38.4 17.5 C 38.4 14.8, 35.0 13.6, 32.4 14.9 C 30.2 13.9, 26.8 15.8, 27.2 18.8 C 24.4 20.1, 23.9 24.3, 26.4 26.6 C 24.5 29.4, 25.6 33.8, 28.9 34.8 C 29.4 37.9, 33.3 39.8, 36.2 38.2 C 37.5 38.2, 38.4 37.2, 38.4 35.7 L 38.4 17.5 Z';

const BRAIN_RIGHT_PATH =
  'M 41.6 17.5 C 41.6 14.8, 45.0 13.6, 47.6 14.9 C 49.8 13.9, 53.2 15.8, 52.8 18.8 C 55.6 20.1, 56.1 24.3, 53.6 26.6 C 55.5 29.4, 54.4 33.8, 51.1 34.8 C 50.6 37.9, 46.7 39.8, 43.8 38.2 C 42.5 38.2, 41.6 37.2, 41.6 35.7 L 41.6 17.5 Z';

/** Wewnętrzne zawijasy kory mózgowej */
const BRAIN_FOLDS = [
  'M 34.8 19.6 C 32.6 19.6, 31.3 21.3, 32.2 23.1',
  'M 45.2 19.6 C 47.4 19.6, 48.7 21.3, 47.8 23.1',
  'M 27.6 26.7 C 29.8 26.4, 31.4 27.7, 31.4 29.6',
  'M 52.4 26.7 C 50.2 26.4, 48.6 27.7, 48.6 29.6',
  'M 35.4 31.4 C 33.6 31.4, 32.5 32.9, 33.3 34.4',
  'M 44.6 31.4 C 46.4 31.4, 47.5 32.9, 46.7 34.4',
] as const;

/** Skośny gwint śrubowy pod żarówką */
const SCREW_THREADS = [
  { x1: 29.4, y1: 57.2, x2: 50.6, y2: 54.5 },
  { x1: 31.3, y1: 63.0, x2: 48.7, y2: 60.8 },
] as const;

/**
 * Zwektoryzowane logo JASNE: konturowa żarówka z symetrycznym mózgiem i skośnym gwintem.
 * Wyłącznie GPU transform / opacity / pathLength, pełne wsparcie prefers-reduced-motion.
 */
export function JasneBulbMark({
  size = 36,
  animated = 'subtle',
  framed = false,
  sparkTrigger = 0,
  className = '',
}: JasneBulbMarkProps) {
  const uid = useId().replace(/:/g, '');
  const prefersReduced = useHydrationSafeReducedMotion();
  const mode: BulbAnimationMode = prefersReduced ? 'none' : animated;
  const isIgniting = mode === 'loading' || mode === 'ignition';

  const goldStrokeId = `jasne-gold-${uid}`;
  const haloId = `jasne-halo-${uid}`;
  const innerSize = framed ? Math.round(size * 0.8) : size;

  const svgElement = (
    <svg
      width={innerSize}
      height={innerSize}
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className={framed ? 'overflow-visible' : `shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={goldStrokeId} x1="18" y1="8" x2="62" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--brand-logo-highlight)" />
          <stop offset="55%" stopColor="var(--accent-primary)" />
          <stop offset="100%" stopColor="var(--accent-primary-edge)" />
        </linearGradient>

        <radialGradient id={haloId} cx="50%" cy="40%" r="50%">
          <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.16" />
          <stop offset="65%" stopColor="var(--accent-primary)" stopOpacity="0.04" />
          <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Dyskretne statyczne ciepło w tle */}
      <motion.circle
        cx="40"
        cy="32"
        r="28"
        fill={`url(#${haloId})`}
        initial={isIgniting ? { opacity: 0 } : false}
        animate={{ opacity: 0.6 }}
        transition={isIgniting ? { duration: 0.3, delay: 0.14, ease: EASE_OUT_CUBIC } : undefined}
      />

      {/* Jednorazowy impuls przy interakcji */}
      {sparkTrigger > 0 && !prefersReduced && (
        <motion.circle
          key={`burst-${sparkTrigger}`}
          cx="40"
          cy="31"
          r="20"
          stroke="var(--accent-primary)"
          strokeWidth="2.2"
          initial={{ scale: 0.82, opacity: 0.72 }}
          animate={{ scale: 1.42, opacity: 0 }}
          transition={{ duration: 0.34, ease: EASE_OUT_CUBIC }}
          style={{ transformOrigin: '40px 31px' }}
        />
      )}

      <motion.g
        initial={isIgniting ? { opacity: 0, scale: 0.94 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={isIgniting ? { duration: 0.24, ease: EASE_OUT_CUBIC } : undefined}
        style={{
          transformOrigin: '40px 40px',
          filter: 'drop-shadow(0 1px 0 var(--brand-logo-outline))',
        }}
      >
        {/* Zewnętrzny kontur żarówki (podkład obrysu zapewnia kontrast ≥ 3:1 w Solar Light) */}
        <motion.path
          d={BULB_OUTLINE_PATH}
          stroke="var(--brand-logo-outline)"
          strokeWidth="5.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={isIgniting ? { pathLength: 0.2, opacity: 0.4 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={isIgniting ? { duration: 0.34, ease: EASE_OUT_CUBIC } : undefined}
        />
        <motion.path
          d={BULB_OUTLINE_PATH}
          stroke={`url(#${goldStrokeId})`}
          strokeWidth="4.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={isIgniting ? { pathLength: 0.2, opacity: 0.4 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={isIgniting ? { duration: 0.34, ease: EASE_OUT_CUBIC } : undefined}
        />

        {/* Półkule mózgu */}
        <motion.path
          d={BRAIN_LEFT_PATH}
          stroke={`url(#${goldStrokeId})`}
          strokeWidth="2.55"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={isIgniting ? { pathLength: 0, opacity: 0.35 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={isIgniting ? { duration: 0.32, delay: 0.08, ease: EASE_OUT_CUBIC } : undefined}
        />
        <motion.path
          d={BRAIN_RIGHT_PATH}
          stroke={`url(#${goldStrokeId})`}
          strokeWidth="2.55"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={isIgniting ? { pathLength: 0, opacity: 0.35 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={isIgniting ? { duration: 0.32, delay: 0.08, ease: EASE_OUT_CUBIC } : undefined}
        />

        {/* Wewnętrzne zawijasy mózgu */}
        {BRAIN_FOLDS.map((fold, idx) => (
          <motion.path
            key={idx}
            d={fold}
            stroke={`url(#${goldStrokeId})`}
            strokeWidth="2.35"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={isIgniting ? { pathLength: 0, opacity: 0 } : false}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={
              isIgniting
                ? { duration: 0.22, delay: 0.16 + idx * 0.025, ease: EASE_OUT_CUBIC }
                : undefined
            }
          />
        ))}

        {/* Delikatny impuls aktywności mózgu w trybie loading */}
        {mode === 'loading' && (
          <motion.g
            initial={{ opacity: 0.15 }}
            animate={{ opacity: [0.15, 0.85, 0.15] }}
            transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path
              d={BRAIN_LEFT_PATH}
              stroke="var(--accent-text)"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={BRAIN_RIGHT_PATH}
              stroke="var(--accent-text)"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.g>
        )}

        {/* Skośny gwint śrubowy + stopka */}
        {SCREW_THREADS.map((thread, idx) => (
          <motion.line
            key={idx}
            x1={thread.x1}
            y1={thread.y1}
            x2={thread.x2}
            y2={thread.y2}
            stroke={`url(#${goldStrokeId})`}
            strokeWidth="3.6"
            strokeLinecap="round"
            initial={isIgniting ? { opacity: 0, scaleX: 0.7 } : false}
            animate={{ opacity: 1, scaleX: 1 }}
            transition={
              isIgniting
                ? { duration: 0.2, delay: 0.2 + idx * 0.04, ease: EASE_OUT_CUBIC }
                : undefined
            }
            style={{ transformOrigin: '40px 60px' }}
          />
        ))}

        <path
          d="M 35.8 66.8 L 44.2 65.8 C 43.9 68.8, 42.2 70.6, 40 70.6 C 37.8 70.6, 36.1 69.0, 35.8 66.8 Z"
          fill={`url(#${goldStrokeId})`}
        />
      </motion.g>
    </svg>
  );

  if (!framed) {
    return svgElement;
  }

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 rounded-xl bg-[var(--bg-surface)] border-2 border-[var(--accent-primary-edge)] shadow-[0_3px_0_0_var(--accent-primary-edge)] ${className}`}
      style={{ width: size, height: size }}
    >
      {svgElement}
    </span>
  );
}

export interface JasneLogoProps {
  size?: 'sm' | 'md' | 'lg';
  animated?: 'none' | 'subtle' | 'ignition';
  showSubtitle?: boolean;
  hideSubtitleOnMobile?: boolean;
  showE8Badge?: boolean;
  interactive?: boolean;
  ariaLabel?: string;
  onClick?: () => void;
  className?: string;
}

const LOGO_SIZE_MAP: Record<
  NonNullable<JasneLogoProps['size']>,
  {
    markSize: number;
    titleClass: string;
    badgeClass: string;
    subtitleClass: string;
    gapClass: string;
  }
> = {
  sm: {
    markSize: 44,
    titleClass: 'text-xl sm:text-[1.35rem]',
    badgeClass: 'px-1.5 py-0.5 text-[10px]',
    subtitleClass: 'text-[11px]',
    gapClass: 'gap-2',
  },
  md: {
    markSize: 52,
    titleClass: 'text-2xl',
    badgeClass: 'px-1.5 py-0.5 text-[11px]',
    subtitleClass: 'text-xs',
    gapClass: 'gap-2.5',
  },
  lg: {
    markSize: 64,
    titleClass: 'text-3xl sm:text-[2rem]',
    badgeClass: 'px-2 py-0.5 text-xs',
    subtitleClass: 'text-xs',
    gapClass: 'gap-3',
  },
};

/**
 * Poziomy znak marki Jasne. z wektorową żarówką-mózgiem (bez ramki).
 */
export function JasneLogo({
  size = 'md',
  animated = 'subtle',
  showSubtitle = false,
  hideSubtitleOnMobile = false,
  showE8Badge = false,
  interactive = false,
  ariaLabel = 'Jasne. E8',
  onClick,
  className = '',
}: JasneLogoProps) {
  const prefersReduced = useHydrationSafeReducedMotion();
  const [sparkTrigger, setSparkTrigger] = useState(0);
  const cfg = LOGO_SIZE_MAP[size];

  const triggerSpark = () => {
    setSparkTrigger((t) => t + 1);
  };

  const content = (
    <span className={`inline-flex items-center ${cfg.gapClass}`}>
      <JasneBulbMark
        size={cfg.markSize}
        animated={animated}
        framed={false}
        sparkTrigger={sparkTrigger}
      />
      <span className="flex flex-col text-left">
        <span className="inline-flex items-center gap-1.5 leading-none">
          <span
            className={`text-[var(--accent-text)] font-extrabold font-display tracking-tight ${cfg.titleClass}`}
          >
            Jasne.
          </span>
          {showE8Badge && (
            <span
              className={`rounded-md bg-[var(--accent-primary)] text-[var(--on-accent)] border border-[var(--accent-primary-edge)] font-black font-display leading-none ${cfg.badgeClass}`}
            >
              E8
            </span>
          )}
        </span>
        {showSubtitle && (
          <span
            className={`font-medium text-[var(--text-secondary)] mt-0.5 ${
              hideSubtitleOnMobile ? 'hidden sm:inline' : ''
            } ${cfg.subtitleClass}`}
          >
            Egzamin ósmoklasisty
          </span>
        )}
      </span>
    </span>
  );

  if (!interactive) {
    return <div className={`inline-flex items-center ${className}`}>{content}</div>;
  }

  return (
    <motion.button
      type="button"
      onClick={() => {
        triggerSpark();
        onClick?.();
      }}
      onHoverStart={prefersReduced ? undefined : triggerSpark}
      whileTap={prefersReduced ? undefined : { scale: 0.97 }}
      transition={SPRING_TACTILE}
      aria-label={ariaLabel}
      className={`inline-flex items-center rounded-2xl cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${className}`}
    >
      {content}
    </motion.button>
  );
}
