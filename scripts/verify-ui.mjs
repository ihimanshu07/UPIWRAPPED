import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'C:/Users/himan/Desktop/UPIWRAPPED/docs/screenshots';
const BASE = 'http://localhost:3000';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-first-run', '--disable-gpu', '--force-device-scale-factor=2'],
});

const errors = [];
const requests = [];
const failed = [];

async function newPage() {
  const page = await browser.newPage();
  await page.setViewport({ width: 420, height: 746, deviceScaleFactor: 2 });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => requests.push(r.url()));
  page.on('requestfailed', (r) => failed.push(`${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });
  return page;
}

/** Passes the sign-in gate the way someone who skips Google would. */
async function enter(page) {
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
  await page.waitForFunction(
    () => document.body.innerText.includes('Try with sample data'),
    { timeout: 8000 },
  );
}

// --- 0. Sign-in gate --------------------------------------------------------
let page = await newPage();
await page.goto(BASE, { waitUntil: 'networkidle0' });
await sleep(1100);
await page.screenshot({ path: `${OUT}/00-auth.png` });

const authText = await page.evaluate(() => document.body.innerText);

// --- 1. Upload screen, and the sample-data click path -----------------------
await enter(page);
await sleep(900);
await page.screenshot({ path: `${OUT}/01-upload.png` });

const hasPrivacyLine = await page.$$eval('p', (ps) =>
  ps.some((p) => p.textContent.includes('never leaves your device')),
);

// Click "Try with sample data" and wait for the story to appear.
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) =>
    b.textContent.includes('Try with sample data'),
  );
  btn.click();
});
await page.waitForFunction(
  () => document.body.innerText.includes('Hide amounts'),
  { timeout: 8000 },
);
await sleep(2200);
await page.screenshot({ path: `${OUT}/card-01.png` });

const introText = await page.evaluate(() => document.body.innerText);

// --- 2. Keyboard navigation -------------------------------------------------
await page.keyboard.press('ArrowRight');
await sleep(2200);
await page.screenshot({ path: `${OUT}/card-02.png` });
const afterRight = await page.evaluate(() => document.body.innerText);

await page.keyboard.press('ArrowLeft');
await sleep(900);
const afterLeft = await page.evaluate(() => document.body.innerText);

// --- 3. Hide amounts --------------------------------------------------------
await page.keyboard.press('ArrowRight');
await sleep(1500);
await page.evaluate(() => {
  [...document.querySelectorAll('button')]
    .find((b) => b.textContent.includes('Hide amounts'))
    .click();
});
await sleep(600);
const masked = await page.evaluate(() => document.body.innerText);
await page.screenshot({ path: `${OUT}/hide-amounts.png` });
await page.evaluate(() => {
  [...document.querySelectorAll('button')]
    .find((b) => b.textContent.includes('Amounts off'))
    .click();
});
await sleep(400);

// Share export is verified separately by scripts/verify-share.mjs.
await page.close();

// --- 5. Each card by deep link ---------------------------------------------
const cardTexts = [];
for (let i = 1; i <= 9; i += 1) {
  const p = await newPage();
  await p.goto(`${BASE}/?demo=1&card=${i}`, { waitUntil: 'networkidle0' });
  await p.waitForFunction(() => document.body.innerText.includes('Hide amounts'), {
    timeout: 8000,
  });
  await sleep(2400);
  await p.screenshot({ path: `${OUT}/card-${String(i).padStart(2, '0')}.png` });
  cardTexts.push(await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ')));
  await p.close();
}

// --- 6. Reduced motion ------------------------------------------------------
page = await newPage();
await page.emulateMediaFeatures([
  { name: 'prefers-reduced-motion', value: 'reduce' },
]);
await page.goto(`${BASE}/?demo=1&card=2`, { waitUntil: 'networkidle0' });
await page.waitForFunction(() => document.body.innerText.includes('Hide amounts'), {
  timeout: 8000,
});
await sleep(1200);
await page.screenshot({ path: `${OUT}/reduced-motion.png` });
const reducedText = await page.evaluate(() => document.body.innerText);
await page.close();

// --- 7. Bad file handling ---------------------------------------------------
page = await newPage();
await page.goto(BASE, { waitUntil: 'networkidle0' });
await enter(page);
const input = await page.$('input[type=file]');
const junk = 'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/junk.txt';
fs.writeFileSync(junk, 'this is not a statement');
await input.uploadFile(junk);
await sleep(900);
const junkError = await page.evaluate(() => {
  const el = document.querySelector('[role=alert]');
  return el ? el.textContent : null;
});

// Empty CSV
const emptyCsv = 'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/empty.csv';
fs.writeFileSync(emptyCsv, '');
await (await page.$('input[type=file]')).uploadFile(emptyCsv);
await sleep(900);
const emptyError = await page.evaluate(() => {
  const el = document.querySelector('[role=alert]');
  return el ? el.textContent : null;
});

// Unrecognisable CSV -> column mapper
const weird = 'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/weird.csv';
fs.writeFileSync(
  weird,
  'col_a,col_b,col_c\n14/03/2026,UPI/1/SWIGGY/PAYMENT,420\n15/03/2026,UPI/2/UBER INDIA,268\n16/03/2026,UPI/3/ZOMATO,910\n',
);
await (await page.$('input[type=file]')).uploadFile(weird);
await page.waitForFunction(
  () => /which column is which/i.test(document.body.innerText),
  { timeout: 8000 },
).catch(() => {});
await sleep(500);
const mapperVisible = await page.evaluate(() =>
  /which column is which/i.test(document.body.innerText),
);
await page.screenshot({ path: `${OUT}/column-mapper.png` });

// Apply the mapping and check we land in the story.
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) =>
    b.textContent.includes('Use these columns'),
  );
  if (btn && !btn.disabled) btn.click();
});
await sleep(1500);
const mappedIntoStory = await page.evaluate(() =>
  document.body.innerText.includes('Hide amounts'),
);

// A real CSV end to end.
const goodCsv = 'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/good.csv';
await page.reload({ waitUntil: 'networkidle0' });
await enter(page); // a reload clears the in-memory store, gate included
fs.writeFileSync(
  goodCsv,
  ['Date,Narration,Withdrawal Amt.,Deposit Amt.']
    .concat(
      Array.from({ length: 60 }, (_, i) => {
        const day = String((i % 28) + 1).padStart(2, '0');
        const month = String((i % 12) + 1).padStart(2, '0');
        return `${day}/${month}/2026,UPI-SWIGGY-99${i}@ybl-PAID VIA UPI,${
          200 + i * 7
        }.00,`;
      }),
    )
    .join('\n'),
);
await (await page.$('input[type=file]')).uploadFile(goodCsv);
await sleep(1800);
const csvIntoStory = await page.evaluate(() =>
  document.body.innerText.includes('Hide amounts'),
);
await page.close();

await browser.close();

const external = [...new Set(requests)].filter(
  (u) => !u.startsWith('http://localhost:3000') && !u.startsWith('data:') && !u.startsWith('blob:'),
);

console.log(JSON.stringify({
  authGateShown: /continue without an account/i.test(authText),
  authGatePrivacyLine: /never leaves your device|nothing leaves your device|stays local/i.test(
    authText,
  ),
  hasPrivacyLine,
  introHasCount: /\d/.test(introText),
  navigationWorks: afterRight !== introText && afterLeft === introText,
  maskingWorks: masked.includes('•'),
  junkError,
  emptyError,
  mapperVisible,
  mappedIntoStory,
  csvIntoStory,
  reducedMotionRendered: reducedText.includes('Hide amounts'),
  externalRequests: external,
  consoleErrors: errors,
  failedRequests: [...new Set(failed)],
  cardTexts,
}, null, 2));
