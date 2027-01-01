/* app.js — state, chapter navigation (the metro line), door transition. Loaded last. */
(function () {
  'use strict';
  const C = window.CONTENT, App = window.App, { fa, t, el, $, $$ } = window.UI, KEY = 'vagonnama-journey', N = C.chapters.length;
  const blank = () => ({ at: 0, seen: {}, done: {} });
  App.state = blank();
  try { App.state = Object.assign(blank(), JSON.parse(sessionStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode: keep going without memory */ }
  App.save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(App.state)); } catch (e) { /* ignore */ } };
  App.reset = () => { App.state = blank(); App.save(); line(); };

  const main = $('#main'), stops = $('.stops'), where = $('.where'), doors = $('.doors'); let cleanup = null, current = -1, moving = false;
  stops.innerHTML = '<li class="fill" role="presentation" aria-hidden="true"></li>' + C.chapters.map((n, i) => `<li><button type="button" data-i="${i}"><i></i><span>${n}</span></button></li>`).join('');
  function line() {
    $$('button', stops).forEach((b, i) => { b.parentNode.classList.toggle('seen', !!App.state.seen[i]); if (i === current) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    $('.fill', stops).style.width = Math.max(0, current) / (N - 1) * 90 + '%';
    where.innerHTML = `<span>${t(C.ui.here, { a: fa(current + 1), b: fa(N) })}</span>${Art.icon('menu')}`;
  }
  stops.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { menu(false); App.go(+b.dataset.i); } });
  const menu = open => { stops.classList.toggle('open', open); where.setAttribute('aria-expanded', open); };
  where.setAttribute('aria-label', C.ui.menu); where.addEventListener('click', () => menu(!stops.classList.contains('open')));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
  $('.brand').addEventListener('click', () => App.go(0));

  function show(i) {
    if (cleanup) cleanup(); UI.hideTip(); current = i; App.state.at = i; App.state.seen[i] = 1; App.save(); document.body.dataset.ch = i; document.title = `${i ? C.chapters[i] + ' | ' : ''}${C.title} ${C.brand}`;
    main.innerHTML = ''; const box = el('<div class="chapter"></div>'); main.appendChild(box); cleanup = App.chapters[i].mount(box);
    if (i > 0 && i < N - 1) main.appendChild(el(`<nav class="next" aria-label="${C.ui.next}"><button type="button"></button></nav>`)); nextBar(); line(); window.scrollTo(0, 0); main.focus({ preventScroll: true });
    const n = $('.next button', main); if (n) n.addEventListener('click', () => App.go(i + 1));
  }
  function nextBar() { const b = $('.next button', main); if (!b) return; const ok = !!App.state.done[current]; b.className = ok ? 'btn' : 'quietbtn'; b.innerHTML = ok ? t(C.ui.goto, { x: C.chapters[current + 1] }) + Art.icon('left') : C.ui.skip; }
  App.done = i => { if (App.state.done[i] && i !== current) return; App.state.done[i] = 1; App.save(); if (i === current) nextBar(); };
  App.go = i => {
    i = Math.max(0, Math.min(N - 1, i)); if (moving || i === current) return;
    const set = () => { if (location.hash !== '#' + i) history.pushState(null, '', '#' + i); };
    if (current < 0 || UI.reduced()) { set(); show(i); return; }
    App.sound?.('close');
    moving = true; $('.doors .led').textContent = t(C.ui.goto, { x: C.chapters[i] }); doors.classList.add('shut');
    setTimeout(() => { set(); show(i); setTimeout(() => { doors.classList.remove('shut'); moving = false; }, 420); }, 460);
  };
  const fromHash = () => { const i = parseInt(location.hash.slice(1), 10); return Number.isInteger(i) && i >= 0 && i < N ? i : 0; };
  window.addEventListener('popstate', () => { const i = fromHash(); if (i !== current) show(i); });
  window.addEventListener('hashchange', () => { const i = fromHash(); if (i !== current) show(i); });

  const creator = C.creator;
  const contact = `<aside class="creator-card">
    <p>ارتباط با سازندهٔ تجربهٔ تعاملی</p>
    <div>
      <a href="https://github.com/${creator.github}" target="_blank" rel="noopener noreferrer" aria-label="گیت‌هاب" title="گیت‌هاب">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.1.82-.26.82-.58v-2.23c-3.34.72-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.21.09 1.85 1.24 1.85 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.66-.31-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18a4.63 4.63 0 0 1 1.24 3.22c0 4.61-2.81 5.62-5.49 5.92.43.37.82 1.1.82 2.22v3.3c0 .32.22.69.83.57A12 12 0 0 0 12 .5Z"/></svg>
      </a>
      <a href="https://t.me/${creator.telegram}" target="_blank" rel="noopener noreferrer" aria-label="تلگرام" title="تلگرام">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.2 2.8 1.6 10.7q-1.6.7.1 1.3l5.2 1.6 12.2-7.7q.8-.4.3.2l-10 9-.4 5.3q.7 0 1.1-.5l2.5-2.4 5.3 3.9q1.5.8 1.9-.9l3.4-16.2q.3-2-1-1.5Z"/></svg>
      </a>
    </div>
  </aside>`;
  const footer = el(`<footer class="project-footer">
    <button type="button" aria-haspopup="dialog">دربارهٔ پروژه</button>
    <dialog aria-labelledby="about-title">
      <form method="dialog"><button aria-label="بستن">×</button></form>
      <h2 id="about-title">دربارهٔ واگن‌نما</h2>
      <p>${C.about}</p>
      <ul class="about-team" aria-label="اعضای گروه">${C.team.map(member => `<li>${Art.mascot(member.mascot)}<b>${member.name}</b></li>`).join('')}</ul>
      <div class="about-course"><img src="assets/sharif.png" alt="دانشگاه صنعتی شریف" width="44" height="44"><p>${C.course}</p></div>
      ${contact}
    </dialog>
  </footer>`);
  main.after(footer);
  const about = $('dialog', footer);
  $('button', footer).addEventListener('click', () => about.showModal());
  App.creatorCard = contact;
  show(fromHash());
})();
