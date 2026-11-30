'use client';

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import 'katex/dist/katex.min.css';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Calculator,
  Check,
  ChevronUp,
  CornerDownRight,
  Delete,
  Eraser,
  Keyboard,
  Lightbulb,
  Undo2,
} from 'lucide-react';
import { motion, useInView } from 'motion/react';
import {
  applyMathKeyAction,
  clampSelection,
  type MathKeyAction,
} from '../../lib/mathEditor';
import { formatWaitlistDraftToLatex } from '../../lib/waitlistMathFormat';
import { useHydrationSafeReducedMotion } from '../../lib/useHydrationSafeReducedMotion';
import { LumiMascot } from '../mascot/LumiMascot';
import { MathText } from '../ui/MathText';
import { TactileButton } from '../ui/TactileButton';

type Phase = 'rule' | 'writing' | 'scanning' | 'reply';

interface MiniKeyDef {
  id: string;
  label: string;
  ariaLabel: string;
  action: MathKeyAction;
  tone?: 'digit' | 'operator';
}

const MAX_WAITLIST_DRAFT_LENGTH = 180;

const ATTEMPTS = [
  { label: 'Podziel wykładniki', draft: '2^10 : 2^4 = 2^(10:4)' },
  { label: 'Odejmij wykładniki', draft: '2^10 : 2^4 = 2^(10-4) = 2^6' },
] as const;

const DEMO_DRAFT = ATTEMPTS[0].draft;
const SCAN_DURATION = 760;
const FOCUS_STYLE =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)]';

const MINI_RIBBON_KEYS: MiniKeyDef[] = [
  { id: 'r-pow', label: 'xⁿ', ariaLabel: 'Wstaw potęgę (^)', action: { kind: 'raw', value: '^' }, tone: 'operator' },
  { id: 'r-div', label: ':', ariaLabel: 'Podziel (:)', action: { kind: 'operator', value: ':' }, tone: 'operator' },
  { id: 'r-mul', label: '·', ariaLabel: 'Pomnóż (·)', action: { kind: 'operator', value: '·' }, tone: 'operator' },
  { id: 'r-sub', label: '−', ariaLabel: 'Odejmij lub minus (−)', action: { kind: 'operator', value: '−' }, tone: 'operator' },
  { id: 'r-eq', label: '=', ariaLabel: 'Równa się (=)', action: { kind: 'operator', value: '=' }, tone: 'operator' },
  { id: 'r-add', label: '+', ariaLabel: 'Dodaj (+)', action: { kind: 'operator', value: '+' }, tone: 'operator' },
  { id: 'r-parens', label: '( )', ariaLabel: 'Wstaw lub otocz nawiasami', action: { kind: 'pair', open: '(', close: ')' } },
  { id: 'r-sq', label: '²', ariaLabel: 'Do kwadratu (²)', action: { kind: 'raw', value: '²' } },
  { id: 'r-sqrt', label: '√', ariaLabel: 'Pierwiastek kwadratowy (√)', action: { kind: 'raw', value: '√' } },
];

const MINI_PAD_KEYS: MiniKeyDef[] = [
  { id: 'p-7', label: '7', ariaLabel: 'Cyfra 7', action: { kind: 'raw', value: '7' } },
  { id: 'p-8', label: '8', ariaLabel: 'Cyfra 8', action: { kind: 'raw', value: '8' } },
  { id: 'p-9', label: '9', ariaLabel: 'Cyfra 9', action: { kind: 'raw', value: '9' } },
  { id: 'p-div', label: ':', ariaLabel: 'Podziel (:)', action: { kind: 'operator', value: ':' }, tone: 'operator' },
  { id: 'p-4', label: '4', ariaLabel: 'Cyfra 4', action: { kind: 'raw', value: '4' } },
  { id: 'p-5', label: '5', ariaLabel: 'Cyfra 5', action: { kind: 'raw', value: '5' } },
  { id: 'p-6', label: '6', ariaLabel: 'Cyfra 6', action: { kind: 'raw', value: '6' } },
  { id: 'p-mul', label: '·', ariaLabel: 'Pomnóż (·)', action: { kind: 'operator', value: '·' }, tone: 'operator' },
  { id: 'p-1', label: '1', ariaLabel: 'Cyfra 1', action: { kind: 'raw', value: '1' } },
  { id: 'p-2', label: '2', ariaLabel: 'Cyfra 2', action: { kind: 'raw', value: '2' } },
  { id: 'p-3', label: '3', ariaLabel: 'Cyfra 3', action: { kind: 'raw', value: '3' } },
  { id: 'p-sub', label: '−', ariaLabel: 'Odejmij (−)', action: { kind: 'operator', value: '−' }, tone: 'operator' },
  { id: 'p-pow', label: 'xⁿ', ariaLabel: 'Potęga (^)', action: { kind: 'raw', value: '^' }, tone: 'operator' },
  { id: 'p-0', label: '0', ariaLabel: 'Cyfra 0', action: { kind: 'raw', value: '0' } },
  { id: 'p-parens', label: '( )', ariaLabel: 'Nawiasy ()', action: { kind: 'pair', open: '(', close: ')' } },
  { id: 'p-eq', label: '=', ariaLabel: 'Równa się (=)', action: { kind: 'operator', value: '=' }, tone: 'operator' },
];

