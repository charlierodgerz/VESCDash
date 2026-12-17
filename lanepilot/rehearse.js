/* LanePilot — 🎬 Rehearse route: cinematic fly-through of every tricky junction before you drive */
(() => {
  const AR = () => !!(window.isArabic && isArabic());
  const L = k => (AR() ? {
    btn: '🎬 تدرّب على المسار', j: (i, n) => `التقاطع ${i} من ${n}`, miss: m => `إن فاتك: +${m} د`, done: n => `تدرّبت على ${n} تقاطعات — جاهز؟`,
    sub: 'ستسمع نفس التعليمات أثناء القيادة', start: 'ابدأ', back: 'رجوع', again: 'إعادة', lanes: 'المسارات'
  } : {
    btn: '🎬 Rehearse', j: (i, n) => `Junction ${i} of ${n}`, miss: m => `Miss it: +${m} min`, done: n => `You've rehearsed all ${n} junction${n === 1 ? '' : 's'} — ready to go?`,
    sub: "You'll hear the same lane calls on the drive", start: 'Start', back: 'Back', again: 'Replay', lanes: 'lanes'
  })[k];
  const css = document.createElement('style');
  css.textContent = `
#rehBtn{background:linear-gradient(135deg,rgba(139,92,246,.38),rgba(59,130,246,.3));border-color:rgba(167,139,250,.55)}
body.lp-reh #bottom,body.lp-reh #fabs,body.lp-reh #speedo,body.lp-reh #search,body.lp-reh #recenter{display:none!important}
#rhCard{position:fixed;z-index:60;left:10px;right:10px;top:calc(env(safe-area-inset-top,0px) + 10px);max-width:580px;margin:0 auto;border-radius:22px;padding:12px 14px 12px;
 background:var(--glass,rgba(14,19,30,.78));backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);border:1px solid rgba(255,255,255,.1);
 box-shadow:0 14px 40px rgba(0,0,0,.55);font-family:Inter,system-ui,sans-serif;color:#f3f6fb;animation:rhIn .45s cubic-bezier(.2,.9,.3,1.2)}
@keyframes rhIn{from{opacity:0;transform:translateY(-24px) scale(.97)}}
#rhCard .rhTop{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:var(--mut,#93a0b8)}
#rhCard .rhTop .rec{width:8px;height:8px;border-radius:50%;background:#ef4444;box-shadow:0 0 8px #ef4444;animation:rhB 1.2s infinite}
@keyframes rhB{50%{opacity:.25}}
#rhCard .dots{display:flex;gap:4px;margin-left:auto}#rhCard .dots i{width:16px;height:4px;border-radius:2px;background:rgba(255,255,255,.18)}#rhCard .dots i.on{background:var(--acc,#3b82f6)}#rhCard .dots i.dn{background:var(--ok,#22c55e)}
#rhCard .rhMain{display:flex;gap:12px;align-items:center;margin-top:9px}
#rhCard .rhIc{width:54px;height:54px;border-radius:16px;flex:none;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#16a34a,#22c55e);box-shadow:0 6px 18px rgba(34,197,94,.4)}
#rhCard .rhTx{font-size:18px;font-weight:800;line-height:1.2;letter-spacing:-.2px}
#rhCard .rhChips{display:flex;flex-wrap:wrap;gap:6px;margin-top:5px}
#rhCard .rhChips span{font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.1)}
#rhCard .rhChips .lg{background:rgba(34,197,94,.2);color:#86efac}#rhCard .rhChips .ms{background:rgba(239,68,68,.2);color:#fca5a5}
#rhCard .rhStrip{display:flex;justify-content:center;height:58px;margin:10px auto 0;width:max-content;max-width:100%;border-left:3px solid #f5f5f5;border-right:3px solid #f5f5f5;border-radius:5px 5px 0 0;background:#2a2f38;overflow:hidden}
#rhCard .rhStrip .ln{padding-top:6px}#rhCard .rhStrip .no{bottom:2px}
#rhCard .rhCtl{display:flex;gap:8px;margin-top:10px;align-items:center}
#rhCard .rhCtl button{height:40px;min-width:46px;border-radius:13px;background:var(--glass2,rgba(28,36,52,.85));border:1px solid rgba(255,255,255,.08);color:#fff;font:700 15px Inter,system-ui,sans-serif;padding:0 12px}
#rhCard .rhCtl .pri{flex:1;background:linear-gradient(135deg,#2563eb,#3b82f6);border:0;box-shadow:0 8px 22px rgba(37,99,235,.45)}
#rhCard .rhCtl .x{background:rgba(239,68,68,.16);color:#fca5a5;border-color:rgba(239,68,68,.3)}
#rhCard .rhBar{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden}#rhCard .rhBar i{display:block;height:100%;width:0;background:var(--acc,#3b82f6)}
#rhCard .rhDone{font-size:19px;font-weight:800;line-height:1.25;margin-top:8px}#rhCard .rhSub{color:var(--mut,#93a0b8);font-size:13px;margin-top:4px}`;
  document.head.appendChild(css);

  const R = { on: false, tok: 0, i: 0, raf: 0, card: null, ff: null };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const crit = () => S.route?.crit || [];
  const brgAt = a => bearing(pointAt(a - 15).p, pointAt(a + 45).p);
  const angLerp2 = (a, b, k) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;
  const pad = () => ({ top: Math.round(innerHeight * .38), bottom: 0, left: 0, right: 0 });

  function drawArrow(s) {
    const a = s._along, pts = slice(Math.max(0, a - 55), Math.min(S.route.total, a + 32));
    if (pts.length < 2) return;
    const end = pts[pts.length - 1], brg = bearing(pts[pts.length - 2], end);
    const tip = offsetM(end, brg, 9), l = offsetM(end, brg - 90, 7), rr = offsetM(end, brg + 90, 7);
    S._arrowKey = '__reh';
    setData('arrowLine', line(pts));
    setData('arrowHead', { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[ll(l), ll(tip), ll(rr), ll(l)]] } });
  }
  function clearArrow() { S._arrowKey = null; setData('arrowLine', EMPTY); setData('arrowHead', EMPTY); }

  function strip(s) {
    const li = laneInfo(s);
    if (!li) return '';
    const w = Math.max(30, Math.min(52, Math.floor((Math.min(innerWidth, 560) - 70) / li.n)));
    return `<div class="rhStrip">${li.lanes.map((l, i) => {
      const inds = l.indications?.length ? l.indications : ['straight'];
      const svgs = inds.map(ind => `<svg viewBox="0 0 40 40" width="40" height="40">${arrowPath(ind, (l.valid && (!l.valid_indication || l.valid_indication === ind)) || li.all ? '#fff' : 'rgba(255,255,255,.28)')}</svg>`).join('');
      return `<div class="ln ${li.valid.includes(i) && !li.all ? 'valid' : ''}" style="width:${w}px"><div class="arr">${svgs}</div><span class="no">${i + 1}</span></div>`;
    }).join('')}</div>`;
  }
  const dots = (k, n) => `<span class="dots">${Array.from({ length: n }, (_, j) => `<i class="${j < k ? 'dn' : j === k ? 'on' : ''}"></i>`).join('')}</span>`;

  function renderStep(k) {
    const c = crit(), s = c[k], li = laneInfo(s), m = Math.round((s._miss || 0) / 60);
    R.card.innerHTML = `<div class="rhTop"><span class="rec"></span>${esc(L('j')(k + 1, c.length))}${dots(k, c.length)}</div>
      <div class="rhMain"><div class="rhIc"><svg viewBox="0 0 40 40" width="40" height="40">${maneuverIcon(s)}</svg></div>
        <div style="min-width:0"><div class="rhTx">${esc(instr(s))}</div>
        <div class="rhChips"><span class="lg">${esc(critText(s))}</span>${s.exits ? `<span>EXIT ${esc(s.exits.split(';')[0])}</span>` : ''}${s._miss >= 90 ? `<span class="ms">${esc(L('miss')(m))}</span>` : ''}</div></div></div>
      ${strip(s)}
      <div class="rhCtl"><button data-a="prev" aria-label="Previous">◀</button><div class="rhBar"><i></i></div><button data-a="next" aria-label="Next">▶</button><button class="x" data-a="x" aria-label="Close">✕</button></div>`;
    bindCtl();
  }
  function bindCtl() {
    R.card.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'prev') go(Math.max(0, R.i - 1));
      else if (a === 'next') go(R.i + 1);
      else if (a === 'x') stop(true);
      else if (a === 'go') { stop(false); $('#goR') ? $('#goR').click() : beginNav(false); }
      else if (a === 'again') go(0);
    });
  }

  function spokenLine(s) {
    const li = laneInfo(s), sd = sideOf(s.maneuver.modifier), m = Math.round((s._miss || 0) / 60);
    let t = T().in(spokenDist(350)) + lowerFirst(instr(s)) + '. ';
    t += li && !li.all ? laneGroupText(li) + '.' : sd ? `Keep to the ${sd}.` : '';
    if (s._miss >= 90) t += ' ' + (T().miss ? T().miss(m) : `Missing it adds about ${m} minutes.`);
    return t;
  }

  async function go(k) {
    const tok = ++R.tok, c = crit();
    cancelAnimationFrame(R.raf); clearArrow();
    R.i = k;
    if (k >= c.length) return finish();
    const s = c[k], a = s._along, a0 = Math.max(0, a - 350), a1 = Math.min(S.route.total, a + 40);
    renderStep(k);
    const bar = R.card.querySelector('.rhBar i');
    let b = brgAt(a0 + 20);
    map.flyTo({ center: ll(pointAt(a0).p), zoom: 16.6, pitch: 62, bearing: b, padding: pad(), duration: 2500, essential: true, curve: 1.3 });
    await wait(2550); if (tok !== R.tok) return;
    drawArrow(s);
    say(spokenLine(s), true);
    const D = 4800, t0 = performance.now();
    await new Promise(res => {
      const f = now => {
        if (tok !== R.tok) return res();
        const u = Math.min(1, (now - t0) / D), x = a0 + (a1 - a0) * u;
        b = angLerp2(b, brgAt(x), .06);
        map.jumpTo({ center: ll(pointAt(x).p), bearing: b, pitch: 62, zoom: 16.6 + .5 * u, padding: pad() });
        if (bar) bar.style.width = (u * 100).toFixed(1) + '%';
        if (u < 1) R.raf = requestAnimationFrame(f); else res();
      };
      R.raf = requestAnimationFrame(f);
    });
    if (tok !== R.tok) return;
    await wait(1400); if (tok !== R.tok) return;
    go(k + 1);
  }

  function finish() {
    const n = crit().length; clearArrow();
    R.card.innerHTML = `<div class="rhTop">🎬 ${dots(n, n)}</div><div class="rhDone">${esc(L('done')(n))}</div><div class="rhSub">${esc(L('sub'))}</div>
      <div class="rhCtl"><button data-a="x">${esc(L('back'))}</button><button data-a="again">↺</button><button class="pri" data-a="go">${esc(L('start'))}</button></div>`;
    bindCtl();
    if (typeof overview === 'function') overview({ top: R.card.offsetHeight + 40, bottom: 40, left: 50, right: 80 });
    say(AR() ? '' : `That's all ${n} tricky junction${n === 1 ? '' : 's'}. Ready when you are.`, true);
  }

  function onDrag(e) { if (R.on && e.originalEvent) stop(true); }
  function onTouch() { if (R.on) stop(true); }
  function start() {
    if (R.on || !S.route || !crit().length) return;
    R.on = true; R.ff = S.freeFollow; S.freeFollow = false;
    document.body.classList.add('lp-reh');
    R.card = document.createElement('div'); R.card.id = 'rhCard'; document.body.appendChild(R.card);
    map.on('movestart', onDrag); map.getCanvasContainer().addEventListener('pointerdown', onTouch, true);
    go(0);
  }
  function stop(restore) {
    if (!R.on) return;
    R.on = false; R.tok++; cancelAnimationFrame(R.raf);
    map.off('movestart', onDrag); map.getCanvasContainer().removeEventListener('pointerdown', onTouch, true);
    try { speechSynthesis.cancel(); } catch { }
    clearArrow(); R.card?.remove(); R.card = null;
    document.body.classList.remove('lp-reh');
    if (R.ff != null) S.freeFollow = R.ff;
    if (restore && !S.nav && S.route) {
      map.stop();
      if (typeof overview === 'function') overview();
      if (typeof layoutFloating === 'function') layoutFloating();
    }
  }

  addEventListener('lp:preview', e => {
    const el = e.detail?.el; if (!el || !S.route?.crit?.length) return;
    const b = document.createElement('button');
    b.className = 'btn'; b.id = 'rehBtn'; b.textContent = L('btn');
    b.onclick = start; el.appendChild(b);
  });
  addEventListener('lp:navstart', () => stop(false));
  addEventListener('lp:navend', () => stop(false));
  window.lpRehearse = { start, stop, state: R };
})();
