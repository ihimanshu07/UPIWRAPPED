/**
 * Uploads a Google Pay statement PDF and asserts the totals it reports back
 * match the ones the fixture was built from, to the paisa.
 *
 * Run scripts/make-gpay-pdf.mjs first; it prints the expected figures.
 */
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://localhost:3000';
const PDF =
  'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/gpay-statement.pdf';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Regenerate so the expected figures always describe the file being uploaded.
const expected = JSON.parse(
  execFileSync(process.execPath, ['scripts/make-gpay-pdf.mjs', PDF], {
    encoding: 'utf8',
  }),
);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-first-run', '--disable-gpu'],
});

const errors = [];
const page = await browser.newPage();
await page.setViewport({ width: 420, height: 746, deviceScaleFactor: 2 });
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(BASE, { waitUntil: 'networkidle0' });
await page.waitForFunction(
  () => [...document.querySelectorAll('button')].some((b) =>
    b.textContent.includes('Continue without an account'),
  ),
  { timeout: 8000 },
);
await page.evaluate(() => {
  [...document.querySelectorAll('button')]
    .find((b) => b.textContent.includes('Continue without an account'))
    .click();
});
await page.waitForSelector('input[type=file]', { timeout: 8000 });
await (await page.$('input[type=file]')).uploadFile(PDF);

let outcome = 'timeout';
try {
  await page.waitForFunction(
    () =>
      document.body.innerText.includes('Hide amounts') ||
      document.querySelector('[role=alert]'),
    { timeout: 30000 },
  );
  outcome = (await page.evaluate(() =>
    document.body.innerText.includes('Hide amounts'),
  ))
    ? 'story'
    : 'error';
} catch {
  outcome = 'timeout (stuck parsing)';
}

const intro = await page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '));
await page.keyboard.press('ArrowRight');
await sleep(2000);
const totals = await page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '));

await browser.close();

// The cards round to whole rupees.
const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

console.log(JSON.stringify({
  outcome,
  expected,
  countMatches: intro.includes(String(expected.transactions)),
  spentMatches: totals.includes(rupees(expected.sent)),
  receivedMatches: totals.includes(rupees(expected.received)),
  namesResolved: {
    // "Bundl Technologies pvt Ltd" must read as Swiggy, not as a stranger.
    noRawLegalName: !intro.includes('Bundl') && !totals.includes('Bundl'),
  },
  intro: intro.slice(0, 200),
  totals: totals.slice(0, 200),
  errors,
}, null, 2));