function getReply(draft: string) {
  const work = draft
    .replace(/\s+/g, '')
    .replace(/[−–]/g, '-')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/[/÷]/g, ':')
    .replace(/^2\^\{?10\}?:2\^\{?4\}?=/, '');

  if (/^(?:2\^(?:\(10:4\)|\{10:4\})|10:4)(?:=.*)?$/.test(work)) {
    return {
      kind: 'correction',
      title: 'Wróć do\u00A0wykładnika',
      detail:
        'W\u00A0kroku $10:4$ dzielisz wykładniki. Zostaw podstawę $2$ i\u00A0oblicz $10-4$. Różnicę wpisz w\u00A0wykładniku.',
      next: 'W aplikacji wrócisz do\u00A0tej pułapki w\u00A0Banku błędów.',
    } as const;
  }

  if (/^(?:2\^(?:\(10-4\)|\{10-4\})(?:=2\^(?:6|\{6\})(?:=64)?)?|10-4(?:=6)?)$/.test(work)) {
    return {
      kind: 'success',
      title: 'Dobry tok rozwiązania',
      detail: 'Zapis $10-4$ to właściwy krok. Podstawa zostaje $2$, a\u00A0różnica wykładników to $6$. Stąd wynik $2^6$.',
    } as const;
  }

  if (/^(?:2\^(?:6|\{6\})(?:=64)?|64)$/.test(work)) {
    return {
      kind: 'hint',
      title: 'Dopisz obliczenie wykładnika',
      detail: 'Wynik się zgadza. Dopisz odejmowanie wykładników, żeby było widać, skąd wzięła się $6$.',
    } as const;
  }

  return {
    kind: 'hint',
    title: 'Pokaż krok z\u00A0wykładnikiem',
    detail:
      'W\u00A0tym przykładzie wpisz między wykładnikami znak działania. Użyj zapisu $2^{10-4}$ jako wzoru albo wybierz gotową próbę.',
  } as const;
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

function isDocumentVisible() {
  return document.visibilityState === 'visible';
}

function getKeycapClass(tone: MiniKeyDef['tone'] = 'digit') {
  return tone === 'operator'
    ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] border border-[var(--accent-primary)]/45 shadow-[0_2px_0_0_var(--border-3d-edge)] font-extrabold hover:border-[var(--accent-primary)]'
    : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-[0_2px_0_0_var(--border-3d-edge)] font-bold hover:border-[var(--border-control)]';
}

