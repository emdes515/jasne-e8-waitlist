const TOKEN_RE = /[0-9]+(?:[.,][0-9]+)?|[a-zA-Z]/;

function normalizeDraftCharacters(raw: string): string {
  return raw
    .replace(/\r?\n/g, ' ')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/[−–]/g, '-')
    .replace(/[×*]/g, '·')
    .replace(/÷/g, ':');
}

function consumeBalancedParens(input: string, openIndex: number): { content: string; nextIndex: number } {
  let depth = 1;
  let cursor = openIndex + 1;

  while (cursor < input.length && depth > 0) {
    const ch = input[cursor];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    cursor += 1;
  }

  const endContent = depth === 0 ? cursor - 1 : input.length;
  return {
    content: input.slice(openIndex + 1, endContent),
    nextIndex: cursor,
  };
}

function consumeBalancedBraces(input: string, openIndex: number): { content: string; nextIndex: number } {
  let depth = 1;
  let cursor = openIndex + 1;

  while (cursor < input.length && depth > 0) {
    const ch = input[cursor];
    if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
    cursor += 1;
  }

  const endContent = depth === 0 ? cursor - 1 : input.length;
  return {
    content: input.slice(openIndex + 1, endContent),
    nextIndex: cursor,
  };
}

function transformSegment(input: string): string {
  let out = '';
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (ch === '^') {
      let next = i + 1;
      while (next < input.length && input[next] === ' ') next += 1;

      if (next >= input.length) {
        out += '^{\\square}';
        break;
      }

      if (input[next] === '(') {
        const group = consumeBalancedParens(input, next);
        const inner = transformSegment(group.content).trim();
        out += `^{${inner || '\\square'}}`;
        i = group.nextIndex;
        continue;
      }

      if (input[next] === '{') {
        const group = consumeBalancedBraces(input, next);
        const inner = transformSegment(group.content).trim();
        out += `^{${inner || '\\square'}}`;
        i = group.nextIndex;
        continue;
      }

      const slice = input.slice(next);
      const signedMatch = slice.match(/^-?(?:[0-9]+(?:[.,][0-9]+)?|[a-zA-Z])/);
      if (signedMatch) {
        out += `^{${signedMatch[0]}}`;
        i = next + signedMatch[0].length;
        continue;
      }

      out += '^{\\square}';
      i = next;
      continue;
    }

    if (ch === '√' || ch === '∛') {
      const cmd = ch === '∛' ? '\\sqrt[3]' : '\\sqrt';
      let next = i + 1;
      while (next < input.length && input[next] === ' ') next += 1;

      if (next >= input.length) {
        out += `${cmd}{\\square}`;
        break;
      }

      if (input[next] === '(') {
        const group = consumeBalancedParens(input, next);
        const inner = transformSegment(group.content).trim();
        out += `${cmd}{${inner || '\\square'}}`;
        i = group.nextIndex;
        continue;
      }

      const match = input.slice(next).match(TOKEN_RE);
      if (match) {
        out += `${cmd}{${match[0]}}`;
        i = next + match[0].length;
        continue;
      }

      out += `${cmd}{\\square}`;
      i = next;
      continue;
    }

    if (ch === '·') {
      out += ' \\cdot ';
    } else if (ch === '≠') {
      out += ' \\neq ';
    } else if (ch === '≤') {
      out += ' \\le ';
    } else if (ch === '≥') {
      out += ' \\ge ';
    } else if (ch === '≈') {
      out += ' \\approx ';
    } else if (ch === 'π') {
      out += '\\pi ';
    } else if (ch === '°') {
      out += '^\\circ ';
    } else if (ch === '%') {
      out += '\\%';
    } else if (ch === '$') {
      // Ignoruj surowe delimitery KaTeX w treści użytkownika
    } else if (ch === '{') {
      out += '\\{';
    } else if (ch === '}') {
      out += '\\}';
    } else if (ch === '\\') {
      out += '\\backslash ';
    } else {
      out += ch;
    }

    i += 1;
  }

  return out.replace(/[ ]{2,}/g, ' ').trim();
}

/** Konwertuje szkic obliczeń ucznia (np. `2^10 : 2^4 = 2^(10-4)`) na bezpieczny zapis LaTeX dla KaTeX. */
export function formatWaitlistDraftToLatex(draft: string): string {
  if (!draft || !draft.trim()) return '';
  return transformSegment(normalizeDraftCharacters(draft));
}
