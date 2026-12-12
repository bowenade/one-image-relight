// Frame-by-frame screen recording of the relight viewer (27 s, 60 fps, 1920x1080).
// A template: the choreography lives in the "Choreography" block below, edit it per scene.
//
//   node record.cjs --url http://localhost:8000/ --out demo.mp4 [--hero 0.78,0.80] [--pin 0.47,0.80]
//                   [--lang en|zh] [--no-storm] [--frames N] [--stills DIR]
//
// --hero  where the light ends up (the subject), as x,y fractions of the picture from its top-left
// --pin   where the light is parked on the ground while sliders are dragged
// Needs Node, the "playwright" package (set PLAYWRIGHT_PATH if it is not resolvable from here),
// a Chrome or Chromium that Playwright can launch, and ffmpeg. The viewer must already be served.
// How it works: the page clock is frozen (window.__manual) and advanced one frame per screenshot,
// real mouse events drive the UI, and a fake cursor and dropdown are drawn into the page because
// headless screenshots contain neither. Screenshots are taken at 2x and scaled down to 1080p.
let chromium;
try { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')); }
catch (e) { console.error('playwright not found: npm i playwright, or set PLAYWRIGHT_PATH to its folder'); process.exit(1); }
const { spawn } = require('child_process');
const fs = require('fs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const flag = (k) => process.argv.includes('--' + k);
const pt = (v) => v.split(',').map(Number);
const URL0 = arg('url', 'http://localhost:8000/');
const OUT = arg('out', 'relight_demo.mp4');
const MAXF = +arg('frames', 1e9);
const STILL = arg('stills', '');   // save every 30th frame here for review
const HERO = pt(arg('hero', '0.5,0.6')), PIN = pt(arg('pin', '0.45,0.82'));
const STORM = !flag('no-storm');
const LANG = arg('lang', '');      // en or zh; empty = whatever the scene's config says
const FPS = 60;

/* ---------- Timeline ---------- */
const F = []; let cx = 0, cy = 0;
const push = (x, y) => { F.push({ x, y, ev: [] }); cx = x; cy = y; };
const ev = (e) => F[F.length - 1].ev.push(e);
const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
const trap = (t, r = 0.18) => (t < r ? t * t / (2 * r) : t > 1 - r ? (1 - r) - (1 - t) * (1 - t) / (2 * r) : r / 2 + (t - r)) / (1 - r);
const N = (sec) => Math.max(1, Math.round(sec * FPS));
function wait(sec) { for (let i = 0; i < N(sec); i++) push(cx, cy); }
function move(x, y, sec, arc = 0.05) {
  const n = N(sec), x0 = cx, y0 = cy, dx = x - x0, dy = y - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 1; i <= n; i++) { const s = ease(i / n), a = Math.sin(Math.PI * s) * L * arc; push(x0 + dx * s + nx * a, y0 + dy * s + ny * a); }
}
function path(pts, sec) {
  const P = [[cx, cy], ...pts], S = [], seg = 60;
  const g = (i) => P[Math.min(P.length - 1, Math.max(0, i))];
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < seg; j++) {
    const t = j / seg, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), q = [];
    for (let k = 0; k < 2; k++) q.push(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
    S.push(q);
  }
  S.push(P[P.length - 1]);
  const len = [0]; for (let i = 1; i < S.length; i++) len.push(len[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]));
  const tot = len[len.length - 1], n = N(sec); let j = 0;
  for (let i = 1; i <= n; i++) { const s = trap(i / n) * tot; while (j < len.length - 2 && len[j + 1] < s) j++; const u = (s - len[j]) / Math.max(1e-6, len[j + 1] - len[j]); push(S[j][0] + (S[j + 1][0] - S[j][0]) * u, S[j][1] + (S[j + 1][1] - S[j][1]) * u); }
}
function click() { ev('down'); wait(4 / FPS); ev('up'); }
const mark = {};
const at = (name) => { mark[name] = F.length; };

