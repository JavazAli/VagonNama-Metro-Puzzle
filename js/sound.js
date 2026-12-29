/* Local MP3s also work when index.html is opened directly from disk. */
(function () {
  'use strict';
  const toggle = document.querySelector('.sound-toggle');
  const key = 'vagonnama-sound';
  let enabled = true;
  try { enabled = sessionStorage.getItem(key) !== 'off'; } catch (e) { /* private browsing */ }

  const music = new Audio('assets/audio/metro.mp3');
  music.loop = true;
  music.preload = 'none';
  const clips = new Map();
  let playing = null;

  function updateButton() {
    const active = enabled && !music.paused;
    toggle.setAttribute('aria-pressed', String(active));
    toggle.title = active ? 'قطع صدا' : 'روشن کردن صدا';
  }
  function stopEffect() {
    if (!playing) return;
    playing.pause();
    playing.currentTime = 0;
    playing = null;
  }
  function sync() {
    if (enabled && !document.hidden) {
      if (music.paused) music.play().catch(updateButton);
    } else {
      music.pause();
      stopEffect();
    }
    updateButton();
  }
  function play(name) {
    if (!enabled || document.hidden) return;
    if (!clips.has(name)) clips.set(name, new Audio('assets/audio/' + name + '.mp3'));
    stopEffect();
    playing = clips.get(name);
    playing.currentTime = 0;
    playing.play().catch(() => { /* Audio may be disabled in the browser. */ });
  }

  window.App.sound = play;
  music.addEventListener('playing', updateButton);
  music.addEventListener('pause', updateButton);
  sync();
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    enabled = music.paused;
    try { sessionStorage.setItem(key, enabled ? 'on' : 'off'); } catch (e) { /* private browsing */ }
    updateButton();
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
