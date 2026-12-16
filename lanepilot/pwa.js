/* LanePilot PWA: service worker registration, update prompt, iPhone install hint, Settings "App" row */
(function () {
  const ss = (k, d) => { try { return store.get(k, d); } catch (_) { return d; } };
  const sset = (k, v) => { try { store.set(k, v); } catch (_) {} };
  const T = (t) => { try { toast(t); } catch (_) {} };
  const css = document.createElement('style');
  css.textContent = `.pwaBar{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 10px);z-index:60;display:flex;gap:10px;align-items:center;padding:10px 14px;border-radius:14px;background:var(--glass,rgba(15,20,32,.85));backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.1);color:#fff;font:600 14px Inter,system-ui,sans-serif;max-width:92vw;box-shadow:0 8px 30px rgba(0,0,0,.4);cursor:pointer}
.pwaBar b{color:var(--acc,#3b82f6)}.pwaHint{top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);flex-direction:column;align-items:stretch;gap:6px;padding:14px 16px;cursor:default;font-weight:500;line-height:1.4}
.pwaHint .x{position:absolute;right:8px;top:6px;background:none;border:0;color:var(--mut,#94a3b8);font-size:20px;cursor:pointer}
.pwaHint:after{content:'';position:absolute;left:50%;bottom:-8px;margin-left:-8px;border:8px solid transparent;border-bottom:0;border-top-color:rgba(15,20,32,.85)}
.pwaShare{display:inline-block;width:18px;height:18px;vertical-align:-3px}`;
  document.head.appendChild(css);
  const shareSvg = '<svg class="pwaShare" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/></svg>';
  const standalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const swOK = 'serviceWorker' in navigator && /^https?:$/.test(location.protocol);
  let reg = null, waitingSW = null, refreshing = false;

  function bar(html, cls, onTap) {
    const d = document.createElement('div'); d.className = 'pwaBar ' + (cls || ''); d.innerHTML = html;
    if (onTap) d.onclick = onTap; document.body.appendChild(d); return d;
  }
  function showUpdate(w) {
    waitingSW = w; if (document.querySelector('.pwaUpd')) return;
    bar('<span>⬆️</span><span>Update available — <b>tap to refresh</b></span>', 'pwaUpd', () => {
      try { (waitingSW || (reg && reg.waiting)).postMessage({ type: 'skipWaiting' }); } catch (_) { location.reload(); }
      setTimeout(() => location.reload(), 2500); // fallback
    });
  }
  function installHelp() {
    return `<b style="font-size:15px">Install LanePilot</b><span>Tap ${shareSvg} <b>Share</b> in Safari, then <b>Add to Home Screen</b>. It opens full-screen like a real app and works offline.</span>`;
  }
  function showHint() {
    if (!isIOS || standalone() || ss('pwaHint', 0)) return;
    sset('pwaHint', 1);
    const d = bar('<button class="x" aria-label="Close">×</button>' + installHelp(), 'pwaHint');
    d.querySelector('.x').onclick = () => d.remove();
    setTimeout(() => d.remove(), 20000);
  }
  function ask(msg) {
    return new Promise(res => {
      const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!sw) return res(null);
      const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data);
      try { sw.postMessage(msg, [ch.port2]); } catch (_) { res(null); }
      setTimeout(() => res(null), 3000);
    });
  }

  if (swOK) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { scope: './' }).then(r => {
        reg = r;
        if (r.waiting && navigator.serviceWorker.controller) showUpdate(r.waiting);
        r.addEventListener('updatefound', () => {
          const n = r.installing; if (!n) return;
          n.addEventListener('statechange', () => { if (n.state === 'installed' && navigator.serviceWorker.controller) showUpdate(n); });
        });
        setInterval(() => r.update().catch(() => {}), 30 * 60 * 1000);
      }).catch(e => console.warn('SW register failed', e && e.message));
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing || !waitingSW) return; refreshing = true; location.reload();
      });
    });
  }
  setTimeout(showHint, 4000);
  window.addEventListener('online', () => T('Back online'));
  window.addEventListener('offline', () => T('Offline — showing saved map areas'));

  window.addEventListener('lp:settings', e => {
    const el = e.detail && e.detail.el; if (!el) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `<div class="sec2">App</div>
      <label class="set"><span>LanePilot app<small id="pwaStat">Checking…</small></span><span class="pill" id="pwaVer">—</span></label>
      <label class="set"><span>Offline map cache<small id="pwaTiles">Recently viewed map areas work without signal</small></span><button class="btn" style="height:40px" id="pwaClr">Clear</button></label>
      ${isIOS && !standalone() ? `<label class="set"><span style="display:flex;flex-direction:column;gap:4px;font-weight:500">${installHelp()}</span></label>` : ''}`;
    el.appendChild(wrap);
    const $s = s => wrap.querySelector(s);
    const ctrl = swOK && navigator.serviceWorker.controller;
    $s('#pwaStat').textContent = (navigator.onLine ? 'Online' : 'Offline') + ' · ' + (ctrl ? 'Ready to work offline' : swOK ? 'Offline mode starts after next launch' : 'Offline mode unavailable here') + (standalone() ? ' · Installed' : '');
    ask({ type: 'info' }).then(d => {
      if (!d) return;
      $s('#pwaVer').textContent = 'v' + d.version;
      $s('#pwaTiles').textContent = d.tiles + ' map tiles saved for offline use';
    });
    $s('#pwaClr').onclick = async () => {
      let ok = await ask({ type: 'clearTiles' });
      if (!ok) try { ok = await caches.delete('lp-tiles-v1'); } catch (_) {}
      $s('#pwaTiles').textContent = '0 map tiles saved for offline use';
      T('Offline map cache cleared');
    };
  });
})();
