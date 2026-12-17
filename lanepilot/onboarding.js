/* LanePilot onboarding: first-launch tour + "What's new" card. Exposes window.showOnboarding(). */
(() => {
  const VER = '2.0';
  const ar = () => !!(window.isArabic && window.isArabic());
  const E = s => (typeof esc === 'function' ? esc(s) : String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'));
  const L = {
    en: {
      skip: 'Skip', next: 'Next', go: "Let's drive", demo: 'Try the demo drive first',
      t1: 'Never miss your exit again', b1: 'LanePilot tells you <b>exactly which lane</b> to be in — before every tricky junction, not when it’s too late.',
      t2: 'Know what a mistake costs', b2: 'See the price of a missed exit before it happens, and get a <b>lane briefing</b> before you even leave.',
      t3: 'Your co‑pilot, your way', b3: 'Pick a personality. Tap to hear it. You can even <b>record a loved one’s voice</b> for the alerts.',
      t4: 'Set up in 5 seconds', name: 'What should I call you?', ph: 'Your first name', voice: 'Voice guidance', voiceS: 'Spoken lane & camera alerts', priv: 'No account needed. Everything stays on your phone.',
      miss: 'Miss it', brief: 'Lane briefing', b1l: 'Exit 41 · keep right 2 lanes', b2l: 'Salik gate · AED 4', b3l: '2 speed cameras',
      more: 'More voice options', hi: n => n ? `Nice to meet you, ${n}. Let's go.` : "Let's go.",
      wn: "What's new in LanePilot 2.0", wnL: ['🗣️ Describe how your co‑pilot talks — in your own words', '🎙️ Record a loved one’s voice for alerts', '📷 Camera alerts even without a route', '⏱️ Trip history with minutes saved'], ok: 'Got it'
    },
    ar: {
      skip: 'تخطي', next: 'التالي', go: 'يلا نسوق', demo: 'جرّب رحلة تجريبية أولاً',
      t1: 'لا تفوّت مخرجك أبداً', b1: 'يخبرك LanePilot <b>بالمسار الصحيح بالضبط</b> قبل كل تقاطع صعب، وليس بعد فوات الأوان.',
      t2: 'اعرف كم يكلفك الخطأ', b2: 'شاهد ثمن تفويت المخرج قبل حدوثه، واحصل على <b>ملخص المسارات</b> قبل أن تنطلق.',
      t3: 'مساعدك على طريقتك', b3: 'اختر الشخصية واضغط لتسمعها. يمكنك أيضاً <b>تسجيل صوت شخص تحبه</b> للتنبيهات.',
      t4: 'جاهز في 5 ثوانٍ', name: 'بماذا أناديك؟', ph: 'اسمك الأول', voice: 'التوجيه الصوتي', voiceS: 'تنبيهات المسارات والكاميرات', priv: 'بدون حساب. كل بياناتك تبقى على هاتفك.',
      miss: 'إذا فاتك', brief: 'ملخص المسارات', b1l: 'مخرج 41 · انتقل مسارين يميناً', b2l: 'بوابة سالك · 4 درهم', b3l: 'كاميرتا سرعة',
      more: 'خيارات صوت أكثر', hi: n => n ? `Nice to meet you, ${n}. Let's go.` : "Let's go.",
      wn: 'الجديد في LanePilot 2.0', wnL: ['🗣️ صف طريقة كلام مساعدك بكلماتك', '🎙️ سجّل صوت شخص تحبه للتنبيهات', '📷 تنبيهات الكاميرات بدون مسار', '⏱️ سجل الرحلات والدقائق الموفّرة'], ok: 'تمام'
    }
  };
  const tr = () => L[ar() ? 'ar' : 'en'];

  const css = `
#onb{position:fixed;inset:0;z-index:95;display:flex;flex-direction:column;color:#f3f6fb;font-family:Inter,system-ui,-apple-system,sans-serif;
 background:radial-gradient(120% 60% at 50% 0%,rgba(59,130,246,.22),transparent 60%),radial-gradient(90% 50% at 100% 100%,rgba(34,197,94,.10),transparent 60%),#05080f;
 padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);animation:onbIn .35s ease-out;overflow:hidden}
#onb.out{animation:onbOut .3s ease-in forwards}
@keyframes onbIn{from{opacity:0}}@keyframes onbOut{to{opacity:0;transform:scale(1.03)}}
#onb .top{display:flex;align-items:center;justify-content:space-between;padding:10px 14px 0 20px;flex:none}
#onb .brand{display:flex;gap:9px;align-items:center;font-weight:800;font-size:16px;letter-spacing:-.3px}
#onb .brand i{width:28px;height:28px;border-radius:9px;background:linear-gradient(135deg,#3b82f6,#22c55e);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(59,130,246,.45)}
#onb button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}
#onb button:focus-visible,#onb input:focus-visible,#onb a:focus-visible,#wnew button:focus-visible{outline:3px solid #60a5fa;outline-offset:2px}
#onb .skip{min-height:44px;min-width:64px;padding:0 14px;border-radius:22px;color:#93a0b8;font-weight:600;font-size:15px}
#onb .trk{flex:1;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;min-height:0}
#onb .trk::-webkit-scrollbar{display:none}
#onb .sl{flex:0 0 100%;width:100%;scroll-snap-align:center;scroll-snap-stop:always;overflow-y:auto;padding:6px 24px 10px;display:flex;flex-direction:column}
#onb .art{flex:none;height:min(40vh,330px);display:flex;align-items:center;justify-content:center;margin:4px 0 14px}
#onb .art svg{height:100%;width:auto;max-width:100%;overflow:visible}
#onb h1{font-size:clamp(27px,8vw,34px);line-height:1.08;font-weight:850;letter-spacing:-.9px;margin:0 0 10px}
#onb h1 em{font-style:normal;background:linear-gradient(90deg,#60a5fa,#22c55e);-webkit-background-clip:text;background-clip:text;color:transparent}
#onb p{font-size:16px;line-height:1.45;color:#a7b2c7;margin:0;font-weight:500}#onb p b{color:#f3f6fb;font-weight:700}
#onb .bot{flex:none;padding:8px 24px 16px;display:flex;flex-direction:column;gap:10px;align-items:stretch}
#onb .dots{display:flex;gap:7px;justify-content:center;height:8px;margin-bottom:4px}
#onb .dots span{width:8px;height:8px;border-radius:4px;background:rgba(255,255,255,.18);transition:width .3s,background .3s}
#onb .dots span.on{width:24px;background:#3b82f6}
#onb .cta{min-height:56px;border-radius:18px;background:linear-gradient(135deg,#3b82f6,#2563eb);font-weight:800;font-size:17px;letter-spacing:-.2px;box-shadow:0 10px 30px rgba(37,99,235,.45),inset 0 1px 0 rgba(255,255,255,.2);transition:transform .15s,background .3s}
#onb .cta:active{transform:scale(.97)}
#onb .cta.go{background:linear-gradient(135deg,#22c55e,#16a34a);box-shadow:0 10px 30px rgba(34,197,94,.4),inset 0 1px 0 rgba(255,255,255,.25)}
#onb .demo{min-height:44px;color:#93c5fd;font-weight:650;font-size:15px}
#onb .demo[hidden]{display:none}
#onb .chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
#onb .chip{min-height:44px;padding:0 14px;border-radius:22px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);font-weight:650;font-size:14.5px;display:flex;gap:7px;align-items:center;transition:all .2s}
#onb .chip[aria-pressed=true]{background:rgba(59,130,246,.18);border-color:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.18)}
#onb .chip small{color:#93a0b8;font-weight:500;font-size:12px}
#onb .moreV{margin-top:10px;min-height:44px;color:#93c5fd;font-weight:600;font-size:14px;align-self:flex-start}
#onb .card{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:22px;padding:4px 16px;margin-top:18px}
#onb .fld{display:block;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.06)}
#onb .fld span{display:block;font-size:13px;color:#93a0b8;font-weight:600;margin-bottom:6px}
#onb input[type=text]{width:100%;min-height:48px;border-radius:14px;border:1px solid rgba(255,255,255,.1);background:rgba(0,0,0,.35);color:#fff;font:600 17px Inter,system-ui,sans-serif;padding:0 14px;-webkit-user-select:text;user-select:text}
#onb input[type=text]:focus{border-color:#3b82f6;outline:none;box-shadow:0 0 0 3px rgba(59,130,246,.25)}
#onb .tg{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:64px;width:100%;text-align:start}
#onb .tg b{display:block;font-size:16px}#onb .tg small{color:#93a0b8;font-size:13px}
#onb .sw{flex:none;width:51px;height:31px;border-radius:16px;background:rgba(255,255,255,.16);position:relative;transition:background .25s}
#onb .sw::after{content:'';position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.3);transition:transform .25s}
#onb .tg[aria-checked=true] .sw{background:#22c55e}#onb .tg[aria-checked=true] .sw::after{transform:translateX(20px)}
#onb .art4{height:min(20vh,170px)}
#onb .sl>:first-child{margin-top:auto}#onb .sl>:last-child{margin-bottom:auto}
#onb .priv{font-size:13px;color:#93a0b8;margin-top:12px;display:flex;gap:6px;align-items:center}
@keyframes onbCar{0%,12%{transform:translate(0,0)}55%,100%{transform:translate(120px,-78px)}}
@keyframes onbFade{0%,40%{opacity:0}60%,100%{opacity:1}}
@keyframes onbPulse{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes onbBar{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
@keyframes onbFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes onbDash{to{stroke-dashoffset:-28}}
#onb .car{animation:onbCar 3.2s cubic-bezier(.6,0,.3,1) infinite alternate}
#onb .tick{animation:onbFade 3.2s infinite alternate}
#onb .glow{animation:onbPulse 2.4s ease-in-out infinite}
#onb .bar{transform-box:fill-box;transform-origin:center;animation:onbBar 1.1s ease-in-out infinite}
#onb .float{animation:onbFloat 3s ease-in-out infinite}
#onb .flow{animation:onbDash 1s linear infinite}
#wnew{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top) + 78px);z-index:45;max-width:420px;margin:0 auto;border-radius:24px;padding:16px 16px 12px;
 background:rgba(14,19,30,.92);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.08);box-shadow:0 20px 50px rgba(0,0,0,.6);color:#f3f6fb;font-family:Inter,system-ui,sans-serif;animation:wnIn .45s cubic-bezier(.2,1.3,.4,1)}
@keyframes wnIn{from{opacity:0;transform:translateY(-24px) scale(.96)}}
#wnew h3{margin:0 40px 8px 0;font-size:18px;font-weight:800;letter-spacing:-.4px}
#wnew h3 span{font-size:11px;font-weight:800;background:#3b82f6;border-radius:8px;padding:3px 7px;margin-inline-end:8px;vertical-align:2px;letter-spacing:.04em}
#wnew ul{list-style:none;margin:0;padding:0}#wnew li{padding:6px 0;font-size:14.5px;color:#c9d2e3;font-weight:500}
#wnew .x{position:absolute;top:8px;right:8px;width:44px;height:44px;border-radius:22px;color:#93a0b8;font-size:22px;background:none;border:0}
#wnew .ok{margin-top:8px;width:100%;min-height:46px;border-radius:15px;background:#3b82f6;color:#fff;font:800 15.5px Inter,system-ui,sans-serif;border:0}
[dir=rtl] #wnew .x{right:auto;left:8px}[dir=rtl] #wnew h3{margin:0 0 8px 40px}
@media (prefers-reduced-motion:reduce){#onb *,#onb,#wnew{animation:none!important;transition:none!important}#onb .car{transform:translate(120px,-78px)}#onb .tick{opacity:1}}
@media (max-height:700px){#onb .art{height:min(30vh,210px);margin:0 0 10px}#onb .art4{height:96px}#onb p{font-size:15px}#onb .card{margin-top:12px}#onb .chips{margin-top:12px}}`;

  // ---------- illustrations ----------
  const road = `<svg viewBox="0 0 300 300" aria-hidden="true"><defs>
   <linearGradient id="ogG" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#22c55e" stop-opacity="0"/><stop offset=".55" stop-color="#22c55e" stop-opacity=".35"/><stop offset="1" stop-color="#22c55e" stop-opacity=".6"/></linearGradient>
   <linearGradient id="ogR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2335"/><stop offset="1" stop-color="#111827"/></linearGradient>
   <filter id="ogF" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>
   <rect x="30" y="0" width="240" height="300" rx="18" fill="url(#ogR)"/>
   <rect x="30" y="0" width="240" height="300" rx="18" fill="none" stroke="rgba(255,255,255,.08)"/>
   <rect class="glow" x="152" y="8" width="114" height="200" rx="12" fill="url(#ogG)"/>
   ${[90, 150, 210].map(x => `<line x1="${x}" y1="0" x2="${x}" y2="300" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-dasharray="16 14"/>`).join('')}
   ${[180, 240].map(x => `<path d="M${x} 70 l-11 14 h7 v22 h8 v-22 h7z" fill="#22c55e"/>`).join('')}
   ${[60, 120].map(x => `<path d="M${x} 70 l-9 12 h6 v18 h6 v-18 h6z" fill="rgba(255,255,255,.22)"/>`).join('')}
   <path class="flow" d="M60 240 C60 200 180 210 180 158" fill="none" stroke="#60a5fa" stroke-width="3" stroke-dasharray="8 6" stroke-linecap="round" opacity=".8"/>
   <g class="car"><ellipse cx="60" cy="246" rx="22" ry="30" fill="#3b82f6" opacity=".55" filter="url(#ogF)"/>
    <rect x="46" y="222" width="28" height="46" rx="9" fill="#3b82f6"/><rect x="50" y="232" width="20" height="10" rx="3" fill="#bfdbfe" opacity=".9"/><rect x="50" y="252" width="20" height="8" rx="3" fill="#1e3a8a"/></g>
   <g class="tick"><rect x="76" y="14" width="150" height="40" rx="20" fill="#05080f" stroke="#22c55e" stroke-width="2"/>
    <circle cx="98" cy="34" r="11" fill="#22c55e"/><path d="M92 34l4 4 8-8" stroke="#05080f" stroke-width="3" fill="none" stroke-linecap="round"/>
    <text x="116" y="39" fill="#fff" font-size="14" font-weight="800" font-family="Inter,sans-serif">Perfect lane</text></g></svg>`;
  const ramp = t => `<svg viewBox="0 0 300 300" aria-hidden="true">
   <path d="M150 300 L150 160 C150 110 200 80 280 50" fill="none" stroke="#1b2335" stroke-width="62" stroke-linecap="round"/>
   <path d="M110 300 L110 0" stroke="#1b2335" stroke-width="120"/>
   <path d="M110 300 L110 0" stroke="rgba(255,255,255,.3)" stroke-width="2.5" stroke-dasharray="14 12"/>
   <path class="flow" d="M150 290 L150 160 C150 110 200 80 280 50" fill="none" stroke="#22c55e" stroke-width="6" stroke-linecap="round" stroke-dasharray="14 14"/>
   <path d="M110 150 L110 20" fill="none" stroke="#ef4444" stroke-width="5" stroke-linecap="round" stroke-dasharray="3 10" opacity=".75"/>
   <g class="float"><rect x="18" y="88" width="190" height="62" rx="31" fill="#2a1306" stroke="#f59e0b" stroke-width="2"/>
    <circle cx="50" cy="119" r="17" fill="#f59e0b"/><path d="M50 109v11l7 5" stroke="#2a1306" stroke-width="3.2" fill="none" stroke-linecap="round"/>
    <text x="76" y="113" fill="#fbbf24" font-size="13" font-weight="700" font-family="Inter,sans-serif">${E(t.miss)}</text>
    <text x="76" y="137" fill="#fff" font-size="22" font-weight="900" font-family="Inter,sans-serif" letter-spacing="-.5">+13 min</text></g>
   <g transform="translate(120 190)"><rect width="172" height="100" rx="18" fill="rgba(14,19,30,.95)" stroke="rgba(255,255,255,.1)"/>
    <text x="14" y="24" fill="#93a0b8" font-size="10.5" font-weight="800" letter-spacing="1" font-family="Inter,sans-serif">${E(t.brief.toUpperCase())}</text>
    ${[[t.b1l, '#22c55e'], [t.b2l, '#3b82f6'], [t.b3l, '#f59e0b']].map(([s, c], i) => `<circle cx="20" cy="${44 + i * 22}" r="4" fill="${c}"/><text x="32" y="${48 + i * 22}" fill="#e5e9f2" font-size="11.5" font-weight="600" font-family="Inter,sans-serif">${E(s)}</text>`).join('')}</g></svg>`;
  const mic = `<svg viewBox="0 0 300 260" aria-hidden="true"><defs><radialGradient id="ogM"><stop offset="0" stop-color="#3b82f6" stop-opacity=".5"/><stop offset="1" stop-color="#3b82f6" stop-opacity="0"/></radialGradient>
   <linearGradient id="ogM2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#60a5fa"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs>
   <circle class="glow" cx="150" cy="130" r="120" fill="url(#ogM)"/>
   ${[...Array(14)].map((_, i) => { const x = i < 7 ? 22 + i * 13 : 196 + (i - 7) * 13, h = [24, 46, 70, 38, 88, 56, 30][i % 7]; return `<rect class="bar" style="animation-delay:${(i * .09).toFixed(2)}s" x="${x}" y="${130 - h / 2}" width="7" height="${h}" rx="3.5" fill="${i % 3 ? '#60a5fa' : '#22c55e'}" opacity=".9"/>`; }).join('')}
   <circle cx="150" cy="130" r="58" fill="url(#ogM2)"/><circle cx="150" cy="130" r="58" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2"/>
   <rect x="135" y="94" width="30" height="50" rx="15" fill="#fff"/><path d="M124 128a26 26 0 0 0 52 0M150 154v12" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
  const wheel = `<svg viewBox="0 0 160 160" aria-hidden="true"><defs><linearGradient id="ogW" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b82f6"/><stop offset="1" stop-color="#22c55e"/></linearGradient></defs>
   <circle class="glow" cx="80" cy="80" r="76" fill="#22c55e" fill-opacity=".18"/><circle cx="80" cy="80" r="56" fill="url(#ogW)"/>
   <circle cx="80" cy="80" r="34" fill="none" stroke="#fff" stroke-width="8"/><circle cx="80" cy="80" r="9" fill="#fff"/>
   <path d="M46 80h25M89 80h25M80 89v25" stroke="#fff" stroke-width="8" stroke-linecap="round"/></svg>`;

  function finish(demo) {
    const o = document.getElementById('onb'); if (!o) return;
    const n = o.querySelector('#onbName').value.trim().slice(0, 24);
    S.vp.name = n; saveVP(); store.set('onboarded', true); store.set('seenVersion', VER);
    o.classList.add('out'); setTimeout(() => o.remove(), 300);
    if (demo) { const d = document.getElementById('demoCard'); d && d.click(); }
    else if (S.voice) try { say(tr().hi(n)); } catch (e) { }
  }

  function show() {
    if (document.getElementById('onb')) return;
    const t = tr(), r = ar();
    const o = document.createElement('div');
    o.id = 'onb'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Welcome to LanePilot');
    if (r) o.dir = 'rtl';
    const chips = Object.entries(STY).map(([k, s]) => `<button class="chip" data-k="${k}" aria-pressed="${S.vp.style === k}">${s.e} ${E(s.n)}</button>`).join('');
    o.innerHTML = `<div class="top"><div class="brand"><i><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M7 21V3M17 21V3M12 5v3M12 11v3M12 17v3"/></svg></i>LanePilot</div><button class="skip">${t.skip}</button></div>
    <div class="trk" tabindex="-1">
     <section class="sl" aria-label="1 / 4"><div class="art">${road}</div><h1>${t.t1.replace(/(exit)/, '<em>$1</em>')}</h1><p>${t.b1}</p></section>
     <section class="sl" aria-label="2 / 4"><div class="art">${ramp(t)}</div><h1>${t.t2}</h1><p>${t.b2}</p></section>
     <section class="sl" aria-label="3 / 4"><div class="art">${mic}</div><h1>${t.t3}</h1><p>${t.b3}</p><div class="chips" role="group">${chips}</div><button class="moreV">${t.more} →</button></section>
     <section class="sl" aria-label="4 / 4"><div class="art art4">${wheel}</div><h1>${t.t4}</h1>
      <div class="card"><label class="fld"><span>${t.name}</span><input type="text" id="onbName" maxlength="24" autocomplete="given-name" autocapitalize="words" enterkeyhint="done" placeholder="${t.ph}" value="${E(S.vp.name || '')}"></label>
       <button class="tg" role="switch" aria-checked="${!!S.voice}"><span><b>${t.voice}</b><small>${t.voiceS}</small></span><i class="sw"></i></button></div><div class="priv"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2.5"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>${t.priv}</div></section>
    </div>
    <div class="bot"><div class="dots">${'<span></span>'.repeat(4)}</div><button class="cta">${t.next}</button><button class="demo" hidden>${t.demo}</button></div>`;
    document.body.appendChild(o);
    const trk = o.querySelector('.trk'), dots = [...o.querySelectorAll('.dots span')], cta = o.querySelector('.cta'), demo = o.querySelector('.demo');
    const idx = () => Math.round(Math.abs(trk.scrollLeft) / trk.clientWidth);
    const go = i => trk.scrollTo({ left: (r ? -1 : 1) * i * trk.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    let cur = -1;
    const upd = () => {
      const i = idx(); if (i === cur) return; cur = i;
      dots.forEach((d, j) => d.classList.toggle('on', j === i));
      const last = i === 3; cta.textContent = last ? t.go : t.next; cta.classList.toggle('go', last); demo.hidden = !last;
    };
    trk.addEventListener('scroll', () => requestAnimationFrame(upd), { passive: true }); upd();
    cta.onclick = () => idx() >= 3 ? finish() : go(idx() + 1);
    demo.onclick = () => finish(true);
    o.querySelector('.skip').onclick = () => finish();
    o.querySelectorAll('.chip').forEach(c => c.onclick = () => {
      S.vp.style = c.dataset.k; saveVP();
      o.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === c));
      try { speechSynthesis.cancel(); } catch (e) { }
      const s = STY[c.dataset.k]; try { say([s.start(), s.move(2, 'right'), s.ok()].filter(Boolean).join(' '), true); } catch (e) { }
    });
    o.querySelector('.moreV').onclick = () => { finish(); setTimeout(() => voiceSheet(), 320); };
    const tg = o.querySelector('.tg');
    tg.onclick = () => { S.voice = !S.voice; store.set('voice', S.voice); tg.setAttribute('aria-checked', S.voice); try { updMute(); } catch (e) { } };
    const nameEl = o.querySelector('#onbName');
    nameEl.addEventListener('keydown', e => { if (e.key === 'Enter') nameEl.blur(); });
    nameEl.addEventListener('input', () => { S.vp.name = nameEl.value.trim().slice(0, 24); saveVP(); });
    addEventListener('resize', () => { if (cur >= 0 && document.body.contains(o)) trk.scrollLeft = (r ? -1 : 1) * cur * trk.clientWidth; });
    setTimeout(() => cta.focus({ preventScroll: true }), 50);
  }

  function whatsNew() {
    if (document.getElementById('wnew')) return;
    const t = tr(), w = document.createElement('div');
    w.id = 'wnew'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', t.wn); if (ar()) w.dir = 'rtl';
    w.innerHTML = `<h3><span>NEW</span>${t.wn}</h3><ul>${t.wnL.map(x => `<li>${x}</li>`).join('')}</ul><button class="x" aria-label="Close">×</button><button class="ok">${t.ok}</button>`;
    const close = () => { store.set('seenVersion', VER); w.remove(); };
    w.querySelector('.x').onclick = close; w.querySelector('.ok').onclick = close;
    document.body.appendChild(w);
  }

  function init() {
    const st = document.createElement('style'); st.id = 'onbCss'; st.textContent = css; document.head.appendChild(st);
    if (!store.get('onboarded', false)) show();
    else if (store.get('seenVersion', '') !== VER) setTimeout(whatsNew, 1200);
  }
  window.showOnboarding = show;
  window.showWhatsNew = whatsNew;
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', init); else init();
})();
