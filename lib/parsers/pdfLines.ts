import type { CsvRow } from './types';
import { parseAmount, parseDate } from './normalize';

/**
 * The pure half of PDF parsing: positioned text fragments -> statement rows.
 *
 * Kept free of pdfjs so it can be unit tested with synthetic input, which is
 * the only sane way to test a layout heuristic.
 */

export interface TextFragment {
  text: string;
  /** Horizontal position of the fragment's left edge. */
  x: number;
  /** Vertical position. Larger is higher up the page in PDF space. */
  y: number;
}

export interface TextLine {
  y: number;
  fragments: TextFragment[];
  text: string;
}

/** Fragments within this many units of each other are the same line. */
const LINE_TOLERANCE = 2.5;

/** Groups fragments into visual lines, left to right, top to bottom. */
export function groupIntoLines(fragments: TextFragment[]): TextLine[] {
  const sorted = [...fragments].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Array<{ y: number; fragments: TextFragment[] }> = [];

  for (const fragment of sorted) {
    const line = lines.find((l) => Math.abs(l.y - fragment.y) <= LINE_TOLERANCE);
    if (line) {
      line.fragments.push(fragment);
    } else {
      lines.push({ y: fragment.y, fragments: [fragment] });
    }
  }

  return lines.map((line) => {
    line.fragments.sort((a, b) => a.x - b.x);
    return {
      ...line,
      text: line.fragments
        .map((f) => f.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    };
  });
}

/** Where the money columns sit horizontally, read off the table header. */
export interface ColumnLayout {
  debitX: number | null;
  creditX: number | null;
  balanceX: number | null;
}

const DEBIT_WORDS = /^(withdrawal|withdrawl|debit|dr|paid out|money out)\b/i;
const CREDIT_WORDS = /^(deposit|credit|cr|paid in|money in)\b/i;
const BALANCE_WORDS = /^(balance|closing balance|running balance)\b/i;

/**
 * Finds the header row and records the x of each money column, so a lone
 * number on a later line can be attributed to the right column.
 */
export function detectColumns(lines: TextLine[]): ColumnLayout {
  for (const line of lines) {
    const hasDebit = line.fragments.some((f) => DEBIT_WORDS.test(f.text.trim()));
    const hasCredit = line.fragments.some((f) => CREDIT_WORDS.test(f.text.trim()));
    if (!hasDebit && !hasCredit) continue;

    const find = (re: RegExp) => {
      const f = line.fragments.find((frag) => re.test(frag.text.trim()));
      return f ? f.x : null;
    };

    return {
      debitX: find(DEBIT_WORDS),
      creditX: find(CREDIT_WORDS),
      balanceX: find(BALANCE_WORDS),
    };
  }

  return { debitX: null, creditX: null, balanceX: null };
}

const LEADING_DATE =
  /^(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-\s]?[A-Za-z]{3,9}[-\s,]?\d{2,4})/;

/** A printed money figure: grouped digits with two decimals, or a bare integer. */
const MONEY = /-?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d{1,2})?(?:\s?(?:Dr|Cr))?/gi;

interface MoneyToken {
  raw: string;
  x: number;
  /** Which fragment on the line it came from, used to slice the description. */
  fragmentIndex: number;
  value: number;
  marker: 'dr' | 'cr' | null;
}

function moneyTokens(line: TextLine): MoneyToken[] {
  const tokens: MoneyToken[] = [];

  line.fragments.forEach((fragment, fragmentIndex) => {
    // A date fragment is full of digits that are not money.
    if (parseDate(fragment.text.trim())) return;

    const matches = fragment.text.match(MONEY);
    if (!matches) return;

    for (const raw of matches) {
      // Printed figures carry a decimal point or thousands grouping. A bare
      // run of digits is a reference number, not an amount.
      if (!/[.,]/.test(raw)) continue;

      const parsed = parseAmount(raw);
      if (!parsed || parsed.value === 0) continue;

      tokens.push({
        raw,
        x: fragment.x,
        fragmentIndex,
        value: parsed.negative ? -parsed.value : parsed.value,
        marker: parsed.marker,
      });
    }
  });

  return tokens;
}

function nearest(x: number, candidates: Array<[string, number | null]>): string | null {
  let bestKey: string | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const [key, cx] of candidates) {
    if (cx === null) continue;
    const distance = Math.abs(x - cx);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestKey = key;
    }
  }
  // Only trust the match if the number is reasonably close to that column.
  return bestDistance <= 90 ? bestKey : null;
}

/**
 * Turns the lines of a statement PDF into the same row shape a CSV produces,
 * so the existing adapter and normalisers handle everything downstream.
 */
export function linesToRows(lines: TextLine[]): CsvRow[] {
  const columns = detectColumns(lines);
  const rows: CsvRow[] = [];

  for (const line of lines) {
    const dateMatch = line.text.match(LEADING_DATE);
    if (!dateMatch) continue;
    if (!parseDate(dateMatch[1])) continue;

    const tokens = moneyTokens(line);
    if (!tokens.length) continue;

    const description = describe(line, dateMatch[1], tokens[0].fragmentIndex);

    let debit = '';
    let credit = '';

    const lineMarker = /\b(dr|cr)\b/i.exec(line.text)?.[1]?.toLowerCase();

    if (columns.debitX !== null || columns.creditX !== null) {
      // Use the header positions: the reliable path.
      for (const token of tokens) {
        const column = nearest(token.x, [
          ['debit', columns.debitX],
          ['credit', columns.creditX],
          ['balance', columns.balanceX],
        ]);
        if (column === 'debit' && !debit) debit = String(Math.abs(token.value));
        else if (column === 'credit' && !credit) credit = String(Math.abs(token.value));
      }
    }

    if (!debit && !credit) {
      // No usable header: the last number on a statement line is the running
      // balance, so the amount is the one before it.
      const amountToken = tokens.length >= 2 ? tokens[tokens.length - 2] : tokens[0];
      const isCredit =
        amountToken.marker === 'cr' || (!amountToken.marker && lineMarker === 'cr');
      if (isCredit) credit = String(Math.abs(amountToken.value));
      else debit = String(Math.abs(amountToken.value));
    }

    if (!debit && !credit) continue;

    rows.push({
      Date: dateMatch[1],
      Description: description || line.text,
      Debit: debit,
      Credit: credit,
    });
  }

  return rows;
}

/**
 * The text between the date and the first figure, taken fragment by fragment
 * so a merged "14/03/2026 UPI-SWIGGY" fragment still yields a clean name.
 */
function describe(line: TextLine, date: string, firstMoneyFragment: number): string {
  const parts: string[] = [];

  for (let i = 0; i < Math.min(firstMoneyFragment, line.fragments.length); i += 1) {
    let text = line.fragments[i].text.trim();
    if (text.startsWith(date)) text = text.slice(date.length).trim();
    if (!text) continue;
    if (parseDate(text)) continue; // a second date column
    parts.push(text);
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export const PDF_ROW_HEADERS = ['Date', 'Description', 'Debit', 'Credit'];
