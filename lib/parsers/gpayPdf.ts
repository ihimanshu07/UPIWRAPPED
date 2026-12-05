import type { CsvRow } from './types';
import type { TextLine } from './pdfLines';

/**
 * Google Pay's "Transaction statement" PDF.
 *
 * This format is not a bank table and the generic column reader cannot make
 * sense of it. Each transaction is a block of three printed lines:
 *
 *     01 Nov, 2026   Paid to DEBI MEAT SHOP                         ₹270
 *     02:32 PM       UPI Transaction ID: 667121560101
 *                    Paid by State Bank of India 3654
 *
 * There are no Withdrawal/Deposit columns. Direction lives in the words:
 * "Paid to" is money out, "Received from" is money in. Amounts are printed
 * once, with a ₹ sign and often no decimals or grouping ("₹90"), which the
 * generic reader deliberately rejects as reference numbers.
 *
 * Two traps worth naming:
 *
 *  - The third line of a *credit* block reads "Paid to State Bank of India
 *    3654" — the funding account, not the counterparty. Reading direction off
 *    the wrong line turns every credit into a debit. It always follows the
 *    "UPI Transaction ID" line, so the counterparty is found strictly before
 *    that marker.
 *  - Page 1 carries a "Sent ₹22,699.75 / Received ₹24,821" summary. It sits
 *    above the first dated block, so block-scoped parsing drops it.
 *
 * Pure: takes grouped lines, returns the same row shape a CSV produces.
 */

/** "01 Nov, 2026" — the comma is what separates it from the period header. */
const BLOCK_DATE = /^(\d{1,2}\s+[A-Za-z]{3,9},\s*\d{4})\b/;
const TIME = /\b(\d{1,2}:\d{2}\s*(?:AM|PM))\b/i;
const AMOUNT = /(?:₹|Rs\.?|INR)\s*(\d[\d,]*(?:\.\d{1,2})?)/i;
const PARTY = /\b(Paid to|Received from)\s+(.+)$/i;
const TXN_ID = /UPI Transaction ID/i;

/** Where a counterparty name stops. */
const NAME_END = /\s*(?:₹|\bRs\.?\s*\d|\bINR\b|\d{1,2}:\d{2}\s*(?:AM|PM)|UPI Transaction ID).*$/i;

/**
 * True for a Google Pay statement. Keyed on the per-transaction UPI reference
 * line, which every block has and no bank CSV-style PDF uses.
 */
export function isGooglePayStatement(lines: TextLine[]): boolean {
  let references = 0;
  let parties = 0;

  for (const line of lines) {
    if (TXN_ID.test(line.text)) references += 1;
    if (/\b(Paid to|Received from|Paid by)\b/i.test(line.text)) parties += 1;
    if (references >= 2 && parties >= 2) return true;
  }

  return false;
}

interface Block {
  date: string;
  text: string;
}

export function gpayLinesToRows(lines: TextLine[]): CsvRow[] {
  const blocks: Block[] = [];

  for (const line of lines) {
    const match = line.text.match(BLOCK_DATE);
    if (match) {
      blocks.push({ date: match[1], text: line.text.slice(match[0].length).trim() });
    } else if (blocks.length) {
      // Continuation: the rest of the block, plus any page furniture that
      // happens to follow it. Harmless — every field is taken from the first
      // match, and the counterparty is read before the reference line.
      blocks[blocks.length - 1].text += ` ${line.text}`;
    }
  }

  const rows: CsvRow[] = [];

  for (const block of blocks) {
    const amount = block.text.match(AMOUNT);
    if (!amount) continue;

    // Only the text before the UPI reference can hold the counterparty; after
    // it comes the funding account, whose "Paid to <bank>" would invert the
    // direction of every credit.
    const head = block.text.split(TXN_ID)[0] ?? '';
    const party = head.match(PARTY);
    if (!party) continue;

    const credit = /^received/i.test(party[1]);
    const name = party[2].replace(NAME_END, '').trim();
    if (!name) continue;

    const time = block.text.match(TIME)?.[1] ?? '';
    const value = amount[1].replace(/,/g, '');

    rows.push({
      // parseDate reads the time out of the same string, so the late-night
      // card works on a Google Pay statement too.
      Date: time ? `${block.date} ${time}` : block.date,
      Description: name,
      Debit: credit ? '' : value,
      Credit: credit ? value : '',
    });
  }

  return rows;
}
