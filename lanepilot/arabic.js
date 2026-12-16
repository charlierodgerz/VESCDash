/* LanePilot · Arabic language support (UI + spoken guidance). Loaded after the main script. */
(() => {
  'use strict';
  let LANG = store.get('lang', 'en') === 'ar' ? 'ar' : 'en';
  let SPK = 0; // >0 while building spoken text (for the Arabic voice personality in English UI)
  const arUI = () => LANG === 'ar';
  const arSp = () => arUI() || S.vp.style === 'arabic';
  const arTxt = () => arUI() || (SPK > 0 && arSp());
  const hasAr = s => /[؀-ۿ]/.test(s || '');
  const IND = '٠١٢٣٤٥٦٧٨٩';
  // Arabic-Indic digits for speech, but leave codes like "E11", "D 61" alone
  const arDigits = s => s.replace(/(?<![A-Za-z] ?)(?<![\d.])\d+(?:\.\d+)?(?![A-Za-z\d])/g, n => n.replace(/\d/g, d => IND[d]).replace('.', '٫'));

  /* ---------- words ---------- */
  const SIDE = { right: 'اليمين', left: 'اليسار' };
  const DIRS = ['شمالًا', 'نحو الشمال الشرقي', 'شرقًا', 'نحو الجنوب الشرقي', 'جنوبًا', 'نحو الجنوب الغربي', 'غربًا', 'نحو الشمال الغربي'];
  const ORDA = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن'];
  const NUMW = { 3: 'الثلاثة', 4: 'الأربعة', 5: 'الخمسة', 6: 'الستة', 7: 'السبعة', 8: 'الثمانية' };
  const lanesAr = k => k === 1 ? 'مسارًا واحدًا' : k === 2 ? 'مسارين' : k <= 10 ? `${k} مسارات` : `${k} مسارًا`;
  const minsAr = m => m === 1 ? 'دقيقة واحدة' : m === 2 ? 'دقيقتين' : m <= 10 ? `${m} دقائق` : `${m} دقيقة`;
  const RT = { Police: 'شرطة', 'Speed camera': 'كاميرا سرعة', Crash: 'حادث', Hazard: 'خطر', Traffic: 'ازدحام', 'Lane closed': 'مسار مغلق' };
  const nmA = () => S.vp.name ? `، يا ${S.vp.name}` : '';

  /* ---------- Arabic voice personality ---------- */
  const AR = {
    in: d => `بعد ${d}، `, now: () => 'الآن، ',
    move: (k, dir) => `انتقل ${lanesAr(k)} إلى ${SIDE[dir] || dir}.`,
    ok: () => 'أنت في المسار الصحيح.', stay: () => 'ابقَ في مسارك.',
    cam: l => `كاميرا سرعة أمامك${l ? `، الحد ${l}` : ''}.`,
    salik: r => `بوابة سالك أمامك${r ? `، ${r} ${r <= 10 ? 'دراهم' : 'درهمًا'}` : ''}.`,
    report: n => `تم الإبلاغ عن ${RT[n] || n} أمامك.`,
    arrive: () => `لقد وصلت إلى وجهتك${nmA()}.`, reroute: () => 'جارٍ إعادة حساب المسار.',
    miss: m => `تفويته يضيف حوالي ${minsAr(m)}.`, start: () => S.vp.name ? `هيا بنا${nmA()}.` : ''
  };
  STY.arabic = Object.assign({ n: 'عربي', e: '🇦🇪', d: 'إرشاد صوتي باللغة العربية' }, AR);
  // Any personality speaks Arabic while the app is in Arabic (keeps its name/emoji in menus)
  for (const k of Object.keys(STY)) {
    if (k === 'arabic') continue;
    const orig = STY[k], merged = Object.assign({}, orig, AR);
    Object.defineProperty(STY, k, { enumerable: true, configurable: true, get: () => arSp() ? merged : orig });
  }

  /* ---------- text producers ---------- */
  const oInstr = window.instr;
  function arInstr(step) {
    const m = step.maneuver, t = m.type, mod = m.modifier || '', name = roadName(step), tw = toward(step);
    const onto = name ? ` إلى ${name}` : '', on = name ? ` على ${name}` : '', tow = tw ? ` باتجاه ${tw}` : '';
    const ex = step.exits ? `المخرج ${step.exits.split(';')[0]}` : 'المخرج';
    const sd = sideOf(mod), onSide = sd ? ` على ${SIDE[sd]}` : '';
    const turn = sd ? (/sharp/.test(mod) ? `انعطف بحدة إلى ${SIDE[sd]}` : /slight/.test(mod) ? `انعطف قليلًا إلى ${SIDE[sd]}` : `انعطف ${sd === 'right' ? 'يمينًا' : 'يسارًا'}`) : 'استمر';
    switch (t) {
      case 'depart': return `اتجه ${DIRS[Math.round((m.bearing_after || 0) / 45) % 8]}${on}`;
      case 'arrive': return step._final ? `ستصل إلى وجهتك${onSide}` : `ستصل إلى ${S.stop?.name || 'محطتك'}`;
      case 'off ramp': return `اسلك ${ex}${onSide}${tow || onto}`;
      case 'on ramp': return `اسلك المنحدر${onSide}${onto || tow}`;
      case 'fork': return `${sd ? `التزم ${SIDE[sd]}` : 'استمر مباشرة'} عند التفرّع${tow || onto}`;
      case 'merge': return `اندمج${sd ? ` إلى ${SIDE[sd]}` : ''}${onto}`;
      case 'end of road': return `في نهاية الطريق، ${turn}${onto}`;
      case 'roundabout': case 'rotary': case 'roundabout turn':
        return `عند الدوّار، اسلك المخرج ${ORDA[m.exit] || (m.exit ? 'رقم ' + m.exit : 'التالي')}${onto || tow}`;
      case 'exit roundabout': case 'exit rotary': return `اخرج من الدوّار${onto}`;
      case 'new name': return `استمر${on}`;
      case 'continue': return mod && mod !== 'straight' && sd ? `التزم ${SIDE[sd]}${onto || tow}` : `استمر مباشرة${on}`;
      default:
        if (mod === 'uturn') return `استدر للخلف${onto}`;
        if (mod === 'straight' || !sd) return `استمر مباشرة${on || tow}`;
        return `${turn}${onto || tow}`;
    }
  }
  window.instr = step => arTxt() ? arInstr(step) : oInstr(step);

  const oLGT = window.laneGroupText;
  window.laneGroupText = li => {
    if (!arTxt()) return oLGT(li);
    const { valid, n } = li, k = valid.length;
    if (li.all) return 'أي مسار';
    const cont = valid[k - 1] - valid[0] === k - 1;
    const grp = (r) => k === 1 ? `استخدم المسار ${r ? 'الأيمن' : 'الأيسر'}` : k === 2 ? `استخدم المسارين ${r ? 'الأيمنين' : 'الأيسرين'}` : `استخدم المسارات ${NUMW[k] || k} ${r ? 'اليمنى' : 'اليسرى'}`;
    if (cont && valid[k - 1] === n - 1) return grp(true);
    if (cont && valid[0] === 0) return grp(false);
    if (k === 1) return `استخدم المسار ${valid[0] + 1} من ${n} (من اليسار)`;
    return `استخدم المسارات ${valid.map(v => v + 1).join('، ')} من ${n} (من اليسار)`;
  };

  const oAdv = window.laneAdvice;
  const ICO = d => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${d === 'right' ? 'M4 12h15M13 6l6 6-6 6' : 'M20 12H5M11 6l-6 6 6 6'}"/></svg>`;
  window.laneAdvice = li => {
    const a = oAdv(li);
    if (!a || !arTxt()) return a;
    if (a.moves === 0) return Object.assign(a, { text: '✓  المسار الصحيح — ابقَ هنا', say: 'أنت في المسار الصحيح.' });
    if (a.moves) {
      const dir = a.moves > 0 ? 'right' : 'left', w = `انتقل ${lanesAr(Math.abs(a.moves))} إلى ${SIDE[dir]}`;
      return Object.assign(a, { html: `${dir === 'left' ? ICO(dir) : ''}<span dir="rtl">${w}</span>${dir === 'right' ? ICO(dir) : ''}`, say: w + '.' });
    }
    return a;
  };

  const oSD = window.spokenDist;
  window.spokenDist = m => {
    if (!arTxt()) return oSD(m);
    if (m < 1000) return (m < 100 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50) + ' متر';
    const k = Math.round(m / 100) / 10;
    return k === 1 ? 'كيلومتر واحد' : k === 2 ? 'كيلومترين' : k + ' كيلومتر';
  };
  const oFD = window.fmtDist;
  window.fmtDist = m => { const r = oFD(m); return arUI() ? [r[0], r[1] === 'km' ? 'كم' : 'م'] : r; };
  const oFT = window.fmtTime;
  window.fmtTime = s => { if (!arUI()) return oFT(s); const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' د' : Math.floor(m / 60) + ' س ' + (m % 60) + ' د'; };
  const oCT = window.critText;
  window.critText = s => { if (!arUI()) return oCT(s); const li = laneInfo(s); if (li && !li.all) return laneGroupText(li); const sd = sideOf(s.maneuver.modifier); return sd ? `التزم ${SIDE[sd]}` : 'اتبع اللافتات'; };
  const oClock = window.clock;
  window.clock = s => arUI() ? new Date(Date.now() + s * 1000).toLocaleTimeString('ar-AE-u-nu-latn', { hour: '2-digit', minute: '2-digit' }) : oClock(s);
  const oSample = window.sampleLine;
  window.sampleLine = () => {
    if (!arSp()) return oSample();
    const t = T();
    return arDigits([t.start(), t.in('800 متر') + 'اسلك المخرج 41 على اليمين' + (S.vp.verb === 'brief' ? '.' : ' باتجاه البرشاء. استخدم المسارين الأيمنين.'), t.move(2, 'right'), t.cam(100)].filter(Boolean).join(' '));
  };
  for (const f of ['speakLogic', 'setUserLane']) {
    const o = window[f]; if (typeof o !== 'function') continue;
    window[f] = function () { SPK++; try { return o.apply(this, arguments); } finally { SPK--; } };
  }

  /* ---------- speech ---------- */
  let startSwap = null; // English → Arabic first instruction for the "start" line
  addEventListener('lp:navstart', () => { const s0 = S.route?.steps?.[0]; startSwap = s0 ? [oInstr(s0), arInstr(s0)] : null; });
  const SAYFIX = [
    [/^(?:Almost there, |Nearly there! )?(.+?) is in (.+)\.$/i, (m, w, d) => `${/^your destination$/i.test(w) ? 'وجهتك' : w} على بعد ${d}.`],
    [/^You've reached (.+)\.$/, (m, x) => `وصلت إلى ${x}.`],
    [/^Toll gate ahead\.$/, 'بوابة رسوم أمامك.'],
    [/^Stop removed\.$/, 'تمت إزالة التوقف.'],
    [/ ?Get into the (left|right) lane\./, (m, d) => ` التزم بالمسار ${d === 'right' ? 'الأيمن' : 'الأيسر'}.`]
  ];
  const oSay = window.say;
  window.say = (text, urgent, clips) => {
    if (text && arSp()) {
      if (startSwap && text.includes(startSwap[0])) { text = text.replace(startSwap[0], startSwap[1]); startSwap = null; }
      for (const [re, r] of SAYFIX) text = text.replace(re, r);
    }
    return oSay(text, urgent, clips);
  };
  const arVoice = () => {
    let vs = []; try { vs = speechSynthesis.getVoices() || []; } catch { }
    const ar = vs.filter(v => /^ar/i.test(v.lang));
    return ar.find(v => /ar[-_]AE/i.test(v.lang)) || ar.find(v => /ar[-_]SA/i.test(v.lang)) || ar[0] || null;
  };
  const oCV = window.chooseVoice;
  window.chooseVoice = () => arSp() ? (arVoice() || oCV()) : oCV();
  const oSpeak = window.speak;
  window.speak = text => {
    if (!text || !arSp() || !hasAr(text) || !('speechSynthesis' in window)) return oSpeak(text);
    const u = new SpeechSynthesisUtterance(arDigits(text));
    u.rate = S.vp.rate * 0.98; u.pitch = S.vp.pitch; u.lang = 'ar-AE';
    const v = arVoice(); if (v) { u.voice = v; u.lang = v.lang; }
    speechSynthesis.speak(u);
  };

  /* ---------- static / templated UI text ---------- */
  const EX = {
    'Try the demo drive': 'جرّب القيادة التجريبية', 'Dubai Marina → Dubai Mall · simulated, with lane guidance': 'دبي مارينا ← دبي مول · محاكاة مع إرشاد المسارات',
    'Demo': 'تجربة', 'Start': 'ابدأ', 'End': 'إنهاء', 'Then': 'ثم', 'Now': 'الآن', 'DEMO': 'تجربة', 'km/h': 'كم/س', 'Clear': 'مسح',
    'Avoid Salik / tolls': 'تجنّب سالك / الرسوم', 'Prefer routes without toll gates': 'تفضيل الطرق بدون بوابات رسوم', 'No tolls': 'بدون رسوم',
    'Fastest': 'الأسرع', 'Easiest': 'الأسهل', 'Your driving': 'قيادتك', 'Settings': 'الإعدادات',
    'tricky junctions nailed': 'تقاطعات صعبة أتقنتها', 'minutes saved': 'دقائق وفّرتها', 'best streak': 'أفضل سلسلة',
    'Voice guidance': 'الإرشاد الصوتي', 'Spoken turn and lane instructions': 'تعليمات صوتية للمنعطفات والمسارات',
    'Clear reports, recents & stats': 'مسح البلاغات والسجل والإحصاءات', 'GPS lane detection (beta)': 'اكتشاف المسار عبر GPS (تجريبي)',
    'No tricky junctions on this route. Easy drive!': 'لا توجد تقاطعات صعبة على هذا الطريق. قيادة سهلة!',
    "Tap the lane you're in for exact directions": 'اضغط على مسارك لتعليمات دقيقة', 'Lane detected by GPS · tap to correct': 'تم تحديد المسار عبر GPS · اضغط للتصحيح',
    'Lane assumed from your last turn · tap to correct': 'المسار مقدّر من آخر منعطف · اضغط للتصحيح', 'Demo driver · tap a lane to take over': 'سائق تجريبي · اضغط على مسار للتحكم',
    'Lane set by you': 'المسار محدد من قبلك', "Lane details aren't mapped here": 'تفاصيل المسارات غير متوفرة هنا',
    'Get into the far-right lane': 'التزم بأقصى اليمين', 'Get into the far-left lane': 'التزم بأقصى اليسار',
    'Finding routes…': 'جارٍ البحث عن طرق…', 'Waiting for GPS…': 'بانتظار GPS…', 'North up': 'الشمال للأعلى', 'Heading up': 'اتجاه السير للأعلى',
    'Following you · drag the map to stop': 'نتابع موقعك · اسحب الخريطة للإيقاف', 'Voice on': 'الصوت مفعّل', 'Voice muted': 'الصوت مكتوم', 'Cleared': 'تم المسح',
    'Could not reroute. Check your connection': 'تعذّرت إعادة التوجيه. تحقق من الاتصال', 'Search failed. Check your connection': 'فشل البحث. تحقق من الاتصال',
    'No GPS yet, routing from the map centre': 'لا يوجد GPS بعد، التوجيه من مركز الخريطة', 'Location is off. Allow it to navigate (the demo works without it)': 'الموقع متوقف. فعّله للملاحة (التجربة تعمل بدونه)',
    'Home': 'المنزل', 'Set home': 'حدد المنزل', 'Work': 'العمل', 'Set work': 'حدد العمل', 'My car': 'سيارتي',
    'Petrol': 'وقود', 'EV charging': 'شحن كهربائي', 'Coffee': 'قهوة', 'Food': 'طعام', 'Parking': 'مواقف', 'Pharmacy': 'صيدلية', 'ATM': 'صراف آلي', 'Mosque': 'مسجد', 'Supermarket': 'سوبرماركت', 'Hospital': 'مستشفى', 'Car wash': 'غسيل سيارات',
    'Guesses your lane from GPS when the signal is very precise. Phone GPS is often off by 5 m, so tapping your lane is more reliable.': 'يخمّن مسارك من GPS عندما تكون الإشارة دقيقة جدًا. غالبًا ما يخطئ GPS الهاتف بـ 5 م، لذا الضغط على مسارك أدق.',
    'Mirror for windshield': 'عكس للزجاج الأمامي', 'Exit HUD': 'خروج من HUD'
  };
  const RX = [
    [/^🛣️ (\d+) tricky$/, '🛣️ $1 صعبة'], [/^(\d+) (Salik|toll)(?: · AED (\d+))?$/, (m, n, k, a) => `${n} ${k === 'Salik' ? 'سالك' : 'رسوم'}${a ? ` · ${a} درهم` : ''}`],
    [/^(.+) · arrive (.+)$/, '$1 · الوصول $2'], [/^Lane briefing · (\d+) tricky junctions? · tap to preview$/, 'ملخص المسارات · $1 تقاطعات صعبة · اضغط للمعاينة'],
    [/^ · at (.+?)( · )?$/, ' · عند $1$2'], [/^miss it \+(\d+) min$/, 'إن فاتك +$1 د'], [/^EXIT (.+)$/, 'مخرج $1'], [/^→ (.+)$/, '← $1'],
    [/^Miss it: \+(\d+) min$/, 'إن فاتك: +$1 د'], [/^Speed camera · limit $/, 'كاميرا سرعة · الحد '], [/^Salik gate · AED (\d+)$/, 'بوابة سالك · $1 درهم'],
    [/^Salik gate · free right now$/, 'بوابة سالك · مجانية الآن'], [/^Toll gate$/, 'بوابة رسوم'],
    [/^(.+) reported · (\d+) min ago$/, (m, n, a) => `${RT[n] || n} · قبل ${a} د`], [/^📍 Reached (.+)$/, '📍 وصلت إلى $1'],
    [/^🎯 (\d+) min saved$/, '🎯 وفّرت $1 د'], [/^🗣️ Voice & personality · (.+)$/, '🗣️ الصوت والشخصية · $1'], [/^🎯 Nailed it(.*)$/, (m, r) => '🎯 أحسنت' + r.replace(/ · saved you ~(\d+) min/, ' · وفّرت ~$1 د').replace(/ · (\d+) in a row/, ' · $1 على التوالي')],
    [/^(\d+) h (\d+) min$/, '$1 س $2 د'], [/^(\d+) min$/, '$1 د'], [/^(\d+(?:\.\d+)?) (m|km)$/, (m, v, u) => `${v} ${u === 'km' ? 'كم' : 'م'}`]
  ];
  const FRAG = [[/ · at /g, ' · عند ']];
  const tr1 = t => { if (EX[t]) return EX[t]; for (const [re, r] of RX) if (re.test(t)) return t.replace(re, r); return null; };
  const tr = s => {
    const t = s.trim(); if (!t) return s;
    let o = s; for (const [re, r] of FRAG) o = o.replace(re, r);
    if (hasAr(t) && !/[A-Za-z]{3}/.test(t)) return o;
    let r = tr1(t);
    if (r == null) { const m = t.match(/^([^\p{L}\p{N}]+?\s)(.+)$/u); if (m) { const r2 = tr1(m[2]); if (r2 != null) r = m[1] + r2; } }
    return r == null ? o : s.replace(t, r);
  };
  const ORIG = new WeakMap();
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'svg', 'text']);
  function trNode(n) {
    if (n.nodeType === 3) {
      if (n.parentElement?.closest('#strip,svg,textarea')) return;
      const v = n.nodeValue, nv = tr(v);
      if (nv !== v) { ORIG.set(n, v); n.nodeValue = nv; }
    } else if (n.nodeType === 1 && !SKIP.has(n.nodeName)) {
      if (n.id === 'q' || n.placeholder === 'Where to?') n.placeholder = 'إلى أين؟';
      for (const c of n.childNodes) trNode(c);
    }
  }
  const mo = new MutationObserver(recs => {
    if (!arUI()) return;
    for (const r of recs) {
      if (r.type === 'characterData') trNode(r.target);
      else r.addedNodes.forEach(trNode);
    }
  });
  mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  const oToast = window.toast;
  window.toast = t => oToast(arUI() ? tr(String(t)) : t);

  /* ---------- CSS / direction ---------- */
  const css = document.createElement('style');
  css.textContent = `html[dir=rtl] body{font-family:Inter,"SF Arabic","Geeza Pro","Noto Sans Arabic",Tahoma,sans-serif}
#strip,#laneRoad,.mini-l,#speedo,#gauge{direction:ltr}
html[dir=rtl] #laneAdvice{direction:ltr}html[dir=rtl] #laneAdvice span{direction:rtl}
html[dir=rtl] #q{text-align:right}html[dir=rtl] .vs,html[dir=rtl] .bi,html[dir=rtl] .rcard{text-align:right}
html[dir=rtl] #mDist small{margin-right:3px}
.langrow{display:block;padding:14px 2px;border-bottom:1px solid var(--line);font-weight:600}.langrow small{display:block;color:var(--mut);font-size:12px;font-weight:500;margin-top:3px}.langseg{margin-top:10px}.langseg button{font-family:inherit}`;
  document.head.appendChild(css);

  function rerender() {
    try { renderCats(); } catch { }
    try { if (S.nav) { renderBottom(); S._stripKey = null; if (S.pos) onPosition(S.pos, S.speed, S.heading, S.acc); } else if (S.route) { renderPreviewCards(); renderBrief(); } } catch { }
  }
  function apply(first) {
    const ar = arUI(), h = document.documentElement;
    h.dir = ar ? 'rtl' : 'ltr'; h.lang = ar ? 'ar' : 'en';
    const q = document.getElementById('q'); if (q) q.placeholder = ar ? 'إلى أين؟' : 'Where to?';
    if (ar) trNode(document.body);
    else { // restore any translated static text
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode());) if (ORIG.has(n)) { n.nodeValue = ORIG.get(n); ORIG.delete(n); }
    }
    if (!first) rerender();
    window.dispatchEvent(new CustomEvent('lp:lang', { detail: { lang: LANG } }));
  }
  window.lpLang = () => LANG;
  window.isArabic = arUI;
  window.setLang = l => { LANG = l === 'ar' ? 'ar' : 'en'; store.set('lang', LANG); apply(); };

  addEventListener('lp:settings', e => {
    const el = e.detail?.el || e.detail; if (!el?.appendChild) return;
    const row = document.createElement('div');
    row.className = 'set langrow';
    const sub = () => arUI() ? 'الواجهة والإرشاد الصوتي بالعربية' : 'App text and spoken guidance';
    row.innerHTML = `<span>Language / اللغة<small>${sub()}</small></span>
      <div class="seg langseg"><button data-l="en" class="${arUI() ? '' : 'on'}">English</button><button data-l="ar" class="${arUI() ? 'on' : ''}">العربية</button></div>`;
    const anchor = el.querySelector('.h2 + .set') || el.querySelector('.set');
    anchor ? anchor.before(row) : el.appendChild(row);
    row.querySelectorAll('button').forEach(b => b.onclick = () => {
      if (b.dataset.l === LANG) return;
      setLang(b.dataset.l);
      row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      row.querySelector('small').textContent = sub();
      if (arUI()) trNode(el);
      say(arUI() ? 'تم تفعيل اللغة العربية.' : 'English selected.', true);
    });
  });

  apply(true);
})();
