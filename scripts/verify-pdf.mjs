/** Uploads a real PDF through the running app and reports what happens. */
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://localhost:3000';
const PDF = process.argv[2] ?? 'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/statement.pdf';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-first-run', '--disable-gpu'],
});
const page = await browser.newPage();
await page.setViewport({ width: 420, height: 746, deviceScaleFactor: 2 });

const errors = [];
const failed = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', async (m) => {
  if (m.type() !== 'error') return;
  // console.error(string, ErrorObject) arrives as JSHandles; unwrap them.
  const parts = await Promise.all(
    m.args().map((a) =>
      a
        .evaluate((v) => (v instanceof Error ? `${v.name}: ${v.message}
${v.stack}` : String(v)))
        .catch(() => m.text()),
    ),
  );
  errors.push(parts.join(' ').slice(0, 900));
});
page.on('requestfailed', (r) => failed.push(`${r.url().slice(0, 120)} ${r.failure()?.errorText}`));
page.on('response', (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url().slice(0, 120)}`));

await page.goto(BASE, { waitUntil: 'networkidle0' });

// Skip the sign-in gate to reach the upload screen.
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

// Wait for either the story or an error message.
let outcome = 'timeout';
try {
  await page.waitForFunction(
    () => {
      const t = document.body.innerText;
      return t.includes('Hide amounts') || document.querySelector('[role=alert]');
    },
    { timeout: 30000 },
  );
  outcome = await page.evaluate(() =>
    document.body.innerText.includes('Hide amounts') ? 'story' : 'error',
  );
} catch {
  outcome = 'timeout (stuck parsing)';
}

// Walk the first few cards so the parsed figures can be checked.
await sleep(1500);
const cards = [];
for (let i = 0; i < 6; i += 1) {
  cards.push(
    await page.evaluate(() =>
      document.body.innerText.split(String.fromCharCode(10)).filter(Boolean).join(' | ').slice(0, 230),
    ),
  );
  await page.keyboard.press('ArrowRight');
  await sleep(1400);
}

const alert = await page.evaluate(() => {
  const el = document.querySelector('[role=alert]');
  return el ? el.textContent : null;
});
const bodyText = await page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 400));
await page.screenshot({ path: 'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/pdf-result.png' });

await browser.close();
console.log(JSON.stringify({ outcome, alert, cards, errors, failedRequests: failed }, null, 2));
