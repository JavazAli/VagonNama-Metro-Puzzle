/* Decode once so rendering a new simulation can't interrupt the music clock. */
(function () {
  'use strict';
  const toggle = document.querySelector('.sound-toggle');
  const key = 'vagonnama-sound';
  const openedAt = performance.now();
  const url = name => 'assets/audio/' + name + '.mp3?v=4';
  const levels = { pop: .6, light: .7, board: .7, miss: .52, close: .9, roll: .9, grumble: .8 };
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let context;
  if (AudioEngine && location.protocol !== 'file:') {
    try { context = new AudioEngine(); } catch { /* Use media elements instead. */ }
  }

  let enabled = true;
  try { enabled = sessionStorage.getItem(key) !== 'off'; } catch { /* private browsing */ }
  const audible = () => enabled && !document.hidden;
  const isRunning = () => context ? context.state === 'running' : !music.paused;
  const buffers = new Map();
  let music = null;
  let effect = null;
  let lastTap = -Infinity;

  function updateButton() {
    const active = audible() && isRunning();
    toggle.setAttribute('aria-pressed', String(active));
    toggle.title = active ? 'قطع صدا' : 'روشن کردن صدا';
  }

  function stopEffect() {
    if (!effect) return;
    effect.stop();
    effect = null;
  }

  function play(name) {
    if (!audible() || !isRunning() || !buffers.has(name)) return;
    const now = performance.now();
    if (name === 'pop') {
      if (now - lastTap < 130 || effect?.name === 'close') return;
      lastTap = now;
    }
    stopEffect();
    const clip = buffers.get(name);
    let source;
    let stop;
    if (context) {
      source = context.createBufferSource();
      source.buffer = clip;
      const gain = context.createGain();
      gain.gain.value = levels[name];
      source.connect(gain).connect(context.destination);
      source.start();
      stop = () => {
        gain.gain.setTargetAtTime(0, context.currentTime, .005);
        source.stop(context.currentTime + .03);
      };
    } else {
      source = clip;
      source.currentTime = 0;
      source.volume = levels[name];
      source.play().catch(() => {});
      stop = () => source.pause();
    }
    effect = { name, source, stop };
    source.onended = () => {
      if (effect?.source === source) effect = null;
    };
  }

  function openingTrain() {
    if (document.body.dataset.ch === '0' && performance.now() - openedAt < 1600 && !effect) play('roll');
  }

  function sync() {
    if (!audible()) stopEffect();
    if (context) {
      if (audible()) {
        if (!isRunning()) context.resume().catch(updateButton);
      } else {
        context.suspend().catch(updateButton);
      }
    } else if (audible()) {
      if (music.paused) music.play().catch(updateButton);
    } else {
      music.pause();
    }
    updateButton();
  }

  function mediaFallback() {
    context = null;
    buffers.clear();
    for (const name of Object.keys(levels)) buffers.set(name, new Audio(url(name)));
    music = new Audio(url('metro'));
    music.loop = true;
    music.addEventListener('playing', openingTrain, { once: true });
    music.addEventListener('playing', updateButton);
    music.addEventListener('pause', updateButton);
    sync();
  }

  async function prepare(engine) {
    async function decode(name) {
      const response = await fetch(url(name));
      if (!response.ok) throw new Error('Audio unavailable');
      return engine.decodeAudioData(await response.arrayBuffer());
    }
    for (const name of Object.keys(levels)) {
      decode(name).then(buffer => {
        if (context === engine) buffers.set(name, buffer);
      }).catch(() => { /* Skip an unavailable cue. */ });
    }
    const buffer = await decode('metro');
    music = engine.createBufferSource();
    music.buffer = buffer;
    music.loop = true;
    // The MP3 includes 120 ms of the adjacent phrase at each end. Keep
    // codec padding outside the 48-beat loop, even on 44.1 kHz devices.
    const frames = Math.round(buffer.sampleRate * 48 * 60 / 105);
    const start = Math.round((buffer.length - frames) / 2);
    music.loopStart = start / buffer.sampleRate;
    music.loopEnd = (start + frames) / buffer.sampleRate;
    const volume = engine.createGain();
    volume.gain.setValueAtTime(0, engine.currentTime);
    volume.gain.linearRampToValueAtTime(1, engine.currentTime + .22);
    music.connect(volume).connect(engine.destination);
    music.start(0, music.loopStart);
    openingTrain();
  }

  window.App.sound = play;
  window.App.stopSceneSound = () => {
    if (effect?.name === 'roll' || effect?.name === 'grumble') stopEffect();
  };
  if (context) {
    context.onstatechange = updateButton;
    sync();
    prepare(context).catch(() => {
      context.onstatechange = null;
      context.close().catch(() => {});
      mediaFallback();
    });
  } else {
    mediaFallback();
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    enabled = !(enabled && isRunning());
    try { sessionStorage.setItem(key, enabled ? 'on' : 'off'); } catch { /* private browsing */ }
    sync();
  });
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button === toggle || !enabled) return;
    sync();
    const action = button.dataset.act;
    if (action === 'sw' && button.getAttribute('aria-checked') !== 'true') play('light');
    else if (button.matches('.zone') || ['pick', 'type', 'yes', 'no', 'pre', 'run'].includes(action)) play('pop');
  }, true);
})();
