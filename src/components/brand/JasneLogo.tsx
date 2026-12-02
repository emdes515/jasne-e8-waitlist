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

/** Ciągły kontur żarówki z symetrycznym żarnikiem Y/M (logo Jasne.) */
const BULB_FILAMENT_PATH =
  'M 40 9.0 C 50.8 9.0, 59.5 17.7, 59.5 28.5 C 59.5 34.8, 56.8 39.2, 53.9 43.2 C 51.4 46.7, 50.2 49.0, 49.9 51.3 C 49.7 52.8, 48.8 53.8, 47.2 53.8 L 44.2 53.8 C 43.2 53.8, 42.8 53.3, 42.8 52.3 L 42.8 46.8 C 42.8 43.4, 45.2 38.6, 47.5 32.8 C 48.1 31.4, 47.0 30.4, 45.7 31.5 L 40.9 35.8 C 40.3 36.3, 39.7 36.3, 39.1 35.8 L 34.3 31.5 C 33.0 30.4, 31.9 31.4, 32.5 32.8 C 34.8 38.6, 37.2 43.4, 37.2 46.8 L 37.2 52.3 C 37.2 53.3, 36.8 53.8, 35.8 53.8 L 32.8 53.8 C 31.2 53.8, 30.3 52.8, 30.1 51.3 C 29.8 49.0, 28.6 46.7, 26.1 43.2 C 23.2 39.2, 20.5 34.8, 20.5 28.5 C 20.5 17.7, 29.2 9.0, 40 9.0 Z';

/** Wewnętrzny koncentryczny łuk u góry bańki */
const INNER_ARC_PATH = 'M 26.5 30.2 A 13.6 13.4 0 1 1 53.5 30.2';

/** Dwa skośne paski gwintu pod bańką */
const SCREW_THREADS = [
  { x1: 31.0, y1: 59.9, x2: 49.0, y2: 57.8 },
  { x1: 31.5, y1: 65.2, x2: 48.5, y2: 63.1 },
] as const;

/** Dolny styk gwintu */
const BASE_CONTACT_PATH =
  'M 34.8 68.4 L 45.2 68.4 C 44.8 70.6, 42.6 71.8, 40 71.8 C 37.4 71.8, 35.2 70.6, 34.8 68.4 Z';

/**
 * Zwektoryzowane logo JASNE: konturowa żarówka z łukiem, żarnikiem Y/M i 3-elementowym gwintem.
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
        <linearGradient id={goldStrokeId} x1="20" y1="8" x2="60" y2="72" gradientUnits="userSpaceOnUse">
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
        {/* Kontur zewnętrzny + żarnik Y/M (podkład obrysu zapewnia kontrast ≥ 3:1 w Solar Light) */}
        <motion.path
          d={BULB_FILAMENT_PATH}
          stroke="var(--brand-logo-outline)"
          strokeWidth="4.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={isIgniting ? { pathLength: 0.2, opacity: 0.4 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={isIgniting ? { duration: 0.34, ease: EASE_OUT_CUBIC } : undefined}
        />
        <motion.path
          d={BULB_FILAMENT_PATH}
          stroke={`url(#${goldStrokeId})`}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={isIgniting ? { pathLength: 0.2, opacity: 0.4 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={isIgniting ? { duration: 0.34, ease: EASE_OUT_CUBIC } : undefined}
        />

        {/* Wewnętrzny koncentryczny łuk u góry bańki */}
        <motion.path
          d={INNER_ARC_PATH}
          stroke="var(--brand-logo-outline)"
          strokeWidth="4.3"
          strokeLinecap="round"
          initial={isIgniting ? { pathLength: 0, opacity: 0.3 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={isIgniting ? { duration: 0.26, delay: 0.1, ease: EASE_OUT_CUBIC } : undefined}
        />
        <motion.path
          d={INNER_ARC_PATH}
          stroke={`url(#${goldStrokeId})`}
          strokeWidth="3.2"
          strokeLinecap="round"
          initial={isIgniting ? { pathLength: 0, opacity: 0.3 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={isIgniting ? { duration: 0.26, delay: 0.1, ease: EASE_OUT_CUBIC } : undefined}
        />

        {/* Delikatny impuls rozgrzania łuku w trybie loading */}
        {mode === 'loading' && (
          <motion.g
            initial={{ opacity: 0.18 }}
            animate={{ opacity: [0.18, 0.9, 0.18] }}
            transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
          >
            <path
              d={INNER_ARC_PATH}
              stroke="var(--accent-text)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M 33.4 33.4 L 39.1 35.8 C 39.7 36.3, 40.3 36.3, 40.9 35.8 L 46.6 33.4"
              stroke="var(--accent-text)"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.g>
        )}

        {/* 2 skośne paski gwintu + dolny styk */}
        {SCREW_THREADS.map((thread, idx) => (
          <motion.line
            key={idx}
            x1={thread.x1}
            y1={thread.y1}
            x2={thread.x2}
            y2={thread.y2}
            stroke={`url(#${goldStrokeId})`}
            strokeWidth="3.2"
            strokeLinecap="round"
            initial={isIgniting ? { opacity: 0, scaleX: 0.7 } : false}
            animate={{ opacity: 1, scaleX: 1 }}
            transition={
              isIgniting
                ? { duration: 0.2, delay: 0.2 + idx * 0.04, ease: EASE_OUT_CUBIC }
                : undefined
            }
            style={{ transformOrigin: '40px 62px' }}
          />
        ))}

        <motion.path
          d={BASE_CONTACT_PATH}
          fill={`url(#${goldStrokeId})`}
          initial={isIgniting ? { opacity: 0, scale: 0.85 } : false}
          animate={{ opacity: 1, scale: 1 }}
          transition={isIgniting ? { duration: 0.2, delay: 0.26, ease: EASE_OUT_CUBIC } : undefined}
          style={{ transformOrigin: '40px 70px' }}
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
 * Poziomy znak marki Jasne. z wektorową żarówką (bez ramki).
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
            className={`brand-wordmark font-extrabold font-display tracking-tight ${cfg.titleClass}`}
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
