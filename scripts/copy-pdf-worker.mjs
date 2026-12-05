/**
 * Copies pdf.js's worker into public/ so it is served as a plain static file.
 *
 * Why not let webpack handle it? `new URL('pdfjs-dist/build/pdf.worker.min.mjs',
 * import.meta.url)` makes webpack treat the worker as an asset and run it
 * through Terser, which parses it as a classic script and dies on its
 * top-level `import`/`export`. Dev survives (no minifier); `next build` does
 * not. Serving it verbatim from public/ sidesteps the bundler entirely.
 *
 * Runs on predev and prebuild, so the copy can never drift from the installed
 * pdfjs-dist version.
 */
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const from = join(dirname(require.resolve('pdfjs-dist/package.json')), 'build/pdf.worker.min.mjs');
const to = join(root, 'public', 'pdf.worker.min.mjs');

mkdirSync(join(root, 'public'), { recursive: true });
copyFileSync(from, to);
console.log(`[pdf-worker] ${from} -> public/pdf.worker.min.mjs`);