(async () => {
  const args = ['--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'];
  if (process.platform === 'darwin') args.push('--use-angle=metal');
  let b;
  try { b = await chromium.launch({ channel: 'chrome', args }); } catch (_) { b = await chromium.launch({ args }); }
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(String(e)));
  await p.addInitScript(() => { window.__manual = true; });
  await p.goto(URL0 + (LANG ? (URL0.includes('?') ? '&' : '?') + 'lang=' + LANG : ''));
  await p.waitForFunction('window.__loaded');
  await p.waitForTimeout(400);

  // Fake cursor, fake dropdown menu, and position lookups
  const G = await p.evaluate(() => {
    __rec.hold();
    const st = document.createElement('style');
    st.textContent = `#fcur{position:fixed;left:0;top:0;z-index:99;pointer-events:none;width:24px;height:24px}
#fmenu{position:fixed;z-index:98;pointer-events:none;min-width:132px;padding:5px;border-radius:9px;background:rgba(40,41,46,.96);border:1px solid rgba(255,255,255,.14);box-shadow:0 12px 34px rgba(0,0,0,.55);font:13px/1 -apple-system,"PingFang SC",sans-serif;color:#f2f2f3;display:none}
#fmenu div{height:24px;display:flex;align-items:center;padding:0 10px 0 24px;border-radius:5px;position:relative;white-space:nowrap}
#fmenu div.sel::before{content:"";position:absolute;left:9px;top:7px;width:4px;height:8px;border:solid #fff;border-width:0 1.6px 1.6px 0;transform:rotate(40deg)}
#fmenu div.hov{background:#2f7cf6}`;
    document.head.appendChild(st);
    const cur = document.createElement('div'); cur.id = 'fcur';
    const ARROW = '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M1.5 1.2v17.6l4.6-4.3 3.1 7 3.2-1.4-3-6.9h6.3z" fill="#000" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/></svg>';
    const EW = '<svg width="24" height="24" viewBox="0 0 24 24" style="margin:-12px 0 0 -12px"><path d="M1.5 12l5.5-5v3.4h10V7l5.5 5-5.5 5v-3.4H7V17z" fill="#000" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    document.body.appendChild(cur);
    const menu = document.createElement('div'); menu.id = 'fmenu'; document.body.appendChild(menu);
    let mk = null, kind = '';
    const rowOf = (key) => document.querySelector('#rows .row[data-k="' + key + '"]');
    window.__m = {
      open(label) { const row = rowOf(label), sel = row.querySelector('select'), r = row.getBoundingClientRect(); mk = sel; menu.innerHTML = ''; [...sel.options].forEach((o) => { const d = document.createElement('div'); d.textContent = o.textContent; if (o.selected) d.className = 'sel'; menu.appendChild(d); }); menu.style.display = 'block'; menu.style.left = (r.right - menu.offsetWidth - 2) + 'px'; menu.style.top = (r.bottom + 3) + 'px'; },
      item(i) { const r = menu.children[i].getBoundingClientRect(); return [r.left + r.width * .45, r.top + r.height / 2]; },
      pick(i) { mk.selectedIndex = i; mk.onchange(); menu.style.display = 'none'; mk = null; },
      close() { menu.style.display = 'none'; mk = null; },
    };
    window.__cur = (x, y) => {
      cur.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      let k = 'arrow';
      if (mk) { [...menu.children].forEach((d) => { const r = d.getBoundingClientRect(); d.classList.toggle('hov', x >= r.left && x < r.right && y >= r.top && y < r.bottom); }); }
      else { const el = document.elementFromPoint(x, y); if (el && el.id === 'gl') k = 'none'; else if (el && el.closest && el.closest('.rng')) k = 'ew'; }
      if (k !== kind) { kind = k; cur.innerHTML = k === 'none' ? '' : k === 'ew' ? EW : ARROW; }
    };
    const rc = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    const rows = {}; for (const l of ['view', 'behavior', 'wet', 'rain', 'height']) rows[l] = rc(rowOf(l));
    const sels = {}; for (const l of ['view', 'behavior']) sels[l] = rc(rowOf(l).querySelector('select'));
    const th = {}; document.querySelectorAll('.th').forEach((d) => { th[d.dataset.k] = rc(d); });
    return { cv: rc(document.getElementById('gl')), rows, sels, th, P: Object.assign({}, P) };
  });
  console.log('canvas', JSON.stringify(G.cv));

  const C = G.cv, cp = (u, v) => [C.x + u * C.w, C.y + v * C.h];
  const RNG = { wet: [0, 1], rain: [0, 1] };   // slider ranges, as in the viewer's UI table
  const sx = (label, v) => G.rows[label].x + (v - RNG[label][0]) / (RNG[label][1] - RNG[label][0]) * G.rows[label].w;
  const sy = (label) => G.rows[label].y + G.rows[label].h * .55;
  const selPt = (label) => [G.sels[label].x + G.sels[label].w - 26, G.sels[label].y + G.sels[label].h / 2];
  function menu(label, idx, tGo, itemPts) {
    move(...selPt(label), tGo); wait(.08); ev({ js: `__m.open(${JSON.stringify(label)})` }); wait(.16);
    move(...itemPts[idx], .28, 0.02); wait(.1); ev({ js: `__m.pick(${idx})` }); wait(.06);
  }
  // Open each menu once to measure where its items are
  const items = {};
  for (const l of ['view', 'behavior']) items[l] = await p.evaluate((l) => { __m.open(l); const n = document.getElementById('fmenu').children.length, a = []; for (let i = 0; i < n; i++) a.push(__m.item(i)); __m.close(); return a; }, l);
  function wheel(dh, sec) { const n = N(sec); for (let i = 0; i < n; i++) { push(cx + Math.sin(F.length * .4) * .3, cy); const w = Math.sin(Math.PI * (i + .5) / n) * Math.PI / (2 * n); ev({ wheel: -dh * w / 0.0008 }); } }
  function drag(label, from, to, sec) { move(sx(label, from), sy(label), .34); wait(.06); ev('down'); const n = N(sec), x0 = sx(label, from), x1 = sx(label, to); for (let i = 1; i <= n; i++) push(x0 + (x1 - x0) * ease(i / n), sy(label) + Math.sin(i * .21) * .8); wait(.05); ev('up'); wait(.05); }

  /* ---------- Choreography ---------- */
  // Positions are fractions of the picture (0,0 = top-left). Replace the waypoints with
  // spots that matter in your scene: light sources, the subject, a wall with relief, the floor.
  const [hx, hy] = HERO, [px, py] = PIN;
  [cx, cy] = cp(0.07, 0.46);
  wait(.4);
  at('sweep');
  path([cp(.15, .34), cp(.2, .6), cp(.34, .74), cp(.48, .84), cp(.53, .52), cp(.65, .44), cp((hx + .65) / 2, (hy + .5) / 2), cp(hx, hy)], 5.4);
  at('wheel');
  wait(.12); wheel(.34, .42); wait(.14); wheel(-.62, .5); wait(.1); wheel(.28, .34); ev({ js: `set('height', ${G.P.height})` });
  at('maps');
  const order = ['alb', 'dep', 'nrm', 'rgh', 'mtl', 'emi', 'mot'];
  const tc = (k) => [G.th[k].x + G.th[k].w * .5, G.th[k].y + G.th[k].h * .55];
  move(...tc('alb'), .9, 0.08);
  order.forEach((k, i) => { if (i) move(...tc(k), .2, 0); wait(.04); click(); wait(i ? .2 : .26); });
  at('clay');
  menu('view', 1, .95, items['view']);
  path([cp(.95, .16), cp(.76, .33), cp(hx, hy), cp(.6, .62), cp(.33, .58), cp((px + .33) / 2, (py + .58) / 2), cp(px, py)], 3.3);
  wait(.08); click(); wait(.12);
  at('final');
  menu('view', 0, .8, items['view']);
  at('wet+rain');
  drag('wet', G.P.wet, Math.max(G.P.wet, .86), .8);
  drag('rain', G.P.rain, Math.max(G.P.rain, .55), .8);
  if (STORM) {
    at('storm');
    menu('behavior', 2, .34, items['behavior']); ev({ js: `__rec.flashAt(-0.3)` });
    move(...cp(.56, .74), .62, 0.06); wait(.05); click(); wait(.05);
    at('storm sweep');
    const f0 = F.length;
    path([cp(.47, .86), cp(.3, .72), cp(.42, .55), cp(.58, .5), cp((hx + .58) / 2, (hy + .5) / 2), cp(hx, hy)], 3.5);
    F[f0 + N(.75)].ev.push({ js: `__rec.flashAt(0.25)` });
    F[f0 + N(2.5)].ev.push({ js: `__rec.flashAt(-0.1)` });
  } else {
    move(...cp(.56, .74), .9, 0.06); wait(.05); click(); wait(.05);
    at('last sweep');
    path([cp(.47, .86), cp(.3, .72), cp(.42, .55), cp(.58, .5), cp((hx + .58) / 2, (hy + .5) / 2), cp(hx, hy)], 4.2);
  }
  at('end');
  const endF = Math.max(F.length + FPS, 27 * FPS);
  while (F.length < endF) push(cx + Math.sin(F.length * .05) * 1.2, cy + Math.cos(F.length * .037) * .9);
  console.log('frames', F.length, (F.length / FPS).toFixed(2) + 's', JSON.stringify(Object.fromEntries(Object.entries(mark).map(([k, v]) => [k, +(v / FPS).toFixed(2)]))));

  /* ---------- Frame by frame ---------- */
  await p.mouse.move(F[0].x, F[0].y);
  await p.evaluate(([x, y]) => { __cur(x, y); __tick(90, 1 / 60); }, [F[0].x, F[0].y]);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-vf', 'scale=1920:1080:flags=lanczos:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r) => ff.on('close', r));
  const total = Math.min(F.length, MAXF), t0 = Date.now();
  for (let f = 0; f < total; f++) {
    const fr = F[f];
    await p.mouse.move(fr.x, fr.y);
    const js = [];
    for (const e of fr.ev) {
      if (e === 'down') await p.mouse.down(); else if (e === 'up') await p.mouse.up();
      else if (e.wheel !== undefined) js.push(`document.getElementById('gl').dispatchEvent(new WheelEvent('wheel',{deltaY:${e.wheel},cancelable:true,bubbles:true}))`);
      else if (e.js) js.push(e.js);
    }
    await p.evaluate(([x, y, code]) => { if (code) (0, eval)(code); __cur(x, y); __tick(1, 1 / 60); }, [fr.x, fr.y, js.join(';')]);
    const buf = await p.screenshot({ type: 'jpeg', quality: 95 });
    if (STILL && f % 30 === 0) fs.writeFileSync(`${STILL}/f${String(f).padStart(4, '0')}.jpg`, buf);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 120 === 0) console.log('frame', f, '/', total, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
  ff.stdin.end(); await done;
  const end = await p.evaluate(() => ({ P: __state().P, pin: document.getElementById('cross').classList.contains('pin') }));
  console.log('final state', JSON.stringify(end));
  if (errs.length) console.log('page errors', errs.slice(0, 5));
  await b.close();
})();
