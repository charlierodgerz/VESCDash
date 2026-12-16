/* LanePilot free-drive mode: camera / Salik alerts + speed limit when NOT navigating a route. */
(() => {
  const TS = 0.05, TTL = 24 * 3600e3, ALERT_M = 500, CONE = 35, REALERT = 600e3;
  const FD = { on: store.get('freeDrive', true), tiles: {}, items: new Map(), mk: new Map(), busy: false, backoff: 0, retryAt: 0,
    queue: [], track: {}, alerted: {}, card: null, lim: null, limAt: 0, limPos: null, overAt: 0, activeUntil: 0, active: false };
  window.FD = FD;
  document.head.insertAdjacentHTML('beforeend', `<style>
#fdA{position:fixed;left:50%;top:calc(var(--st) + 78px);transform:translateX(-50%);z-index:26;display:flex;gap:12px;align-items:center;padding:8px 16px 8px 8px;border-radius:18px;
background:rgba(40,8,10,.9);border:1px solid rgba(239,68,68,.7);box-shadow:0 10px 40px rgba(239,68,68,.35);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);min-width:220px;max-width:92vw;font-family:Inter,system-ui,sans-serif}
#fdA.toll{background:rgba(44,32,4,.9);border-color:rgba(234,179,8,.7);box-shadow:0 10px 40px rgba(234,179,8,.3)}
#fdA .i{width:44px;height:44px;border-radius:13px;background:#ef4444;display:flex;align-items:center;justify-content:center;font-size:23px;flex:none}
#fdA.toll .i{background:#ca8a04}#fdA .d{font-size:22px;font-weight:900;letter-spacing:-.5px;color:#fff}#fdA .t{white-space:nowrap;font-size:12.5px;color:#e2e8f0;font-weight:600}
#fdA .x{margin-left:auto;font-size:10px;color:var(--mut);font-weight:700;text-transform:uppercase;letter-spacing:.5px}
</style>`);
  const card = document.createElement('div'); card.id = 'fdA'; card.className = 'hide';
  card.innerHTML = '<div class="i"></div><div><div class="d"></div><div class="t"></div></div><div class="x">Free drive</div>';
  document.body.appendChild(card);

  const parseLim = v => { if (!v) return null; const m = String(v).match(/(\d+(?:\.\d+)?)\s*(mph|knots)?/i); if (!m) return null; const n = +m[1]; return Math.round(m[2] && /mph/i.test(m[2]) ? n * 1.609 : n) || null; };
  const angDiff = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
  const tileKey = p => Math.floor(p[0] / TS) + '_' + Math.floor(p[1] / TS);
  const post = async q => { const r = await fetch(CFG.overpass, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); if (!r.ok) throw new Error('overpass ' + r.status); return (await r.json()).elements || []; };
  // single request in flight, shared by tile + limit queries, exponential backoff on failure
  async function run(fn) {
    if (FD.busy || Date.now() < FD.retryAt) return false;
    FD.busy = true;
    try { await fn(); FD.backoff = 0; } catch (e) { FD.backoff = Math.min(6, FD.backoff + 1); FD.retryAt = Date.now() + 10e3 * 2 ** FD.backoff; }
    finally { FD.busy = false; }
    return true;
  }
  function addItems(list) { for (const it of list) FD.items.set(it.id, it); }
  function loadTile(k) {
    if (FD.tiles[k]) return true;
    const c = store.get('fdt_' + k, null);
    if (c && Date.now() - c.t < TTL) { FD.tiles[k] = c; addItems(c.items); return true; }
    return false;
  }
  function fetchTile(k) {
    const [a, b] = k.split('_').map(Number), bb = `${(a * TS).toFixed(3)},${(b * TS).toFixed(3)},${((a + 1) * TS).toFixed(3)},${((b + 1) * TS).toFixed(3)}`;
    const q = `[out:json][timeout:20];(node["highway"="speed_camera"](${bb});node["enforcement"~"maxspeed|average_speed"](${bb});node["highway"="toll_gantry"](${bb});way["highway"="toll_gantry"](${bb});node["barrier"="toll_booth"](${bb}););out tags center;`;
    return run(async () => {
      const els = await post(q);
      const items = els.map(e => { const t = e.tags || {}, toll = t.highway === 'toll_gantry' || t.barrier === 'toll_booth';
        return { id: 'fd' + e.type + e.id, lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon, kind: toll ? 'toll' : 'cam', lim: parseLim(t.maxspeed), name: t.name || '' }; }).filter(i => i.lat);
      FD.tiles[k] = { t: Date.now(), items }; addItems(items);
      try { store.set('fdt_' + k, FD.tiles[k]); } catch { }
      drawMarkers();
    });
  }
  function wantTiles(p, h, moving) {
    const pts = [p, ...(moving ? [offsetM(p, h, 1500), offsetM(p, h, 3500), offsetM(p, h - 40, 2500), offsetM(p, h + 40, 2500)] : [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => [p[0] + i * TS * .6, p[1] + j * TS * .6])))];
    for (const k of [...new Set(pts.map(tileKey))]) if (!loadTile(k)) { fetchTile(k); return; } // one at a time, nearest first
  }
  function drawMarkers() {
    if (!S.pos) return;
    for (const [id, m] of FD.mk) { const it = FD.items.get(id); if (!it || hav(S.pos, [it.lat, it.lon]) > 4000) { m.remove(); FD.mk.delete(id); } }
    for (const it of FD.items.values()) {
      if (FD.mk.has(it.id) || hav(S.pos, [it.lat, it.lon]) > 3000) continue;
      const uae = inUAE([it.lat, it.lon]);
      const html = it.kind === 'cam' ? `<b>Speed camera</b>${it.lim ? `<br>Limit <b>${it.lim}</b>` : ''}` : `<b>${uae ? 'Salik gate' : 'Toll'}</b>${it.name ? '<br>' + esc(it.name) : ''}`;
      FD.mk.set(it.id, new maplibregl.Marker({ element: badge(it.kind, it.kind === 'cam' ? '📷' : '💳') }).setLngLat([it.lon, it.lat]).setPopup(new maplibregl.Popup({ offset: 20 }).setHTML(html)).addTo(map));
    }
  }
  function clearMarkers() { for (const m of FD.mk.values()) m.remove(); FD.mk.clear(); }
  function hideCard() { FD.card = null; card.classList.add('hide'); }

  function alerts(p, h) {
    const now = Date.now();
    for (const it of FD.items.values()) {
      const q = [it.lat, it.lon];
      if (Math.abs(q[0] - p[0]) > .01 || Math.abs(q[1] - p[1]) > .012) { delete FD.track[it.id]; continue; }
      const d = hav(p, q), tr = FD.track[it.id] || (FD.track[it.id] = { d: 1e9, n: 0 });
      const inCone = d < ALERT_M && angDiff(bearing(p, q), h) <= CONE;
      tr.n = inCone && d < tr.d - 1 ? tr.n + 1 : 0; tr.d = d;
      if (tr.n >= 2 && !(now - (FD.alerted[it.id] || 0) < REALERT)) { FD.alerted[it.id] = now; fire(it, d); }
    }
    if (FD.card) {
      const it = FD.card, q = [it.lat, it.lon], d = hav(p, q), past = angDiff(bearing(p, q), h) > 90;
      if ((past && d > 25) || d > 800 || now - it._at > 120e3) hideCard();
      else card.querySelector('.d').textContent = past || d < 20 ? 'Now' : fd(d);
    }
  }
  function fire(it, d) {
    FD.card = Object.assign(it, { _at: Date.now() });
    const uae = inUAE([it.lat, it.lon]), rate = salikRate(), cam = it.kind === 'cam', lim = it.lim || (cam ? S.limit : null);
    card.className = cam ? '' : 'toll';
    card.querySelector('.i').textContent = cam ? '📷' : '💳';
    card.querySelector('.t').innerHTML = cam ? `Speed camera${lim ? ` · limit <b>${lim}</b>` : ''}` : uae ? `Salik gate · ${rate ? 'AED ' + rate : 'free right now'}` : `Toll gate${it.name ? ' · ' + esc(it.name) : ''}`;
    card.querySelector('.d').textContent = fd(d);
    const sb = $('#search'), r = sb && !sb.classList.contains('hide') ? sb.getBoundingClientRect() : null;
    card.style.top = r && r.bottom > 0 ? r.bottom + 10 + 'px' : '';
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
    if (cam && S.vp.cams) { if (!hasClips(['camera'])) beep(); say(T().cam(lim ? String(lim) : ''), false, ['camera']); }
    if (!cam && S.vp.salik) { beep(660); say(uae ? T().salik(rate) : 'Toll gate ahead.'); }
  }

  function needLimit(p) { return Date.now() - FD.limAt > 15e3 && (!FD.limPos || hav(p, FD.limPos) > 150); }
  function fetchLimit(p, h) {
    return run(async () => {
      FD.limAt = Date.now(); FD.limPos = p;
      const els = await post(`[out:json][timeout:10];way(around:25,${p[0].toFixed(6)},${p[1].toFixed(6)})["highway"]["maxspeed"];out tags geom;`);
      let best = null;
      for (const w of els) {
        const g = (w.geometry || []).map(x => [x.lat, x.lon]), lim = parseLim(w.tags?.maxspeed); if (!lim || g.length < 2) continue;
        for (let i = 0; i < g.length - 1; i++) {
          const pr = projSeg(p, g[i], g[i + 1]); let a = angDiff(bearing(g[i], g[i + 1]), S.heading ?? h);
          if (w.tags.oneway !== 'yes') a = Math.min(a, 180 - a);
          const sc = pr.d + a * 1.2;
          if (!best || sc < best.sc) best = { sc, lim };
        }
      }
      FD.lim = best ? best.lim : null;
    });
  }
  function showLimit(kmh) {
    if (S.nav) return;
    const lim = FD.lim; S.limit = lim;
    $('#limit').classList.toggle('hide', !lim); if (lim) $('#limit').textContent = lim;
    const over = !!lim && kmh > lim + 5;
    $('#gauge').classList.toggle('over', over); $('#gArc').setAttribute('stroke', over ? '#ef4444' : '#3b82f6');
    if (over && Date.now() - FD.overAt > 20e3) { FD.overAt = Date.now(); if (hasClips(['slow'])) say('', false, ['slow']); else beep(1100); }
  }
  function stop() {
    FD.active = false; hideCard(); clearMarkers(); FD.lim = null; FD.limPos = null;
    if (!S.nav) { S.limit = null; $('#limit').classList.add('hide'); $('#gauge').classList.remove('over'); $('#gArc').setAttribute('stroke', '#3b82f6'); layoutFloating(); }
  }

  addEventListener('lp:position', e => {
    const { p, speed, heading, nav } = e.detail || {};
    if (nav || S.nav || !FD.on || !p) return;
    const moving = speed > 4.2, now = Date.now();
    if (moving || S.freeFollow) FD.activeUntil = now + 90e3;
    if (now > FD.activeUntil) { if (FD.active) stop(); return; }
    FD.active = true;
    $('#speedo').classList.remove('hide');
    const h = heading || 0;
    if (needLimit(p) && moving && !FD.busy) fetchLimit(p, h).then(() => showLimit(Math.round(S.speed * 3.6)));
    else wantTiles(p, h, moving);
    drawMarkers();
    if (moving) alerts(p, h); else for (const k in FD.track) FD.track[k].n = 0;
    showLimit(Math.round(speed * 3.6));
  });
  addEventListener('lp:navstart', () => { FD.active = false; hideCard(); clearMarkers(); });
  addEventListener('lp:navend', () => { FD.activeUntil = 0; FD.limPos = null; FD.limAt = 0; });
  addEventListener('lp:settings', e => {
    const el = e.detail?.el; if (!el) return;
    el.insertAdjacentHTML('beforeend', `<label class="set"><span>Free-drive alerts<small>Cameras, Salik & speed limit even without a route</small></span><input type="checkbox" class="sw" id="sFreeDrive" ${FD.on ? 'checked' : ''}></label>`);
    el.querySelector('#sFreeDrive').onchange = ev => { FD.on = ev.target.checked; store.set('freeDrive', FD.on); if (!FD.on) stop(); toast(FD.on ? 'Free-drive alerts on' : 'Free-drive alerts off'); };
  });
})();
