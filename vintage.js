// Vintage layer: enter screen, background music player and the VHS clock.
// Browsers only allow sound after a tap, so the enter screen's button is that tap.
// The choice is remembered: "quiet" never starts music by itself.
(() => {
  const KEY = 'stmnt-sound';           // 'on' | 'off'
  const SEEN = 'stmnt-entered';        // shown once per browser session
  const store = (s, k, v) => { try { return v === undefined ? s.getItem(k) : s.setItem(k, v); } catch { return null; } };

  // overlay
  const crt = document.createElement('div'); crt.className = 'crt'; crt.setAttribute('aria-hidden', 'true');
  crt.appendChild(document.createElement('i')); document.body.appendChild(crt);

  // music
  const audio = new Audio('audio/night-drive.mp3'); audio.loop = true; audio.preload = 'none';
  const deck = document.getElementById('deck'), btn = document.getElementById('deckBtn');
  const setUI = on => { deck.classList.toggle('on', on); btn.textContent = on ? '❚❚' : '▶'; btn.setAttribute('aria-label', on ? 'Pause music' : 'Play music'); btn.setAttribute('aria-pressed', String(on)); };
  const fade = () => { audio.volume = 0; let v = 0; const id = setInterval(() => { v = Math.min(v + 0.05, 0.6); audio.volume = v; if (v >= 0.6) clearInterval(id); }, 80); };
  const play = () => { fade(); return audio.play().then(() => { setUI(true); store(localStorage, KEY, 'on'); }).catch(() => setUI(false)); };
  const pause = () => { audio.pause(); setUI(false); store(localStorage, KEY, 'off'); };
  btn.addEventListener('click', () => (audio.paused ? play() : pause()));
  audio.addEventListener('pause', () => setUI(false)); audio.addEventListener('play', () => setUI(true));
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: 'Night Drive', artist: 'Sentiment', album: 'stmnt.club' });
  }
  deck.hidden = false; setUI(false);

  // enter screen (skipped after the first visit in a session)
  const gate = document.getElementById('enter');
  if (!store(sessionStorage, SEEN)) {
    gate.hidden = false; document.documentElement.classList.add('locked');
    const go = gate.querySelector('.go'); go.focus({ preventScroll: true });
    const close = withSound => {
      store(sessionStorage, SEEN, '1');
      if (withSound) play(); else store(localStorage, KEY, 'off');
      gate.classList.add('out'); document.documentElement.classList.remove('locked');
      setTimeout(() => { gate.hidden = true; }, 500);
    };
    go.addEventListener('click', () => close(true));
    gate.querySelector('.quiet').addEventListener('click', () => close(false));
    gate.addEventListener('keydown', e => { if (e.key === 'Escape') close(false); if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === go ? gate.querySelector('.quiet') : go).focus(); } });
  }

  // VHS clock in the masthead
  const clock = document.getElementById('osdTime');
  if (clock) {
    const M = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    const tick = () => { const d = new Date(); let h = d.getHours(); const ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12;
      clock.textContent = `${ap} ${h}:${String(d.getMinutes()).padStart(2, '0')}  ${M[d.getMonth()]}.${String(d.getDate()).padStart(2, '0')} ${d.getFullYear()}`; };
    tick(); setInterval(tick, 15000);
  }
})();
