#!/usr/bin/env node
// LanePilot smoke test: drives the built-in demo end to end in headless Chromium
// with every network service mocked (MapLibre, tiles, OSRM, Overpass, Nominatim).
// Run: node lanepilot/tests/smoke.mjs        (exit code 0 = pass, 1 = fail)
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HERE, '..', 'index.html');
const ML_VERSION = '4.7.1';
const T0 = Date.now();
const FULL_MOTION = process.argv.includes('--full-motion'); // sample V.along for the whole drive, incl. slow-downs
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1).padStart(5)}s]`, ...a);

let chromium;
try { ({ chromium } = require('playwright')); }
catch { console.error('FAIL: playwright is not installed (npm i -D playwright && npx playwright install chromium)'); process.exit(1); }

/* ---------- MapLibre: node_modules if present, else npm pack into a temp cache ---------- */
function findMapLibre() {
  for (const base of [path.resolve(HERE, '..'), path.resolve(HERE, '..', '..'), process.cwd()]) {
    try {
      const pkg = require.resolve('maplibre-gl/package.json', { paths: [base] });
      const dist = path.join(path.dirname(pkg), 'dist');
      if (fs.existsSync(path.join(dist, 'maplibre-gl.js'))) return dist;
    } catch { }
  }
  const cache = path.join(os.tmpdir(), `lanepilot-smoke-maplibre-${ML_VERSION}`);
  const dist = path.join(cache, 'package', 'dist');
  if (fs.existsSync(path.join(dist, 'maplibre-gl.js'))) return dist;
  fs.mkdirSync(cache, { recursive: true });
  log(`fetching maplibre-gl@${ML_VERSION} via npm pack …`);
  const out = execFileSync('npm', ['pack', `maplibre-gl@${ML_VERSION}`, '--silent', '--pack-destination', cache], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim().split('\n').pop();
  execFileSync('tar', ['-xzf', path.join(cache, out), '-C', cache, 'package/dist/maplibre-gl.js', 'package/dist/maplibre-gl.css']);
  return dist;
}

/* ---------- tiny solid-colour PNG generated in memory ---------- */
function png(w, h, [r, g, b, a]) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const x of buf) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 6, 0, 0, 0], 8);
  const row = Buffer.alloc(1 + w * 4); for (let x = 0; x < w; x++) row.set([r, g, b, a], 1 + x * 4);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const SAT_PNG = png(256, 256, [38, 52, 44, 255]);
const CLEAR_PNG = png(256, 256, [0, 0, 0, 0]);

/* ---------- mocked route: 5-lane off-ramp (right 2 valid) then 3-lane left turn ---------- */
const coords = []; for (let x = 55.10; x <= 55.1601; x += 0.002) coords.push([+x.toFixed(4), 25.1]);
const lanes = (n, valid, ind) => Array.from({ length: n }, (_, i) => ({ indications: valid.includes(i) ? [ind] : ['straight'], valid: valid.includes(i), valid_indication: valid.includes(i) ? ind : undefined }));
const ROUTE = { duration: 400, distance: 6000, geometry: { coordinates: coords }, legs: [{ annotation: { maxspeed: coords.map(() => ({ speed: 100, unit: 'km/h' })) }, steps: [
  { maneuver: { type: 'depart', location: [55.10, 25.1], bearing_after: 90 }, name: 'Sheikh Zayed Road', ref: 'E 11', intersections: [{}], duration: 100 },
  { maneuver: { type: 'off ramp', modifier: 'slight right', location: [55.13, 25.1], bearing_before: 90 }, name: '', exits: '41', destinations: 'D 61: Al Barsha, Mall of the Emirates', intersections: [{ lanes: lanes(5, [3, 4], 'slight right') }], duration: 100 },
  { maneuver: { type: 'turn', modifier: 'left', location: [55.15, 25.1], bearing_before: 90 }, name: 'Al Khail Road', ref: 'E 44', intersections: [{ lanes: lanes(3, [0], 'left') }], duration: 100 },
  { maneuver: { type: 'arrive', location: [55.16, 25.1] }, name: '', intersections: [{}], duration: 0 }] }] };
const ALT = JSON.parse(JSON.stringify(ROUTE)); ALT.duration = 520; ALT.legs[0].steps.splice(1, 1);
ALT.geometry.coordinates = ALT.geometry.coordinates.map(([x, y]) => [x, +(y + 0.004 * Math.sin((x - 55.10) / 0.06 * Math.PI)).toFixed(6)]);
const OVERPASS = { elements: [
  { id: 1, lat: 25.1001, lon: 55.12, tags: { highway: 'speed_camera', maxspeed: '100' } },
  { id: 2, lat: 25.1, lon: 55.142, tags: { highway: 'toll_gantry', name: 'Al Barsha' } }] };

/* ---------- run ---------- */
const failures = [], passes = [];
const check = (ok, name, detail = '') => { (ok ? passes : failures).push(name + (detail ? ` — ${detail}` : '')); log(ok ? 'PASS' : 'FAIL', name, detail); };

let browser;
const hardTimeout = setTimeout(() => { console.error('FAIL: hard timeout (170 s)'); browser?.close().catch(() => { }); process.exit(1); }, 170e3);
try {
  const dist = findMapLibre();
  const ML_JS = fs.readFileSync(path.join(dist, 'maplibre-gl.js'));
  const ML_CSS = fs.readFileSync(path.join(dist, 'maplibre-gl.css'));
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const pg = await ctx.newPage();
  const pageErrors = [], consoleErrors = [];
  pg.on('pageerror', e => pageErrors.push(e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/GL Driver|Failed to load resource|net::ERR/.test(m.text())) consoleErrors.push(m.text()); });

  await pg.addInitScript(() => {
    try { localStorage.setItem('lp_onboarded', 'true'); localStorage.setItem('lp_seenVersion', '"2.0"'); } catch {}
    window.__said = []; window.__toasts = [];
    window.__speech = []; // timeline of speak/cancel, to spot lines cancelled right after being queued
    const ss = { speak: u => { window.__said.push(u.text); window.__speech.push(['speak', u.text, performance.now()]); }, cancel() { window.__speech.push(['cancel', '', performance.now()]); }, pause() { }, resume() { }, getVoices: () => [], speaking: false, pending: false, addEventListener() { }, onvoiceschanged: null };
    Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    // record every toast text (toasts only live ~3 s)
    addEventListener('DOMContentLoaded', () => {
      const t = document.querySelector('#toast'); if (!t) return;
      new MutationObserver(() => { if (!t.classList.contains('hide') && t.textContent) window.__toasts.push(t.textContent); }).observe(t, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    });
  });

  const json = (r, body) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  await pg.route(u => !u.protocol.startsWith('file'), r => {
    const u = r.request().url();
    if (u.includes('unpkg.com/maplibre-gl')) return r.fulfill({ status: 200, contentType: u.endsWith('.css') ? 'text/css' : 'application/javascript', body: u.endsWith('.css') ? ML_CSS : ML_JS });
    if (/arcgisonline|cartocdn|tile/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: u.includes('World_Imagery') ? SAT_PNG : CLEAR_PNG });
    if (u.includes('router.project-osrm.org')) {
      if (u.includes('overview=false')) return json(r, { code: 'Ok', routes: [{ duration: 780 }] }); // missed-exit cost
      return json(r, { code: 'Ok', routes: u.includes('alternatives') ? [ROUTE, ALT] : [ROUTE] });
    }
    if (u.includes('overpass')) return json(r, OVERPASS);
    if (u.includes('nominatim')) return json(r, []);
    return r.fulfill({ status: 200, body: '' }); // fonts, analytics, anything else
  });

  await pg.goto(pathToFileURL(APP).href);
  await pg.waitForFunction(() => window.maplibregl && typeof S !== 'undefined' && S.mapReady, null, { timeout: 30e3 });
  log('app loaded, map ready');

  await pg.click('#demoCard');
  await pg.waitForFunction(() => S.nav && S.sim, null, { timeout: 20e3 });
  log('demo navigation started');
  await pg.waitForSelector('#simFast', { timeout: 10e3 });
  for (let i = 0; i < 4 && (await pg.evaluate(() => S.sim?.mult)) !== 4; i++) { await pg.click('#simFast').catch(() => { }); await pg.waitForTimeout(150); }
  check((await pg.evaluate(() => S.sim?.mult)) === 4, 'demo running at 4x');

  // render-loop motion: V.along must never go backwards while driving
  await pg.waitForFunction(() => V.along > 300, null, { timeout: 20e3 });
  const motion = await pg.evaluate(async full => {
    const out = { frames: 0, back: 0, worst: 0, start: V.along, end: null, at: [] };
    let last = V.along; const tEnd = performance.now() + (full ? 120e3 : 2200);
    while (performance.now() < tEnd && S.nav) {
      await new Promise(r => requestAnimationFrame(r));
      if (V.along == null || last == null) { last = V.along; continue; }
      const d = V.along - last; out.frames++;
      if (d < -0.01) { out.back++; out.worst = Math.min(out.worst, d); if (out.at.length < 5) out.at.push(Math.round(last)); }
      last = V.along;
    }
    out.end = V.along; return out;
  }, FULL_MOTION);
  check(motion.frames > 20 && motion.back === 0, 'no backwards motion in render loop',
    `${FULL_MOTION ? 'whole drive, ' : ''}${motion.frames} frames, ${motion.back} backwards (worst ${motion.worst.toFixed(2)} m${motion.at.length ? ' near along=' + motion.at.join(',') + ' m' : ''}), along ${motion.start?.toFixed(0)}→${motion.end?.toFixed(0) ?? 'end'} m`);

  // drive to the end (bounded)
  await pg.waitForFunction(() => window.__said.some(s => /arrived|made it|we're there|destination reached/i.test(s)) || (!S.nav && !S.sim), null, { timeout: 120e3, polling: 250 }).catch(() => { });
  await pg.waitForTimeout(400);
  const said = await pg.evaluate(() => window.__said.slice());
  const toasts = await pg.evaluate(() => window.__toasts.slice());
  log('spoken:', JSON.stringify(said, null, 1));
  log('toasts:', JSON.stringify([...new Set(toasts)]));

  check(said.some(s => /Move over/.test(s)), 'spoken lane change ("Move over")');
  check(said.some(s => /\blanes?\b/i.test(s)), 'spoken lane guidance mentions "lane"');
  check(said.some(s => /speed camera/i.test(s)), 'spoken camera alert');
  check(said.some(s => /arrived/i.test(s)), 'spoken "arrived"');
  check(toasts.some(t => /Nailed it/.test(t)), 'junction "Nailed it" toast');
  check(await pg.evaluate(() => !S.nav && !S.sim && !S.route), 'navigation ended cleanly');
  check(pageErrors.length === 0, 'no page errors', pageErrors.slice(0, 5).join(' | '));
  const speech = await pg.evaluate(() => window.__speech);
  const ai = speech.findIndex(([k, t]) => k === 'speak' && /arrived/i.test(t));
  if (ai >= 0 && speech.slice(ai + 1).some(([k, , t]) => k === 'cancel' && t - speech[ai][2] < 50))
    log('WARN arrival line is cancelled right after being queued (a real speechSynthesis would never say it)');
  if (consoleErrors.length) log('console errors (not failing):', consoleErrors.slice(0, 5).join(' | '));
} catch (e) {
  check(false, 'harness', e.stack || String(e));
} finally {
  clearTimeout(hardTimeout);
  await browser?.close().catch(() => { });
}

console.log(`\n${failures.length ? 'SMOKE FAILED' : 'SMOKE PASSED'}: ${passes.length} passed, ${failures.length} failed (${((Date.now() - T0) / 1000).toFixed(1)} s)`);
for (const f of failures) console.log('  ✗ ' + f);
process.exit(failures.length ? 1 : 0);
