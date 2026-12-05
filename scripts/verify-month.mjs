/**
 * One-month statement, end to end.
 *
 * The story used to insist on a year. It now describes whatever period the
 * file actually covers, so this checks a single-month CSV all the way to the
 * cards: the intro should name the month, the month-by-month card should fall
 * back to days of the week, and the summary should not claim a year.
 */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://localhost:3000';
const OUT = 'C:/Users/himan/Desktop/UPIWRAPPED/docs/screenshots';
const TMP = 'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/one-month.csv';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 45 payments across one November: enough to be a story, nowhere near a year.
const names = ['SWIGGY', 'ZOMATO', 'BIGBASKET', 'UBER INDIA', 'AMAZON', 'JIO RECHARGE'];
const rows = Array.from({ length: 45 }, (_, i) => {
  const day = String((i % 28) + 1).padStart(2, '0');
  const who = names[i % names.length];
  return `${day}/11/2026,UPI-${who}-99${i}@ybl-PAID VIA UPI,${150 + i * 23}.00,`;
});
fs.writeFileSync(TMP, ['Date,Narration,Withdrawal Amt.,Deposit Amt.', ...rows].join('\n'));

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
await (await page.$('input[type=file]')).uploadFile(TMP);

await page.waitForFunction(() => document.body.innerText.includes('Hide amounts'), {
  timeout: 15000,
});
await sleep(2400);

const cards = [];
for (let i = 1; i <= 9; i += 1) {
  cards.push((await page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '))).slice(0, 260));
  if (i === 7) await page.screenshot({ path: `${OUT}/month-weekday-card.png` });
  if (i === 1) await page.screenshot({ path: `${OUT}/month-intro-card.png` });
  await page.keyboard.press('ArrowRight');
  await sleep(1700);
}

await browser.close();

const all = cards.join(' ');
console.log(JSON.stringify({
  reachedStory: true,
  introNamesMonth: /November 2026/.test(cards[0]),
  neverClaimsAYear: !/\byear\b/i.test(cards[0] + cards[8]),
  weekdayFallback: /MON|TUE|WED|THU|FRI|SAT|SUN|BUSIEST DAY/i.test(cards[6]),
  noMonthChart: !/month by month/i.test(all),
  consoleErrors: errors,
  cards,
}, null, 2));
