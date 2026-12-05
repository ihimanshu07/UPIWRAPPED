import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const out = [];
for (const [w, h] of [[360, 700], [390, 844], [1280, 820]]) {
  for (let card = 1; card <= 9; card++) {
    const p = await b.newPage();
    await p.setViewport({ width: w, height: h });
    await p.goto(`http://localhost:3000/?demo=1&card=${card}`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1800));
    const r = await p.evaluate(() => {
      const bad = [];
      const sec = document.querySelector('section');
      sec.querySelectorAll('*').forEach((el) => {
        if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
          bad.push(`${el.tagName}.${el.className.toString().split(' ')[0]} ${el.scrollWidth}>${el.clientWidth}`);
        }
      });
      const r = sec.getBoundingClientRect();
      return {
        over: bad,
        vClip: Math.round(sec.scrollHeight - sec.clientHeight),
        hClip: Math.round(sec.scrollWidth - sec.clientWidth),
      };
    });
    if (r.over.length || r.vClip > 0 || r.hClip > 0) out.push({ vp: `${w}x${h}`, card, ...r });
    await p.close();
  }
}
console.log(out.length ? JSON.stringify(out, null, 2) : 'no overflow on any card at any width');
await b.close();
