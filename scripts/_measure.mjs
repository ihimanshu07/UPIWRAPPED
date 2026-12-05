import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const p = await b.newPage();
await p.goto('http://localhost:3000/?demo=1&card=2', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 1500));
const out = await p.evaluate(() => {
  const el = document.querySelector('.t-display');
  const cs = getComputedStyle(el);
  const c = document.createElement('canvas').getContext('2d');
  c.font = `${cs.fontWeight} 100px ${cs.fontFamily}`;
  const chars = '0123456789,.₹•';
  const adv = {};
  for (const ch of chars) adv[ch] = +(c.measureText(ch).width / 100).toFixed(4);
  const card = el.closest('section');
  return {
    fontFamily: cs.fontFamily, fontWeight: cs.fontWeight, fontSize: cs.fontSize,
    adv,
    textWidth: el.getBoundingClientRect().width,
    scrollW: el.scrollWidth,
    cardInner: card ? card.clientWidth - parseFloat(getComputedStyle(card).paddingLeft) * 2 : null,
    viewport: innerWidth,
  };
});
console.log(JSON.stringify(out, null, 2));
await b.close();
