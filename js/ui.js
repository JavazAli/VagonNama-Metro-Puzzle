/* ui.js — small helpers shared by all chapters: Persian numbers, tags, details, counters and charts. */
(function () {
  'use strict';
  const FA = '۰۱۲۳۴۵۶۷۸۹';
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* fa(1234.5, 1) → ۱٬۲۳۴٫۵ ; digits are fixed when given, otherwise the number is shown as is. */
  function fa(n, digits) {
    if (n === null || n === undefined || Number.isNaN(n)) return '–';
    let s = typeof n === 'number' ? (digits === undefined ? String(Math.round(n * 1000) / 1000) : (Math.abs(n) < .5 * Math.pow(10, -digits) ? 0 : n).toFixed(digits)) : String(n);
    if (typeof n === 'number') { const neg = s[0] === '-'; if (neg) s = s.slice(1); let [i, d] = s.split('.'); i = i.replace(/\B(?=(\d{3})+$)/g, '٬'); s = (neg ? '\u2212' : '') + i + (d ? '٫' + d : ''); if (neg) s = '\u200E' + s; }
    return s.replace(/\d/g, d => FA[d]);
  }
  const t = (str, vars) => str.replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? (typeof vars[k] === 'number' ? fa(vars[k]) : vars[k]) : m));
  function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* Provenance label: is this a field observation, an assumption, a model output, a drawing or a what-if? */
  const tag = kind => { const c = window.CONTENT.tags[kind]; return `<button type="button" class="tag tag-${kind}" data-tag="${kind}" aria-label="${c.name}: ${c.text}">${Art.icon(c.icon)}${c.name}</button>`; };
  const more = (title, html, cls) => `<details class="more ${cls || ''}"><summary>${title}</summary><div class="more-in">${html}</div></details>`;
  const btn = (label, act, cls, icon) => `<button type="button" class="btn ${cls || ''}" data-act="${act}">${label}${icon ? Art.icon(icon) : ''}</button>`;

  function count(node, from, to, digits, ms) {
    if (!node) return; if (node._c) cancelAnimationFrame(node._c);
    if (reduced() || from === to) { node.textContent = fa(to, digits); return; }
    const t0 = performance.now(), d = ms || 700;
    (function f(now) { const k = Math.min(1, Math.max(0, (now - t0) / d)), e = 1 - Math.pow(1 - k, 3); node.textContent = fa(from + (to - from) * e, digits); if (k < 1) node._c = requestAnimationFrame(f); })(t0);
  }

  /* ---------------------------------------------------------------- floating tip (tags, chart marks) */
  let tip;
  function showTip(html, x, y) {
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'status'); document.body.appendChild(tip); }
    tip.innerHTML = html; tip.classList.add('on'); const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; tip.style.top = (y - h - 14 < 8 ? y + 20 : y - h - 14) + 'px';
  }
  const hideTip = () => tip && tip.classList.remove('on');
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-tag]');
    if (b) { const r = b.getBoundingClientRect(), c = window.CONTENT.tags[b.dataset.tag]; showTip(`<b>${c.name}</b> ${c.text}`, r.left + r.width / 2, r.top); e.stopPropagation(); } else hideTip();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTip(); });
  window.addEventListener('scroll', hideTip, { passive: true });

  /* ---------------------------------------------------------------- line chart over tested levels
   * levels: [{label, value}] ; series: [{key, name, color, points:[{gain, low, high}]}]
   * Lines only join levels that were simulated. Nothing between the dots is claimed as data. */
  function levelChart(box, cfg) {
    const W = box.clientWidth || 560, H = cfg.height || 270, L = 40, R = 18, T = 26, B = 46, n = cfg.levels.length;
    const max = cfg.max, xs = i => W - R - 24 - (n === 1 ? .5 : i / (n - 1)) * (W - L - R - 48), y = v => H - B - v / max * (H - T - B); // RTL: levels run right to left
    let s = '';
    for (let v = 0; v <= max; v += cfg.step) s += `<path d="M${L} ${y(v)}H${W - R}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" class="ax" text-anchor="end" direction="ltr">${fa(v)}</text>`;
    if (cfg.threshold) s += `<path d="M${L} ${y(cfg.threshold)}H${W - R}" class="thr"/><text x="${L + 4}" y="${y(cfg.threshold) - 5}" class="ax thr-t" text-anchor="start" direction="ltr">${cfg.thresholdLabel}</text>`;
    cfg.levels.forEach((l, i) => { s += `<text x="${xs(i)}" y="${H - B + 20}" class="ax ${i === cfg.active ? 'on' : ''}" text-anchor="middle">${l.label}</text>`; });
    s += `<text x="${W - R}" y="${H - 6}" class="ax" text-anchor="start">${cfg.xLabel || ''}</text>`;
    s += `<rect class="cur" x="${xs(cfg.active) - 21}" y="${T - 12}" width="42" height="${H - T - B + 12}" rx="8"/>`;
    cfg.series.forEach(q => {
      s += `<path d="${q.points.map((p, i) => (i ? 'L' : 'M') + xs(i) + ' ' + y(p.gain)).join('')}" fill="none" stroke="${q.color}" stroke-width="2.5" ${q.dash ? 'stroke-dasharray="6 5"' : ''}/>`;
      q.points.forEach((p, i) => { s += `<path d="M${xs(i)} ${y(Math.max(0, p.low))}V${y(p.high)}" stroke="${q.color}" stroke-width="2" opacity=".45"/><circle cx="${xs(i)}" cy="${y(p.gain)}" r="${i === cfg.active ? 7 : 4.5}" fill="${q.color}" stroke="var(--card)" stroke-width="2"/>`; });
    });
    // direct value labels only on the active level, kept apart when the two values are close
    const at = cfg.series.map(q => ({ q, v: q.points[cfg.active].gain, y: y(q.points[cfg.active].gain) })).sort((a, b) => a.y - b.y);
    at.forEach((a, i) => { const up = i === 0 && at.length > 1; s += `<text x="${xs(cfg.active)}" y="${at.length === 1 || up ? a.y - 13 : a.y + 23}" class="val" text-anchor="middle">${fa(a.v, 1)}</text>`; });
    cfg.levels.forEach((l, i) => { s += `<rect class="hit" data-i="${i}" x="${xs(i) - Math.min(40, W / n / 2)}" y="0" width="${Math.min(80, W / n)}" height="${H}" fill="transparent"/>`; });
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${cfg.aria}">${s}</svg>`;
    $$('.hit', box).forEach(h => {
      const i = +h.dataset.i;
      h.addEventListener('click', () => cfg.onPick && cfg.onPick(i));
      h.addEventListener('pointermove', e => showTip(`<b>${cfg.levels[i].label}</b>` + cfg.series.map(q => `<span><i style="background:${q.color}"></i>${q.name}: <b>${fa(q.points[i].gain, 1)}</b> <small>(${fa(q.points[i].low, 1)} تا ${fa(q.points[i].high, 1)})</small></span>`).join(''), e.clientX, e.clientY));
      h.addEventListener('pointerleave', hideTip);
    });
  }
  const legend = list => `<ul class="legend">${list.map(s => `<li><i style="background:${s.color}"></i>${s.name}</li>`).join('')}</ul>`;

  /* Range input with a real label, live value and evenly spaced stops. */
  function range(o) {
    return `<div class="rng" data-key="${o.key}"><label for="r-${o.key}">${o.label}</label><output id="o-${o.key}"></output>
      <input type="range" id="r-${o.key}" min="${o.min}" max="${o.max}" step="${o.step}" value="${o.value}">${o.ends ? `<span class="ends"><i>${o.ends[0]}</i><i>${o.ends[1]}</i></span>` : ''}${o.hint ? `<small>${o.hint}</small>` : ''}</div>`;
  }
  const paintRange = r => r.style.setProperty('--f', ((r.value - r.min) / (r.max - r.min) * 100) + '%');
  document.addEventListener('input', e => { if (e.target.type === 'range') paintRange(e.target); });

  window.UI = { fa, t, el, $, $$, tag, more, btn, count, showTip, hideTip, levelChart, legend, range, paintRange, reduced };
})();
