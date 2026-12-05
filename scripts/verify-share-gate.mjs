/**
 * Sharing requires an account.
 *
 * Walks the ordinary path — skip sign-in, upload a statement, tap Share —
 * and asserts the sign-in sheet appears instead of a PNG, that dismissing it
 * returns you to the story with nothing exported, and that no image was
 * produced along the way.
 */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://localhost:3000';
const OUT = 'C:/Users/himan/Desktop/UPIWRAPPED/docs/screenshots';
const CSV = 'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/gate.csv';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

fs.writeFileSync(
  CSV,
  ['Date,Narration,Withdrawal Amt.,Deposit Amt.']
    .concat(
      Array.from({ length: 40 }, (_, i) => {
        const day = String((i % 28) + 1).padStart(2, '0');
        return `${day}/11/2026,UPI-SWIGGY-99${i}@ybl-PAID VIA UPI,${180 + i * 11}.00,`;
      }),
    )
    .join('\n'),
);

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-first-run', '--disable-gpu', '--force-device-scale-factor=2'],
});

const errors = [];
const page = await browser.newPage();
await page.setViewport({ width: 420, height: 746, deviceScaleFactor: 2 });
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

// Count any image the page tries to produce, so a silent export is caught.
const exports_ = [];
await page.evaluateOnNewDocument(() => {
  const real = URL.createObjectURL.bind(URL);
  window.__exports = [];
  URL.createObjectURL = (blob) => {
    window.__exports.push(blob?.type ?? 'unknown');
    return real(blob);
  };
});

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
await (await page.$('input[type=file]')).uploadFile(CSV);
await page.waitForFunction(() => document.body.innerText.includes('Hide amounts'), {
  timeout: 15000,
});
await sleep(1600);

// Tap Share with no account.
await page.evaluate(() => {
  [...document.querySelectorAll('button')]
    .find((b) => b.textContent.includes('Share this card'))
    .click();
});
await sleep(900);

const sheetShown = await page.evaluate(() =>
  /sign in to share/i.test(document.body.innerText),
);
const offersGoogle = await page.evaluate(() =>
  [...document.querySelectorAll('button')].some((b) =>
    /continue with google/i.test(b.textContent),
  ),
);
const hasDialog = (await page.$('[role=dialog]')) !== null;
await page.screenshot({ path: `${OUT}/share-signin-gate.png` });

const exportedWhileBlocked = await page.evaluate(() => window.__exports.length);

// "Not now" returns to the story, still unexported.
await page.evaluate(() => {
  [...document.querySelectorAll('button')]
    .find((b) => /not now/i.test(b.textContent))
    .click();
});
await sleep(700);
const dismissed = await page.evaluate(
  () => !/sign in to share/i.test(document.body.innerText),
);
const backInStory = await page.evaluate(() =>
  document.body.innerText.includes('Hide amounts'),
);

// A signed-in session (demo account) must still export normally.
const page2 = await browser.newPage();
await page2.setViewport({ width: 420, height: 746, deviceScaleFactor: 2 });
page2.on('pageerror', (e) => errors.push(String(e)));
await page2.evaluateOnNewDocument(() => {
  const real = URL.createObjectURL.bind(URL);
  window.__exports = [];
  URL.createObjectURL = (blob) => {
    window.__exports.push(blob?.type ?? 'unknown');
    return real(blob);
  };
  // Force the download path: navigator.share hangs headless.
  delete Navigator.prototype.share;
  delete Navigator.prototype.canShare;
});
await page2.goto(`${BASE}/?demo=1&card=2`, { waitUntil: 'networkidle0' });
await page2.waitForFunction(() => document.body.innerText.includes('Hide amounts'), {
  timeout: 10000,
});
await sleep(1600);
await page2.evaluate(() => {
  [...document.querySelectorAll('button')]
    .find((b) => b.textContent.includes('Share this card'))
    .click();
});
await page2.waitForFunction(() => window.__exports.length > 0, { timeout: 20000 }).catch(() => {});
const signedInExports = await page2.evaluate(() => window.__exports);
const promptedWhenSignedIn = await page2.evaluate(() =>
  /sign in to share/i.test(document.body.innerText),
);

await browser.close();

console.log(JSON.stringify({
  blocked: {
    sheetShown,
    offersGoogle,
    hasDialog,
    exportedWhileBlocked,          // must be 0
  },
  dismissal: { dismissed, backInStory },
  signedIn: {
    promptedWhenSignedIn,          // must be false
    exports: signedInExports,      // must contain image/png
  },
  errors,
}, null, 2));
