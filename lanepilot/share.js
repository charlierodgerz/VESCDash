/* LanePilot — "Send lane directions": share a lane-by-lane briefing + deep link (#to=lat,lon,name) */
(() => {
  const AR = () => !!(window.isArabic && isArabic());
  const L = (en, ar) => AR() ? ar : en;
  const appURL = () => location.origin + location.pathname;
  const link = (lat, lon, name) => `${appURL()}#to=${(+lat).toFixed(5)},${(+lon).toFixed(5)},${encodeURIComponent(String(name || '').slice(0, 80))}`;

  const css = document.createElement('style');
  css.textContent = `.shMsg{white-space:pre-wrap;background:var(--glass2);border:1px solid var(--line,rgba(255,255,255,.1));border-radius:14px;padding:12px 14px;margin:12px 0;font-size:14px;line-height:1.45;max-height:42vh;overflow:auto;user-select:text;-webkit-user-select:text}
.shIn{width:100%;height:48px;border-radius:14px;background:var(--glass2);border:1px solid var(--line,rgba(255,255,255,.12));color:inherit;font:inherit;padding:0 14px;margin-top:10px;box-sizing:border-box}
.shWel{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 76px);z-index:60;padding:16px;border-radius:20px;background:var(--glass,rgba(15,20,30,.85));backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid var(--line,rgba(255,255,255,.12));box-shadow:0 12px 36px rgba(0,0,0,.45)}
.shWel b{display:block;font-size:17px;margin-bottom:4px}.shWel .btn{width:100%;margin-top:12px;height:46px}`;
  document.head.appendChild(css);

  function buildMessage(dest) {
    const r = S.route, crit = (r?.crit || []).slice(0, 7);
    const lines = [L(`📍 How to get to ${dest.name} — with the right lanes:`, `📍 الطريق إلى ${dest.name} — مع المسارات الصحيحة:`)];
    if (r) lines.push(`🕒 ${fmtTime(r.dur)} · ${fd(r.total)} ${L('(lane guidance from your current area)', '(إرشادات المسارات من منطقتك الحالية)')}`);
    if (crit.length) crit.forEach((s, i) => { try { lines.push(`${i + 1}. ${instr(s)} → ${lowerFirst(critText(s))}`); } catch { } });
    else if (r) lines.push(L('No tricky junctions on the way — easy drive!', 'لا توجد تقاطعات صعبة — قيادة سهلة!'));
    if ((r?.crit?.length || 0) > crit.length) lines.push(L(`…plus ${r.crit.length - crit.length} more`, `…و${r.crit.length - crit.length} أخرى`));
    lines.push('', L('Open it in LanePilot and it\'ll guide you lane by lane:', 'افتحه في LanePilot وسيرشدك مسارًا بمسار:'));
    return { text: lines.join('\n'), url: link(dest.lat, dest.lon, dest.name) };
  }

  async function doShare(text, url) {
    try {
      if (navigator.share) { await navigator.share({ text, url }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    copy(text + '\n' + url, L('Copied — paste it in WhatsApp', 'تم النسخ — الصقه في واتساب'));
  }
  async function copy(t, msg) {
    try { await navigator.clipboard.writeText(t); }
    catch { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch { } ta.remove(); }
    toast(msg || L('Link copied', 'تم نسخ الرابط'));
  }

  function shareSheet(title, text, url) {
    openSheet(`<div class="grab"></div><div class="h2">${esc(title)}</div>
      <div class="shMsg" id="shMsg">${esc(text)}\n${esc(url)}</div>
      <div class="acts"><button class="btn pri" id="shGo">📤 ${L('Share', 'مشاركة')}</button><button class="btn" id="shCp">🔗 ${L('Copy link', 'نسخ الرابط')}</button></div>`);
    $('#shGo').onclick = () => doShare(text, url);
    $('#shCp').onclick = () => copy(url);
  }

  // 1) Preview button
  addEventListener('lp:preview', e => {
    const { el, dest } = e.detail || {}; if (!el || !dest) return;
    const b = document.createElement('button'); b.className = 'btn'; b.id = 'shDir';
    b.textContent = L('🔗 Send directions', '🔗 أرسل الاتجاهات');
    b.onclick = () => { const m = buildMessage(dest); shareSheet(L('Send lane directions', 'أرسل اتجاهات المسارات'), m.text, m.url); };
    el.appendChild(b);
  });

  // 3) Share my place (settings)
  addEventListener('lp:settings', e => {
    const el = e.detail?.el; if (!el) return;
    const row = document.createElement('label'); row.className = 'set';
    row.innerHTML = `<span>📍 ${L('Send people directions to me', 'أرسل للناس الطريق إليّ')}<small>${L('A link that routes them to your home or where you are now, lane by lane', 'رابط يرشدهم إلى منزلك أو موقعك الحالي')}</small></span><button class="btn" style="height:40px">${L('Share', 'مشاركة')}</button>`;
    row.querySelector('button').onclick = ev => { ev.preventDefault(); placeSheet(); };
    const anchor = el.querySelector('#sClr')?.closest('label'); anchor ? el.insertBefore(row, anchor) : el.appendChild(row);
  });
  function placeSheet() {
    const opts = [];
    if (S.home) opts.push({ k: 'home', p: S.home, n: L('My home', 'منزلي') });
    if (S.pos) opts.push({ k: 'here', p: { lat: S.pos[0], lon: S.pos[1] }, n: L('Where I am now', 'موقعي الحالي') });
    if (!opts.length) { toast(L('No home saved and no GPS fix yet', 'لا يوجد منزل محفوظ ولا إشارة GPS بعد')); return; }
    let sel = opts[0];
    openSheet(`<div class="grab"></div><div class="h2">${L('Send people directions to me', 'أرسل للناس الطريق إليّ')}</div>
      ${opts.length > 1 ? `<div class="acts">${opts.map((o, i) => `<button class="btn ${i ? '' : 'pri'}" data-o="${i}">${o.k === 'home' ? '🏠' : '📍'} ${esc(o.n)}</button>`).join('')}</div>` : `<div class="mut" style="margin-top:8px">${esc(sel.n)}</div>`}
      <input class="shIn" id="shName" maxlength="60" placeholder="${L('Name it, e.g. Charlie\'s villa', 'سمّه، مثلاً فيلا تشارلي')}" value="${esc(S.home && sel.k === 'home' ? (S.home.name || '') : '')}">
      <div class="acts"><button class="btn pri" id="shGo">📤 ${L('Share', 'مشاركة')}</button><button class="btn" id="shCp">🔗 ${L('Copy link', 'نسخ الرابط')}</button></div>`);
    document.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { sel = opts[+b.dataset.o]; document.querySelectorAll('[data-o]').forEach(x => x.classList.toggle('pri', x === b)); });
    const mk = () => {
      const n = ($('#shName').value || '').trim() || L('my place', 'مكاني');
      return { text: L(`📍 Directions to ${n}. LanePilot tells you exactly which lane to be in at every junction:`, `📍 الطريق إلى ${n}. يخبرك LanePilot بالمسار الصحيح عند كل تقاطع:`), url: link(sel.p.lat, sel.p.lon, n) };
    };
    $('#shGo').onclick = () => { const m = mk(); doShare(m.text, m.url); };
    $('#shCp').onclick = () => copy(mk().url);
  }

  // 2) Deep link handling
  function parseHash() {
    const h = location.hash || ''; if (!h.startsWith('#to=')) return null;
    const parts = h.slice(4).split(','), lat = parseFloat(parts[0]), lon = parseFloat(parts[1]);
    let name = ''; try { name = decodeURIComponent(parts.slice(2).join(',')); } catch { name = parts.slice(2).join(','); }
    name = name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 80) || 'Shared place';
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { lat, lon, name };
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let busy = false;
  async function handle() {
    const d = parseHash(); if (!d || busy) return;
    busy = true;
    try { history.replaceState(null, '', location.pathname + location.search); } catch { }
    try {
      if (!(map.loaded && map.loaded())) await Promise.race([new Promise(r => map.once('load', r)), sleep(8000)]);
      for (let t = 0; !S.pos && t < 6000; t += 250) await sleep(250);
      welcome();
      chooseDest({ lat: d.lat, lon: d.lon, name: d.name, sub: L('Shared with you', 'تمت مشاركته معك') });
    } catch (e) { console.error(e); } finally { busy = false; }
  }
  function welcome() {
    if (store.get('shWelcome', false)) return;
    const w = document.createElement('div'); w.className = 'shWel';
    w.innerHTML = `<b>${L('Your friend sent you lane-by-lane directions 🎯', 'أرسل لك صديقك اتجاهات مسارًا بمسار 🎯')}</b><span class="mut">${L('LanePilot tells you exactly which lane to be in, before every tricky junction.', 'يخبرك LanePilot بالمسار الصحيح تمامًا قبل كل تقاطع صعب.')}</span><button class="btn pri">${L('Got it', 'فهمت')}</button>`;
    w.querySelector('button').onclick = () => { store.set('shWelcome', true); w.remove(); };
    document.body.appendChild(w);
  }
  addEventListener('hashchange', handle);
  handle();
  window.lpShare = { buildMessage, link, parseHash };
})();
