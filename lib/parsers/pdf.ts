import { groupIntoLines, linesToRows, PDF_ROW_HEADERS, type TextFragment, type TextLine } from './pdfLines';
import { gpayLinesToRows, isGooglePayStatement } from './gpayPdf';
import { ParseError, type CsvLoad } from './index';

/**
 * PDF statements, read entirely in the browser.
 *
 * pdfjs is imported dynamically so none of it lands in the initial bundle —
 * most people upload a CSV and never pay for this code.
 */

const MAX_BYTES = 40 * 1024 * 1024;
// Google Pay prints about nine transactions a page, so a year of statements
// runs to a couple of hundred pages. Text extraction is cheap; cap it high
// enough that a real statement is never silently truncated.
const MAX_PAGES = 300;

async function getPdfjs() {
  const pdfjs = await import('pdfjs-dist');

  // workerSrc must be a URL string: importing the worker module and taking
  // `.default` yields a module namespace, which pdf.js rejects with
  // "Invalid `workerSrc` type".
  //
  // It also must not go through webpack. `new URL(..., import.meta.url)` gets
  // the worker emitted as an asset and minified by Terser, which parses it as
  // a classic script and fails on its top-level `import` — dev is fine, `next
  // build` is not. scripts/copy-pdf-worker.mjs copies it into public/ on
  // predev and prebuild instead, so it is served verbatim from our own origin:
  // still no CDN, still no third-party request.
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  }

  return pdfjs;
}

export async function loadPdf(
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<CsvLoad> {
  if (file.size === 0) throw new ParseError('That file is empty.');
  if (file.size > MAX_BYTES) {
    throw new ParseError('That PDF is over 40 MB. Try a single year’s statement.');
  }

  const pdfjs = await getPdfjs();
  const buffer = await file.arrayBuffer();
  onProgress?.(0.15);

  let doc;
  try {
    doc = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      // Belt and braces: never fetch anything external while rendering.
      isEvalSupported: false,
      disableFontFace: true,
      useSystemFonts: false,
    }).promise;
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === 'PasswordException') {
      throw new ParseError(
        'That PDF is password protected. Remove the password and try again.',
      );
    }
    if (name === 'InvalidPDFException') {
      throw new ParseError('That file is not a readable PDF.');
    }
    throw new ParseError('We could not open that PDF.');
  }

  const pageCount = Math.min(doc.numPages, MAX_PAGES);
  const pages: TextLine[][] = [];

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();

    const fragments: TextFragment[] = [];
    for (const item of content.items) {
      if (!('str' in item)) continue;
      const text = item.str.trim();
      if (!text) continue;
      fragments.push({ text, x: item.transform[4], y: item.transform[5] });
    }

    pages.push(groupIntoLines(fragments));
    page.cleanup();
    onProgress?.(0.15 + (pageNumber / pageCount) * 0.7);
  }

  await doc.destroy();

  // Decide the format once, across the whole document: page one of a Google
  // Pay statement is mostly cover matter, so a per-page guess would be wrong.
  const flat = pages.flat();
  const read = isGooglePayStatement(flat) ? gpayLinesToRows : linesToRows;
  const rows = pages.flatMap((lines) => read(lines));

  onProgress?.(0.9);

  if (!rows.length) {
    throw new ParseError(
      'We could not find any transactions in that PDF. It may be a scan rather than a text statement — a CSV export will work better.',
    );
  }

  onProgress?.(0.95);
  return { headers: PDF_ROW_HEADERS, rows };
}
