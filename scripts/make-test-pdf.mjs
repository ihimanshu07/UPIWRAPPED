/**
 * Generates a realistic text-layer bank statement PDF for testing the PDF
 * parser. Printed from HTML via Chrome, so it has a real text layer like a
 * bank's own export (not a scan).
 */
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = process.argv[2] ?? 'C:/Users/himan/AppData/Local/Temp/claude/s/897135924794/scratchpad/statement.pdf';

const merchants = [
  ['UPI-SWIGGY-9988@ybl-PAID VIA UPI', 420],
  ['UPI/112233/UBER INDIA/PAYMENT', 268.5],
  ['UPI/AUTOPAY/NETFLIX SUBSCRIPTION', 649],
  ['UPI-ZOMATO-4455@ybl-PAID VIA UPI', 1240],
  ['POS 4411 AMAZON PAY INDIA', 2399],
  ['UPI/667788/BIGBASKET/ORDER', 1875],
  ['UPI/998877/RAHUL SHARMA/HDFC', 1500],
  ['UPI/334455/BESCOM ELECTRICITY BILL', 2240],
  ['UPI/556677/BLINKIT/ORDER', 530],
  ['UPI/778899/IRCTC WEB BOOKING', 1860],
];

let balance = 120000;
const rows = [];
for (let i = 0; i < 90; i += 1) {
  const day = String((i % 28) + 1).padStart(2, '0');
  const month = String((i % 12) + 1).padStart(2, '0');
  const [desc, base] = merchants[i % merchants.length];
  const amount = Number((base + (i % 7) * 31).toFixed(2));

  // Every 10th row is a salary credit.
  if (i % 10 === 0) {
    balance += 86000;
    rows.push({ date: `${day}/${month}/2026`, desc: 'NEFT CR-ACME TECHNOLOGIES PVT LTD-SALARY', debit: '', credit: '86,000.00', balance });
  } else {
    balance -= amount;
    rows.push({ date: `${day}/${month}/2026`, desc, debit: amount.toFixed(2), credit: '', balance });
  }
}

const inr = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  @page { size: A4; margin: 14mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 8.5pt; color: #000; }
  h1 { font-size: 13pt; margin: 0 0 2px; }
  .meta { font-size: 8pt; color: #333; margin-bottom: 14px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 8pt; border-bottom: 1px solid #000; padding: 4px 6px; }
  td { padding: 3px 6px; border-bottom: 1px solid #ddd; vertical-align: top; }
  .num { text-align: right; white-space: nowrap; }
  .desc { width: 46%; }
</style></head><body>
  <h1>ACME BANK OF INDIA</h1>
  <div class="meta">Statement of Account &nbsp;|&nbsp; A/c 50100XXXXXX2841 &nbsp;|&nbsp; 01/01/2026 to 31/12/2026</div>
  <table>
    <thead><tr>
      <th>Date</th><th class="desc">Narration</th>
      <th class="num">Withdrawal Amt.</th><th class="num">Deposit Amt.</th><th class="num">Closing Balance</th>
    </tr></thead>
    <tbody>
      ${rows.map((r) => `<tr>
        <td>${r.date}</td><td class="desc">${r.desc}</td>
        <td class="num">${r.debit ? inr(Number(r.debit)) : ''}</td>
        <td class="num">${r.credit}</td>
        <td class="num">${inr(r.balance)}</td>
      </tr>`).join('')}
    </tbody>
  </table>
</body></html>`;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.pdf({ path: OUT, format: 'A4', printBackground: true });
await browser.close();
console.log(`wrote ${OUT} (${rows.length} rows)`);
