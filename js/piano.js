/* ===== ミニゲーム②：ピアノでハッピーバースデー ===== */
const Piano = (() => {
  const WHITE = [
    { n: 'G4', l: 'ソ', c: '#FF6B8B' }, { n: 'A4', l: 'ラ', c: '#FF8A3D' }, { n: 'B4', l: 'シ', c: '#FFC93C' }, { n: 'C5', l: 'ド', c: '#9CCC3C' },
    { n: 'D5', l: 'レ', c: '#34D3B4' }, { n: 'E5', l: 'ミ', c: '#4FC3F7' }, { n: 'F5', l: 'ファ', c: '#A78BFA' }, { n: 'G5', l: 'ソ', c: '#F5B700' },
  ];
  const BLACK = [{ n: 'G#4', at: 1 }, { n: 'A#4', at: 2 }, { n: 'C#5', at: 4 }, { n: 'D#5', at: 5 }, { n: 'F#5', at: 7 }];
  const LABEL = Object.fromEntries(WHITE.map((w) => [w.n, w.l]));
  const PHRASES = [[0, 6], [6, 12], [12, 19], [19, 25]];
  let root, keysEl, mode = 'guide', idx = 0, keyEls = {}, noteEls = [], demoOn = false;
  const $ = (q) => root.querySelector(q);

  function init() {
    root = document.getElementById('gamePiano');
    keysEl = $('.keys');
    WHITE.forEach((w) => {
      const k = document.createElement('div');
      k.className = 'key white'; k.dataset.n = w.n; k.style.setProperty('--kc', w.c);
      k.innerHTML = `<span class="kl">${w.l}</span><span class="arrow">▼</span>`;
      keysEl.appendChild(k); keyEls[w.n] = k;
    });
    BLACK.forEach((b) => {
      const k = document.createElement('div');
      k.className = 'key black'; k.dataset.n = b.n; k.style.left = `calc(${(b.at / WHITE.length) * 100}% - var(--bw) / 2)`;
      keysEl.appendChild(k); keyEls[b.n] = k;
    });
    keysEl.addEventListener('pointerdown', (e) => {
      const k = e.target.closest('.key'); if (!k) return;
      e.preventDefault(); press(k.dataset.n, k);
    });
    const up = (e) => { const k = e.target.closest && e.target.closest('.key'); if (k) k.classList.remove('down'); };
    keysEl.addEventListener('pointerup', up); keysEl.addEventListener('pointercancel', up); keysEl.addEventListener('pointerleave', () => keysEl.querySelectorAll('.down').forEach((k) => k.classList.remove('down')));

    const song = $('.song');
    PHRASES.forEach(([a, b]) => {
      const row = document.createElement('div'); row.className = 'phrase';
      for (let i = a; i < b; i++) {
        const d = document.createElement('span'); d.className = 'nt'; d.textContent = LABEL[SND.HB[i][0]];
        d.style.setProperty('--kc', WHITE.find((w) => w.n === SND.HB[i][0]).c);
        row.appendChild(d); noteEls[i] = d;
      }
      song.appendChild(row);
    });
    root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    $('[data-act="close"]').addEventListener('click', close);
  }

  function open() {
    root.classList.remove('hidden');
    SND.stopBgm();
    setMode('guide');
  }
  function close() { stopDemo(); root.classList.add('hidden'); App.onGameClosed(); }

  function setMode(m) {
    stopDemo();
    mode = m; idx = 0;
    root.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    root.classList.toggle('free', m === 'free');
    $('.done').classList.remove('show');
    const msg = { guide: 'ひかっている けんばんを じゅんばんに タップしてね！', demo: 'おてほんを きいてみよう ♪', free: 'すきなように ひいてみよう！' }[m];
    $('.hint').textContent = msg;
    refresh();
    if (m === 'demo') demo();
  }

  function press(n, k) {
    k.classList.add('down');
    if (demoOn) return;
    if (mode === 'guide' && idx < SND.HB.length) {
      const [want, , chord] = SND.HB[idx];
      if (n === want) {
        SND.piano(n, null, 1.4, 0.36);
        if (chord) SND.chord(chord, null, 1.5, 0.07);
        const r = k.getBoundingClientRect();
        FX.sparkle(r.left + r.width / 2, r.top + r.height * 0.3, 10, [WHITE.find((w) => w.n === n).c, '#ffffff', '#FFE14D']);
        bounceKen();
        idx++; refresh();
        if (idx >= SND.HB.length) setTimeout(finish, 500);
      } else {
        SND.piano(n, null, 0.8, 0.2);
        k.classList.remove('nope'); void k.offsetWidth; k.classList.add('nope');
      }
    } else {
      SND.piano(n, null, 1.4, 0.36);
      if (mode === 'free') { const r = k.getBoundingClientRect(); FX.sparkle(r.left + r.width / 2, r.top + 30, 6); bounceKen(); }
    }
  }

  function refresh() {
    Object.values(keyEls).forEach((k) => k.classList.remove('next'));
    noteEls.forEach((d, i) => { d.classList.toggle('ok', i < idx); d.classList.toggle('cur', i === idx && mode !== 'free'); });
    if (mode === 'guide' && idx < SND.HB.length) keyEls[SND.HB[idx][0]].classList.add('next');
    $('.prog').textContent = mode === 'free' ? '' : `${Math.min(idx, SND.HB.length)} / ${SND.HB.length}`;
  }

  function demo() {
    demoOn = true;
    SND.playSong({
      beat: 0.5, sparkleBells: false,
      onNote: (i, n) => {
        idx = i; refresh();
        const k = keyEls[n]; k.classList.add('down'); setTimeout(() => k.classList.remove('down'), 260);
        noteEls[i].classList.add('cur'); bounceKen();
      },
      onEnd: () => { demoOn = false; idx = SND.HB.length; refresh(); $('.hint').textContent = 'つぎは「ひいてみよう」で ちょうせん！'; },
    });
  }
  function stopDemo() { if (demoOn) { SND.stopSong(); demoOn = false; } }

  function finish() {
    const d = $('.done'); d.classList.add('show');
    SND.success(); setTimeout(() => SND.fanfare(), 400);
    FX.confetti(200);
    for (let i = 0; i < 4; i++) setTimeout(() => FX.launch(null, null, i === 3 ? 'eight' : null, 'front', i % 2 === 0), i * 350);
    SND.say('じょうずに ひけたね！ はくしゅー！');
  }
  function bounceKen() {
    const k = $('.pk'); k.classList.remove('hop'); void k.offsetWidth; k.classList.add('hop');
  }

  return { init, open, close };
})();
