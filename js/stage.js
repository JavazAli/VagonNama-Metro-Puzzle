/*
 * stage.js — the reusable top-down platform.
 *
 * The scene (train, floor, escalators, signs) is SVG/HTML; the crowd is drawn on a canvas so several hundred
 * passengers can move at once. Everything is driven by the passenger-level records of simulation.js:
 * one figure = one simulated passenger, standing in the section the model chose, boarding if the model boarded them.
 *
 * Wide screens: the train runs across the top, car 1 on the right. Narrow screens: the whole scene is
 * rebuilt vertically, train on the right-hand side and queues growing to the left.
 */
(function () {
  'use strict';
  const Sim = window.MetroSim, S = Sim.S, POS = Sim.POSITION, WID = Sim.WIDTH, WOMEN = Sim.WOMEN;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const hash = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const fa = n => window.UI.fa(n);

  class Stage {
    constructor(root, opts) {
      this.o = Object.assign({ person: 14, label: 'سکوی مترو از بالا', compact: false }, opts);
      this.root = root; root.classList.add('stage');
      root.innerHTML = '<div class="stage-svg"></div><canvas aria-hidden="true"></canvas><div class="stage-ui"></div>';
      this.svgBox = root.children[0]; this.cv = root.children[1]; this.ui = root.children[2]; this.c = this.cv.getContext('2d');
      this.agents = new Map(); this.supply = null; this.trainPos = -1; this.trainAnim = null; this.dead = false;
      this.speed = 1; this.focus = null; this.fog = null; this.zoneCb = null; this.signs = {}; this.waits = new Set(); this.taken = [];
      this.live = document.createElement('p'); this.live.className = 'sr'; this.live.setAttribute('aria-live', 'polite'); root.appendChild(this.live);
      this.layout();
      this.ro = new ResizeObserver(() => { if (Math.abs(root.clientWidth - this.W) > 2) { this.layout(); this.snap(); } }); this.ro.observe(root);
      this.visible = true;
      this.io = new IntersectionObserver(e => { this.visible = e[0].isIntersecting; if (this.visible) this.kick(); }); this.io.observe(root);
      this.loop = this.loop.bind(this); this.kick();
    }
    destroy() { this.dead = true; this.ro.disconnect(); this.io.disconnect(); this.waits.forEach(w => { clearTimeout(w.t); }); this.waits.clear(); }

    /* ---------------------------------------------------------------- geometry */
    layout() {
      const W = this.W = Math.max(260, this.root.clientWidth || 800), v = this.vertical = W < 700;
      if (v) {
        this.unit = Math.max(66, Math.min(84, (window.innerHeight - 320) / 7.2)); if (this.o.compact) this.unit = 58;
        this.trainT = 72; this.H = Math.round(this.unit * 7 + 24); this.edge = W - this.trainT - 6; this.wall = 34;
        this.depth = this.edge - this.wall - 12; this.p0 = Math.min(11.5, this.o.person);
      } else {
        this.unit = (W - 28) / 7; this.trainT = Math.max(66, Math.min(94, this.unit * .56)); this.wall = 46;
        this.depth = this.o.compact ? 132 : Math.max(176, Math.min(214, this.unit * 1.25)); this.edge = this.trainT + 8;
        this.H = Math.round(this.edge + 12 + this.depth + this.wall); this.p0 = Math.min(this.o.person, Math.max(9.5, this.unit / 11));
      }
      this.p = this.p0;
      this.root.style.height = this.H + 'px'; this.root.classList.toggle('is-vertical', v);
      const d = Math.min(3, window.devicePixelRatio || 1); this.cv.width = W * d; this.cv.height = this.H * d;
      this.cv.style.width = W + 'px'; this.cv.style.height = this.H + 'px'; this.dpr = d;
      this.fit(); this.drawScene(); this.drawUI();
    }
    pt(along, depth) { // along: train position in car units; depth: px away from the platform edge
      return this.vertical ? { x: this.edge - 12 - depth, y: 12 + (along - .5) * this.unit } : { x: this.W - 14 - (along - .5) * this.unit, y: this.edge + 12 + depth };
    }
    box(a0, a1, d0, d1) { const p = this.pt(a0, d0), q = this.pt(a1, d1); return { x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), w: Math.abs(p.x - q.x), h: Math.abs(p.y - q.y) }; }
    span(j) { return [POS[j] - WID[j] / 2, POS[j] + WID[j] / 2]; }

    drawScene() {
      const { W, H, vertical: v } = this, r = b => `x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" width="${b.w.toFixed(1)}" height="${b.h.toFixed(1)}"`;
      let s = `<defs><pattern id="hatch${this.uid = Stage.n = (Stage.n || 0) + 1}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#F0DDEB"/><rect width="3" height="9" fill="#E4C8DF"/></pattern>
        <pattern id="tile${this.uid}" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="#EFE2C8"/><path d="M0 .5h26M.5 0v26" stroke="#E2D2B2" stroke-width="1"/><rect x="5" y="7" width="2" height="2" fill="#DCC9A5"/><rect x="17" y="18" width="2" height="2" fill="#DCC9A5"/></pattern>
        <pattern id="tac${this.uid}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#F5B52E"/><circle cx="4" cy="4" r="1.7" fill="#C98500"/></pattern></defs>`;
      // track bed
      const track = v ? { x: this.edge, y: 0, w: W - this.edge, h: H } : { x: 0, y: 0, w: W, h: this.edge };
      s += `<rect ${r(track)} fill="#2A3357"/>`;
      const n = Math.ceil((v ? H : W) / 22);
      for (let i = 0; i < n; i++) s += v ? `<rect x="${this.edge + 10}" y="${i * 22 + 6}" width="${this.trainT - 14}" height="6" fill="#3A4470"/>` : `<rect x="${i * 22 + 6}" y="10" width="6" height="${this.trainT - 14}" fill="#3A4470"/>`;
      [.28, .72].forEach(q => { const o = q * this.trainT; s += v ? `<rect x="${this.edge + o}" y="0" width="3" height="${H}" fill="#8D96BF"/>` : `<rect x="0" y="${o}" width="${W}" height="3" fill="#8D96BF"/>`; });
      // floor
      const floor = v ? { x: 0, y: 0, w: this.edge, h: H } : { x: 0, y: this.edge, w: W, h: H - this.edge };
      s += `<rect ${r(floor)} fill="url(#tile${this.uid})"/>`;
      [[.5, 2], [6, 7.5]].forEach(([a, b]) => { const q = this.box(a, b, 0, this.depth); s += `<rect ${r(q)} fill="url(#hatch${this.uid})" opacity=".85"/>`; });
      const tac = v ? { x: this.edge - 10, y: 0, w: 10, h: H } : { x: 0, y: this.edge, w: W, h: 10 };
      s += `<rect ${r(tac)} fill="url(#tac${this.uid})"/>`;
      for (let j = 0; j < S - 1; j++) { const a = POS[j] + WID[j] / 2, p = this.pt(a, 4), q = this.pt(a, this.depth); const strong = j === 1 || j === 6; s += `<path d="M${p.x} ${p.y}L${q.x} ${q.y}" stroke="${strong ? '#A7679B' : '#CDB98F'}" stroke-width="${strong ? 2.5 : 1.5}" ${strong ? '' : 'stroke-dasharray="2 7" stroke-linecap="round"'}/>`; }
      // back wall and the two entrances (1.5 and 6.5 in the model)
      const wall = v ? { x: 0, y: 0, w: this.wall, h: H } : { x: 0, y: H - this.wall, w: W, h: this.wall };
      s += `<rect ${r(wall)} fill="#1A2342"/>`;
      [1.5, 6.5].forEach(a => {
        const c = this.pt(a, 0), L = v ? 46 : 64;
        if (v) { s += `<rect x="0" y="${c.y - L / 2}" width="${this.wall + 5}" height="${L}" rx="5" fill="#C9CEE4" stroke="#1A2342" stroke-width="3"/>`; for (let i = 1; i < 5; i++) s += `<path class="esc" d="M${i * 7} ${c.y - L / 2 + 5}v${L - 10}" stroke="#7079A5" stroke-width="3"/>`; }
        else { s += `<rect x="${c.x - L / 2}" y="${H - this.wall - 5}" width="${L}" height="${this.wall + 5}" rx="5" fill="#C9CEE4" stroke="#1A2342" stroke-width="3"/>`; for (let i = 1; i < 7; i++) s += `<path class="esc" d="M${c.x - L / 2 + 6} ${H - this.wall - 2 + i * 7}h${L - 12}" stroke="#7079A5" stroke-width="3"/>`; }
      });
      s += `<g class="lane-hl"></g><g class="train">${this.trainSVG()}</g><g class="flows"></g>`;
      this.svgBox.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${this.o.label}">${s}</svg>`;
      this.svg = this.svgBox.firstChild; this.trainG = this.svg.querySelector('.train'); this.flowG = this.svg.querySelector('.flows'); this.hlG = this.svg.querySelector('.lane-hl');
      this.moveTrain();
    }
    trainSVG() {
      const v = this.vertical, u = this.unit, T = this.trainT, uid = this.uid; let s = '';
      for (let i = 1; i <= 7; i++) {
        const p = this.pt(i, 0), g = 2.5, L = u - g * 2;
        const x = v ? this.edge + 5 : p.x - L / 2, y = v ? p.y - L / 2 : 4, w = v ? T - 8 : L, h = v ? L : T - 8, end = i === 1 || i === 7;
        s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${end ? 15 : 7}" fill="#FFFAEE" stroke="#1A2342" stroke-width="3"/>`;
        // far side: seats already taken by riders who stay on board
        s += v ? `<rect x="${x + w - 15}" y="${y + 6}" width="9" height="${h - 12}" rx="3" fill="#D9D3C4"/>` : `<rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="10" rx="3" fill="#D9D3C4"/>`;
        s += v ? `<rect x="${x + w - 5}" y="${y + 1.5}" width="4" height="${h - 3}" fill="#FF5A1F"/>` : `<rect x="${x + (end ? 10 : 1.5)}" y="${y + 1.5}" width="${w - (end ? 20 : 3)}" height="3" fill="#FF5A1F"/>`;
        [.27, .73].forEach(q => { s += v ? `<rect class="door" x="${x - 3}" y="${y + h * q - 8}" width="6" height="16" fill="#FF5A1F" stroke="#1A2342" stroke-width="1.5"/>` : `<rect class="door" x="${x + w * q - 11}" y="${y + h - 3}" width="22" height="6" fill="#FF5A1F" stroke="#1A2342" stroke-width="1.5"/>`; });
      }
      [[.5, 1.5], [1.5, 2], [6, 6.5], [6.5, 7.5]].forEach(([a, b]) => { // women-only part: one and a half cars at each end
        const p = this.pt(a, 0), q = this.pt(b, 0);
        s += v ? `<rect x="${this.edge + 9}" y="${p.y + 7}" width="${T - 28}" height="${q.y - p.y - 14}" rx="4" fill="url(#hatch${uid})" opacity=".8"/>` : `<rect x="${q.x + 7}" y="20" width="${p.x - q.x - 14}" height="${T - 30}" rx="4" fill="url(#hatch${uid})" opacity=".8"/>`;
      });
      return s;
    }
    drawUI() {
      const v = this.vertical; this.ui.innerHTML = '';
      this.zones = []; this.fogs = [];
      for (let j = 0; j < S; j++) {
        const [a, b] = this.span(j), q = this.box(a, b, -2, this.depth), z = document.createElement('button');
        z.type = 'button'; z.className = 'zone' + (WOMEN[j] ? ' zone-w' : ''); z.style.cssText = `left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px`;
        z.setAttribute('aria-label', `بخش ${fa(j + 1)}${WOMEN[j] ? '، ویژهٔ بانوان' : '، عمومی'}`); z.innerHTML = `<b>${fa(j + 1)}</b>`;
        z.addEventListener('click', () => { if (this.zoneCb) this.zoneCb(j); }); z.tabIndex = -1; z.disabled = !this.zoneCb;
        this.ui.appendChild(z); this.zones.push(z);
        const f = document.createElement('div'); f.className = 'fog'; f.style.cssText = z.style.cssText; f.innerHTML = `<i>${Art.icon('ask')}</i>`; this.ui.insertBefore(f, z); this.fogs.push(f);
        const la = j === 1 ? 1.87 : j === 7 ? 6.13 : POS[j], wallPt = v ? { x: 2, y: this.pt(la, 0).y } : { x: this.pt(la, 0).x, y: this.H - this.wall + 8 };
        const led = document.createElement('div'); led.className = 'led-mini'; led.style.cssText = v ? `left:${wallPt.x}px;top:${wallPt.y - 13}px` : `left:${wallPt.x - 21}px;top:${wallPt.y}px`;
        this.ui.appendChild(led); z.led = led;
        const cnt = document.createElement('div'); cnt.className = 'cnt'; const m = this.box(a, b, 0, this.depth);
        cnt.style.cssText = v ? `left:${this.wall + 8}px;top:${m.y + m.h / 2 - 11}px` : `left:${m.x + m.w / 2}px;top:${this.H - this.wall - 27}px`; this.ui.appendChild(cnt); z.cnt = cnt;
      }
      [[1.25, 'ویژهٔ بانوان'], [6.75, 'ویژهٔ بانوان']].forEach(([a, t]) => {
        const p = this.pt(a, 0), d = document.createElement('span'); d.className = 'w-tag'; d.textContent = t;
        d.style.cssText = v ? `left:${this.W - 13}px;top:${p.y}px` : `left:${p.x}px;top:8px`; this.ui.appendChild(d);
      });
      if (this.fog) this.setFog(this.fog); if (this.zoneCb) this.enableZones(this.zoneCb); this.setSigns(this.signs); if (this.counts) this.setCounts(this.counts); if (this.pin) this.placePin(this.pin.a, this.pin.text, this.pin.cls);
    }

    /* ---------------------------------------------------------------- crowd layout */
    fit() { // shrink figures a little if the longest queue would not fit on the platform
      const n = this.laneCounts || []; let p = this.p0;
      for (let t = 0; t < 14; t++) { const ok = n.every((m, j) => { const cols = this.cols(j, p); return Math.ceil(m / cols) * (p + 1.8) < this.depth - (this.vertical ? 14 : 34); }); if (ok) break; p *= .95; }
      this.p = p;
    }
    cols(j, p) { return Math.max(1, Math.floor((WID[j] * this.unit - 10) / (p + 1.8))); }
    lanePoint(j, rank, id, count) {
      const cell = this.p + 1.8, cols = this.cols(j, this.p), row = Math.floor(rank / cols), k = rank % cols;
      const inRow = Math.min(cols, count - row * cols), off = (k - (inRow - 1) / 2) * cell;
      return this.pt(POS[j] + off / this.unit + (hash(id) - .5) * 1.6 / this.unit, 9 + this.p * .5 + row * cell + (hash(id + 9) - .5) * 1.8);
    }
    slotPoint(j, i) {
      const T = this.trainT, cell = this.slot(), inner = WID[j] * this.unit - 16, cols = Math.max(1, Math.floor(inner / cell)), rows = Math.max(1, Math.floor((T - (this.vertical ? 30 : 34)) / cell));
      const row = i % rows, col = Math.floor(i / rows), total = Math.ceil((this.supply ? this.supply[j] : 30) / rows), a = POS[j] + ((col - (total - 1) / 2) * cell) / this.unit;
      const p = this.pt(a, 0), d = 12 + row * cell;
      return this.vertical ? { x: this.edge + 2 + d, y: p.y, cols } : { x: p.x, y: this.trainT - 2 - d, cols };
    }
    slot() { // same spacing in all sections, small enough for the fullest one
      let cell = this.vertical ? 8.4 : 10.5; if (!this.supply) return cell;
      const T = this.trainT - (this.vertical ? 30 : 34);
      for (let t = 0; t < 20; t++) { if (this.supply.every((s, j) => Math.ceil(s / Math.max(1, Math.floor(T / cell))) * cell <= WID[j] * this.unit - 12)) break; cell *= .95; }
      return cell;
    }
    doorPoint(j, near) {
      let best = null; const car = Math.round(POS[j] + (WID[j] < 1 ? (POS[j] % 1 > .5 ? .25 : -.25) : 0));
      [car - .23, car + .23].forEach(a => { const [x, y] = this.span(j); if (a < x || a > y) return; const p = this.pt(a, -4), d = Math.hypot(p.x - near.x, p.y - near.y); if (!best || d < best.d) best = { x: p.x, y: p.y, d }; });
      return best || this.pt(POS[j], -4);
    }
    entrance(origin, id) { return this.pt(origin + (hash(id + 3) - .5) * .34, this.depth + 14); }

    /* ---------------------------------------------------------------- agents */
    target(a) {
      if (a.at === 'lane') return this.lanePoint(a.j, a.rank, a.id, this.laneCounts[a.j]);
      if (a.at === 'seat') return this.slotPoint(a.j, a.seat);
      return this.entrance(a.origin, a.id);
    }
    snap() { this.agents.forEach(a => { const p = this.target(a); a.x = p.x; a.y = p.y; a.q = []; }); this.kick(); }
    walk(a, pts, t0, pxPerMs) {
      let x = a.q.length ? a.q[a.q.length - 1].x : a.x, y = a.q.length ? a.q[a.q.length - 1].y : a.y, t = Math.max(t0, a.q.length ? a.q[a.q.length - 1].t1 : t0);
      pts.forEach(p => { const d = Math.hypot(p.x - x, p.y - y), dur = Math.max(60, d / pxPerMs); a.q.push({ x0: x, y0: y, x: p.x, y: p.y, t0: t, t1: t + dur }); x = p.x; y = p.y; t += dur; });
      return t;
    }
    /* Put the passengers of a train record on the platform. New arrivals walk in from their own entrance. */
    populate(rec, meta, opt) {
      opt = Object.assign({ spread: 2600, animate: true, lanes: rec.initial }, opt);
      const lanes = opt.lanes, counts = new Array(S).fill(0), seen = new Set(); lanes.forEach(j => counts[j]++);
      this.laneCounts = counts; this.fit(); this.rec = rec;
      const rank = new Array(S).fill(0), now = performance.now(); let last = now; const anim = opt.animate && !reduced();
      rec.ids.forEach((id, x) => {
        seen.add(id); const m = meta(id), j = lanes[x]; let a = this.agents.get(id), fresh = !a;
        if (!a) { a = { id, type: Sim.TYPES[rec.types[x]], access: rec.access[x], origin: m.origin, late: m.late, understood: m.understood, noticed: m.noticed, q: [], scale: 1, mood: 'calm' }; const e = this.entrance(a.origin, id); a.x = e.x; a.y = e.y; this.agents.set(id, a); }
        a.type = Sim.TYPES[rec.types[x]]; a.x0 = x; a.at = 'lane'; a.j = j; a.rank = rank[j]++; a.scale = 1; a.hide = false; a.old = x < rec.old;
        if (a.old && a.mood !== 'angry') a.mood = 'angry'; if (!a.old) a.mood = 'calm';
        const p = this.target(a);
        if (!anim) { a.x = p.x; a.y = p.y; a.q = []; return; }
        const start = now + (fresh ? (a.late ? .72 + hash(id) * .28 : hash(id) * .74) * opt.spread / this.speed : 0);
        a.wait = fresh ? start : 0;
        const mid = fresh ? [this.pt(m.origin + (POS[j] - m.origin) * .22, this.depth * (.82 - hash(id + 5) * .16)), this.pt(POS[j], this.depth * (.66 - hash(id + 6) * .1))] : [];
        last = Math.max(last, this.walk(a, mid.concat([p]), start, .26 * this.speed * (this.unit / 110 + .35)));
      });
      this.agents.forEach((a, id) => { if (!seen.has(id)) this.agents.delete(id); });
      this.kick(); return this.wait(last - now + 80, true);
    }
    /* Re-queue everybody after the sign has moved some passengers. */
    redistribute(rec, lanes, slow) {
      const counts = new Array(S).fill(0); lanes.forEach(j => counts[j]++); this.laneCounts = counts; this.fit();
      const rank = new Array(S).fill(0), now = performance.now(); let last = now;
      rec.ids.forEach((id, x) => {
        const a = this.agents.get(id), moved = a.j !== lanes[x]; a.j = lanes[x]; a.rank = rank[a.j]++; a.moved = a.moved || moved;
        const p = this.target(a);
        if (reduced()) { a.x = p.x; a.y = p.y; return; }
        if (moved) { const d = this.depth * .8; const from = this.vertical ? { x: this.pt(1, d).x, y: a.y } : { x: a.x, y: this.pt(1, d).y }; last = Math.max(last, this.walk(a, [from, this.pt(POS[a.j], d), p], now + hash(id) * 500, (slow ? .11 : .22) * this.speed)); }
        else last = Math.max(last, this.walk(a, [p], now + (slow ? 900 : 300), .12 * this.speed));
      });
      this.kick(); return this.wait(last - now + 60, true);
    }
    moveTrain() { if (!this.trainG) return; const o = this.trainPos * (this.vertical ? this.H + 60 : this.W + 60); this.trainOff = o; this.trainG.setAttribute('transform', this.vertical ? `translate(0 ${-o})` : `translate(${o} 0)`); }
    slideTrain(from, to, ms) {
      this.trainPos = from; this.moveTrain(); if (reduced()) { this.trainPos = to; this.moveTrain(); this.kick(); return this.wait(60); }
      if (from === -1 && this.speed < 2) window.App.sound?.('roll');
      if (to === 1 && this.speed < 2) window.App.sound?.('depart');
      const t0 = performance.now(), d = ms / this.speed; this.trainAnim = { from, to, t0, d }; this.kick(); return this.wait(d + 40, true);
    }
    arrive(supply) { this.supply = supply.slice(); this.taken = new Array(S).fill(0); this.svg.classList.remove('open'); return this.slideTrain(-1, 0, 1500).then(() => { this.svg.classList.add('open'); return this.wait(260); }); }
    board(rec) {
      const now = performance.now(), taken = new Array(S).fill(0); let last = now; const start = now + 120;
      rec.ids.forEach((id, x) => {
        const j = rec.via[x], a = this.agents.get(id); if (j < 0 || !a) return;
        const direct = j === (rec.final[x]); a.at = 'seat'; a.j = j; a.seat = taken[j]++; a.mood = 'happy';
        const p = this.target(a);
        if (reduced()) { a.x = p.x; a.y = p.y; a.scale = .62; a.q = []; return; }
        const d = this.doorPoint(j, a), t = start + (a.seat * 34 + (direct ? 0 : 900)) / this.speed; a.shrinkAt = t;
        last = Math.max(last, this.walk(a, [d, p], t, .3 * this.speed));
      });
      this.kick();
      return this.wait(last - now + 120, true).then(() => {
        let missed = false;
        rec.ids.forEach((id, x) => {
          const agent = this.agents.get(id);
          if (agent && rec.via[x] < 0) {
            agent.mood = 'angry';
            missed = true;
          }
        });
        if (missed && this.speed < 2 && this.root.isConnected) {
          window.App.sound?.('grumble');
        }
        this.kick();
      });
    }
    depart() {
      this.svg.classList.remove('open');
      return this.slideTrain(0, 1, 1500).then(() => { this.agents.forEach((a, id) => { if (a.at === 'seat') this.agents.delete(id); }); this.supply = null; this.trainPos = -1; this.moveTrain(); this.kick(); });
    }
    clear() { this.agents.clear(); this.supply = null; this.trainPos = -1; this.trainAnim = null; this.moveTrain(); this.setSigns({}); this.setCounts(null); this.clearFlows(); this.focus = null; this.svg.classList.remove('open'); this.ui.querySelectorAll('.bubble').forEach(b => b.remove()); this.kick(); }

    /* One full train: arrivals, optional sign, boarding, departure. */
    async playTrain(rec, meta, opt) {
      opt = opt || {};
      await this.populate(rec, meta, { spread: opt.spread || 1500 });
      const active = rec.signs.filter(s => s.moved.length);
      if (rec.signs.length) { this.showSigns(rec); if (active.length) { await this.wait(260); await this.redistribute(rec, rec.final); } this.clearFlows(); }
      await this.arrive(rec.supply);
      await this.board(rec);
      if (opt.onBoard) opt.onBoard(rec);
      if (opt.react && rec.left) window.App.sound?.('grump');
      await this.wait(opt.pause || 350);
      this.setSigns({});
      await this.depart();
    }

    /* ---------------------------------------------------------------- signs, counts, highlights */
    dirOf(i, j) { return this.vertical ? (POS[j] > POS[i] ? 'down' : 'up') : (POS[j] > POS[i] ? 'left' : 'right'); }
    setSigns(map) { this.signs = map || {}; this.zones.forEach((z, j) => { const t = this.signs[j]; z.led.className = 'led-mini' + (t === undefined ? '' : t === null ? ' is-idle' : ' is-on'); z.led.innerHTML = t === undefined ? '' : t === null ? '<i></i>' : Art.icon(this.dirOf(j, t)); }); }
    showSigns(rec, withFlow) {
      const map = {}; for (let j = 0; j < S; j++) map[j] = null; this.clearFlows();
      rec.signs.forEach(s => { if (s.to >= 0 && s.quota > 0) { map[s.from] = s.to; if (withFlow !== false && s.moved.length) this.flow(s.from, s.to, s.moved.length); } }); this.setSigns(map);
    }
    flow(i, j, n) {
      const d = this.depth * .86, a = this.pt(POS[i], d), b = this.pt(POS[j], d), v = this.vertical, bend = v ? `${a.x - 20} ${(a.y + b.y) / 2}` : `${(a.x + b.x) / 2} ${a.y + 18}`;
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = `<path class="flow-bg" d="M${a.x} ${a.y}Q${bend} ${b.x} ${b.y}"/><path class="flow" d="M${a.x} ${a.y}Q${bend} ${b.x} ${b.y}"/>`; this.flowG.appendChild(g);
    }
    clearFlows() { this.flowG.innerHTML = ''; }
    setCounts(rows) { // rows[j] = {people, seats}
      this.counts = rows; this.zones.forEach((z, j) => { const r = rows && rows[j]; z.cnt.classList.toggle('on', !!r); if (!r) { z.cnt.innerHTML = ''; return; } z.cnt.classList.toggle('over', r.seats !== undefined && r.people > r.seats); z.cnt.innerHTML = `<b>${fa(r.people)}</b>${r.seats === undefined ? '' : `<span>/ ${fa(r.seats)}</span>`}`; });
    }
    highlightLanes(map) { this.hlG.innerHTML = Object.keys(map || {}).map(j => { const [a, b] = this.span(+j), q = this.box(a, b, 0, this.depth); return `<rect class="hl hl-${map[j]}" x="${q.x + 2}" y="${q.y}" width="${q.w - 4}" height="${q.h}" rx="6"/>`; }).join(''); }
    setFocus(fn) { this.focus = fn || null; this.kick(); }
    setFog(list) { this.fog = list; this.fogs.forEach((f, j) => f.classList.toggle('on', !!(list && list.includes(j)))); }
    enableZones(cb, allow) { this.zoneCb = cb; this.zones.forEach((z, j) => { const ok = !!cb && (!allow || allow.includes(j)); z.disabled = !ok; z.tabIndex = ok ? 0 : -1; }); this.root.classList.toggle('zones-on', !!cb); }
    placePin(j, text, cls) { this.pin = { a: j, text, cls }; const old = this.ui.querySelector('.pin'); if (old) old.remove(); if (j === null) { this.pin = null; return null; }
      const p = this.pt(POS[j], this.depth * (this.vertical ? .8 : .74)), d = document.createElement('div'); d.className = 'pin ' + (cls || ''); d.innerHTML = Art.figure('you') + `<span>${text}</span>`; d.style.cssText = `left:${p.x}px;top:${p.y}px`; this.ui.appendChild(d); return d; }
    bubble(where, text, ms) { // where: agent id or {x, y}
      const a = typeof where === 'number' ? this.agents.get(where) : null, p = a ? a : where; if (!p) return null;
      const b = document.createElement('div'); b.className = 'bubble'; b.textContent = text; this.ui.appendChild(b);
      const w = b.offsetWidth, x = Math.max(4, Math.min(this.W - w - 4, p.x - w / 2)), up = p.y > 60; b.style.left = x + 'px'; b.style.top = (up ? p.y - b.offsetHeight - this.p * .8 - 6 : p.y + this.p) + 'px'; b.style.setProperty('--tail', Math.max(10, Math.min(w - 12, p.x - x)) + 'px'); if (!up) b.classList.add('below');
      if (ms) this.wait(ms).then(() => b.remove()); return b;
    }
    marker(along, icon, text, depth) { const p = this.pt(along, depth === undefined ? this.depth * .9 : depth), d = document.createElement('div'); d.className = 'mark'; d.innerHTML = Art.icon(icon) + `<span>${text}</span>`; d.style.cssText = `left:${p.x}px;top:${p.y}px`; this.ui.appendChild(d); return d; }
    halt() { window.App.stopSceneSound?.(); this.waits.forEach(w => clearTimeout(w.t)); this.waits.clear(); this.trainAnim = null; } // abandon the running sequence
    clearBubbles() { this.ui.querySelectorAll('.bubble').forEach(b => b.remove()); }
    say(t) { this.live.textContent = t; }

    /* ---------------------------------------------------------------- time */
    wait(ms, exact) { // stops silently when the scene is left, so abandoned chapters never continue
      return new Promise(res => { const w = {}; w.go = () => { this.waits.delete(w); if (!this.dead) res(); }; w.t = setTimeout(w.go, exact ? ms : ms / this.speed * (reduced() ? .5 : 1)); this.waits.add(w); });
    }
    kick() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(this.loop); }
    loop(now) {
      this.raf = 0; if (this.dead || !this.visible) return;
      let busy = false;
      if (this.trainAnim) { const t = this.trainAnim, k = Math.min(1, (now - t.t0) / t.d); this.trainPos = t.from + (t.to - t.from) * (t.to === 0 ? 1 - Math.pow(1 - k, 3) : k * k * k); this.moveTrain(); if (k >= 1) this.trainAnim = null; busy = true; }
      const c = this.c, d = this.dpr; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, this.W, this.H);
      const ox = this.vertical ? 0 : (this.trainOff || 0), oy = this.vertical ? -(this.trainOff || 0) : 0;
      if (this.supply && Math.abs(this.trainPos) < 1) {
        const r = this.slot() * .3; c.lineWidth = 1.3; c.strokeStyle = '#8D96BF'; c.fillStyle = '#FFFFFF'; c.beginPath();
        for (let j = 0; j < S; j++) for (let i = 0; i < this.supply[j]; i++) { const p = this.slotPoint(j, i); c.moveTo(p.x + ox + r, p.y + oy); c.arc(p.x + ox, p.y + oy, r, 0, 7); }
        c.fill(); c.stroke();
      }
      const list = []; this.agents.forEach(a => list.push(a)); if (list.some(a => a.moved || a.you)) list.sort((a, b) => (a.moved ? 1 : 0) - (b.moved ? 1 : 0));
      const seatS = this.slot() * .92;
      for (const a of list) {
        let hop = 0, walking = false;
        while (a.q.length && now >= a.q[0].t1) { const s = a.q.shift(); a.x = s.x; a.y = s.y; }
        if (a.q.length) { busy = true; const s = a.q[0]; if (now >= s.t0) { const k = (now - s.t0) / (s.t1 - s.t0); a.x = s.x0 + (s.x - s.x0) * (a.q.length > 1 ? k : 1 - (1 - k) * (1 - k)); a.y = s.y0 + (s.y - s.y0) * (a.q.length > 1 ? k : 1 - (1 - k) * (1 - k)); walking = true; } }
        if (a.wait && now < a.wait) continue; // still upstairs
        const seated = a.at === 'seat', size = seated ? (a.shrinkAt && now < a.shrinkAt ? this.p : this.p + (seatS - this.p) * Math.min(1, a.q.length ? .5 : 1)) : this.p;
        if (walking) hop = Math.abs(Math.sin(now / 75 + a.id)) * size * .16;
        else if (!seated && !reduced()) { const ph = (now / 1000 + hash(a.id) * 9) % 5; if (a.mood === 'angry') hop = ph < 1.2 ? Math.abs(Math.sin(ph * 13)) * 1.6 : 0; else hop = ph < .4 ? Math.sin(ph * 7.85) * 1 : 0; }
        const beat = (now / 1000 + hash(a.id + 1) * 6) % 6; let mood = a.mood === 'calm' ? (beat < .18 ? 'blink' : beat > 4.6 ? 'lookR' : beat > 3.4 ? 'lookL' : 'calm') : a.mood;
        const dim = this.focus && !this.focus(a); if (dim) mood = 'ghost';
        const img = Art.sprite(a.type, mood, size), w = img.width / this.dpr, px = a.x + (seated ? ox : 0), py = a.y + (seated ? oy : 0) - hop;
        c.globalAlpha = dim ? .55 : 1; c.drawImage(img, px - w / 2, py - w / 2, w, w);
        if (a.moved && !dim) { c.strokeStyle = '#12A57E'; c.lineWidth = 2; c.beginPath(); c.arc(px, py, size * .74, 0, 7); c.stroke(); }
      }
      c.globalAlpha = 1;
      if (busy) this.kick(); else if (!reduced() && list.length) { clearTimeout(this.idle); this.idle = setTimeout(() => this.kick(), 90); }
    }
  }
  window.Stage = Stage;
})();
