/* LanePilot — trip history & weekly insights. Load after the main script. */
(() => {
  const KEY = 'trips', CAP = 100, MAXP = 300, DAY = 864e5;
  const css = document.createElement('style');
  css.textContent = `
.hbars{display:flex;gap:6px;align-items:flex-end;height:96px;padding:10px 10px 0;border-radius:16px;background:rgba(0,0,0,.25);border:1px solid var(--line)}
.hbars>div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px}
.hbars i{display:block;width:100%;max-width:26px;border-radius:7px 7px 3px 3px;background:linear-gradient(180deg,#60a5fa,#2563eb);min-height:3px}
.hbars i.z{background:rgba(255,255,255,.1)}.hbars i.t{background:linear-gradient(180deg,#fbbf24,#f59e0b)}
.hbars small{font-size:10.5px;color:var(--mut);font-weight:700;padding-bottom:6px}.hbars em{font-style:normal;font-size:10px;font-weight:800;color:#cbd5e1;min-height:12px}
.hins{margin:12px 0 2px;padding:12px 14px;border-radius:16px;background:linear-gradient(135deg,rgba(34,197,94,.16),rgba(59,130,246,.12));border:1px solid rgba(34,197,94,.28);font-weight:600;font-size:14px;line-height:1.4}
.htrips{max-height:34vh}.htrips .bi{cursor:pointer}.htrips .bi:last-child{border-bottom:0}
.hti{width:38px;height:38px;border-radius:12px;background:var(--glass2);display:flex;align-items:center;justify-content:center;flex:none;font-size:18px}
.htx{flex:1;min-width:0}.htx b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:15px}.htx small{color:var(--mut);font-size:12px;font-weight:600}
.hj{flex:none;text-align:right;font-size:13px;font-weight:800;padding:4px 8px;border-radius:9px;background:rgba(255,255,255,.06)}.hj.g{color:var(--ok)}.hj.w{color:#fbbf24}
.hdemo{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:6px;font-size:10px;font-weight:800;background:rgba(251,191,36,.18);color:#fbbf24;vertical-align:2px}
#histChip{position:fixed;left:12px;right:78px;bottom:calc(env(safe-area-inset-bottom) + 22px);z-index:40;display:flex;gap:10px;align-items:center;padding:10px 10px 10px 14px;border-radius:16px;font-weight:700;font-size:13px}#histChip .htx b{font-size:14px}
#histChip button{flex:none;height:34px;width:34px;border-radius:9px;background:var(--glass2);border:1px solid var(--line);color:#fff;font-weight:800}`;
  document.head.appendChild(css);

  const load = () => store.get(KEY, []);
  const save = a => { try { store.set(KEY, a.slice(-CAP)); } catch (e) { store.set(KEY, a.slice(-Math.floor(CAP / 2))); } };
  const r5 = x => Math.round(x * 1e5) / 1e5;
  const jName = s => {
    try {
      const ex = s.exits ? 'Exit ' + s.exits.split(';')[0] : '', tw = typeof toward === 'function' ? toward(s) : '';
      if (ex || tw) return [ex, tw && 'toward ' + tw].filter(Boolean).join(' ');
      return instr(s);
    } catch (e) { return 'Junction'; }
  };

  let R = null; // current recording
  addEventListener('lp:navstart', e => {
    const d = e.detail || {};
    R = { id: Date.now(), start: Date.now(), dest: d.dest?.name || 'Trip', sim: !!d.sim, path: [], dist: 0, max: 0, j: [], plan: d.route?.total || 0 };
    if (S.pos) R.path.push([r5(S.pos[0]), r5(S.pos[1])]);
  });
  addEventListener('lp:position', e => {
    const d = e.detail; if (!R || !d?.p || !d.nav) return;
    const p = [r5(d.p[0]), r5(d.p[1])], last = R.last;
    R.max = Math.max(R.max, d.speed || 0);
    if (last) { const m = hav(last, p); if (m < 2) return; if (m < 600) R.dist += m; }
    R.last = p;
    const lp = R.path[R.path.length - 1];
    if (!lp || hav(lp, p) > 12) { R.path.push(p); if (R.path.length > MAXP) R.path = R.path.filter((_, i, a) => i % 2 === 0 || i === a.length - 1); }
  });
  addEventListener('lp:junction', e => { if (R && e.detail?.step) R.j.push({ ok: !!e.detail.ok, n: jName(e.detail.step), s: Math.round(e.detail.saved || 0) }); });
  const finish = arrivedFlag => {
    if (!R) return; const r = R; R = null;
    const end = Date.now(), dur = (end - r.start) / 1000;
    if (!arrivedFlag && r.dist < 300) return; // abandoned before really driving
    if (S.pos && r.path.length) { const p = [r5(S.pos[0]), r5(S.pos[1])]; if (hav(r.path[r.path.length - 1], p) > 3) r.path.push(p); }
    const nailed = r.j.filter(x => x.ok).length, saved = r.j.reduce((a, x) => a + (x.ok ? x.s : 0), 0);
    const t = { id: r.id, start: r.start, end, dest: r.dest, sim: r.sim, arrived: arrivedFlag, dist: Math.round(r.dist), dur: Math.round(dur),
      avg: dur > 0 ? +(r.dist / dur).toFixed(2) : 0, max: +r.max.toFixed(2), nailed, missed: r.j.length - nailed, saved, j: r.j, path: r.path };
    const a = load(); a.push(t); save(a);
  };
  addEventListener('lp:arrived', () => finish(true));
  addEventListener('lp:navend', () => finish(false));

  /* ---------- stats ---------- */
  const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  function pool() { const a = load(), real = a.filter(t => !t.sim); return { all: a, use: real.length ? real : a, demo: !real.length && a.length > 0 }; }
  function weekly(use) {
    const now = Date.now(), from = dayStart(now) - 6 * DAY, wk = use.filter(t => t.start >= from);
    const nailed = wk.reduce((s, t) => s + t.nailed, 0), missed = wk.reduce((s, t) => s + t.missed, 0);
    const days = Array.from({ length: 7 }, (_, i) => { const d0 = from + i * DAY; return { d: d0, min: wk.filter(t => t.start >= d0 && t.start < d0 + DAY).reduce((s, t) => s + t.dur / 60, 0) }; });
    return { wk, nailed, missed, tot: nailed + missed, saved: wk.reduce((s, t) => s + t.saved, 0), km: wk.reduce((s, t) => s + t.dist, 0) / 1000, days };
  }
  function insight(use, w) {
    const parts = [];
    if (w.tot) parts.push(`🎯 You nailed ${w.nailed} of ${w.tot} tricky junction${w.tot > 1 ? 's' : ''} this week (${Math.round(w.nailed / w.tot * 100)}%)${w.saved >= 60 ? ` — that saved ~${Math.round(w.saved / 60)} min` : ''}.`);
    else if (w.wk.length) parts.push(`🚗 ${w.wk.length} drive${w.wk.length > 1 ? 's' : ''} and ${w.km.toFixed(1)} km this week.`);
    const miss = {}; use.filter(t => t.start > Date.now() - 30 * DAY).forEach(t => (t.j || []).forEach(x => { if (!x.ok) miss[x.n] = (miss[x.n] || 0) + 1; }));
    const worst = Object.entries(miss).sort((a, b) => b[1] - a[1])[0];
    if (worst) parts.push(`⚠️ Your worst junction: ${esc(worst[0])} (missed ${worst[1]}×).`);
    else if (w.tot >= 3) parts.push('🔥 Not a single missed exit — flawless.');
    const prevFrom = dayStart(Date.now()) - 13 * DAY, prev = use.filter(t => t.start >= prevFrom && t.start < prevFrom + 7 * DAY);
    if (prev.length && w.wk.length) { const a = w.wk.reduce((s, t) => s + t.dur, 0), b = prev.reduce((s, t) => s + t.dur, 0), d = Math.round((a - b) / 60); if (Math.abs(d) >= 5) parts.push(`⏱️ ${Math.abs(d)} min ${d > 0 ? 'more' : 'less'} behind the wheel than last week.`); }
    return parts.join('<br>') || 'Drive with LanePilot and your weekly insights will show up here.';
  }
  const when = t => { const d = new Date(t), td = dayStart(Date.now()); const day = t >= td ? 'Today' : t >= td - DAY ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); return day + ' · ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };

  /* ---------- sheet ---------- */
  window.openTrips = function () {
    const { all, use, demo } = pool(), w = weekly(use), mx = Math.max(1, ...w.days.map(d => d.min)), today = dayStart(Date.now());
    const bars = w.days.map(d => `<div><em>${d.min >= 1 ? Math.round(d.min) : ''}</em><i class="${d.min < 0.5 ? 'z' : d.d === today ? 't' : ''}" style="height:${d.min < 0.5 ? 3 : Math.max(6, d.min / mx * 62)}px"></i><small>${new Date(d.d).toLocaleDateString(undefined, { weekday: 'narrow' })}</small></div>`).join('');
    const list = all.slice().reverse().map(t => { const tot = t.nailed + t.missed;
      return `<button class="bi" data-id="${t.id}"><div class="hti">${t.arrived ? '🏁' : '🚗'}</div><div class="htx"><b>${esc(t.dest)}${t.sim ? '<span class="hdemo">DEMO</span>' : ''}</b><small>${when(t.start)} · ${fd(t.dist)} · ${fmtTime(t.dur)}</small></div>${tot ? `<div class="hj ${t.missed ? 'w' : 'g'}">🎯 ${t.nailed}/${tot}</div>` : ''}</button>`; }).join('');
    openSheet(`<div class="grab"></div><div class="h2">Your trips</div>
      <div class="mut" style="font-size:13px;margin-top:2px">Last 7 days${demo ? ' · demo drives (real trips will replace these)' : ''}</div>
      <div class="stats" style="grid-template-columns:repeat(4,1fr)"><div><b>${w.wk.length}</b><small>drives</small></div><div><b>${w.km < 10 ? w.km.toFixed(1) : Math.round(w.km)}</b><small>km</small></div><div><b>${Math.round(w.saved / 60)}</b><small>min saved</small></div><div><b>${w.tot ? Math.round(w.nailed / w.tot * 100) + '%' : '–'}</b><small>junctions</small></div></div>
      <div class="hins">${insight(use, w)}</div>
      <div class="sec2">Minutes driven</div><div class="hbars">${bars}</div>
      <div class="sec2">Trips${all.length ? ` · ${all.length}` : ''}</div>
      ${all.length ? `<div class="brief htrips">${list}</div>` : '<div class="mut" style="padding:14px 2px">No trips yet — start navigating and they\'ll appear here.</div>'}
      <div id="hClrBox" style="margin-top:14px">${all.length ? '<button class="btn red" style="width:100%;height:46px" id="hClr">Clear history</button>' : ''}</div>
      <button class="btn" style="width:100%;margin-top:8px" onclick="closeSheet()">Close</button>`);
    document.querySelectorAll('.htrips .bi').forEach(b => b.onclick = () => showTrip(+b.dataset.id));
    const c = document.getElementById('hClr');
    if (c) c.onclick = () => {
      const box = document.getElementById('hClrBox');
      box.innerHTML = `<div class="mut" style="text-align:center;font-weight:600;margin-bottom:8px">Delete all ${all.length} trips? This can't be undone.</div><div style="display:flex;gap:8px"><button class="btn" style="flex:1;height:46px" id="hNo">Cancel</button><button class="btn red" style="flex:1;height:46px" id="hYes">Delete</button></div>`;
      document.getElementById('hNo').onclick = openTrips;
      document.getElementById('hYes').onclick = () => { store.set(KEY, []); hideTrip(); toast('Trip history cleared'); openTrips(); };
    };
  };

  /* ---------- map path ---------- */
  function ensureLayer() {
    if (map.getSource('histPath')) return;
    map.addSource('histPath', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'histPathCase', type: 'line', source: 'histPath', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#78350f', 'line-width': 9, 'line-opacity': .7 } });
    map.addLayer({ id: 'histPath', type: 'line', source: 'histPath', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fbbf24', 'line-width': 5 } });
  }
  function hideTrip() { if (map.getSource('histPath')) setData('histPath', { type: 'FeatureCollection', features: [] }); document.getElementById('histChip')?.remove(); }
  function showTrip(id) {
    const t = load().find(x => x.id === id); if (!t) return;
    closeSheet();
    if (!t.path || t.path.length < 2) { toast('No route recorded for this trip'); return; }
    ensureLayer(); setData('histPath', { type: 'FeatureCollection', features: [line(t.path)] });
    if (S.nav) S.follow = false;
    const b = new maplibregl.LngLatBounds(); t.path.forEach(p => b.extend([p[1], p[0]]));
    map.fitBounds(b, { padding: { top: 140, bottom: 200, left: 50, right: 50 }, pitch: 0, bearing: 0, duration: 900, maxZoom: 16 });
    document.getElementById('histChip')?.remove();
    const tot = t.nailed + t.missed, chip = document.createElement('div');
    chip.id = 'histChip'; chip.className = 'glass';
    chip.innerHTML = `<div class="htx"><b>🟡 ${esc(t.dest)}</b><small>${when(t.start)} · ${fd(t.dist)} · ${fmtTime(t.dur)}${tot ? ` · 🎯 ${t.nailed}/${tot}` : ''}${t.max ? ` · max ${Math.round(t.max * 3.6)} km/h` : ''}</small></div><button aria-label="Hide trip">✕</button>`;
    chip.querySelector('button').onclick = hideTrip;
    document.body.appendChild(chip);
  }
  window.showTrip = showTrip;

  addEventListener('lp:settings', e => {
    const el = e.detail?.el; if (!el) return;
    const n = load().length, row = document.createElement('label'); row.className = 'set';
    row.innerHTML = `<span>📊 Your trips & weekly insights<small>${n ? n + ' trip' + (n > 1 ? 's' : '') + ' recorded' : 'Every drive is saved here'}</small></span><button class="btn" style="height:40px">Open</button>`;
    row.querySelector('button').onclick = ev => { ev.preventDefault(); openTrips(); };
    const anchor = el.querySelector('#sClr')?.closest('label'); anchor ? el.insertBefore(row, anchor) : el.appendChild(row);
  });
})();
