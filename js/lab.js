/*
 * lab.js — chapters 6 to 9: results, sensitivity bets, the sandbox and the ending.
 * Published numbers come from data.js; the sandbox runs simulation.js live.
 */
(function () {
  'use strict';
  const C = window.CONTENT, D = window.METRO_DATA, Sim = window.MetroSim, App = window.App, { fa, t, el, $, $$, tag, more, btn, count } = window.UI;
  const { dock, on, sum } = App.kit, SC = D.scenarios, smooth = () => (UI.reduced() ? 'auto' : 'smooth');
  const COL = { off: '#6E7590', queue: '#12A57E', forecast: '#1F6F9E' };
  const NAMES = C.ch6.names, short = { off: 'بدون تابلو', queue: 'تابلوی ساده', forecast: 'تابلوی باخبر' };
  const seg = (name, list, cur) => `<div class="seg" role="group" aria-label="${name}">${list.map(([id, x]) => `<button type="button" data-act="${name}" data-id="${id}" aria-pressed="${String(id) === String(cur)}">${x}</button>`).join('')}</div>`;
  const press = (root, act, id) => $$(`[data-act="${act}"]`, root).forEach(b => b.setAttribute('aria-pressed', b.dataset.id === String(id)));

  /* ================================================================ 6 — results */
  App.chapters[6] = { mount(root) {
    const c = C.ch6, R = SC.ref_180_uniform, L = SC.q33, ty = Sim.TYPES, n = (p, k) => Math.round(R[p]['miss_' + k]);
    // One figure per missed boarding, typed in the simulated proportions, shuffled once.
    const people = ty.flatMap(k => Array.from({ length: n('off', k) }, (_, i) => ({ k, i }))).map((q, i) => Object.assign(q, { r: Math.sin(i * 53.3 + 2) })).sort((a, b) => a.r - b.r);
    const walkMin = R.queue.walk_total_sec / 60, waitMin = R.off.passenger_minutes - R.queue.passenger_minutes;
    root.innerHTML = `<header class="ch-head"><h1>${c.h}</h1><p class="lead">${c.p}</p></header>
      <section class="card6"><div class="card6-side"><p class="hero-n"><b>${fa(Math.round(R.off.miss_events))}</b><span>${c.unit}</span></p><p class="hero-d" aria-live="polite">${c.none}</p>
        <div class="lever" role="group" aria-label="${c.h}">${Sim.POLICIES.map(p => `<button type="button" data-act="p" data-id="${p}" aria-pressed="${p === 'off'}"><i style="background:${COL[p]}"></i><span>${NAMES[p]}</span><b>${fa(Math.round(R[p].miss_events))}</b><u style="--w:${R[p].miss_events / R.off.miss_events};background:${COL[p]}"></u></button>`).join('')}</div>
        <div class="bar">${tag('sim')}<button type="button" class="quietbtn" data-act="cap" aria-pressed="false">${c.cap}</button></div></div>
        <div class="mob" role="img" aria-label="${fa(Math.round(R.off.miss_events))} ${c.unit}">${people.map(q => `<span>${Art.figure(q.k)}</span>`).join('')}</div></section><p class="note cap-t" aria-live="polite"></p>
      <section class="verdict"><h2>${c.verdict}</h2><p class="lead">${c.verdictP}</p></section>
      <section class="trade"><h2>${c.tradeH}</h2><p class="lead">${t(c.tradeP, { m: fa(R.queue.moves, 0), s: fa(R.queue.walk_total_sec / R.queue.moves, 0), w: fa(waitMin, 0) })}</p>
        <div class="cells-row"><div><p><b>${fa(walkMin, 1)}</b> ${c.walk}</p><div class="mins mins-walk">${Array.from({ length: 5 }, (_, i) => `<i style="--f:${Math.max(0, Math.min(1, walkMin - i))}"></i>`).join('')}</div></div><div><p><b>${fa(waitMin, 0)}</b> ${c.wait}</p><div class="mins mins-wait">${'<i></i>'.repeat(Math.round(waitMin))}</div></div></div><p class="note">${c.tradeN}</p></section>
      ${more(c.srcH, `<ul><li>یک ساعتِ اوج: ${fa(Sim.TRAINS)} قطار، هر ${fa(Sim.HEADWAY)} دقیقه یکی. هر عدد، میانگینِ ${fa(R.reps)} ساعتِ شبیه‌سازی‌شده‌ست، نه یک قطار.</li>
        <li>هر قطار: ${fa(Sim.DEFAULTS.n)} مسافرِ تازه و به‌طور میانگین ${fa(Sim.DEFAULTS.capacity)} جای خالی. سهمِ سه تیپ برابر.</li><li>۴۰٪ می‌تونن از بخش ویژه استفاده کنن، ۸۰٪ از یک سمت میان، ۱۵٪ دیر می‌رسن، ۳۵٪ پیام رو می‌بینن و درست می‌فهمن. پیکان حداکثر ۲۵ ثانیه راه پیشنهاد می‌ده. همهٔ این‌ها ${tag('assume')}</li>
        <li>جا موندن: هر بار که کسی سوار قطاری که منتظرش بوده نشه. اگه دو بار جا بمونه، دو بار حساب می‌شه. توی حالت پایه تقریباً همه فقط یک بار جا موندن (${fa(R.off.first_misses, 1)} نفرِ متمایز).</li>
        <li>بازهٔ ۹۵٪ برای کاهش: ساده ${fa(R.dq.low, 1)} تا ${fa(R.dq.high, 1)}، باخبر ${fa(R.df.low, 1)} تا ${fa(R.df.high, 1)}. فقط خطای شبیه‌سازی رو نشون می‌ده، نه درستیِ فرض‌ها رو.</li>
        <li>تابلوی باخبر نسبت به ساده فقط ${fa(R.dqf.gain, 1)} مورد بهتر بود و از آستانهٔ ۵ مورد رد نشد: در این حالت، «خنثی».</li><li>با ${fa(L.reps)} ساعت و مسافرهای جدید هم تکرارش کردیم: کاهشِ ${fa(L.dq.gain, 1)} و ${fa(L.df.gain, 1)} مورد.</li></ul>
        <div class="tbl"><table><tr><th>جا موندن در ساعت</th>${Sim.POLICIES.map(p => `<th>${short[p]}</th>`).join('')}</tr>${ty.map(k => `<tr><td>${C.types[k].name}</td>${Sim.POLICIES.map(p => `<td>${fa(R[p]['miss_' + k], 1)}</td>`).join('')}</tr>`).join('')}<tr><td>انتظارِ اضافه (نفر‌دقیقه)</td>${Sim.POLICIES.map(p => `<td>${fa(R[p].passenger_minutes, 0)}</td>`).join('')}</tr><tr><td>جابه‌جا شده‌ها (نفر)</td>${Sim.POLICIES.map(p => `<td>${fa(R[p].moves, 1)}</td>`).join('')}</tr></table></div>
        <p>منبع: comparisons.csv و summary.csv، سناریوی <span class="ltr">ref_180_uniform</span></p>`)}`;
    const mob = $$('.mob span', root); let cur = 'off', cap = false, shown = R.off.miss_events;
    function draw() {
      let grey = cap ? Math.round(R[cur].minimum) : 0; mob.forEach((m, i) => { const q = people[i], here = q.i < n(cur, q.k); m.className = here ? (grey-- > 0 ? 'fixed' : cap ? 'mine' : '') : 'gone'; });
      press(root, 'p', cur); count($('.hero-n b', root), shown, R[cur].miss_events, 0, 600); shown = R[cur].miss_events; const g = cur === 'queue' ? R.dq : R.df;
      $('.hero-d', root).textContent = cur === 'off' ? c.none : t(c.less, { n: fa(g.gain, 0), p: fa(g.pct, 1) });
      $('.cap-t', root).textContent = cap ? t(c.capText, { m: fa(R[cur].minimum, 0), t: fa(R[cur].miss_events, 0) }) : ''; const b = $('[data-act=cap]', root); b.textContent = cap ? c.capBack : c.cap; b.setAttribute('aria-pressed', cap);
      $('.mob', root).setAttribute('aria-label', `${fa(R[cur].miss_events, 0)} ${c.unit}`);
    }
    on(root, 'p', b => { cur = b.dataset.id; draw(); if (cur !== 'off') App.done(6); }); on(root, 'cap', () => { cap = !cap; draw(); });
    return () => {};
  } };

  /* ================================================================ 7 — five bets */
  App.chapters[7] = { mount(root) {
    const c = C.ch7, S = App.state; S.bets = S.bets || {}; let cur = 'A';
    const st = { A: 2, Bi: 2, Bq: 70, C: [70, 50], D: [240, 140, 'uniform'], Ev: 'limit', E: { limit: 2, late: 3, eligibility: 0, entry: 2 } };
    root.innerHTML = `<header class="ch-head"><h1>${c.h}</h1><p class="lead">${c.p}</p></header><div class="bets"><div class="tabs" role="group" aria-label="${c.h}">${Object.keys(c.exp).map(k => `<button type="button" data-act="tab" data-id="${k}" aria-pressed="false">${Art.icon(c.exp[k].icon)}<span>${c.exp[k].tab}</span><i class="res"></i></button>`).join('')}</div><p class="led score" aria-live="polite"></p><div class="exp"></div></div><section class="worlds"></section>`;
    const box = $('.exp', root);
    const pts = (ids, f) => ids.map(i => { const g = f(SC[i]); return typeof g === 'number' ? { gain: g, low: g, high: g } : g; });
    const gains = ids => [{ name: short.queue, color: COL.queue, points: pts(ids, s => s.dq) }, { name: short.forecast, color: COL.forecast, points: pts(ids, s => s.df) }];
    const four = a => `<dl class="four">${a.map((x, i) => `<div><dt>${c.four[i]}</dt><dd>${x}</dd></div>`).join('')}</dl>`;
    const table = (ids, labels) => more('جدولِ عددها', `<div class="tbl"><table><tr><th></th><th>${short.off}</th><th>کاهشِ ساده</th><th>بازهٔ ۹۵٪</th><th>کاهشِ باخبر</th><th>بازهٔ ۹۵٪</th></tr>${ids.map((i, k) => { const s = SC[i]; return `<tr><td>${labels[k]}</td><td>${fa(s.off.miss_events, 1)}</td><td>${fa(s.dq.gain, 1)}</td><td>${fa(s.dq.low, 1)} تا ${fa(s.dq.high, 1)}</td><td>${fa(s.df.gain, 1)}</td><td>${fa(s.df.low, 1)} تا ${fa(s.df.high, 1)}</td></tr>`; }).join('')}</table></div><p>مورد در ساعت، میانگینِ ${fa(SC[ids[0]].reps)} ساعتِ جفت‌شده برای هر سطر.</p>`);
    const leg = keys => UI.legend(keys.map(k => ({ name: short[k], color: COL[k] })));
    const xs = (kind) => `<div class="exp-top">${tag(kind)}${tag('sim')}</div>`;
    const outcome = s => `بدون تابلو ${fa(s.off.miss_events, 0)} مورد جا موندن در ساعت. تابلوی ساده <b>${fa(s.dq.gain, 1)}</b> و باخبر <b>${fa(s.df.gain, 1)}</b> مورد کم کرد.`;

    const V = {
      A() {
        const ids = ['q33', 'q50', 'q70', 'q80', 'q90'], q = [33, 50, 70, 80, 90], s = SC[ids[st.A]], Q = q[st.A], b0 = SC.q33;
        const mix = Array.from({ length: 30 }, (_, i) => (i < Math.round(Q * .3) ? 'quiet' : (i % 2 ? 'near' : 'exit')));
        box.lastElementChild.innerHTML = `${xs('hypo')}<div class="mix" aria-hidden="true">${mix.map(k => Art.figure(k)).join('')}</div>${UI.range({ key: 'A', label: 'سهمِ خلوت‌خواه‌ها', min: 0, max: 4, step: 1, value: st.A })}<div class="chart"></div>${leg(['queue', 'forecast'])}
          ${four([`${fa(Q)}٪ خلوت‌خواه؛ بقیه نصف‌نصف.`, `${fa(s.queue.moves, 0)} نفر در ساعت دنبال پیکان رفتن${st.A ? `؛ توی حالت یک‌سوم، ${fa(b0.queue.moves, 0)} نفر` : ''}.`, outcome(s),
          Q <= 50 ? 'هرچی آدم‌های بیشتری دنبال خلوتی باشن، پیکان گوشِ شنواتری پیدا می‌کنه.' : Q === 70 ? 'پیکان خیلی به درد می‌خوره. ولی این یه فرضه؛ نمی‌دونیم توی تهران چند درصد این‌طورن.' : 'کاهش بیشتر شد، ولی خودِ سکو هم بدتر شد: این همه آدمِ خلوت‌خواه، با هم به یه جا فرار می‌کنن.'])}
          <p class="note">تنهایی همه‌چیز رو تعیین نمی‌کنه: وقتی بقیهٔ شرایط هم با هم عوض شدن (۱۹۲ ترکیبِ پایین)، رفتن از یک‌سوم به ۷۰٪ میانگینِ اثرِ تابلوی ساده رو فقط ${fa(avg('quiet', 70) - avg('quiet', 33), 1)} مورد بالا برد.</p>${table(ids, q.map(x => fa(x) + '٪'))}`;
        const pick = i => { st.A = i; V.A(); }; UI.levelChart($('.chart', box), { levels: q.map(x => ({ label: fa(x) + '٪' })), series: gains(ids), active: st.A, max: 50, step: 10, xLabel: 'سهم خلوت‌خواه‌ها', threshold: 5, thresholdLabel: 'آستانهٔ به‌دردبخور', aria: 'کاهش جا موندن بر حسب سهم خلوت‌خواه‌ها', onPick: pick });
        bind('A', q.map(x => fa(x) + '٪'), pick);
      },
      B() {
        const m = ['0.5', '0.75', '1', '1.25', '1.5'], lab = ['نصف', '۰٫۷۵', 'پایه', '۱٫۲۵', '۱٫۵ برابر'], ids = m.map(x => `c${x}_q${st.Bq}`), s = SC[ids[st.Bi]], g = ids.map(i => SC[i].dq.gain);
        box.lastElementChild.innerHTML = `${xs('assume')}${seg('Bq', [[33, 'یک‌سوم خلوت‌خواه'], [70, '۷۰٪ خلوت‌خواه']], st.Bq)}${UI.range({ key: 'B', label: 'شدتِ بیزاری از شلوغی', min: 0, max: 4, step: 1, value: st.Bi })}<div class="chart"></div>${leg(['off', 'queue', 'forecast'])}
          ${four([`وزنِ شلوغی برای خلوت‌خواه‌ها: ${st.Bi === 2 ? 'همون حالت پایه' : lab[st.Bi] + (st.Bi === 1 || st.Bi === 3 ? ' برابر' : st.Bi === 0 ? 'ِ پایه' : '')}.`, `${fa(s.queue.moves, 0)} نفر با پیکان جابه‌جا شدن و روی هم ${fa(s.queue.walk_total_sec / 60, 1)} دقیقه راه رفتن.`, outcome(s),
          st.Bq === 33 ? `با یک‌سوم خلوت‌خواه، شدتِ ترجیح تقریباً بی‌اثره: کاهشِ تابلوی ساده بین ${fa(Math.min(...g), 1)} و ${fa(Math.max(...g), 1)} موند.` : st.Bi === 4 ? 'از یه جایی به بعد همه با هم به یه جای خلوت هجوم می‌برن و همون‌جا صفِ تازه می‌سازن؛ جا موندن دوباره بیشتر می‌شه.' : 'یه کم بیزاری کمک می‌کنه پخش بشن. حالا اهرم رو تا آخر ببر.'])}${table(ids, lab)}`;
        const pick = i => { st.Bi = i; V.B(); }; UI.levelChart($('.chart', box), { levels: lab.map(x => ({ label: x })), series: ['off', 'queue', 'forecast'].map(p => ({ name: short[p], color: COL[p], points: pts(ids, q => q[p].miss_events) })), active: st.Bi, max: 300, step: 100, xLabel: 'شدت بیزاری از شلوغی', aria: 'تعداد جا موندن بر حسب شدت بیزاری از شلوغی', onPick: pick });
        bind('B', lab, pick); on(box, 'Bq', b => { st.Bq = +b.dataset.id; V.B(); });
      },
      C() {
        const N = [35, 70], E = [0, 25, 50, 100], [n, e] = st.C, s = SC[`v${n}_e${e}`], und = n * (1 - e / 100), max = SC.v70_e0.dq.gain;
        const crowd = Array.from({ length: 40 }, (_, i) => (i < Math.round(und * .4) ? 'understood' : i < Math.round(n * .4) ? 'misread' : 'unseen'));
        box.lastElementChild.innerHTML = `${xs('assume')}<div class="mix see" aria-hidden="true">${crowd.map((k, i) => `<span class="h s-${k}">${Art.figure(Sim.TYPES[i % 3])}<em></em></span>`).join('')}</div>
          <div class="matrix"><table><caption class="sr">کاهش جا موندن با تابلوی ساده</caption><tr><th></th>${E.map(x => `<th>${fa(x)}٪ اشتباه</th>`).join('')}</tr>${N.map(a => `<tr><th>${fa(a)}٪ می‌بینن</th>${E.map(x => { const q = SC[`v${a}_e${x}`].dq.gain, eq = Math.abs(q - s.dq.gain) < .001 && q > 0; return `<td><button type="button" class="cell ${eq ? 'eqv' : ''}" data-act="c" data-id="${a},${x}" aria-pressed="${a === n && x === e}" style="--v:${q / max}">${fa(q, 1)}</button></td>`; }).join('')}</tr>`).join('')}</table></div><p class="note">هر خونه: کاهشِ جا موندن در ساعت با تابلوی ساده. بزن روش.</p>
          ${four([`${fa(n)}٪ چراغ رو می‌بینن و ${fa(e)}٪ِ بیننده‌ها اشتباه می‌فهمن.`, `از هر ۱۰۰ نفر، ${fa(und)} نفر درست می‌فهمن. ${fa(s.queue.moves, 0)} نفر در ساعت راه می‌افتن.`, outcome(s),
          e === 100 ? 'چراغی که همه اشتباه بفهمنش، با چراغِ خاموش هیچ فرقی نداره: اثر دقیقاً صفر.' : (n === 70 && e === 50) || (n === 35 && e === 0) ? 'دو خونهٔ هم‌رنگ رو دیدی؟ ۷۰٪ با نصفِ اشتباه، دقیقاً برابرِ ۳۵٪ِ بی‌اشتباهه. مدل فقط به «درست فهمیدن» اهمیت می‌ده.' : 'فقط بزرگ‌تر کردنِ تابلو کافی نیست؛ پیامش هم باید واضح باشه.'])}<p class="note">در مدل، کسی که اشتباه بفهمه سر جاش می‌مونه. توی واقعیت ممکنه راهِ غلط هم بره.</p>`;
        on(box, 'c', b => { st.C = b.dataset.id.split(',').map(Number); V.C(); $(`[data-id="${b.dataset.id}"]`, box).focus({ preventScroll: true }); });
      },
      D() {
        const N = [120, 180, 240], K = [140, 210, 280], [n, k, sh] = st.D, s = SC[`d${n}_${k}_${sh}`], over = n > k;
        box.lastElementChild.innerHTML = `${xs('assume')}${seg('Dsh', [['uniform', 'جای خالی یکنواخت'], ['uneven', 'جای خالی نابرابر']], sh)}<div class="supply" aria-hidden="true"><p><b>${fa(n)}</b> مسافرِ تازه<i style="--w:${n / 280};background:var(--orange)"></i></p><p><b>${fa(k)}</b> جای خالی<i style="--w:${k / 280};background:var(--ink)"></i></p></div>
          <div class="matrix"><table><caption class="sr">درصد کاهش جا موندن با تابلوی ساده</caption><tr><th></th>${K.map(x => `<th>${fa(x)} جا</th>`).join('')}</tr>${N.map(a => `<tr><th>${fa(a)} مسافر</th>${K.map(x => { const q = SC[`d${a}_${x}_${sh}`].dq; return `<td><button type="button" class="cell" data-act="d" data-id="${a},${x}" aria-pressed="${a === n && x === k}" style="--v:${Math.min(1, q.gain / 24)}"><b>${fa(q.gain, q.gain < 1 ? 2 : 1)}</b><small>${fa(q.pct, 1)}٪</small></button></td>`; }).join('')}</tr>`).join('')}</table></div><p class="note">بالا: چند مورد در ساعت کم شد. پایین: چند درصد. رنگ از روی تعداده.</p>
          ${four([`هر قطار ${fa(n)} مسافرِ تازه و ${fa(k)} جا، با پخشِ ${sh === 'uniform' ? 'یکنواخت' : 'نابرابر'}.`, `${fa(s.queue.moves, 0)} نفر در ساعت راه افتادن. برای ${fa(s.queue.blocked, 0)} بار، هیچ جای مجاز و نزدیکی نبود.`, outcome(s),
          over ? 'وقتی جا نیست، پیکان فقط می‌تونه نشون بده کجا جا نیست. این‌جا واقعاً قطار لازمه.' : s.off.miss_events < 5 ? `گولِ درصد رو نخور! ${fa(s.dq.pct, 1)}٪ کاهش یعنی فقط ${fa(s.dq.gain, 2)} مورد در ساعت. کسی جا نمی‌مونه که بخوای نجاتش بدی.` : sh === 'uneven' ? 'وقتی بارِ واگن‌ها نابرابره، دیدنِ صف کافی نیست؛ باید بدونی کدوم واگن جا داره.' : 'بهترین حالت برای تابلو همینه: چند صفِ بلند، ولی هنوز جا هست.'])}
          <p class="note">جامونده‌های هر قطار به صفِ قطارِ بعدی اضافه می‌شن؛ برای همین وقتی جا کمه، عددها خیلی بزرگ می‌شن.</p>`;
        on(box, 'd', b => { const [a, x] = b.dataset.id.split(',').map(Number); st.D = [a, x, sh]; V.D(); $(`[data-id="${b.dataset.id}"]`, box).focus({ preventScroll: true }); }); on(box, 'Dsh', b => { st.D = [n, k, b.dataset.id]; V.D(); });
      },
      E() {
        const P = { limit: { n: 'سقفِ راه رفتن', v: [10, 25, 40, 60], u: ' ثانیه', max: 40 }, late: { n: 'دیر رسیدن', v: [0, 15, 30, 45], u: '٪', max: 40 }, eligibility: { n: 'اجازهٔ بخش ویژه', v: [20, 40, 60, 80], u: '٪', max: 40 }, entry: { n: 'هجوم از یک ورودی', v: [50, 65, 80, 90], u: '٪', max: 40 } };
        const k = st.Ev, p = P[k], ids = p.v.map(x => `${k}_${k === 'limit' ? x : +(x / 100).toFixed(2)}`), i = st.E[k], s = SC[ids[i]], lab = p.v.map(x => fa(x) + (k === 'limit' ? 'ث' : '٪'));
        const beh = { limit: `${fa(s.queue.moves, 0)} نفر راه افتادن و روی هم ${fa(s.queue.walk_total_sec / 60, 1)} دقیقه راه رفتن. ${fa(s.queue.blocked, 0)} بار گزینهٔ نزدیکی نبود.`, late: `${fa(s.queue.moves, 0)} نفر فرصت کردن جابه‌جا بشن.`, eligibility: `${fa(s.off.special_unused, 0)} جای بخش ویژه در یک ساعت خالی رفت.`, entry: `${fa(s.queue.moves, 0)} نفر با پیکان جابه‌جا شدن.` }[k];
        const take = { limit: ['۱۰ ثانیه یعنی تقریباً هیچ‌جا. پیکان عملاً دستش بسته‌ست.', 'حالت پایهٔ مدل همینه.', 'بهترین نتیجه بین این چهار تا: دور، ولی نه خیلی دور.', 'بیشتر راه رفتن، کمتر نتیجه گرفتن! پیکان بعضی‌ها رو به جای دورتری می‌فرسته که برای خیلی‌ها جذاب نیست.'],
          late: ['همه سرِ وقت: بهترین حالتِ واقع‌بینانه نیست، ولی سقفش این‌جاست.', 'حالت پایهٔ مدل همینه.', 'هر آدمِ دیررس، یه گوشِ کمتر برای پیکانه.', 'پیکان برای کسی که دمِ در می‌دوئه، فقط یه چراغِ قشنگه.'],
          eligibility: ['جا هست، ولی نه برای اینا. پیکان نمی‌تونه قانونِ دسترسی رو دور بزنه.', 'حالت پایهٔ مدل همینه.', 'با دسترسیِ بیشتر، جا موندن خیلی کمتر می‌شه؛ حتی بدون تابلو.', 'خیلی که زیاد بشه، فایده‌ش صاف می‌شه و حتی کمی برمی‌گرده.'],
          entry: ['ورودِ متعادل. اثر تابلو تقریباً همونه.', 'اثر تابلو باز هم تقریباً همونه.', 'حالت پایهٔ مدل همینه.', 'یه نتیجهٔ خنثی: این یکی تقریباً هیچ فرقی به حال تابلو نداره.'] }[k][i];
        box.lastElementChild.innerHTML = `${xs('assume')}${seg('Ev', Object.keys(P).map(x => [x, P[x].n]), k)}${UI.range({ key: 'E', label: p.n, min: 0, max: 3, step: 1, value: i })}<div class="chart"></div>${leg(['queue', 'forecast'])}${four([`${p.n}: ${fa(p.v[i])}${p.u}. بقیه مثل حالت پایه.`, beh, outcome(s), take])}${table(ids, lab)}`;
        const pick = x => { st.E[k] = x; V.E(); }; UI.levelChart($('.chart', box), { levels: lab.map(x => ({ label: x })), series: gains(ids), active: i, max: p.max, step: 10, xLabel: p.n, threshold: 5, thresholdLabel: 'آستانهٔ به‌دردبخور', aria: `کاهش جا موندن بر حسب ${p.n}`, onPick: pick });
        bind('E', p.v.map(x => fa(x) + p.u), pick); on(box, 'Ev', b => { st.Ev = b.dataset.id; V.E(); });
      }
    };
    const avg = (f, v) => { const a = D.combined.filter(r => r[f] === v); return sum(a.map(r => r.q.gain)) / a.length; };
    function bind(key, labels, pick) { const r = $(`#r-${key}`, box), o = $(`#o-${key}`, box); o.textContent = labels[r.value]; r.setAttribute('aria-valuetext', labels[r.value]); UI.paintRange(r); r.addEventListener('input', () => { pick(+r.value); const z = $(`#r-${key}`, box); z.focus({ preventScroll: true }); }); }
    function score() { const n = Object.keys(S.bets), ok = n.filter(k => S.bets[k].ok).length; $('.score', root).textContent = t(c.score, { s: ok, n: n.length }); $('.score', root).hidden = !n.length; $$('[data-act=tab]', root).forEach(b => { const x = S.bets[b.dataset.id]; $('.res', b).innerHTML = x ? Art.icon(x.ok ? 'check' : 'cross') : ''; }); $$('[data-act=tab]', root).forEach(b => { const x = S.bets[b.dataset.id]; $('.res', b).classList.toggle('no', !!x && !x.ok); }); if (n.length >= 2) App.done(7); }
    function open(k) {
      cur = k; press(root, 'tab', k); const e = c.exp[k], b = S.bets[k];
      box.innerHTML = `<div class="ask"><h2>${e.q}</h2><div class="choices" role="group" aria-label="حدس">${e.opts.map((o, i) => `<button type="button" class="choice" data-act="bet" data-id="${i}">${Art.icon('dice')}<span>${o}</span></button>`).join('')}</div><p class="lead bet-a" aria-live="polite"></p></div><div class="reveal"></div>`;
      const show = pick => { App.kit.lock(box, pick, e.ans); $('.bet-a', box).innerHTML = `<b>${pick === e.ans ? c.right : c.wrong}</b>`; V[k](); };
      if (b) show(b.pick); else on(box, 'bet', x => { const pick = +x.dataset.id; S.bets[k] = { pick, ok: pick === e.ans }; App.save(); show(pick); score(); });
    }
    on(root, 'tab', b => open(b.dataset.id)); open('A'); score();

    /* 192 combined conditions as lit windows in four buildings */
    const w = $('.worlds', root); let cmp = 'q';
    w.innerHTML = `<h2>${c.worldsH}</h2><p class="lead">${c.worldsP}</p>${seg('cmp', [['q', 'ساده در برابر هیچی'], ['f', 'باخبر در برابر هیچی'], ['qf', 'باخبر در برابر ساده']], cmp)}<div class="city">${[[10, 140], [10, 210], [40, 140], [40, 210]].map(([l, k]) => `<div class="tower"><div class="wins">${D.combined.filter(r => r.limit === l && r.capacity === k).map(r => `<button type="button" class="win" data-w="${r.id}"></button>`).join('')}</div><p><b></b>تا ${fa(l)} ثانیه راه<br>${fa(k)} جا در قطار</p></div>`).join('')}</div>${UI.legend([{ name: 'مثبت: همهٔ بازهٔ ۹۵٪ بالای ۵ مورد در ساعت', color: '#5CF2C0' }, { name: 'خنثی: اثرِ کوچک یا نامطمئن', color: '#3A4470' }, { name: 'میانگینِ کمی بدتر (باز هم خنثی)', color: '#FF5A1F' }])}<p class="lead city-t" aria-live="polite"></p>
      ${more('این ۱۹۲ تا چی بودن؟', `<p>سهمِ خلوت‌خواه ۳۳، ۷۰ یا ۹۰٪؛ فهمِ درست ۱۲ یا ۶۵٪؛ ۱۸۰ یا ۲۴۰ مسافر؛ ۱۴۰ یا ۲۱۰ جا؛ پخشِ یکنواخت یا نابرابر؛ ۱۵ یا ۴۵٪ دیررس؛ سقفِ ۱۰ یا ۴۰ ثانیه راه. هرکدوم ۵۰۰ ساعت.</p><p>این درصدها سهمِ حالت‌های آزمایشِ ماست، نه احتمالِ موفقیت توی ایستگاه واقعی.</p><p>حتی وقتی میانگین بهتر شد، همهٔ ساعت‌ها بهتر نشدن: توی یکی از حالت‌ها، در ${fa(Math.max(...D.combined.map(r => r.q.worse)), 0)}٪ِ ساعت‌ها با تابلوی ساده آدم‌های بیشتری جا موندن.</p>`)}`;
    const byId = {}; D.combined.forEach(r => { byId[r.id] = r; });
    function city() {
      press(w, 'cmp', cmp); $$('.win', w).forEach(b => { const r = byId[b.dataset.w], g = r[cmp]; b.className = 'win ' + (g.cat === 'positive' ? 'lit' : g.gain < 0 ? 'neg' : ''); b.setAttribute('aria-label', `کاهش ${fa(g.gain, 1)}، ${g.cat === 'positive' ? 'مثبت' : 'خنثی'}`); });
      $$('.tower', w).forEach(x => { $('p b', x).textContent = `${fa($$('.lit', x).length)} از ۴۸`; }); const R = D.robustness[cmp === 'q' ? 0 : cmp === 'f' ? 1 : 2];
      $('.city-t', w).textContent = cmp === 'qf' ? `اطلاعاتِ بیشتر همیشه بهتر نیست: فقط ${fa(R.positive)} دنیا فرقِ جدی دید و در ${fa(R.worse)} تا، تابلوی باخبر حتی یه ذره بدتر از ساده شد (بدترینش ${fa(-R.min, 1)} مورد در ساعت).` : `در هر ${fa(R.n)} دنیا میانگینِ جا موندن کمتر شد، ولی فقط توی ${fa(R.positive)} تا اون‌قدر که به زحمتش بیارزه. از ${fa(R.min, 2)} تا ${fa(R.max, 1)} مورد در ساعت.`;
    }
    on(w, 'cmp', b => { cmp = b.dataset.id; city(); });
    const tip = b => { const r = byId[b.dataset.w], g = r[cmp], q = b.getBoundingClientRect(); UI.showTip(`<b>${fa(g.gain, 1)} مورد کمتر</b><span>${fa(r.quiet)}٪ خلوت‌خواه، ${fa(r.understood)}٪ فهمِ درست</span><span>${fa(r.n)} مسافر، ${r.shape === 'uneven' ? 'پخشِ نابرابر' : 'پخشِ یکنواخت'}، ${fa(r.late)}٪ دیررس</span>`, q.left + q.width / 2, q.top); };
    $$('.win', w).forEach(b => { b.addEventListener('pointerenter', () => tip(b)); b.addEventListener('focus', () => tip(b)); b.addEventListener('pointerleave', UI.hideTip); b.addEventListener('blur', UI.hideTip); b.addEventListener('click', e => { e.stopPropagation(); tip(b); }); }); city();
    const rs = () => { if (S.bets[cur] && 'ABE'.includes(cur)) V[cur](); }; let W = innerWidth; const onR = () => { if (innerWidth !== W) { W = innerWidth; rs(); } }; window.addEventListener('resize', onR);
    return () => window.removeEventListener('resize', onR);
  } };

  /* ================================================================ 8 — sandbox */
  const BASE = { quiet: 100 / 3, near: 50, n: 180, capacity: 210, shape: 'uniform', notice: 35, error: 0, late: 15, limit: 25, eligibility: 40, entry: 80, quality: 60, a: 100, b: 100, c: 100 };
  function toScenario(q, seed) { // q.near is the near-oriented part of everybody who is not quiet-seeking
    const s = q.quiet / 100, base = Math.abs(q.quiet - 100 / 3) < 1e-9 && q.near === 50, r = q.near / 100;
    return Sim.scenario({ shares: base ? [1 / 3, 1 / 3, 1 / 3] : [(1 - s) * r, (1 - s) * (1 - r), s], n: q.n, capacity: q.capacity, shape: q.shape, notice: q.notice / 100, error: q.error / 100, late: q.late / 100, limit: q.limit,
      eligibility: q.eligibility / 100, entry: q.entry / 100, quality: q.quality / 100, a: q.a / 100, b: q.b / 100, c: q.c / 100, reps: 160, seed: seed || 611 });
  }
  App.toScenario = toScenario; App.BASE = BASE;

  App.chapters[8] = { mount(root) {
    const c = C.ch8, S = App.state; let q = Object.assign({}, BASE, S.box || {}), seed = 611, last = null, prev = null, cancel = null, st = null, view = 'queue', token = 0, cmp = false; S.miss = S.miss || {};
    const pc = v => fa(Math.round(v)) + '٪', mult = v => (v === 100 ? 'پایه' : fa(v / 100, 2) + ' برابر');
    const ctl = { quiet: ['سهمِ خلوت‌خواه‌ها', 0, 100, 1, pc], n: ['مسافرِ تازه برای هر قطار', 60, 300, 10, v => fa(v) + ' نفر'], capacity: ['جای خالیِ هر قطار', 100, 320, 10, v => fa(v) + ' جا'], und: ['چند نفر پیام رو درست می‌فهمن؟', 0, 100, 1, pc],
      near: ['بقیه: نزدیک‌خواه یا مقصدمحور؟', 0, 100, 5, v => `${pc((100 - q.quiet) * v / 100)} / ${pc((100 - q.quiet) * (1 - v / 100))}`, ['مقصدمحور', 'نزدیک‌خواه']], notice: ['دیدنِ چراغ', 0, 100, 1, pc], error: ['اشتباه فهمیدن، بینِ بیننده‌ها', 0, 100, 1, pc], late: ['سهمِ دیررس‌ها', 0, 60, 5, pc], limit: ['سقفِ راه رفتن', 0, 60, 5, v => fa(v) + ' ثانیه'],
      eligibility: ['اجازهٔ بخش ویژه', 0, 100, 5, pc], entry: ['سهمِ ورودیِ اصلی', 50, 100, 5, pc], quality: ['دقتِ تخمینِ تابلوی باخبر', 0, 100, 10, pc], a: ['اهمیتِ راهِ الان', 50, 150, 5, mult], b: ['اهمیتِ راهِ مقصد', 50, 150, 5, mult], c: ['بیزاریِ خلوت‌خواه‌ها از شلوغی', 50, 150, 5, mult] };
    const rng = k => UI.range({ key: k, label: ctl[k][0], min: ctl[k][1], max: ctl[k][2], step: ctl[k][3], value: 0, ends: ctl[k][5] });
    root.innerHTML = `<header class="ch-head"><h1>${c.h}</h1><p class="lead">${c.p}</p></header>
      <div class="presets" role="group" aria-label="سناریوهای آماده">${c.presets.map(p => `<button type="button" data-act="pre" data-id="${p.id}" aria-pressed="false">${p.hypo ? Art.icon('ask') : ''}${p.name}</button>`).join('')}</div><p class="note pre-n" aria-live="polite"></p>
      <div class="lab"><form class="panel" aria-label="${c.basic}"><h3>${c.basic}</h3><div class="shares" role="img"></div>${['quiet', 'n', 'capacity', 'und'].map(rng).join('')}<div class="rng"><label>پخشِ جای خالی بین واگن‌ها</label>${seg('shape', [['uniform', 'یکنواخت'], ['uneven', 'نابرابر']], q.shape)}</div>
        <details class="more adv"><summary>${c.adv}</summary><div class="more-in">${['near', 'notice', 'error', 'late', 'limit', 'eligibility', 'entry', 'quality', 'a', 'b', 'c'].map(rng).join('')}</div></details></form>
      <div class="out"><div class="run"><button type="button" class="btn go" data-act="run"><span>${c.run}</span>${Art.icon('left')}<i></i></button>${btn(c.again, 'again', 'alt small', 'dice')}<button type="button" class="quietbtn" data-act="reset">${c.reset}</button></div>
        <div class="res" aria-live="polite"></div></div></div>
      <div class="lab-stage" hidden><div class="bar"><span>${c.watch}</span>${seg('view', Sim.POLICIES.map(p => [p, short[p]]), view)}<span class="grow"></span><p class="led tally"></p><button type="button" class="quietbtn" data-act="halt">${c.skip}</button></div><div class="st"></div><p class="note typ"></p></div>
      <section class="missions"><h3>${c.missionsH}</h3><ul>${c.missions.map(m => `<li data-m="${m.id}"><i>${Art.icon('star')}</i><span>${m.text}</span></li>`).join('')}</ul></section>`;
    const val = k => (k === 'und' ? q.notice * (1 - q.error / 100) : q[k]);
    function paint() {
      Object.keys(ctl).forEach(k => { const r = $(`#r-${k}`, root), x = ctl[k][4](val(k)); r.value = val(k); $(`#o-${k}`, root).textContent = x; r.setAttribute('aria-valuetext', x); UI.paintRange(r); });
      const s = toScenario(q).shares, sh = $('.shares', root); sh.innerHTML = Sim.TYPES.map((k, i) => `<i class="sh-${k}" style="flex:${s[i]}">${s[i] > .09 ? `${Art.figure(k)}${pc(s[i] * 100)}` : ''}</i>`).join(''); sh.setAttribute('aria-label', Sim.TYPES.map((k, i) => `${C.types[k].name} ${pc(s[i] * 100)}`).join('، '));
      press(root, 'shape', q.shape); const m = c.presets.find(p => same(Object.assign({}, BASE, pre(p)))); press(root, 'pre', m ? m.id : ''); const h = $('.pre-n', root); h.innerHTML = m && m.note ? `${tag('hypo')} ${m.note}` : ''; S.box = q; App.save();
      root.classList.toggle('stale', !!last && JSON.stringify(last.q) !== JSON.stringify(q));
    }
    const pre = p => { const o = Object.assign({}, p.set); if (o.near !== undefined) o.near = 100 * o.near / (100 - o.quiet); return o; };
    const same = o => Object.keys(BASE).every(k => (typeof o[k] === 'string' ? o[k] === q[k] : Math.abs(o[k] - q[k]) < 1e-6));
    $$('input[type=range]', root).forEach(r => r.addEventListener('input', () => { const k = r.id.slice(2), v = +r.value; if (k === 'und') { q.notice = v; q.error = 0; } else q[k] = v; paint(); }));
    $('.panel', root).addEventListener('submit', e => e.preventDefault());
    on(root, 'shape', b => { q.shape = b.dataset.id; paint(); });
    on(root, 'pre', b => { q = Object.assign({}, BASE, pre(c.presets.find(p => p.id === b.dataset.id))); seed = 611; paint(); go(); });
    on(root, 'reset', () => { q = Object.assign({}, BASE); seed = 611; paint(); go(); }); on(root, 'run', () => { go(); }); on(root, 'again', () => { seed = 1 + Math.floor(Math.random() * 1e6); go(); });
    on(root, 'view', b => { view = b.dataset.id; press(root, 'view', view); if (last) play(); }); on(root, 'halt', () => { token++; if (st) { st.halt(); st.speed = 1; frozen(); } });

    function go() {
      if (cancel) cancel(); const b = $('.go', root), i = $('.go i', root), snap = Object.assign({}, q), sd = seed; $('.go span', root).textContent = c.running; b.setAttribute('aria-busy', 'true');
      cancel = Sim.runAsync(toScenario(snap, sd), p => i.style.setProperty('--p', p), r => { cancel = null; $('.go span', root).textContent = c.run; b.removeAttribute('aria-busy'); i.style.setProperty('--p', 0); if (last) prev = last; last = { q: snap, seed: sd, r }; paint(); render(); play(); missions(); App.done(8); });
    }
    function render() {
      const r = last.r, m = r.mean, g = [null, r.queue, r.forecast], max = Math.max(...m.map(x => x.miss_events), ...(cmp && prev ? prev.r.mean.map(x => x.miss_events) : [0]), 1), isBase = same(BASE) && last.seed === 611, col = Sim.POLICIES;
      const rows = [['موردِ جا موندن در ساعت', x => fa(x.miss_events, 1)], ['انتظارِ اضافه، میانگینِ هر مسافر (دقیقه)', x => fa(x.wait_min_per_new, 2)], ['راه رفتنِ اضافه، جمعِ همه (دقیقه)', x => fa(x.walk_total_sec / 60, 1)], ['جابه‌جا شده‌ها (نفر در ساعت)', x => fa(x.moves, 1)], ['بلندترین صف (نفر)', x => fa(x.peak_queue, 1)]];
      const extra = [['جا موندنِ اجتناب‌ناپذیر', x => fa(x.minimum, 1)], ['جای خالی‌مانده در بخش عمومی', x => fa(x.public_unused, 1)], ['جای خالی‌مانده در بخش ویژه', x => fa(x.special_unused, 1)], ['نفرِ اضافه بر ظرفیت در صف‌های مقصد', x => fa(x.target_excess, 1)], ['بارهایی که گزینهٔ نزدیک و مجاز نبود', x => fa(x.blocked, 1)]].concat(Sim.TYPES.map(k => [`${C.types[k].name}: سهمِ جامونده‌ها از هر ۱۰۰ نفر`, x => (x['new_' + k] ? fa(100 * x['unique_' + k] / x['new_' + k], 1) : '–')]));
      const tb = list => `<div class="tbl"><table><tr><th></th>${col.map(p => `<th>${short[p]}</th>`).join('')}</tr>${list.map(([n, f]) => `<tr><td>${n}</td>${m.map(x => `<td>${f(x)}</td>`).join('')}</tr>`).join('')}</table></div>`;
      $('.res', root).innerHTML = `<div class="three">${col.map((p, i) => `<div class="lane"><span>${short[p]}</span><div class="track"><i style="--w:${m[i].miss_events / max};background:${COL[p]}"></i>${cmp && prev ? `<u style="--w:${prev.r.mean[i].miss_events / max}" title="اجرای قبلی"></u>` : ''}</div><b>${fa(m[i].miss_events, 1)}</b><em>${i ? (g[i].gain >= 0 ? `${fa(g[i].gain, 1)} مورد کمتر (${fa(g[i].relative || 0, 1)}٪)` : `${fa(-g[i].gain, 1)} مورد بیشتر!`) : c4()}</em>${i ? `<small>${fa(g[i].low, 1)} تا ${fa(g[i].high, 1)}</small>` : ''}</div>`).join('')}</div>
        <p class="lead read">${reading(r)}</p>${isBase ? `<p class="same">${Art.icon('check')} ${c.same}</p>` : ''}
        <div class="btns"><button type="button" class="btn alt small" data-act="cmp" aria-pressed="${cmp}" ${prev ? '' : 'disabled'}>${c.compare}</button></div>${cmp && prev ? `<p class="note">خطِ نارنجی، اجرای قبلیه: ${prev.r.mean.map((x, i) => `${short[col[i]]} ${fa(x.miss_events, 1)}`).join('، ')}.</p>` : ''}
        ${tb(rows)}${more(c.details, tb(extra) + `<p>${tag('sim')} ${fa(r.reps)} ساعت، بذرِ ${fa(String(last.seed))}. ${c.note}</p>`)}`;
      on($('.res', root), 'cmp', () => { cmp = !cmp; render(); });
    }
    const c4 = () => 'مبنای مقایسه';
    function reading(r) {
      const off = r.mean[0], g = r.queue.gain, x = r.extra;
      if (off.miss_events < 5) return 'تقریباً کسی جا نمی‌مونه. تابلو هست، ولی کارِ خاصی نداره.';
      if (off.minimum / off.miss_events > .85) return `بیشترِ جا موندن‌ها از کمبودِ واقعیِ جاست (${fa(off.minimum, 0)} از ${fa(off.miss_events, 0)}). هیچ تابلویی واگن اضافه نمی‌کنه.`;
      if (g < 1) return 'تابلو روشنه، ولی یا کسی نمی‌فهمدش یا جایی نزدیک پیدا نمی‌کنه. اثرش تقریباً صفره.';
      if (x.high < 0) return 'جالب شد: تابلوی باخبر از سادهه بدتر جواب داد!';
      if (x.gain > 10) return 'این‌جا «خبر داشتن از داخلِ قطار» خیلی می‌ارزه؛ صف به‌تنهایی گمراه‌کننده‌ست.';
      if (g > 40) return `عالی! ولی یادت باشه ${fa(r.mean[1].moves, 0)} نفر هم مجبور شدن راه برن.`;
      return `تابلوی ساده از هر ۱۰۰ موردِ جا موندن، حدود ${fa(r.queue.relative, 0)} تاش رو کم می‌کنه.`;
    }
    function missions(first) {
      if (last) { const r = last.r, ok = { zero: r.queue.gain < 1 && r.mean[0].miss_events > 5, hero: r.queue.gain > 45, dumb: r.extra.gain < 0 }; Object.keys(ok).forEach(k => { if (ok[k]) S.miss[k] = true; }); App.save(); }
      c.missions.forEach(m => { const li = $(`[data-m=${m.id}]`, root), was = li.classList.contains('done'); li.classList.toggle('done', !!S.miss[m.id]); if (S.miss[m.id]) $('span', li).textContent = m.done; if (S.miss[m.id] && !was && !first) li.classList.add('new'); });
    }
    let hourTrace = null;
    function frozen() { const T = hourTrace, r = T.trace[Sim.POLICIES.indexOf(view)], k = r.trains[5]; st.clear(); st.populate(k, T.meta, { animate: false, lanes: k.final }); st.setCounts(k.queue.map((n, j) => ({ people: n, seats: k.supply[j] }))); $('.tally', root).textContent = `${short[view]}: ${fa(sum(r.trains.map(x => x.left)))} مورد`; }
    async function play() {
      const my = ++token, sc = last.r.scenario, inputs = Sim.inputsFor(sc), h = last.r.typical; $('.lab-stage', root).hidden = false; if (!st) { st = new Stage($('.lab-stage .st', root), {}); st.root.classList.add('tag-women'); }
      st.halt(); st.clear(); hourTrace = { trace: Sim.simulateHour(sc, inputs, h, true), meta: id => Sim.traits(sc, inputs, h, id) }; const T = hourTrace.trace[Sim.POLICIES.indexOf(view)].trains; let n = 0;
      $('.typ', root).textContent = `این ساعت، نزدیک‌ترین ساعت به میانگینِ ${fa(sc.reps)} ساعته. هر آدمک یک مسافر.`;
      if (UI.reduced()) { frozen(); return; } st.speed = 3;
      for (let k = 0; k < 6; k++) { $('.tally', root).textContent = `قطار ${fa(k + 1)} از ۶، جامونده تا حالا: ${fa(n)}`; await st.playTrain(T[k], hourTrace.meta, { react: k === 0, spread: 900, pause: 200, onBoard: r => { n += r.left; } }); if (my !== token) return; }
      st.speed = 1; $('.tally', root).textContent = `${short[view]}: ${fa(n)} مورد در این ساعت`;
    }
    paint(); missions(true); go();
    return () => { token++; if (cancel) cancel(); if (st) st.destroy(); };
  } };

  /* ================================================================ 9 — the ending */
  App.chapters[9] = { mount(root) {
    const c = C.ch9, S = App.state, w = App.World.hour('uniform'), R = SC.ref_180_uniform;
    const mean = (l) => { const a = D.combined.filter(r => r.limit === l); return sum(a.map(r => r.q.gain)) / a.length; };
    const v = { pos: D.robustness[0].positive, l10: fa(mean(10), 0), l40: fa(mean(40), 0), over: fa(D.over.simple, 0) };
    const pile = p => { const o = { ids: [], types: [], access: [], initial: [] }; w.trace[p].trains.forEach((r, k) => r.ids.forEach((id, x) => { if (r.via[x] >= 0) return; o.ids.push(id + k * 1e5); o.types.push(r.types[x]); o.access.push(r.access[x]); o.initial.push(r.final[x]); })); o.old = o.count = o.ids.length; return o; };
    const A = pile(0), B = pile(1), type = S.type && C.types[S.type], bets = Object.values(S.bets || {}).filter(b => b.ok).length + (S.guess && S.guess.ch3 ? 1 : 0), asked = Object.keys(S.bets || {}).length + (S.guess ? 1 : 0), T = c.ticket;
    root.innerHTML = `<header class="ch-head"><h1>${c.h}</h1><p class="lead">${c.p}</p></header>
      <section class="ba"><div class="ba-in"><div class="ba-a"></div><div class="ba-b"></div><i class="ba-line"></i><input type="range" class="ba-r" min="0" max="100" value="50" aria-label="${c.before} / ${c.after}"></div><div class="ba-l"><p><b>${fa(A.count)}</b> ${c.before}</p><p><b>${fa(B.count)}</b> ${c.after}</p></div><p class="note">${tag('illus')} ${c.baNote}</p></section>
      <section class="finale"><blockquote>${c.final}</blockquote><p class="lead">${c.finalBut}</p></section>
      <section class="flap">${c.board.map(([q, a, x]) => `<details><summary><span class="fq">${q}</span><span class="fa">${a}</span></summary><p>${t(x, v)}</p></details>`).join('')}</section>
      <section class="ticket" aria-label="${c.ticketH}"><div class="tk-main"><p class="led">${c.ticketH}</p><dl>
        <div><dt>${T.spot}</dt><dd>${S.spot === undefined ? T.none : 'بخش ' + fa(S.spot + 1)}</dd></div><div><dt>${T.result}</dt><dd>${S.boarded === undefined ? T.none : S.boarded ? C.ch1.boarded : C.ch1.missed}</dd></div>
        <div><dt>${T.guess}</dt><dd>${asked ? `${fa(bets)} از ${fa(asked)}` : T.none}</dd></div><div><dt>${T.game}</dt><dd>${S.game === undefined ? T.none : `${fa(S.game)} از ${fa(C.ch4.cases.length)}`}</dd></div></dl></div>
        <div class="tk-stub">${type ? Art.mascot(S.type) : Art.sign('wink')}<p>${type ? `${T.type}<b>${type.name}</b>` : C.brand}</p></div></section>
      <section class="team"><h2>${c.teamH}</h2><ul>${C.team.map(m => `<li>${Art.mascot(m.mascot)}<b>${m.name}</b>${m.role ? `<span>${m.role}</span>` : ''}<small>در نقشِ ${C.types[m.mascot].name}</small></li>`).join('')}</ul><p class="note">${c.teamNote}<br>${C.course}</p>${App.creatorCard}</section>
      <section class="files"><h2>${c.filesH}</h2><ul>${c.files.map(([n, u, k]) => `<li><a href="${u}" target="_blank" rel="noopener"><span class="led">${k}</span>${n}</a></li>`).join('')}</ul></section><div class="btns end">${btn(c.again, 'again', '', 'reset')}</div>`;
    const a = new Stage($('.ba-a', root), { label: c.before }), b = new Stage($('.ba-b', root), { label: c.after }), meta = id => w.meta(id % 1e5);
    a.populate(A, meta, { animate: false }); b.populate(B, meta, { animate: false }); const sg = {}; for (let j = 0; j < 9; j++) sg[j] = null; w.trace[1].trains.forEach(r => r.signs.forEach(s => { if (s.moved.length) sg[s.from] = s.to; })); b.setSigns(sg);
    const r = $('.ba-r', root), cut = () => { $('.ba-in', root).style.setProperty('--x', r.value + '%'); }; r.addEventListener('input', cut); cut();
    on(root, 'again', () => { App.reset(); App.go(0); }); App.done(9);
    return () => { a.destroy(); b.destroy(); };
  } };
})();
