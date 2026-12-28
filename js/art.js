/*
 * art.js — every illustration on the site, drawn in code (no image files).
 *   Art.icon(name)            small pixel icons
 *   Art.sign(mood)            واگن‌نما, the LED sign that narrates the story
 *   Art.mascot(type)          the three large characters
 *   Art.sprite(type, mood, s) small crowd figures for the canvas scene (cached)
 */
(function () {
  'use strict';
  const INK = '#1A2342';
  const TYPE_COLOR = { near: '#D99200', exit: '#2B59D9', quiet: '#C468D2', you: '#FF5A1F', ghost: '#B9B3A6' };

  /* ---------------------------------------------------------------- pixel icons */
  const ICONS = {
    left: ['...#.....', '..##.....', '.########', '#########', '.########', '..##.....', '...#.....'],
    right: ['.....#...', '.....##..', '########.', '#########', '########.', '.....##..', '.....#...'],
    up: ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..'],
    down: ['..###..', '..###..', '..###..', '#######', '.#####.', '..###..', '...#...'],
    clock: ['..#####..', '.#.....#.', '#...#...#', '#...#...#', '#...###.#', '#.......#', '#.......#', '.#.....#.', '..#####..'],
    shoe: ['.###.....', '.####....', '.#####...', '.#######.', '#########', '#########', '#.##.##.#'],
    eye: ['...###...', '.##...##.', '#...#...#', '#..###..#', '#...#...#', '.##...##.', '...###...'],
    ask: ['.####.', '##..##', '....##', '...##.', '..##..', '......', '..##..'],
    bulb: ['..###..', '.#...#.', '#..#..#', '#.###.#', '.#.#.#.', '..###..', '..###..', '...#...'],
    lock: ['..###..', '.#...#.', '.#...#.', '#######', '###.###', '###.###', '#######'],
    people: ['.##...##.', '.##...##.', '....#....', '####.####', '####.####', '####.####', '.#.#.#.#.'],
    seat: ['##......', '##......', '##......', '#######.', '#######.', '.#...#..', '.#...#..'],
    dice: ['#######', '#.....#', '#.#.#.#', '#.....#', '#.#.#.#', '#.....#', '#######'],
    star: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.'],
    cross: ['##...##', '.##.##.', '..###..', '...#...', '..###..', '.##.##.', '##...##'],
    check: ['.......#', '......##', '#....##.', '##..##..', '.####...', '..##....'],
    play: ['##.....', '####...', '######.', '#######', '######.', '####...', '##.....'],
    reset: ['..####.#', '.#....##', '#....###', '#.......', '#......#', '.#....#.', '..####..'],
    door: ['#########', '#...#...#', '#...#...#', '#...#...#', '#..#.#..#', '#...#...#', '#...#...#', '#########'],
    phone: ['#####', '#...#', '#...#', '#...#', '#...#', '#####', '##.##', '#####'],
    note: ['#######.', '#.....##', '#.###..#', '#......#', '#.####.#', '#......#', '########'],
    menu: ['#########', '.........', '#########', '.........', '#########']
  };
  function icon(name, cls) {
    const g = ICONS[name]; if (!g) return '';
    let d = '';
    g.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') { let w = 1; while (row[x + w] === '#') w++; d += `M${x} ${y}h${w}v1h-${w}z`; x += w; } });
    return `<svg class="px ${cls || ''}" viewBox="0 0 ${g[0].length} ${g.length}" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><path d="${d}" fill="currentColor"/></svg>`;
  }

  /* ---------------------------------------------------------------- واگن‌نما, the sign */
  const FACES = { // 17 × 7 LED matrix
    off: ['.................', '.................', '.................', '...###.....###...', '.................', '.................', '.................'],
    idle: ['.................', '...##.......##...', '...##.......##...', '.................', '.....#.....#.....', '......#####......', '.................'],
    happy: ['...##.......##...', '..#..#.....#..#..', '.................', '....#.......#....', '....##.....##....', '.....#######.....', '.................'],
    sad: ['.................', '...##.......##...', '...##.......##...', '.................', '......#####......', '.....#.....#.....', '.................'],
    wow: ['..###.......###..', '..#.#.......#.#..', '..###.......###..', '.................', '.......###.......', '.......#.#.......', '.......###.......'],
    wink: ['.................', '...##............', '...##......####..', '.................', '.....#.....#.....', '......#####......', '.................'],
    think: ['..####......##...', '............##...', '...##............', '...##............', '.................', '......######.....', '.................'],
    left: ['.....#...........', '....##...........', '...#############.', '..##############.', '...#############.', '....##...........', '.....#...........'],
    right: ['...........#.....', '...........##....', '.#############...', '.##############..', '.#############...', '...........##....', '...........#.....']
  };
  function sign(mood) {
    const g = FACES[mood] || FACES.idle, off = mood === 'off';
    let dots = '';
    g.forEach((row, y) => { for (let x = 0; x < 17; x++) { const on = row[x] === '#'; dots += `<rect x="${x * 6 + 9}" y="${y * 6 + 13}" width="4.6" height="4.6" rx="1" class="${on ? (off ? 'led-dim' : 'led-on') : 'led-off'}"/>`; } });
    return `<svg class="sign-face sign-${mood}" viewBox="0 0 120 66" aria-hidden="true" focusable="false">
      <path d="M30 0v7M90 0v7" stroke="${INK}" stroke-width="4"/><rect x="2" y="6" width="116" height="56" rx="9" fill="#10182F" stroke="${INK}" stroke-width="3"/>${dots}</svg>`;
  }

  /* ---------------------------------------------------------------- large characters */
  const stroke = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
  const MASCOTS = {
    // Near: a square, settled person with tea, slippers and a folding stool.
    near: () => `
      <g class="m-shadow"><ellipse cx="110" cy="226" rx="78" ry="9" fill="${INK}" opacity=".14"/></g>
      <path d="M62 176l-14 46M158 176l14 46M58 200h104" ${stroke} fill="none"/><rect x="46" y="166" width="128" height="14" rx="5" fill="#F7D98B" ${stroke}/>
      <path d="M84 170v34M134 170v34" ${stroke} fill="none"/>
      <g class="m-tap"><path d="M66 214c0-9 8-12 20-12s14 6 14 12z" fill="#FF5A1F" ${stroke}/></g><path d="M118 214c0-9 8-12 20-12s14 6 14 12z" fill="#FF5A1F" ${stroke}/>
      <g class="m-breathe"><rect x="46" y="58" width="128" height="116" rx="30" fill="#E8A714" ${stroke}/>
        <path d="M49 132h122v14c0 16-12 25-27 25H76c-15 0-27-9-27-25z" fill="#C98500"/><rect x="46" y="58" width="128" height="116" rx="30" fill="none" ${stroke}/>
        <path d="M78 62c6-22 58-22 64 0" fill="#FBF4E6" ${stroke}/>
        <g class="m-eyes"><path d="M80 104q9 8 18 0M124 104q9 8 18 0" ${stroke} fill="none"/></g>
        <path d="M100 122q11 9 22 0" ${stroke} fill="none"/><circle cx="72" cy="118" r="7" fill="#FF5A1F" opacity=".35"/><circle cx="150" cy="118" r="7" fill="#FF5A1F" opacity=".35"/>
        <path d="M170 128c16 2 20 10 20 18" ${stroke} fill="none"/>
        <g><path d="M178 146h26l-4 26h-18z" fill="#FBF4E6" ${stroke}/><path d="M182 154h18l-2 14h-14z" fill="#B4541A"/></g>
        <g class="m-steam"><path d="M186 136q-5-7 0-13t0-13M197 136q-5-7 0-13t0-13" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/></g>
        <path d="M50 128c-14 4-14 22-4 28" ${stroke} fill="none"/></g>`,
    // Destination: tall, already thinking about the exit; watch, backpack, map-pin hat.
    exit: () => `
      <g class="m-shadow"><ellipse cx="110" cy="226" rx="58" ry="8" fill="${INK}" opacity=".14"/></g>
      <path d="M94 186v26M128 186v26" ${stroke} fill="none"/>
      <path d="M74 224c0-12 10-14 24-14 5 0 6 14 6 14z" fill="#FBF4E6" ${stroke}/>
      <g class="m-tap"><path d="M116 224c0-12 10-14 24-14 5 0 10 14 10 14z" fill="#FBF4E6" ${stroke}/></g>
      <rect x="138" y="96" width="34" height="66" rx="13" fill="#FF5A1F" ${stroke}/>
      <g class="m-breathe"><rect x="68" y="44" width="80" height="148" rx="38" fill="#4A78F5" ${stroke}/><path d="M71 140h74v14c0 22-14 35-37 35s-37-13-37-35z" fill="#2B59D9"/><rect x="68" y="44" width="80" height="148" rx="38" fill="none" ${stroke}/>
        <path d="M108 48C92 32 88 24 88 16a20 20 0 0 1 40 0c0 8-4 16-20 32z" fill="#FF5A1F" ${stroke}/><circle cx="108" cy="16" r="6.5" fill="#FBF4E6" stroke="${INK}" stroke-width="4"/>
        <path d="M80 78l18 5M136 78l-18 5" ${stroke} fill="none"/><g class="m-eyes" fill="${INK}"><circle cx="92" cy="95" r="5.5"/><circle cx="122" cy="95" r="5.5"/></g>
        <path d="M97 114h20" ${stroke} fill="none"/>
        <path d="M70 128c-18 2-26 12-22 24" ${stroke} fill="none"/><g class="m-watch"><circle cx="46" cy="160" r="14" fill="#FBF4E6" ${stroke}/><path d="M46 152v8h6" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/></g>
        <path d="M86 118v44M130 118v44" stroke="${INK}" stroke-width="5" opacity=".85"/></g>`,
    // Quiet: round, headphones on, inside a dotted ring of personal space.
    quiet: () => `
      <g class="m-shadow"><ellipse cx="110" cy="226" rx="60" ry="8" fill="${INK}" opacity=".14"/></g>
      <circle class="m-ring" cx="110" cy="128" r="98" fill="none" stroke="#C468D2" stroke-width="4" stroke-dasharray="3 15" stroke-linecap="round"/>
      <path d="M92 186v30M128 186v30M82 219h14M128 219h14" ${stroke} fill="none"/>
      <g class="m-breathe"><circle cx="110" cy="128" r="66" fill="#D98BE4" ${stroke}/><path d="M47 146a66 66 0 0 0 126 0 96 96 0 0 1-126 0z" fill="#C468D2"/><circle cx="110" cy="128" r="66" fill="none" ${stroke}/>
        <path d="M48 116C46 38 174 38 172 116" fill="none" stroke="${INK}" stroke-width="13"/><path d="M48 116C46 38 174 38 172 116" fill="none" stroke="#FBF4E6" stroke-width="4"/>
        <rect x="30" y="104" width="26" height="46" rx="12" fill="#1A2342" ${stroke}/><rect x="164" y="104" width="26" height="46" rx="12" fill="#1A2342" ${stroke}/>
        <g class="m-eyes"><path d="M80 124q9-9 18 0M122 124q9-9 18 0" ${stroke} fill="none"/></g><path d="M104 142q6 5 12 0" ${stroke} fill="none"/>
        <g><path d="M74 166l36 8 36-8v30l-36 8-36-8z" fill="#FBF4E6" ${stroke}/><path d="M110 174v30M84 178l16 3M84 186l16 3M120 181l16-3M120 189l16-3" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/></g></g>`
  };
  const mascot = (type, cls) => `<svg class="mascot mascot-${type} ${cls || ''}" viewBox="0 -8 220 246" aria-hidden="true" focusable="false">${MASCOTS[type]()}</svg>`;

  /* ---------------------------------------------------------------- crowd figures (canvas) */
  function shape(c, type, w, h) {
    c.beginPath();
    if (type === 'quiet') c.ellipse(0, 0, w * .47, w * .47, 0, 0, Math.PI * 2);
    else if (type === 'exit') rr(c, -w * .33, -h * .56, w * .66, h * 1.12, w * .32);
    else if (type === 'you') { c.moveTo(0, h * .66); c.bezierCurveTo(-w * .3, h * .3, -w * .56, h * .1, -w * .56, -h * .14); c.arc(0, -h * .14, w * .56, Math.PI, 0); c.bezierCurveTo(w * .56, h * .1, w * .3, h * .3, 0, h * .66); }
    else rr(c, -w * .46, -h * .42, w * .92, h * .86, w * .22);
    c.closePath();
  }
  function rr(c, x, y, w, h, r) { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); }
  function paint(c, type, mood, s) {
    const lw = Math.max(1, s * .085), body = mood === 'ghost' ? '#E4DAC4' : TYPE_COLOR[type];
    c.lineJoin = c.lineCap = 'round';
    shape(c, type, s, s); c.fillStyle = body; c.fill(); c.lineWidth = lw; c.strokeStyle = mood === 'ghost' ? '#A79E8B' : INK; c.stroke();
    if (type === 'quiet' && mood !== 'ghost') { c.beginPath(); c.lineWidth = lw * 1.9; c.arc(0, 0, s * .47, Math.PI * 1.02, -Math.PI * .02); c.stroke(); }
    if (mood === 'ghost') return;
    // face plate keeps eyes readable on every body colour
    const y = type === 'exit' ? -s * .2 : -s * .03;
    c.fillStyle = '#FFF8EA'; c.beginPath(); c.ellipse(0, y, s * (type === 'exit' ? .25 : .31), s * .2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = INK; c.strokeStyle = INK; c.lineWidth = Math.max(.9, s * .075);
    const ex = s * .13, r = Math.max(.8, s * .062);
    if (mood === 'angry') {
      c.beginPath(); c.moveTo(-ex * 1.7, y - s * .1); c.lineTo(-ex * .35, y - s * .01); c.moveTo(ex * 1.7, y - s * .1); c.lineTo(ex * .35, y - s * .01); c.stroke();
      c.beginPath(); c.arc(-ex, y + s * .05, r, 0, 7); c.arc(ex, y + s * .05, r, 0, 7); c.fill();
    } else if (mood === 'happy') {
      c.beginPath(); c.arc(-ex, y + s * .03, s * .075, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(ex, y + s * .03, s * .075, Math.PI, 0); c.stroke();
    } else if (mood === 'blink') {
      c.beginPath(); c.moveTo(-ex - r, y); c.lineTo(-ex + r, y); c.moveTo(ex - r, y); c.lineTo(ex + r, y); c.stroke();
    } else {
      const dx = mood === 'lookR' ? s * .06 : mood === 'lookL' ? -s * .06 : 0;
      c.beginPath(); c.arc(-ex + dx, y, r, 0, 7); c.arc(ex + dx, y, r, 0, 7); c.fill();
    }
  }
  const cache = new Map();
  function sprite(type, mood, s) {
    const dpr = Math.min(3, window.devicePixelRatio || 1), q = Math.round(s * 4) / 4, key = type + mood + q + '@' + dpr;
    let img = cache.get(key);
    if (!img) {
      img = document.createElement('canvas'); const side = Math.ceil(q * 1.7 * dpr); img.width = img.height = side;
      const c = img.getContext('2d'); c.translate(side / 2, side / 2); c.scale(dpr, dpr); paint(c, type, mood, q);
      cache.set(key, img);
    }
    return img;
  }
  /* Inline version of the same figure, for legends and unit charts built in HTML. */
  function figure(type, cls) {
    const c = TYPE_COLOR[type], b = { near: '<rect x="2" y="4" width="20" height="18" rx="5"/>', exit: '<rect x="5" y="1" width="14" height="24" rx="7"/>', quiet: '<circle cx="12" cy="13" r="10"/>',
      you: '<path d="M12 25C6 18 2 15 2 10a10 10 0 0 1 20 0c0 5-4 8-10 15z"/>' }[type];
    const y = type === 'exit' ? 9 : 13;
    return `<svg class="fig fig-${type} ${cls || ''}" viewBox="0 0 24 26" aria-hidden="true" focusable="false"><g fill="${c}" stroke="${INK}" stroke-width="2">${b}</g>${type === 'quiet' ? `<path d="M2 12a10 10 0 0 1 20 0" fill="none" stroke="${INK}" stroke-width="4"/>` : ''}<ellipse cx="12" cy="${y}" rx="6.4" ry="4.4" fill="#FFF8EA"/><circle cx="9.4" cy="${y}" r="1.4" fill="${INK}"/><circle cx="14.6" cy="${y}" r="1.4" fill="${INK}"/></svg>`;
  }

  window.Art = { INK, TYPE_COLOR, icon, sign, mascot, sprite, figure };
})();
