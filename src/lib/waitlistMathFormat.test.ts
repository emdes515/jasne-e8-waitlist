import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { formatWaitlistDraftToLatex } from './waitlistMathFormat';

test('formatWaitlistDraftToLatex zwraca pusty napis dla pustego lub białego wejścia', () => {
  assert.equal(formatWaitlistDraftToLatex(''), '');
  assert.equal(formatWaitlistDraftToLatex('   '), '');
});

test('formatWaitlistDraftToLatex formatuje potęgi z nawiasami i bez nawiasów dla prób w WaitlistSessionPreview', () => {
  assert.equal(
    formatWaitlistDraftToLatex('2^10 : 2^4 = 2^(10:4)'),
    '2^{10} : 2^{4} = 2^{10:4}',
  );
  assert.equal(
    formatWaitlistDraftToLatex('2^10 : 2^4 = 2^(10-4) = 2^6'),
    '2^{10} : 2^{4} = 2^{10-4} = 2^{6}',
  );
});

test('formatWaitlistDraftToLatex obsługuje niedomknięte potęgi w trakcie wpisywania krok po kroku', () => {
  assert.equal(formatWaitlistDraftToLatex('2^'), '2^{\\square}');
  assert.equal(formatWaitlistDraftToLatex('2^('), '2^{\\square}');
  assert.equal(formatWaitlistDraftToLatex('2^(10'), '2^{10}');
  assert.equal(formatWaitlistDraftToLatex('2^(10-'), '2^{10-}');
});

test('formatWaitlistDraftToLatex obsługuje symbole z mini klawiatury matematycznej (², ³, ·, √, ∛, π, ≤, ≥, ≠, %)', () => {
  assert.equal(formatWaitlistDraftToLatex('2 · 2² = 2³'), '2 \\cdot 2^{2} = 2^{3}');
  assert.equal(formatWaitlistDraftToLatex('√(16 + 9) = 5'), '\\sqrt{16 + 9} = 5');
  assert.equal(formatWaitlistDraftToLatex('∛8 ≤ 3 ≠ 4'), '\\sqrt[3]{8} \\le 3 \\neq 4');
  assert.equal(formatWaitlistDraftToLatex('100% + π'), '100\\% + \\pi');
});

test('formatWaitlistDraftToLatex produkuje LaTeX kompilujący się w KaTeX bez błędów w trybie ścisłym', () => {
  const samples = [
    '2^10 : 2^4 = 2^(10:4)',
    '2^10 : 2^4 = 2^(10-4) = 2^6',
    '2^',
    '2^(',
    '√25 + (3 · 2)^2 - 10%',
    '$injected\\command{1}',
  ];

  for (const sample of samples) {
    const latex = formatWaitlistDraftToLatex(sample);
    assert.doesNotThrow(() =>
      katex.renderToString(latex, {
        throwOnError: true,
        strict: 'error',
      }),
    );
  }
});