export function WaitlistSessionPreview() {
  const uid = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const displayScrollRef = useRef<HTMLDivElement>(null);
  const selectionRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });
  const prefersReduced = useHydrationSafeReducedMotion();
  const isInView = useInView(containerRef, { amount: 0.45 });
  const isPageVisible = useSyncExternalStore(subscribeVisibility, isDocumentVisible, () => true);

  const [phase, setPhase] = useState<Phase>('rule');
  const [draft, setDraft] = useState('');
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [manual, setManual] = useState(false);
  const [mathPadOpen, setMathPadOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isContainerFocused, setIsContainerFocused] = useState(false);
  const [isNotebookFocused, setIsNotebookFocused] = useState(false);

  const canAutoplay = !manual && !prefersReduced && !isHovered && !isContainerFocused && isInView && isPageVisible;
  const isScanning = phase === 'scanning';
  const reply = phase === 'reply' ? getReply(draft) : null;
  const mood = isScanning ? 'thinking' : reply?.kind === 'success' ? 'celebrate' : 'supportive';
  const formattedLatex = useMemo(() => formatWaitlistDraftToLatex(draft), [draft]);

  useEffect(() => {
    if (manual && isScanning) {
      const timer = window.setTimeout(() => setPhase('reply'), prefersReduced ? 0 : SCAN_DURATION);
      return () => window.clearTimeout(timer);
    }
    if (!canAutoplay || phase === 'reply') return;

    const next = {
      rule: () => setPhase('writing'),
      writing: () => {
        if (draft.length < DEMO_DRAFT.length) {
          const nextValue = DEMO_DRAFT.slice(0, draft.length + 1);
          setDraft(nextValue);
          selectionRef.current = { start: nextValue.length, end: nextValue.length };
        } else {
          setPhase('scanning');
        }
      },
      scanning: () => setPhase('reply'),
    }[phase];
    const delay = {
      rule: 1050,
      writing: draft.length === DEMO_DRAFT.length ? 390 : draft.length % 7 === 0 ? 110 : 55,
      scanning: SCAN_DURATION,
    }[phase];

    const timer = window.setTimeout(next, delay);
    return () => window.clearTimeout(timer);
  }, [canAutoplay, draft, isScanning, manual, phase, prefersReduced]);

  useEffect(() => {
    const scroller = displayScrollRef.current;
    if (!scroller) return;
    scroller.scrollLeft = scroller.scrollWidth;
  }, [formattedLatex]);

  function stopAutoplay() {
    if (manual || phase === 'reply') return;
    setManual(true);
    setPhase('writing');
  }

  function syncSelectionFromInput() {
    const field = inputRef.current;
    if (!field || (typeof document !== 'undefined' && document.activeElement !== field)) return;
    selectionRef.current = {
      start: field.selectionStart ?? draft.length,
      end: field.selectionEnd ?? draft.length,
    };
  }

  function focusNotebookAndSetCaret(start: number, end: number) {
    selectionRef.current = { start, end };
    requestAnimationFrame(() => {
      const field = inputRef.current;
      if (!field) return;
      field.focus({ preventScroll: true });
      field.setSelectionRange(start, end);
    });
  }

  function applyDraftChange(nextValue: string, caretStart = nextValue.length, caretEnd = caretStart) {
    setManual(true);
    if (nextValue !== draft) {
      setUndoStack((prev) => [...prev.slice(-24), draft]);
      setDraft(nextValue);
    }
    setPhase('writing');
    selectionRef.current = { start: caretStart, end: caretEnd };
  }

  function handleKeyAction(action: MathKeyAction) {
    if (isScanning && manual) return;
    setManual(true);
    const field = inputRef.current;
    const isFieldFocused =
      typeof document !== 'undefined' && field !== null && document.activeElement === field;
    const rawStart = isFieldFocused ? field.selectionStart ?? selectionRef.current.start : draft.length;
    const rawEnd = isFieldFocused ? field.selectionEnd ?? selectionRef.current.end : draft.length;
    const clamped = clampSelection(draft, rawStart, rawEnd);

    const next = applyMathKeyAction(
      { text: draft, start: clamped.start, end: clamped.end },
      action,
      MAX_WAITLIST_DRAFT_LENGTH,
    );

    if (next.text !== draft) {
      setUndoStack((prev) => [...prev.slice(-24), draft]);
      setDraft(next.text);
    }
    setPhase('writing');
    focusNotebookAndSetCaret(next.start, next.end);
  }

  function handleUndo() {
    if (undoStack.length === 0 || (isScanning && manual)) return;
    const previous = undoStack[undoStack.length - 1];
    setManual(true);
    setUndoStack((prev) => prev.slice(0, -1));
    setDraft(previous);
    setPhase('writing');
    focusNotebookAndSetCaret(previous.length, previous.length);
  }

  function handleClear() {
    if (draft.length === 0 || (isScanning && manual)) return;
    applyDraftChange('', 0, 0);
    focusNotebookAndSetCaret(0, 0);
  }

  function handleSwitchToSystemKeyboard() {
    setMathPadOpen(false);
    const clamped = clampSelection(draft, selectionRef.current.end, selectionRef.current.end);
    requestAnimationFrame(() => {
      const field = inputRef.current;
      if (!field) return;
      field.focus({ preventScroll: true });
      field.setSelectionRange(clamped.start, clamped.end);
    });
  }

  function preventFocusLoss(event: React.MouseEvent) {
    event.preventDefault();
  }

  const scanCanMove = isScanning && !prefersReduced && (manual || canAutoplay);
  const canSubmit = draft.trim().length > 0 && !(isScanning && manual);
  const step = phase === 'rule' ? 1 : phase === 'writing' ? 2 : 3;
  const showCaret = isNotebookFocused || (phase === 'writing' && draft.length > 0 && !isScanning);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsContainerFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsContainerFocused(false);
          setMathPadOpen(false);
        }
      }}
      onPointerDownCapture={stopAutoplay}
      onKeyDownCapture={(event) => {
        if (event.key === 'Escape' && mathPadOpen) {
          setMathPadOpen(false);
        }
      }}
      className="flex min-h-[var(--session-preview-height)] min-w-0 flex-col rounded-2xl border border-[var(--border-control)] bg-[var(--bg-surface)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3.5 py-2.5 sm:px-5 rounded-t-2xl">
        <h3 className="font-display text-base font-extrabold tracking-tight text-[var(--text-primary)]">
          Spróbuj zadania z&nbsp;Lumi
        </h3>
        <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-secondary)]">
          Matematyka E8
        </span>
      </header>

      <div aria-hidden="true" className="h-1 shrink-0 overflow-hidden bg-[var(--bg-canvas)]">
        <motion.div
          className="h-full origin-left bg-[var(--accent-primary)]"
          initial={false}
          animate={{ scaleX: step / 3 }}
          transition={{ duration: prefersReduced ? 0 : 0.23 }}
        />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3 sm:px-5 sm:py-4">
        {/* 1. Karta reguły CKE (styl lekcji Bento z aplikacji głównej) */}
        <section
          aria-labelledby={uid + '-rule'}
          className="grid items-center gap-x-3 gap-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 px-3 py-2.5 min-[420px]:grid-cols-[minmax(0,1fr)_auto]"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/15 text-[var(--accent-text)]"
            >
              <Lightbulb className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h4 id={uid + '-rule'} className="font-display text-sm font-extrabold text-[var(--text-primary)]">
                1. Zasada i&nbsp;pułapka CKE
              </h4>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Dzielisz potęgi o&nbsp;tej samej podstawie? Odejmij wykładniki i&nbsp;zachowaj podstawę.
              </p>
            </div>
          </div>

          <div className="justify-self-start min-[420px]:justify-self-end rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5">
            <MathText text="$2^m : 2^n = 2^{m-n}$" className="text-sm font-bold text-[var(--text-primary)]" />
          </div>
        </section>

        {/* 2. Notatnik Matematyczny + Mini Klawiatura (styl OpenWorkInput & OpenMathKeyboard) */}
        <form
          aria-labelledby={uid + '-work'}
          onSubmit={(event) => {
            event.preventDefault();
            if (!canSubmit) return;
            setManual(true);
            setMathPadOpen(false);
            setPhase(prefersReduced ? 'reply' : 'scanning');
          }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <h4 id={uid + '-work'} className="font-display text-sm font-extrabold text-[var(--text-primary)]">
              2. Twój zapis
            </h4>
            <p id={uid + '-problem'} className="text-sm text-[var(--text-secondary)]">
              <MathText text="Oblicz $2^{10} : 2^4$. Zapisz obliczenia." />
            </p>
          </div>

          {/* Zintegrowana karta Notatnika Matematycznego */}
          <div
            className={'relative mt-2 rounded-2xl border-2 bg-[var(--bg-surface)] transition-colors ' + (
              isNotebookFocused ? 'border-[var(--accent-primary)]' : 'border-[var(--border-control)]'
            )}
          >
            {/* Górny pasek Notatnika (Cofnij / Wyczyść) */}
            <div className="flex items-center justify-between gap-2 rounded-t-[14px] border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 px-3 py-1.5">
              <label
                htmlFor={uid + '-draft'}
                className="truncate text-xs font-bold text-[var(--text-primary)]"
              >
                Zapisz obliczenia i&nbsp;wynik
              </label>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={undoStack.length === 0 || (isScanning && manual)}
                  onMouseDown={preventFocusLoss}
                  onClick={handleUndo}
                  aria-label="Cofnij ostatnią zmianę"
                  className={'inline-flex min-h-[34px] min-w-[34px] items-center justify-center gap-1 rounded-lg border px-2 text-xs font-bold transition-colors select-none ' + FOCUS_STYLE + (
                    undoStack.length === 0 || (isScanning && manual)
                      ? ' cursor-not-allowed border-transparent text-[var(--text-secondary)]/45'
                      : ' cursor-pointer border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden min-[380px]:inline">Cofnij</span>
                </button>

                <button
                  type="button"
                  disabled={draft.length === 0 || (isScanning && manual)}
                  onMouseDown={preventFocusLoss}
                  onClick={handleClear}
                  aria-label="Wyczyść zapis rozwiązania"
                  className={'inline-flex min-h-[34px] min-w-[34px] items-center justify-center gap-1 rounded-lg border px-2 text-xs font-bold transition-colors select-none ' + FOCUS_STYLE + (
                    draft.length === 0 || (isScanning && manual)
                      ? ' cursor-not-allowed border-transparent text-[var(--text-secondary)]/45'
                      : ' cursor-pointer border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--danger-text)]'
                  )}
                >
                  <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden min-[440px]:inline">Wyczyść</span>
                </button>
              </div>
            </div>

            {/* Pięknie wyrenderowany zapis matematyczny (KaTeX) + ukryte aktywne pole tekstowe */}
            <div
              onClick={() => {
                stopAutoplay();
                inputRef.current?.focus({ preventScroll: true });
              }}
              className="relative flex min-h-[3.875rem] cursor-text items-center bg-[var(--bg-canvas)] px-3.5 py-2.5"
            >
              <input
                ref={inputRef}
                id={uid + '-draft'}
                type="text"
                aria-describedby={uid + '-problem'}
                aria-label="Zapisz obliczenia matematyczne"
                maxLength={MAX_WAITLIST_DRAFT_LENGTH}
                inputMode={mathPadOpen ? 'none' : 'text'}
                value={draft}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  const nextStart = event.target.selectionStart ?? nextValue.length;
                  const nextEnd = event.target.selectionEnd ?? nextValue.length;
                  applyDraftChange(nextValue, nextStart, nextEnd);
                }}
                onFocus={() => {
                  setIsNotebookFocused(true);
                  syncSelectionFromInput();
                }}
                onBlur={() => setIsNotebookFocused(false)}
                onSelect={syncSelectionFromInput}
                onClick={syncSelectionFromInput}
                onKeyUp={syncSelectionFromInput}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                className="sr-only text-base"
              />

              <div
                ref={displayScrollRef}
                className="no-scrollbar flex w-full min-w-0 items-center overflow-x-auto py-0.5"
              >
                {formattedLatex ? (
                  <div className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-lg font-semibold leading-snug text-[var(--text-primary)] sm:text-[1.1875rem]">
                    <MathText text={`$${formattedLatex}$`} />
                    {showCaret && (
                      <span
                        aria-hidden="true"
                        className="ml-0.5 inline-block h-5 w-0.5 shrink-0 animate-pulse rounded-full bg-[var(--accent-text)] motion-reduce:animate-none"
                      />
                    )}
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1 text-sm text-[var(--text-secondary)]">
                    {showCaret && (
                      <span
                        aria-hidden="true"
                        className="inline-block h-4 w-0.5 shrink-0 animate-pulse rounded-full bg-[var(--accent-text)] motion-reduce:animate-none"
                      />
                    )}
                    <MathText text="Wpisz obliczenia, np. $2^{10} : 2^4 = \ldots$" />
                  </span>
                )}
              </div>

              {isScanning && !prefersReduced && (
                <span
                  aria-hidden="true"
                  className="tutor-scan pointer-events-none"
                  style={{
                    insetInline: '0.5rem',
                    top: '0.45rem',
                    animationDuration: SCAN_DURATION + 'ms',
                    animationPlayState: scanCanMove ? 'running' : 'paused',
                  }}
                />
              )}
            </div>

            {/* Mini Klawiatura Matematyczna (zgodna z OpenMathKeyboard w aplikacji głównej) */}
            <div className="relative rounded-b-[14px] border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65">
              {mathPadOpen && (
                <div
                  role="dialog"
                  aria-label="Rozwinięta mini klawiatura matematyczna"
                  className="absolute right-0 top-full z-30 mt-2 w-full sm:w-[19rem] rounded-2xl border-2 border-[var(--border-control)] bg-[var(--bg-surface)] p-2 shadow-[0_14px_34px_rgba(8,12,22,0.34)]"
                >
                  <div className="grid grid-cols-4 gap-1.5">
                    {MINI_PAD_KEYS.map((key) => (
                      <button
                        key={key.id}
                        type="button"
                        aria-label={key.ariaLabel}
                        onMouseDown={preventFocusLoss}
                        onClick={() => handleKeyAction(key.action)}
                        className={'flex min-h-[40px] min-w-0 cursor-pointer items-center justify-center rounded-xl px-0 font-display text-sm tabular-nums transition-transform active:translate-y-[1px] select-none ' + FOCUS_STYLE + ' ' + getKeycapClass(key.tone)}
                      >
                        {key.label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-1.5 grid grid-cols-5 gap-1">
                    <button
                      type="button"
                      aria-label="Przełącz na klawiaturę systemową ABC"
                      onMouseDown={preventFocusLoss}
                      onClick={handleSwitchToSystemKeyboard}
                      className={'inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] font-display text-[11px] font-extrabold text-[var(--accent-text)] shadow-[0_2px_0_0_var(--border-3d-edge)] active:translate-y-[1px] select-none ' + FOCUS_STYLE}
                    >
                      <Keyboard className="hidden h-3.5 w-3.5 sm:inline" aria-hidden="true" />
                      <span>ABC</span>
                    </button>

                    <button
                      type="button"
                      aria-label="Przesuń kursor w lewo"
                      onMouseDown={preventFocusLoss}
                      onClick={() => handleKeyAction({ kind: 'caret', delta: -1 })}
                      className={'flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_2px_0_0_var(--border-3d-edge)] active:translate-y-[1px] select-none ' + FOCUS_STYLE}
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      aria-label="Przesuń kursor w prawo"
                      onMouseDown={preventFocusLoss}
                      onClick={() => handleKeyAction({ kind: 'caret', delta: 1 })}
                      className={'flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_2px_0_0_var(--border-3d-edge)] active:translate-y-[1px] select-none ' + FOCUS_STYLE}
                    >
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      aria-label="Usuń znak lub operator"
                      onMouseDown={preventFocusLoss}
                      onClick={() => handleKeyAction({ kind: 'backspace' })}
                      className={'flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 text-[var(--danger-text)] shadow-[0_2px_0_0_var(--border-3d-edge)] active:translate-y-[1px] select-none ' + FOCUS_STYLE}
                    >
                      <Delete className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      aria-label="Gotowe, schowaj klawiaturę numeryczną"
                      onMouseDown={preventFocusLoss}
                      onClick={() => setMathPadOpen(false)}
                      className={'flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl border border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] font-display text-[11px] font-extrabold text-[var(--on-accent)] shadow-[0_2px_0_0_var(--accent-primary-edge)] active:translate-y-[1px] select-none ' + FOCUS_STYLE}
                    >
                      OK
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1 px-2 py-1.5">
                <div
                  role="toolbar"
                  aria-label="Mini klawiatura matematyczna"
                  className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pr-2 [mask-image:linear-gradient(to_right,#000_calc(100%-12px),transparent)] sm:[mask-image:none] sm:pr-0"
                >
                  {MINI_RIBBON_KEYS.map((key) => (
                    <button
                      key={key.id}
                      type="button"
                      aria-label={key.ariaLabel}
                      onMouseDown={preventFocusLoss}
                      onClick={() => handleKeyAction(key.action)}
                      className={'flex min-h-[38px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-lg px-1.5 font-display text-sm tabular-nums transition-transform active:translate-y-[1px] select-none ' + FOCUS_STYLE + ' ' + getKeycapClass(key.tone)}
                    >
                      {key.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  aria-label="Usuń znak lub operator"
                  onMouseDown={preventFocusLoss}
                  onClick={() => handleKeyAction({ kind: 'backspace' })}
                  className={'flex min-h-[38px] min-w-[38px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/10 text-[var(--danger-text)] shadow-[0_2px_0_0_var(--border-3d-edge)] transition-transform active:translate-y-[1px] select-none ' + FOCUS_STYLE}
                >
                  <Delete className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-expanded={mathPadOpen}
                  aria-label={
                    mathPadOpen
                      ? 'Zwiń klawiaturę numeryczną'
                      : 'Otwórz mini klawiaturę matematyczną 123'
                  }
                  onMouseDown={preventFocusLoss}
                  onClick={() => {
                    stopAutoplay();
                    syncSelectionFromInput();
                    setMathPadOpen((prev) => !prev);
                  }}
                  className={'inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 font-display text-xs font-extrabold transition-colors select-none ' + FOCUS_STYLE + (
                    mathPadOpen
                      ? ' border-[var(--accent-primary-edge)] bg-[var(--accent-primary)] text-[var(--on-accent)]'
                      : ' border-[var(--accent-primary)]/45 bg-[var(--bg-surface)] text-[var(--accent-text)] hover:border-[var(--accent-primary)]'
                  )}
                >
                  {mathPadOpen ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Zwiń</span>
                    </>
                  ) : (
                    <>
                      <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>123</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div role="group" aria-label="Wstaw gotową próbę" className="mt-2.5 grid grid-cols-2 gap-2">
            {ATTEMPTS.map((attempt) => {
              const isSelected = draft === attempt.draft;
              return (
                <button
                  key={attempt.label}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    applyDraftChange(attempt.draft);
                    focusNotebookAndSetCaret(attempt.draft.length, attempt.draft.length);
                  }}
                  className={'min-h-[42px] cursor-pointer rounded-xl border px-2 py-1.5 font-display text-xs font-bold leading-tight shadow-[0_2px_0_0_var(--border-3d-edge)] transition-[colors,transform] active:translate-y-px ' + FOCUS_STYLE + (
                    isSelected
                      ? ' border-[var(--accent-text)] bg-[var(--accent-primary)]/12 text-[var(--accent-text)]'
                      : ' border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-text)] hover:text-[var(--accent-text)]'
                  )}
                >
                  {attempt.label}
                </button>
              );
            })}
          </div>

          <TactileButton
            type="submit"
            variant="primary"
            size="md"
            fullWidth
            disabled={!canSubmit}
            className="mt-2.5"
          >
            <Bot aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>Sprawdź z&nbsp;AI Tutorem</span>
            <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
          </TactileButton>
        </form>

        {/* 3. Karta Lumi AI Tutor (styl OpenTaskAiBox z aplikacji głównej) */}
        <section
          aria-labelledby={uid + '-tutor'}
          className={'flex min-h-[8.75rem] flex-1 flex-col rounded-2xl border-2 px-3.5 py-2.5 sm:min-h-[8.25rem] ' + (
            reply?.kind === 'success'
              ? 'border-[var(--success)] bg-[var(--success)]/12'
              : reply?.kind === 'correction'
                ? 'border-[var(--danger)]/75 bg-[var(--danger)]/10'
                : 'border-[var(--info)]/55 bg-[var(--info)]/10'
          )}
        >
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
              <LumiMascot mood={mood} size="xs" tutorScholarCap decorative />
            </div>
            <div className="min-w-0">
              <h4 id={uid + '-tutor'} className="font-display text-sm font-extrabold text-[var(--text-primary)]">
                3. Lumi AI Tutor
              </h4>
              <p
                className={'mt-0.5 flex items-center gap-1 text-xs font-bold ' + (
                  reply?.kind === 'success'
                    ? 'text-[var(--success-text)]'
                    : reply?.kind === 'correction'
                      ? 'text-[var(--danger-text)]'
                      : 'text-[var(--info-text)]'
                )}
              >
                {reply?.kind === 'success' && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
                {reply?.title ?? (isScanning ? 'Czytam Twój zapis…' : 'Wskazówka do\u00A0Twojego kroku')}
              </p>
            </div>
          </div>

          <div aria-live="polite" aria-atomic="true" className="sr-only">
            {manual && (
              reply
                ? <><span>{reply.title}. </span><MathText text={reply.detail} /></>
                : isScanning ? 'Lumi czyta Twój zapis.' : null
            )}
          </div>

          <div className="mt-2 text-xs leading-relaxed text-[var(--text-primary)]">
            {reply ? (
              <motion.div
                key={reply.kind}
                initial={prefersReduced ? false : { y: 4 }}
                animate={{ y: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                <MathText text={reply.detail} />
                {reply.kind === 'correction' && (
                  <p className="mt-1.5 flex items-start gap-1.5 text-[var(--text-secondary)]">
                    <CornerDownRight aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-[var(--accent-text)]" />
                    {reply.next}
                  </p>
                )}
              </motion.div>
            ) : (
              <p className="text-[var(--text-secondary)]">
                {isScanning
                  ? 'Sprawdzam tok rozumowania i\u00A0klucz punktowania E8.'
                  : 'Wpisz obliczenia na klawiaturze matematycznej lub wybierz próbę i\u00A0sprawdź ją z\u00A0Lumi.'}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
