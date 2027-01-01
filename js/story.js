/*
 * story.js — chapters 0 to 5: the visitor misses a train, finds out why, and switches the sign on.
 * Each chapter is { mount(root) → cleanup() }. The scene replays passenger-level records of simulation.js.
 */
(function () {
  'use strict';
  const C = window.CONTENT, D = window.METRO_DATA, Sim = window.MetroSim, { fa, t, el, $, $$, tag, more, btn, count } = window.UI;
  const App = window.App = window.App || { chapters: [] };

  /* ---------------------------------------------------------------- the simulated hour used in the story */
  const World = {
    hour(kind) { // 'uniform' (baseline) or 'uneven': same random inputs as the report, typical hour
      this.c = this.c || {}; if (this.c[kind]) return this.c[kind];
      const sc = Sim.scenario({ shape: kind }), inputs = Sim.inputsFor(sc), h = kind === 'uneven' ? D.story.unevenHour : D.story.hour;
      return (this.c[kind] = { sc, inputs, h, trace: Sim.simulateHour(sc, inputs, h, true), meta: id => Sim.traits(sc, inputs, h, id),
        from: k => Sim.simulateHour(Object.assign({}, sc, { signFrom: k }), inputs, h, true) });
    }
  };
  App.World = World;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const TRAIN = 1; // the second train of the hour: a few people are already left over from the first

  function dock(root) {
    root.classList.add('scene');
    const d = el('<section class="dock"><div class="who"></div><div class="say" aria-live="polite"></div></section>'); root.appendChild(d);
    const who = d.children[0], say = d.children[1];
    return { el: d, mood(m) { who.innerHTML = Art.sign(m); }, set(m, html) { this.mood(m); say.innerHTML = `<div class="pop">${html}</div>`; this.show(); return say.firstChild; }, show() { if (d.dataset.live) reveal(d); d.dataset.live = 1; }, add(html) { const n = el(`<div class="pop">${html}</div>`); say.appendChild(n); return n; } };
  }
  /* Bring the words into view when the scene has pushed them off the screen (mostly on phones, where they sit above the platform). */
  function reveal(n) { requestAnimationFrame(() => { const r = n.getBoundingClientRect(), top = 64, low = innerHeight; if (r.top < top || r.top > low - 120) n.scrollIntoView({ block: 'start', behavior: UI.reduced() ? 'auto' : 'smooth' }); else if (r.bottom > low) window.scrollBy({ top: Math.min(r.bottom - low + 16, r.top - top), behavior: UI.reduced() ? 'auto' : 'smooth' }); }); }
  const on = (root, act, fn) => $$(`[data-act="${act}"]`, root).forEach(b => b.addEventListener('click', () => fn(b)));
  const choices = (list, name) => `<div class="choices" role="group" aria-label="${name || ''}">${list.map(([id, icon, text]) => `<button type="button" class="choice" data-act="pick" data-id="${id}">${Art.icon(icon)}<span>${text}</span></button>`).join('')}</div>`;
  const lock = (root, mine, right) => $$('.choice', root).forEach(b => { b.disabled = true; if (b.dataset.id === String(mine)) { b.classList.add('is-mine'); b.setAttribute('aria-pressed', 'true'); } if (right !== undefined && b.dataset.id === String(right)) b.classList.add('is-right'); });
  App.kit = { dock, on, choices, lock, sum };

  /* ================================================================ 0 — hook */
  App.chapters[0] = { mount(root) {
    const c = C.ch0, w = World.hour('uniform'), rec = w.trace[0].trains[TRAIN];
    root.innerHTML = `<section class="hook"><div class="hook-copy"><p class="led amber">${c.led}</p><h1>${c.h}</h1><p class="lead">${c.lead}</p><div class="btns">${btn(c.cta, 'go', '', 'left')}</div></div>
      <div class="hook-art"><div class="hook-run"><span class="speech">${c.run}</span>${Art.mascot('exit')}</div><div class="hook-nap"><span class="speech">${c.nap}</span>${Art.mascot('near')}</div><div class="hook-stage"></div></div><p class="hook-foot">${tag('sim')} ${c.foot}</p></section>`;
    const st = new Stage($('.hook-stage', root), { person: 15 }); st.speed = .8;
    const ids = rec.ids.map((_, i) => i);
    // Most people are already waiting; the late ones are still coming down the escalators.
    st.populate(rec, w.meta, { animate: false });
    if (!UI.reduced()) { const now = performance.now(); ids.forEach(i => { const a = st.agents.get(rec.ids[i]); if (!a.late) return; const p = st.target(a), e = st.entrance(a.origin, a.id); a.x = e.x; a.y = e.y; a.wait = now + 900 + (i * 733 % 9000); st.walk(a, [st.pt(a.origin + (Sim.POSITION[a.j] - a.origin) * .3, st.depth * .8), p], a.wait, .16); }); }
    st.supply = rec.supply.slice(); st.taken = []; st.trainPos = -1; st.slideTrain(-1, -.52, 4200).then(() => st.slideTrain(-.52, -.46, 9000));
    on(root, 'go', () => App.go(1));
    return () => st.destroy();
  } };

  /* ================================================================ 1 — where do you stand? */
  function archetype(spot, walk, access) { // the model's own logit, read backwards
    const w = World.hour('uniform'), q = w.trace[0].trains[TRAIN].demand, W = Sim.COEF, P = Sim.POSITION, s = Sim.CAR_SECONDS / 20;
    const L = Sim.TYPES.map((_, k) => {
      const v = P.map((p, j) => (Sim.WOMEN[j] && access === false ? 0 : Math.exp(Math.log(Sim.WIDTH[j]) - W[k][0] * Math.abs(p - 1.5) * s - W[k][1] * Math.abs(p - 4) * s - W[k][2] * q[j] / Sim.BASE[j])));
      const m = Sim.moveProbability(W[k], 45, 30, 27, 30, 15, 0, 0); // a queue 0.6 lighter, 15 seconds away
      return v[spot] / sum(v) * (walk === 'yes' ? m : walk === 'no' ? 1 - m : 4 * m * (1 - m));
    });
    const tot = sum(L); return L.map(x => x / tot);
  }
  App.archetype = archetype;

  App.chapters[1] = { mount(root) {
    const c = C.ch1, w = World.hour('uniform'), rec = w.trace[0].trains[TRAIN], S = App.state;
    root.innerHTML = `<div class="bar"><p class="led amber clock">${t(c.clock, { s: 15 })}</p>${tag('illus')}</div><div class="st"></div>`;
    const st = new Stage($('.st', root), {}), d = dock(root), clock = $('.clock', root); let timer, left = 15, chosen = null;
    st.root.classList.add('tag-women'); st.populate(rec, w.meta, { animate: false }); st.setFog([4, 5, 6, 7, 8]);
    st.marker(1.5, 'down', c.you); st.marker(4, 'door', c.dest);
    const ask = () => { d.set('off', `<h1>${c.h}</h1><p class="lead">${c.p}</p>`); st.enableZones(pick); };
    timer = setInterval(() => { left--; clock.textContent = left > 0 ? t(c.clock, { s: left }) : c.late; if (left <= 0) clearInterval(timer); }, 1000);
    ask();

    function pick(j) {
      if (chosen !== null) return;
      if (Sim.WOMEN[j] && S.access === undefined) {
        st.highlightLanes({ [j]: 'w' });
        const p = d.set('off', `<h2>${c.askAccess}</h2><div class="btns">${btn(c.yes, 'yes', 'alt small')}${btn(c.no, 'no', 'alt small')}</div>`);
        on(p, 'yes', () => { S.access = true; App.save(); st.highlightLanes({}); place(j); });
        on(p, 'no', () => { S.access = false; App.save(); st.highlightLanes({ 0: 'w', 1: 'w', 7: 'w', 8: 'w' }); d.set('off', `<h2>${c.h}</h2><p class="lead">${c.noAccess}</p>`); st.enableZones(pick, [2, 3, 4, 5, 6]); });
        const b = $('[data-act=yes]', p); b.focus({ preventScroll: true }); return;
      }
      place(j);
    }
    function place(j) {
      chosen = j; clearInterval(timer); st.enableZones(null); st.highlightLanes({}); st.placePin(j, 'تو');
      const p = d.set('off', `<p class="lead"><b>${c.react[j]}</b></p><h2>${c.q2}</h2>${choices(c.a2, c.q2)}`);
      on(p, 'pick', b => { lock(p, b.dataset.id); p.appendChild(el(`<p class="lead pop">${c.f2[b.dataset.id]}</p>`)); const go = el(`<div class="btns pop">${btn(c.come, 'come', '', 'left')}</div>`); p.appendChild(go); on(go, 'come', () => train(j, b.dataset.id)); go.scrollIntoView({ block: 'nearest', behavior: UI.reduced() ? 'auto' : 'smooth' }); });
    }
    async function train(j, walk) {
      clock.textContent = c.arriving; d.mood('off'); $$('.btn', d.el).forEach(b => { b.disabled = true; }); st.root.scrollIntoView({ block: 'center', behavior: UI.reduced() ? 'auto' : 'smooth' });
      await st.arrive(rec.supply); st.setFog(null); $$('.mark', st.root).forEach(m => m.remove());
      const ok = rec.demand[j] < rec.supply[j]; await st.board(rec); st.placePin(j, ok ? c.boarded : c.missed, ok ? 'ok' : '');
      if (root.isConnected && st.visible) App.sound?.(ok ? 'board' : 'grumble');
      const mad = Array.from(st.agents.values()).filter(a => a.mood === 'angry'); if (mad[8]) st.bubble(mad[8].id, C.ch3.bubbles[0], 5000);
      const L = archetype(j, walk, S.access), k = L.indexOf(Math.max(...L));
      Object.assign(S, { spot: j, walk, boarded: ok, type: Sim.TYPES[k] }); App.save();
      const v = { q: rec.demand[j], s: rec.supply[j], e: sum(rec.spare), l: rec.left };
      const p = d.set(ok ? 'off' : 'sad', `<h2>${ok ? c.boarded : c.missed}</h2><p class="lead">${t(ok ? c.boardedText : c.missedText, v)}</p><p class="lead">${ok ? c.moralOk : c.moral[walk]}</p>
        <div class="match">${Art.mascot(S.type)}<div><p class="lead"><b>${t(c.type, { t: C.types[S.type].name })}</b></p><p class="note">${c.typeNote}</p><div class="btns">${btn(c.meet, 'next', '', 'left')}</div></div></div>
        ${more(c.how, `<p>برای هر تیپ حساب کردیم با چه احتمالی بخش ${fa(j + 1)} رو انتخاب می‌کنه و با چه احتمالی ۱۵ ثانیه راه می‌ره. ضربشون می‌شه امتیاز.</p><ul>${Sim.TYPES.map((q, i) => `<li>${C.types[q].name}: ${fa(100 * L[i], 0)}٪</li>`).join('')}</ul><p>خودت به شبیه‌سازی اضافه نشدی؛ فقط تو رو آخرِ همون صف حساب کردیم.</p>`)}`);
      on(p, 'next', () => App.go(2)); App.done(1);
    }
    return () => { clearInterval(timer); st.destroy(); };
  } };

  /* ================================================================ 2 — three characters */
  App.chapters[2] = { mount(root) {
    const c = C.ch2, S = App.state, base = World.hour('uniform'), seen = new Set(); let cur = null;
    const person = k => C.team.find(m => m.mascot === k) || { short: '', name: '' };
    root.innerHTML = `<header class="ch-head"><h1>${c.h}</h1><p class="lead">${c.p}</p></header>
      <div class="pick" role="group" aria-label="${c.h}">${Sim.TYPES.map(k => `<button type="button" class="card card-${k}" data-act="type" data-id="${k}" aria-pressed="false">${S.type === k ? `<span class="stamp">${c.you}</span>` : ''}<span class="card-art">${Art.mascot(k)}</span><span class="card-t"><b>${C.types[k].name}</b><i>${person(k).short}</i></span></button>`).join('')}</div>
      <div class="demo" hidden><div class="demo-say" aria-live="polite"></div><div class="bar"><p>${c.same}</p><span class="grow"></span><button type="button" class="btn alt small" data-act="type" data-id="mix">${C.types.mix.name}</button>${tag('sim')}</div><div class="st"></div></div><div class="after"></div>`;
    let st; const demo = $('.demo', root);
    const crowd = k => { const i = Sim.TYPES.indexOf(k), shares = i < 0 ? [1 / 3, 1 / 3, 1 / 3] : [0, 1, 2].map(q => (q === i ? 1 : 0)); const sc = Sim.scenario({ shares }); return { rec: Sim.simulateHour(sc, base.inputs, base.h, true)[0].trains[0], meta: base.meta }; };
    const meter = k => `<ul class="meter">${C.weightNames.map((n, i) => { const v = Sim.COEF[Sim.TYPES.indexOf(k)][i], full = Math.round(v / 2.1 * 10); return `<li><span>${n}</span><i class="cells" role="img" aria-label="${fa(v)}">${Array.from({ length: 10 }, (_, q) => `<b class="${q < full ? 'f' : ''}"></b>`).join('')}</i></li>`; }).join('')}</ul>`;
    on(root, 'type', b => {
      const k = b.dataset.id, first = demo.hidden; if (k === cur) return; cur = k; seen.add(k); demo.hidden = false;
      $$('[data-act=type]', root).forEach(x => x.setAttribute('aria-pressed', x === b)); if (!st) { st = new Stage($('.st', root), { compact: true, person: 13 }); st.root.classList.add('tag-women'); }
      const y = C.types[k], q = crowd(k);
      $('.demo-say', root).innerHTML = k === 'mix' ? `<div class="pop"><p class="quote">${y.watch}</p></div>` : `<div class="pop talk talk-${k}"><p class="quote">«${y.quote}»</p><div class="stats"><p><b>${y.plain}</b> ${y.watch}</p><p class="meter-h">${c.meterH}</p>${meter(k)}</div></div>`;
      st.populate(q.rec, q.meta, { spread: 1500 }); const top = q.rec.demand.map((n, j) => [n, j]).sort((a, z) => z[0] - a[0]); st.highlightLanes({ [top[0][1]]: 'over' }); st.setCounts(q.rec.demand.map(n => ({ people: n })));
      if (first) setTimeout(() => demo.scrollIntoView({ block: 'nearest', behavior: UI.reduced() ? 'auto' : 'smooth' }), 60);
      if (Sim.TYPES.filter(x => seen.has(x)).length >= 2 && !$('.after', root).innerHTML) {
        $('.after', root).innerHTML = `<div class="pop"><p class="big">${c.after}</p><p class="note">${c.joke}</p>${more(c.weights, `<p>${tag('assume')} وزن بزرگ‌تر یعنی اون هزینه بیشتر اذیتش می‌کنه. هر ۲۰ ثانیه راه، یک واحد هزینه‌ست.</p><div class="tbl"><table><tr><th>تیپ</th>${C.weightNames.map(n => `<th>${n}</th>`).join('')}</tr>${Sim.TYPES.map((x, i) => `<tr><td>${C.types[x].name}</td>${Sim.COEF[i].map(v => `<td>${fa(v, 2)}</td>`).join('')}</tr>`).join('')}</table></div><p>هر مسافر به هر بخشِ مجازش امتیاز می‌ده و با احتمالِ لوجیت یکی رو انتخاب می‌کنه؛ بعد یک بار با دیدن شلوغیِ صف‌ها تجدیدنظر می‌کنه.</p><p class="eq">V<sub>j</sub> = ln(w<sub>j</sub>) − a·T<sub>origin</sub>/20 − b·T<sub>exit</sub>/20 − c·(queue<sub>j</sub>/spaces<sub>j</sub>)</p>`)}</div>`; App.done(2);
      }
    });
    if (S.type) setTimeout(() => { const b = $(`.card-${S.type}`, root); if (b && !cur) b.click(); }, UI.reduced() ? 0 : 900);
    return () => st && st.destroy();
  } };

  /* ================================================================ 3 — left behind */
  App.chapters[3] = { mount(root) {
    const c = C.ch3, w = World.hour('uniform'), rec = w.trace[0].trains[TRAIN], S = App.state;
    const v = { n: rec.count, old: rec.old, seats: sum(rec.supply), left: rec.left, empty: sum(rec.spare) };
    root.innerHTML = `<div class="bar"><p class="led" data-n>۰ نفر</p><p class="led amber">${fa(v.seats)} جا</p><span class="grow"></span><p class="scale">${Art.figure('near')}${Art.figure('exit')}${Art.figure('quiet')} هر آدمک = ۱ نفر</p>${tag('sim')}</div><div class="st"></div>`;
    const st = new Stage($('.st', root), {}), d = dock(root), nEl = $('[data-n]', root); let tick;
    st.root.classList.add('tag-women');
    const p0 = d.set('off', `<h1>${c.h0}</h1><p class="lead">${t(c.p0, v)}</p><div class="btns">${btn(c.start, 'start', '', 'left')}</div>`);
    on(p0, 'start', async b => {
      b.disabled = true; tick = setInterval(() => { const now = performance.now(); let n = 0; st.agents.forEach(a => { if (!a.wait || now > a.wait) n++; }); nEl.textContent = fa(n) + ' نفر'; }, 120);
      await st.populate(rec, w.meta, { spread: 5200 }); clearInterval(tick); nEl.textContent = fa(v.n) + ' نفر';
      const p = d.set('off', `<h2>${c.q}</h2>${choices(c.a.map(([i, k, x]) => [i, k, t(x, v)]), c.q)}`);
      on(p, 'pick', x => reveal(x.dataset.id, p));
    });
    async function reveal(g, p) {
      lock(p, g); S.guess = S.guess || {}; S.guess.ch3 = g === 'some'; App.save(); st.root.scrollIntoView({ block: 'center', behavior: UI.reduced() ? 'auto' : 'smooth' });
      await st.arrive(rec.supply); await st.board(rec); mad();
      const q = d.set('sad', `<h2>${g === 'some' ? c.right : c.wrong[g]}</h2><p class="lead">${t(c.result, v)}</p><blockquote>${c.insight}</blockquote><div class="btns">${btn(c.whyH, 'why', '', 'left')}</div>`);
      on(q, 'why', why);
    }
    function mad() { const a = Array.from(st.agents.values()).filter(x => x.mood === 'angry').sort((x, y) => x.x - y.x); [[.15, 0], [.55, 1], [.95, 2]].forEach(([f, i]) => { const m = a[Math.floor(a.length * f)]; if (m) st.wait(i * 700).then(() => { st.bubble(m.id, c.bubbles[i], 4200); }); }); }
    function why() {
      st.halt(); st.clearBubbles();
      const leftIds = rec.ids.filter((_, x) => rec.via[x] < 0), L = leftIds.map(id => st.agents.get(id)).filter(Boolean), set = new Set(leftIds);
      const vals = { uneven: { a: 5, ap: rec.demand[4], as: rec.supply[4], b: 7, bp: rec.demand[6], bs: rec.supply[6] }, access: { empty: v.empty, sp: sum(rec.spare.filter((_, j) => Sim.WOMEN[j])), n: L.filter(a => !a.access).length },
        walk: { n: L.filter(a => a.type === 'near').length }, late: { n: L.filter(a => !a.old && a.late).length }, blind: {} };
      const seen = new Set();
      const p = d.set('think', `<h2>${c.whyH}</h2><p class="note">${c.whyP}</p><div class="why">${Object.keys(c.why).map(k => `<button type="button" class="btn alt small" data-act="w" data-id="${k}" aria-pressed="false">${Art.icon(c.why[k][1])}${c.why[k][0]}</button>`).join('')}</div><p class="lead why-t"></p><div class="why-end"></div>`);
      on(p, 'w', b => {
        const k = b.dataset.id; seen.add(k); $$('[data-act=w]', p).forEach(x => x.setAttribute('aria-pressed', x === b)); $('.why-t', p).textContent = t(c.why[k][2], vals[k]);
        st.setCounts(k === 'uneven' ? rec.demand.map((n, j) => ({ people: n, seats: rec.supply[j] })) : null); st.setFog(k === 'blind' ? [5, 6, 7, 8] : null);
        st.highlightLanes(k === 'access' ? { 0: 'w', 1: 'w', 7: 'w', 8: 'w' } : k === 'uneven' ? { 4: 'over', 6: 'ok' } : {});
        st.setFocus(k === 'access' ? a => set.has(a.id) && !a.access : k === 'walk' ? a => set.has(a.id) && a.type === 'near' : k === 'late' ? a => set.has(a.id) && !a.old && a.late : null);
        if (seen.size >= 3 && !$('.why-end', p).innerHTML) { $('.why-end', p).innerHTML = `<p class="note pop">${c.unit}</p><div class="btns pop">${btn(c.fieldBtn, 'field', 'alt', 'eye')}</div>`; on(p, 'field', field); App.done(3); }
      });
    }
    function field() {
      if ($('.field', root)) return; const F = D.field, tot = [0, 1, 2].map(i => sum(F.counts.map(r => r[i]))), names = ['جلو', 'وسط', 'عقب'];
      const s = el(`<section class="field pop"><div class="field-h">${tag('obs')}<h2>${c.fieldH}</h2><p>${t(c.fieldP, { date: F.date, time: F.time, total: sum(tot), ends: tot[0] + tot[2] })}</p></div><p class="lead"><b>${c.fieldQ}</b></p>
        <div class="visits" role="group" aria-label="${c.fieldQ}">${F.counts.map((r, i) => `<button type="button" class="visit" data-act="v" data-id="${i}" aria-label="ساعت ${F.times[i]}: جلو ${fa(r[0])}، وسط ${fa(r[1])}، عقب ${fa(r[2])}"><span class="cols">${r.map((n, j) => `<span><span class="dots">${'<i></i>'.repeat(n)}</span><b>${fa(n)}</b><small>${names[j]}</small></span>`).join('')}</span><em>${F.times[i]}</em></button>`).join('')}</div><p class="lead field-a" aria-live="polite"></p>
        ${more('با کی حرف زدیم؟', `<p>${fa(F.interviews)} مصاحبه؛ ${fa(F.willingToWalk)} نفر گفتن برای خلوتی یا جای نشستن حاضرن بیشتر راه برن. ده نفر، نمونهٔ مسافرهای تهران نیست. سهم تیپ‌ها و وزن‌ها رو از این‌جا درنیاوردیم؛ فرضن. تعداد مسافرِ شبیه‌سازی هم از این شمارش‌ها نیومده.</p>`)}</section>`);
      root.appendChild(s); s.scrollIntoView({ block: 'start', behavior: UI.reduced() ? 'auto' : 'smooth' });
      on(s, 'v', b => { const ok = b.dataset.id === '1'; $$('.visit', s).forEach(x => x.classList.remove('no')); b.classList.add(ok ? 'yes' : 'no'); $('.field-a', s).textContent = ok ? c.fieldYes : c.fieldNo; });
    }
    return () => { clearInterval(tick); st.destroy(); };
  } };

  /* ================================================================ 4 — the sign */
  App.chapters[4] = { mount(root) {
    const c = C.ch4, w = World.hour('uniform'), off = w.trace[0].trains[TRAIN], rec = w.from(TRAIN)[1].trains[TRAIN], S = App.state;
    root.innerHTML = `<div class="bar top4"><p class="led" data-l>واگن‌نما: خاموش</p><span class="grow"></span>${tag('sim')}</div><div class="st"></div>`;
    const st = new Stage($('.st', root), {}), d = dock(root), led = $('[data-l]', root); st.root.classList.add('tag-women');
    st.populate(rec, w.meta, { animate: false, lanes: rec.initial });
    if (S.spot !== undefined) st.placePin(S.spot, 'تو');
    const grp = k => rec.signs.flatMap(s => s[k]).map(x => rec.ids[x]), moved = grp('moved'), stayed = grp('stayed'), blocked = grp('blocked'), unseen = grp('unseen');
    const sets = [[moved, stayed, blocked, unseen], [moved, stayed, blocked], [moved, stayed], [moved]].map(a => new Set([].concat(...a)));
    const p = d.set('off', `<h1>${c.h}</h1><p class="lead">${t(c.p, { n: rec.count })}</p><button type="button" class="switch" data-act="sw" role="switch" aria-checked="false"><span class="knob"></span><span>${c.sw}</span></button>`);
    on(p, 'sw', async b => {
      if (b.getAttribute('aria-checked') === 'true') return; b.setAttribute('aria-checked', 'true'); d.mood('wow'); led.textContent = 'واگن‌نما: روشن'; st.showSigns(rec, true); await st.wait(1100);
      await st.redistribute(rec, rec.final, true); chain();
    });
    function chain() {
      const q = d.set('happy', `<h2>${c.on}</h2><ol class="chain">${c.chain.map(([x, i], k) => `<li><button type="button" data-act="f" data-id="${k}" aria-pressed="false"><b>${fa(sets[k].size)}</b><span>${Art.icon(i)}${x}</span></button></li>`).join('')}</ol><p class="note">${c.chainP}</p><div class="btns">${btn(c.train, 'train', '', 'left')}</div>`);
      on(q, 'f', b => { const was = b.getAttribute('aria-pressed') === 'true'; $$('[data-act=f]', q).forEach(x => x.setAttribute('aria-pressed', 'false')); if (was) st.setFocus(null); else { b.setAttribute('aria-pressed', 'true'); const s = sets[+b.dataset.id]; st.setFocus(a => s.has(a.id)); } });
      on(q, 'train', async b => { b.disabled = true; st.setFocus(null); st.clearFlows(); st.root.scrollIntoView({ block: 'center', behavior: UI.reduced() ? 'auto' : 'smooth' }); await st.arrive(rec.supply); await st.board(rec); result(); });
    }
    function mine() {
      if (S.spot === undefined) return ''; const s = rec.signs.find(x => x.from === S.spot);
      if (!s) return c.you.ok; if (s.to >= 0 && s.quota > 0 && (!Sim.WOMEN[s.to] || S.access)) return t(c.you.on, { j: s.to + 1 }); return t(c.you.far, { i: S.spot + 1 });
    }
    function result() {
      const q = d.set('idle', `<h2>${t(c.res, { a: off.left, b: rec.left })}</h2><div class="btns">${btn(c.only, 'only', 'alt')}</div>`);
      on(q, 'only', () => { const z = d.set('wink', `<p class="lead"><b>${c.onlyA}</b></p>${mine() ? `<p class="note">${mine()}</p>` : ''}<div class="btns">${btn(c.hour, 'hour', '', 'left')}</div>`); on(z, 'hour', hour); });
    }
    async function hour() {
      st.clear(); st.placePin(null); const A = w.trace[0].trains, B = w.trace[1].trains; let a = 0, b = 0;
      const q = d.set('happy', `<h2>${c.hourH}</h2><div class="race"><div class="r-off"><span>${C.ch6.names.off}</span><i></i><b>۰</b></div><div class="r-on"><span>${C.ch6.names.queue}</span><i></i><b>۰</b></div></div><div class="btns">${btn(c.skip, 'skip', 'alt small')}</div>`);
      const paint = () => { [['.r-off', a], ['.r-on', b]].forEach(([s, n]) => { $(s + ' i', q).style.setProperty('--w', n / 260); $(s + ' b', q).textContent = fa(n); }); };
      const end = () => { a = sum(A.map(r => r.left)); b = sum(B.map(r => r.left)); paint(); led.textContent = 'پایان ساعت'; $('.btns', q).innerHTML = ''; $('.btns', q).insertAdjacentHTML('beforebegin', `<p class="lead pop"><b>${t(c.hourRes, { a, b })}</b></p><p class="note">${c.hourP}</p>`); $('.btns', q).innerHTML = btn(c.gameBtn, 'game', '', 'left'); on(q, 'game', game); App.done(4); };
      let skipped = false; on(q, 'skip', () => { skipped = true; st.halt(); st.speed = 1; st.clear(); st.populate(Object.assign({}, B[5]), w.meta, { animate: false }); end(); });
      st.speed = 2.6;
      for (let k = 0; k < 6 && !skipped; k++) { led.textContent = `قطار ${fa(k + 1)} از ۶`; await st.playTrain(B[k], w.meta, { spread: 900, pause: 200, onBoard: () => { a += A[k].left; b += B[k].left; paint(); } }); }
      if (!skipped) { st.speed = 1; end(); }
    }

    /* the operator game: the model's own on/off rules, one situation at a time */
    function game() {
      st.halt(); $('.st', root).hidden = true; $('.bar', root).hidden = true; let i = 0, ok = 0;
      const queue = (n, cls) => `<span class="q ${cls || ''}">${Array.from({ length: n || 0 }, (_, x) => Art.figure(Sim.TYPES[(x * 7 + (x >> 2)) % 3])).join('')}</span>`;
      function show() {
        const k = c.cases[i];
        const q = d.set('idle', `<h2>${c.gameH}</h2><p class="lead">${c.gameP}</p><div class="op"><div class="op-door"><p class="led amber">${fa(k.time || 60)} ثانیه تا قطار</p></div>
          <div class="op-a"><b>${fa(k.a)} نفر / ۳۰ جا</b>${queue(k.a)}</div><div class="op-mid"><span class="op-sign">${Art.sign('off')}</span><span>۱۷ ثانیه راه</span></div>
          <div class="op-b ${k.lock ? 'is-w' : ''}">${k.stale ? `<b>؟ نفر / ۳۰ جا</b><p class="op-late">${Art.icon('clock')} آخرین خبر: ۲۰ دقیقه پیش</p>` : `<b>${fa(k.b)} نفر / ۳۰ جا</b>${k.lock ? `<p class="op-late">${Art.icon('lock')} ویژهٔ بانوان</p>` : ''}${queue(k.b)}`}</div></div>
          <div class="btns op-btns">${btn(c.onBtn, 'a1', 'mint', 'left')}${btn(c.offBtn, 'a0', 'alt')}<span class="note">${fa(i + 1)} از ${fa(c.cases.length)}</span></div>`);
        const ans = v => { const good = v === k.on; App.sound?.(good ? 'board' : 'miss'); if (good) ok++; d.mood(good ? 'happy' : 'sad'); $('.op-sign', q).innerHTML = Art.sign(k.on ? 'left' : 'off'); $('.op', q).classList.toggle('lit', k.on);
          $('.op-btns', q).innerHTML = `<p class="lead pop"><b>${good ? c.good : c.bad}</b> ${k.why}</p>${btn(i + 1 < c.cases.length ? 'بعدی' : 'نتیجه', 'n', 'small', 'left')}`; on(q, 'n', () => { i++; if (i < c.cases.length) show(); else fin(); }); $('[data-act=n]', q).focus({ preventScroll: true }); };
        on(q, 'a1', () => ans(true)); on(q, 'a0', () => ans(false));
      }
      function fin() {
        S.game = ok; App.save(); const r = ok === c.cases.length ? 2 : ok >= 4 ? 1 : 0;
        const q = d.set(r ? 'happy' : 'idle', `<h2>${t(c.gameEnd, { n: c.cases.length, s: ok, t: c.gameT[r] })}</h2>${more('این قانون‌ها توی مدل هم هستن؟', `<p>${tag('sim')} پر بودنِ مقصد، دسترسی، سقفِ ${fa(Sim.DEFAULTS.limit)} ثانیه پیاده‌روی، سهمیهٔ جابه‌جایی و دیر رسیدن عیناً توی کد هستن.</p><p>${tag('assume')} خاموش موندن موقعِ قطعِ اطلاعات، قاعده‌ایه که گزارش برای آزمایش میدانی پیشنهاد داده و شبیه‌سازی نشده. عددهای این بازی مثال‌ان.</p>`)}<div class="btns">${btn(c.stratBtn, 'st', '', 'left')}</div>`); on(q, 'st', strategies);
      }
      show(); d.el.scrollIntoView({ block: 'start', behavior: UI.reduced() ? 'auto' : 'smooth' });
    }

    /* off / queue / forecast on one train with uneven loads */
    function strategies() {
      const u = World.hour('uneven'), T = 4, runs = u.from(T).map(r => r.trains[T]), R = D.scenarios.ref_180_uneven, done = {}; let token = 0;
      $('.st', root).hidden = false; $('.bar', root).hidden = false; led.textContent = 'قطارِ ناجور'; st.speed = 1.5; st.clear(); st.layout();
      const q = d.set('think', `<h2>${c.stratH}</h2><p class="lead">${c.stratP}</p><div class="tri" role="group" aria-label="${c.stratH}">${Sim.POLICIES.map(k => `<button type="button" data-act="s" data-id="${k}" aria-pressed="false"><b>${c.strat[k][0]}</b><span>${c.strat[k][1]}</span><em data-r="${k}">${c.stratLeft}: ؟</em></button>`).join('')}</div><p class="tri-d" aria-hidden="true"></p><div class="tri-end"></div>`);
      st.populate(runs[0], u.meta, { animate: false });
      on(q, 's', async b => {
        const k = b.dataset.id, i = Sim.POLICIES.indexOf(k), r = runs[i], my = ++token; st.halt(); st.clear(); $$('[data-act=s]', q).forEach(x => x.setAttribute('aria-pressed', x === b)); $('.tri-d', q).textContent = c.strat[k][1];
        st.populate(r, u.meta, { animate: false, lanes: r.initial }); d.mood(k === 'off' ? 'off' : 'think');
        if (i) { st.showSigns(r, true); st.setCounts(r.demand.map((n, j) => ({ people: n, seats: r.forecast[j] }))); await st.wait(1300); if (r.final.some((x, z) => x !== r.initial[z])) await st.redistribute(r, r.final); }
        await st.arrive(r.supply); st.setCounts(r.queue.map((n, j) => ({ people: n, seats: r.supply[j] }))); await st.board(r); if (my !== token) return;
        done[k] = 1; $(`[data-r=${k}]`, q).textContent = `${c.stratLeft}: ${fa(r.left)}`; d.mood(k === 'off' ? 'sad' : k === 'queue' ? 'idle' : 'happy');
        if (Object.keys(done).length === 3 && !$('.tri-end', q).innerHTML) $('.tri-end', q).innerHTML = `<p class="lead pop">${t(c.stratAll, { a: fa(R.off.miss_events, 0), b: fa(R.queue.miss_events, 0), c: fa(R.forecast.miss_events, 0) })}</p>${more('تابلوی باخبر از کجا خبر داره؟', `<p>${tag('assume')} برآوردش ۶۰٪ عددِ واقعیِ قطار و ۴۰٪ میانگینِ همیشگیه. یعنی فرض کردیم یکی از قبل می‌دونه قطار با چه باری می‌رسه. پس این نتیجه «ارزشِ خبر داشتن» رو نشون می‌ده، نه سیستمی که همین فردا بشه نصب کرد.</p><p>${c.stratNote}</p>`)}`;
      });
    }
    return () => st.destroy();
  } };

  /* ================================================================ 5 — learning */
  App.chapters[5] = { mount(root) {
    const c = C.ch5, days = D.learning, order = Array.from({ length: 100 }, (_, i) => i).sort((a, b) => Math.sin(a * 91.7) - Math.sin(b * 91.7)), rank = []; order.forEach((p, r) => { rank[p] = r; });
    root.innerHTML = `<header class="ch-head who-head"><div class="who">${Art.sign('sad')}</div><div><h1>${c.h}</h1><p class="lead">${c.p}</p></div></header>
      <section class="learn"><div class="cal" aria-hidden="true"><i></i><i></i><span>روز</span><b>۱</b></div>
        <div class="hundred" role="img" aria-label="صد مسافر">${order.map((_, i) => `<span class="h">${Art.figure(Sim.TYPES[i * 5 % 3])}<em></em></span>`).join('')}</div>
        <ul class="groups">${Object.keys(c.groups).map(k => `<li class="g-${k}"><button type="button" data-act="g" data-id="${k}" aria-pressed="false"><b data-c="${k}"></b><span>${Art.icon(c.groups[k][1])}${c.groups[k][0]}</span><q>${c.groups[k][2]}</q></button></li>`).join('')}</ul></section>
      <section class="time"><div class="time-top"><p class="gain"><b></b> ${c.gain}</p>${tag('sim')}${tag('assume')}</div><div class="curve"></div><label class="sr" for="day">روز</label><input type="range" id="day" min="1" max="30" step="1" value="1"><div class="jump">${[1, 6, 30].map(x => btn(t(c.day, { d: x }), 'j', 'alt small').replace('data-act', `data-id="${x}" data-act`)).join('')}</div></section>
      <p class="lead stay"></p><p class="big">${c.msg}</p>
      ${more('فرمولِ عادت کردن', `<p>${c.assume}</p><p class="eq">q(d) = 0.65 − 0.50·e<sup>−(d−1)/5</sup> &nbsp;&nbsp; e(d) = 0.20·e<sup>−(d−1)/5</sup></p><p class="eq">understood = q(d) × [1 − e(d)]</p><ul><li>q: احتمالِ دیدنِ چراغ. e: احتمالِ اشتباه فهمیدن، فقط بین کسایی که دیدنش.</li><li>کسی که اشتباه بفهمه، توی مدل سر جاش می‌مونه.</li><li>روزهای ۱، ۴، ۶، ۱۱ و ۳۰ از فایل منتشرشدهٔ پژوهش‌ان؛ بقیه رو همین مدل با همون بذر و ۱۶۰ ساعت حساب کرده.</li><li>سریع‌تر یاد بگیرن (ثابتِ ۲ روز)، کاهشِ روزِ ششم به ${fa(D.scenarios.t2_d6.dq.gain, 1)} می‌رسه؛ کندتر (۱۰ روز)، به ${fa(D.scenarios.t10_d6.dq.gain, 1)}.</li></ul>`)}`;
    const H = $$('.h', root), input = $('#day', root), pct = x => Math.round(x * 100); let filter = null, prev = 0;
    function curve(d) {
      const box = $('.curve', root), W = box.clientWidth || 600, h = 120, x = i => W - 13 - (i - 1) / 29 * (W - 26), y = v => h - 12 - v / 38 * (h - 26), at = days[d - 1];
      box.innerHTML = `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" aria-hidden="true"><path d="M13 ${h - 12}H${W - 13}" stroke="var(--ink)" stroke-width="2" opacity=".3"/><path d="${days.map((q, i) => (i ? 'L' : 'M') + x(q.day) + ' ' + y(q.gain)).join('')}" fill="none" stroke="var(--ink)" stroke-width="2" opacity=".25"/><path d="${days.slice(0, d).map((q, i) => (i ? 'L' : 'M') + x(q.day) + ' ' + y(q.gain)).join('')}" fill="none" stroke="var(--mint)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${x(d)}" cy="${y(at.gain)}" r="8" fill="var(--mint)" stroke="var(--ink)" stroke-width="3"/></svg>`;
    }
    function draw() {
      const d = +input.value, q = days[d - 1], u = pct(q.understood), seen = pct(q.notice), m = Math.max(0, seen - u);
      H.forEach((n, i) => { const r = rank[i], s = r < u ? 'understood' : r < u + m ? 'misread' : 'unseen'; n.className = `h s-${s}${filter && filter !== s ? ' dim' : ''}`; });
      const n = { understood: u, misread: m, unseen: 100 - u - m }; Object.keys(n).forEach(k => { $(`[data-c=${k}]`, root).textContent = fa(n[k]); });
      $('.cal b', root).textContent = fa(d); count($('.gain b', root), prev, q.gain, 1, 350); prev = q.gain; $('.stay', root).textContent = t(c.stay, { m: fa(100 * q.moves / q.offers, 0) });
      $('.who', root).innerHTML = Art.sign(d < 4 ? 'sad' : d < 12 ? 'idle' : 'happy'); $$('.jump .btn', root).forEach(b => b.setAttribute('aria-pressed', +b.dataset.id === d)); input.setAttribute('aria-valuetext', `روز ${fa(d)}، ${fa(q.gain, 1)} ${c.gain}`); UI.paintRange(input); curve(d); if (d >= 20) App.done(5);
    }
    input.addEventListener('input', draw); let anim;
    on(root, 'j', b => { const to = +b.dataset.id; clearInterval(anim); if (UI.reduced()) { input.value = to; draw(); return; } anim = setInterval(() => { const v = +input.value; if (v === to) { clearInterval(anim); return; } input.value = v + Math.sign(to - v); draw(); }, 55); });
    on(root, 'g', b => { filter = filter === b.dataset.id ? null : b.dataset.id; $$('[data-act=g]', root).forEach(x => x.setAttribute('aria-pressed', x.dataset.id === filter)); draw(); });
    const rs = () => curve(+input.value); window.addEventListener('resize', rs); draw();
    return () => { clearInterval(anim); window.removeEventListener('resize', rs); };
  } };
})();
