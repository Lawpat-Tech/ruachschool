const puppeteer = require('puppeteer-core');
const fs = require('fs');
const T = require('./tokens.json'); const TIMING = require('./timing.json');
const BASE = 'http://localhost:3000', W = 1280, H = 720;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CURSOR = `(() => { const add = () => { if (document.getElementById('vc-cur')) return;
  const s = document.createElement('style'); s.textContent = '#vc-cur{position:fixed;z-index:2147483647;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(250,204,21,.35);border:3px solid #eab308;pointer-events:none;transition:transform .15s;left:-100px;top:-100px}#vc-cur.down{transform:scale(.7)}.vc-rip{position:fixed;z-index:2147483646;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;border:4px solid #eab308;pointer-events:none;animation:vcr .7s ease-out forwards}@keyframes vcr{to{transform:scale(4.5);opacity:0}}html{scroll-behavior:smooth}';
  document.head.appendChild(s); const c = document.createElement('div'); c.id = 'vc-cur'; document.body.appendChild(c);
  const pos = JSON.parse(sessionStorage.getItem('vcpos') || '[-100,-100]'); c.style.left = pos[0] + 'px'; c.style.top = pos[1] + 'px';
  addEventListener('mousemove', e => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; sessionStorage.setItem('vcpos', JSON.stringify([e.clientX, e.clientY])); }, true);
  addEventListener('mousedown', e => { c.classList.add('down'); const r = document.createElement('div'); r.className = 'vc-rip'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 800); }, true);
  addEventListener('mouseup', () => c.classList.remove('down'), true); };
  const dom = () => { for (const i of document.querySelectorAll('input')) if (i.value && i.value.includes('http://localhost:3000')) i.value = i.value.split('http://localhost:3000').join('https://ruachschool.org');
    const w = document.createTreeWalker(document.body || document, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (n.nodeValue.includes('localhost:3000')) n.nodeValue = n.nodeValue.split('http://localhost:3000').join('https://ruachschool.org').split('localhost:3000').join('ruachschool.org'); };
  setInterval(() => { if (document.body) dom(); }, 150);
  if (document.body) add(); else addEventListener('DOMContentLoaded', add); setInterval(add, 500); })()`;

let p, mouse = [800, 450];
async function find(txt, sel = 'button,a,h1,h2,h3,h4,label,textarea,input,p,span,div,li,td') {
  return p.evaluate((txt, sel) => { const hits = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.nodeValue.toLowerCase().includes(txt.slice(0, 12).toLowerCase())) hits.push(n.parentElement);
    for (const e of document.querySelectorAll('textarea,input')) if ((e.placeholder || '').includes(txt)) hits.push(e);
    if (!hits.length) for (const e of document.querySelectorAll(sel)) if ((e.textContent || '').includes(txt)) hits.push(e);
    let best = null;
    for (const h of hits) { let el = h; while (el && !(el.matches(sel) && (el.innerText || el.placeholder || el.value || '').includes(txt))) el = el.parentElement;
      if (!el) continue; const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const a = r.width * r.height; if (!best || a < best.a) best = { a, x: r.x + r.width / 2, y: r.y + r.height / 2, top: r.y + scrollY }; }
    return best; }, txt, sel);
}
async function moveTo(x, y, ms = 700) { const steps = Math.max(8, Math.round(ms / 25));
  await p.mouse.move(x, y, { steps }); mouse = [x, y]; }
