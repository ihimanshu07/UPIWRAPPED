/**
 * Generates a Google Pay "Transaction statement" PDF for testing.
 *
 * Google Pay's layout is nothing like a bank table: no Withdrawal/Deposit
 * columns, direction carried in the words "Paid to" / "Received from", and a
 * funding line that says "Paid to <bank>" even on money received. This
 * fixture reproduces all of that, including the cover summary, so the
 * Google Pay reader has something real to run against.
 *
 * Invented names and amounts. Printed from HTML via Chrome, so it has a
 * genuine text layer rather than being a scan.
 */
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT =
  process.argv[2] ??
  'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/gpay-statement.pdf';

// [day, time, 'P' = paid to / 'R' = received from, counterparty, amount]
const PEOPLE = ['Rohan Mehta', 'PRIYA NAIR', 'Anil Kumar', 'Sneha Pillai'];
const SHOPS = [
  ['Bundl Technologies pvt Ltd', 'Food'],      // Swiggy's registered name
  ['ZOMATO LTD', 'Food'],
  ['KHAIRA DHABA', 'Food'],
  ['Deep karynan store', 'Shopping'],
  ['Airtel Prepaid', 'Bills'],
  ['Google Play', 'Subscriptions'],
];

const txns = [];
for (let i = 0; i < 64; i += 1) {
  const day = (i % 28) + 1;
  // A spread of hours so the late-night card has something to find.
  const hour = [1, 9, 13, 15, 19, 21, 23][i % 7];
  const meridiem = hour < 12 ? 'AM' : 'PM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const time = `${String(h12).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')} ${meridiem}`;

  if (i % 4 === 0) {
    txns.push([day, time, 'R', PEOPLE[i % PEOPLE.length], 100 + i * 13]);
  } else {
    const [name] = SHOPS[i % SHOPS.length];
    txns.push([day, time, 'P', name, Number((40 + i * 9.7).toFixed(2))]);
  }
}

const sent = txns.filter((t) => t[2] === 'P').reduce((a, t) => a + t[4], 0);
const received = txns.filter((t) => t[2] === 'R').reduce((a, t) => a + t[4], 0);

const inr = (n) =>
  '₹' +
  n.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });

const rows = txns
  .map(([day, time, dir, name, amount], i) => {
    const paid = dir === 'P';
    return `<tr>
    <td class="when"><b>${String(day).padStart(2, '0')} Nov, 2026</b><br><span>${time}</span></td>
    <td class="what">
      <b>${paid ? 'Paid to' : 'Received from'} ${name}</b><br>
      <span>UPI Transaction ID: ${630000000000 + i * 1237}</span><br>
      <span>${paid ? 'Paid by' : 'Paid to'} State Bank of India 3654</span>
    </td>
    <td class="amt ${paid ? '' : 'in'}">${inr(amount)}</td>
  </tr>`;
  })
  .join('');

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  @page { size: A4; margin: 12mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 8.5pt; color: #202124; }
  .head { display:flex; justify-content:space-between; margin-bottom:18px; }
  .summary { background:#f8f9fe; padding:14px; display:flex; gap:48px; margin-bottom:18px; }
  table { width:100%; border-collapse:collapse; }
  th { text-align:left; font-weight:400; color:#5f6368; background:#f1f3f4; padding:7px 8px; }
  td { padding:9px 8px; border-bottom:1px solid #e0e0e0; vertical-align:top; }
  .when { width:17%; white-space:nowrap; }
  .what span { color:#5f6368; }
  .amt { text-align:right; font-weight:700; white-space:nowrap; width:14%; }
  .amt.in { color:#1e8e3e; }
</style></head><body>
  <div class="head"><b>Google Pay</b><div>Transaction statement<br>9000000000,<br>test@example.com</div></div>
  <div class="summary">
    <div>Transaction statement period<br>01 November 2026 - 30 November 2026</div>
    <div>Sent<br>${inr(sent)}</div>
    <div>Received<br>${inr(received)}</div>
  </div>
  <table>
    <thead><tr><th>Date &amp; time</th><th>Transaction details</th><th style="text-align:right">Amount</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <p style="color:#5f6368;margin-top:18px">Note: This statement reflects payments made by you on the Google Pay app.
  Self transfer payments are not included in the total money paid and received.</p>
</body></html>`;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.pdf({ path: OUT, format: 'A4', printBackground: true });
await browser.close();

console.log(
  JSON.stringify({ out: OUT, transactions: txns.length, sent, received }, null, 2),
);
