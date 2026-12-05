/**
 * Verifies the share export end to end: clicks "Share this card", catches the
 * download, and checks the PNG is exactly 1080x1920.
 */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const DOWNLOADS = 'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/dl';
const BASE = 'http://localhost:3000';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

fs.rmSync(DOWNLOADS, { recursive: true, force: true });
fs.mkdirSync(DOWNLOADS, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-first-run', '--disable-gpu'],
});

const page = await browser.newPage();
await page.setViewport({ width: 420, height: 746, deviceScaleFactor: 2 });

// The native share sheet cannot be driven in headless Chrome: it would open
// an OS dialog and never resolve. Remove the Web Share API so this exercises
// the download fallback, which is the path we can actually assert on.
await page.evaluateOnNewDocument(() => {
  delete Navigator.prototype.share;
  delete Navigator.prototype.canShare;

  // Headless Chrome will not actually write the download to disk, so capture
  // the exact blob the app hands to the browser and inspect its bytes.
  const original = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (blob) => {
    window.__lastBlob = blob;
    return original(blob);
  };
});

const client = await page.createCDPSession();
await client.send('Page.setDownloadBehavior', {
  behavior: 'allow',
  downloadPath: DOWNLOADS,
});

const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const requests = [];
page.on('request', (r) => requests.push(r.url()));

async function shareCurrentCard(label) {
  await page.evaluate(() => {
    [...document.querySelectorAll('button')]
      .find((b) => b.textContent.includes('Share this card'))
      .click();
  });
  await page.waitForFunction(
    () => !document.body.innerText.includes('Rendering…'),
    { timeout: 20000 },
  );
  await sleep(800);

  const captured = await page.evaluate(async () => {
    const blob = window.__lastBlob;
    if (!blob) return null;
    const buf = new Uint8Array(await blob.arrayBuffer());
    // PNG IHDR: width at byte 16, height at byte 20, big endian.
    const read32 = (o) =>
      (buf[o] << 24) | (buf[o + 1] << 16) | (buf[o + 2] << 8) | buf[o + 3];
    return {
      type: blob.type,
      bytes: buf.length,
      width: read32(16),
      height: read32(20),
      isPng: buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47,
      base64: btoa(String.fromCharCode(...buf.subarray(0, 0))) || null,
    };
  });

  // Save the real exported image so it can be reviewed and used in the README.
  const dataUrl = await page.evaluate(async () => {
    const blob = window.__lastBlob;
    if (!blob) return null;
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  });
  if (dataUrl) {
    fs.writeFileSync(
      path.join('C:/Users/himan/Desktop/UPIWRAPPED/docs/screenshots', `share-${label}.png`),
      Buffer.from(dataUrl.split(',')[1], 'base64'),
    );
  }

  return { label, captured };
}

// Card 2, amounts visible.
await page.goto(`${BASE}/?demo=1&card=2`, { waitUntil: 'networkidle0' });
await page.waitForFunction(() => document.body.innerText.includes('Hide amounts'), {
  timeout: 8000,
});
await sleep(2200);
const first = await shareCurrentCard('visible');

// Same card with amounts hidden.
await page.evaluate(() => {
  [...document.querySelectorAll('button')]
    .find((b) => b.textContent.includes('Hide amounts'))
    .click();
});
await sleep(700);
const second = await shareCurrentCard('hidden');

const note = await page.evaluate(() => document.body.innerText.includes('Saved to your downloads'));

await browser.close();

console.log(JSON.stringify({
  shareWithAmounts: first.captured,
  shareWithAmountsHidden: second.captured,
  savedNoteShown: note,
  externalRequests: [...new Set(requests)].filter((u) => !u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')),
  errors,
}, null, 2));