async function ready() { await p.waitForFunction(() => document.body && !/Loading(…|\.\.\.)/.test(document.body.innerText) && !document.querySelector('.animate-spin') && document.querySelector('main, h1'), { timeout: 6000, polling: 150 }).catch(() => {}); await sleep(700); }
const A = {
  wait: ms => sleep(ms),
  scrollTo: async (txt, block = 'center', sel) => { const b = await find(txt, sel); if (!b) return console.log('  ! no', txt);
    const off = block === 'start' ? 110 : H / 2; await p.evaluate(y => window.scrollTo({ top: y, behavior: 'smooth' }), Math.max(0, b.top - off)); await sleep(1100); },
  scroll: async px => { await p.evaluate(px => window.scrollBy({ top: px, behavior: 'smooth' }), px); await sleep(1000); },
  top: async () => { await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await sleep(900); },
  slowScroll: async (px, ms) => { const y0 = await p.evaluate(() => scrollY); const t0 = Date.now(); let k;
    while ((k = (Date.now() - t0) / ms) < 1) { const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; await p.evaluate(y => window.scrollTo(0, y), y0 + px * e); await sleep(16); }
    await p.evaluate(y => window.scrollTo(0, y), y0 + px); },
  hover: async (txt, sel) => { const b = await find(txt, sel); if (!b) return console.log('  ! no hover', txt);
    if (b.y < 60 || b.y > H - 40) { await A.scrollTo(txt, 'center', sel); return A.hover(txt, sel); } await moveTo(b.x, b.y); },
  click: async (txt, sel = 'button,a,label') => { await A.hover(txt, sel); await sleep(250); await p.mouse.down(); await sleep(90); await p.mouse.up(); await sleep(600); },
  type: async (txt, text, sel = 'textarea,input') => { await A.click(txt, sel); await p.keyboard.type(text, { delay: 28 }); },
  nav: async href => { const ok = await p.evaluate((h, H) => { const a = [...document.querySelectorAll('a')].find(a => a.getAttribute('href') === h); if (!a) return null; const r = a.getBoundingClientRect(); return r.width && r.y > 50 && r.y < H - 30 ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, href, H);
    if (ok) { await moveTo(ok[0], ok[1], 500); await sleep(150); await p.mouse.down(); await sleep(80); await p.mouse.up(); await sleep(300); await ready(); }
    else await A.goto(href); },
  goto: async href => { await p.goto(BASE + href, { waitUntil: 'domcontentloaded' }); await ready(); },
  typeSel: async (sel, text) => { const b = await p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'smooth' }); return 1; }, sel); if (!b) return console.log('  ! no', sel); await sleep(500);
    const r = await p.evaluate(sel => { const q = document.querySelector(sel).getBoundingClientRect(); return [q.x + 40, q.y + q.height / 2]; }, sel); await moveTo(r[0], r[1], 450); await p.mouse.down(); await p.mouse.up(); await p.keyboard.type(text, { delay: 35 }); },
  key: async k => p.keyboard.press(k),
  login: async role => { await p.goto(BASE + '/login', { waitUntil: 'domcontentloaded' }); await p.evaluate(t => { localStorage.clear(); if (t) localStorage.setItem('ruach_token', t); }, role ? T[role] : null); },
};

async function scene(n, setup, beats) {
  const t = TIMING[n]; const out = `clips/scene${String(n).padStart(2, '0')}.webm`;
  await setup(); await sleep(800);
  const dir = `frames/s${n}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const cdp = await p.createCDPSession(); const frames = []; let t0w = null;
  cdp.on('Page.screencastFrame', ev => { cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
    const ts = ev.metadata.timestamp; if (t0w === null) t0w = ts; const f = `${dir}/${String(frames.length).padStart(5, '0')}.jpg`;
    fs.writeFileSync(f, Buffer.from(ev.data, 'base64')); frames.push([f, ts]); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  const t0 = Date.now(); const startWall = Date.now() / 1000;
  for (const [para, ...acts] of beats) {
    const at = (t.starts[para] ?? 0) * 1000; const wait = at - (Date.now() - t0); if (wait > 0) await sleep(wait); else if (wait < -400) console.log(`  late ${(-wait/1000).toFixed(1)}s at para ${para}`);
    for (const [fn, ...args] of acts) { const ta = Date.now(); try { await A[fn](...args); if (process.env.TIMING) console.log(`   ${fn} ${String(args[0]).slice(0,25)} ${Date.now() - ta}ms`); } catch (e) { console.log('  ! ', fn, args[0], e.message.slice(0, 80)); } }
  }
  const left = (t.dur + 0.8) * 1000 - (Date.now() - t0); if (left > 0) await sleep(left);
  await cdp.send('Page.stopScreencast'); await sleep(300); await cdp.detach();
  // frame list with durations, measured from the recording start (screencast timestamps are wall-clock seconds)
  const lines = []; const end = startWall + t.dur + 0.8;
  for (let i = 0; i < frames.length; i++) { const [f, ts] = frames[i]; const from = Math.max(ts, startWall); const to = Math.min(i + 1 < frames.length ? frames[i + 1][1] : end, end);
    if (i === 0 && ts > startWall) { lines.push(`file '${process.cwd()}/${f}'`, `duration ${(ts - startWall).toFixed(3)}`); }
    if (to > from) lines.push(`file '${process.cwd()}/${f}'`, `duration ${(to - from).toFixed(3)}`); }
  lines.push(lines[lines.length - 2]); fs.writeFileSync(`${dir}/list.txt`, lines.join('\n'));
  require('child_process').execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', 'scale=1920:1080:flags=lanczos,fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-t', (t.dur + 0.8).toFixed(2), out.replace('.webm', '.mp4')]);
  console.log(`scene ${n}: ${((Date.now() - t0) / 1000).toFixed(1)}s (voice ${t.dur.toFixed(1)}s)`);
}

const SCENES = require('./scenes.js')(A);
(async () => {
  fs.mkdirSync('clips', { recursive: true });
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--hide-scrollbars'], defaultViewport: { width: W, height: H, deviceScaleFactor: 1.5 } });
  p = await b.newPage(); await p.evaluateOnNewDocument(CURSOR);
  const only = process.argv.slice(2).map(Number);
  for (const s of SCENES) if (!only.length || only.includes(s.n)) await scene(s.n, s.setup, s.beats);
  await b.close();
})();
