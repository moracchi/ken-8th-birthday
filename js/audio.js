/* ===== サウンド（Web Audio で全部その場で合成） ===== */
const SND = (() => {
  let ctx = null, master = null, sfx = null, music = null, noiseBuf = null;
  let muted = localStorage.getItem('ken8-muted') === '1';
  const NOTE = {};
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  for (let o = 1; o <= 7; o++) NAMES.forEach((n, i) => { NOTE[n + o] = 440 * Math.pow(2, ((o + 1) * 12 + i - 69) / 12); });
  const f = (n) => (typeof n === 'number' ? n : NOTE[n]);

  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 古いiPadOS */ }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 5;
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.95;
      master.connect(comp); comp.connect(ctx.destination);
      sfx = ctx.createGain(); sfx.gain.value = 0.85; sfx.connect(master);
      music = ctx.createGain(); music.gain.value = 0.32; music.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume();
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
    if ('speechSynthesis' in window && !unlock.spoke) {
      unlock.spoke = true;
      const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u);
    }
  }
  document.addEventListener('visibilitychange', () => { if (ctx && document.visibilityState === 'visible') ctx.resume(); });
  window.addEventListener('pointerdown', () => { if (ctx && ctx.state !== 'running') ctx.resume(); }, true);

  const now = () => (ctx ? ctx.currentTime : 0);

  function tone(freq, when, dur, o = {}) {
    if (!ctx) return;
    const t = when ?? ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'triangle';
    osc.frequency.setValueAtTime(f(freq), t);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(f(o.slideTo), t + (o.slideTime || dur));
    const v = o.vol ?? 0.25, a = o.attack ?? 0.006;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    if (o.sustain) g.gain.setValueAtTime(v, t + dur * o.sustain);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.lp) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp; osc.connect(lp); node = lp; }
    node.connect(g); g.connect(o.dest || sfx);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function noise(when, dur, o = {}) {
    if (!ctx) return;
    const t = when ?? ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = o.filter || 'lowpass';
    fl.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.freqTo) fl.frequency.exponentialRampToValueAtTime(o.freqTo, t + dur);
    fl.Q.value = o.q || 0.8;
    const g = ctx.createGain(), v = o.vol ?? 0.3;
    if (o.attack) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + o.attack); }
    else g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(o.dest || sfx);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  function piano(note, when, dur = 1.3, vol = 0.32, dest) {
    if (!ctx) return;
    const t = when ?? ctx.currentTime, fr = f(note);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(vol * 0.32, t + 0.28);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(9000, fr * 9), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(500, fr * 2.2), t + dur);
    [[1, 'triangle', 1], [2, 'sine', 0.4], [3, 'sine', 0.14], [4, 'sine', 0.06], [0.5, 'sine', 0.12]].forEach(([m, type, amp]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = fr * m; og.gain.value = amp;
      o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.05);
    });
    lp.connect(g); g.connect(dest || sfx);
  }

  /* ---- 効果音 ---- */
  const fx = {
    pop(p = 1) { tone(520 * p, null, 0.16, { type: 'sine', slideTo: 1100 * p, slideTime: 0.08, vol: 0.32 }); noise(null, 0.05, { filter: 'highpass', freq: 2500, vol: 0.12 }); },
    blip(fr = 880) { tone(fr, null, 0.09, { type: 'square', vol: 0.07, lp: 3000 }); },
    tap() { tone(700, null, 0.07, { type: 'sine', vol: 0.18, slideTo: 1000 }); },
    jump() { tone(300, null, 0.22, { type: 'square', slideTo: 900, slideTime: 0.15, vol: 0.08, lp: 2400 }); },
    whistle() { tone(380, null, 0.85, { type: 'sine', slideTo: 1500, vol: 0.05 }); noise(null, 0.7, { filter: 'bandpass', freq: 1500, freqTo: 5000, q: 3, vol: 0.05, attack: 0.1 }); },
    boom(big = 1) {
      const t = now();
      noise(t, 1.3 * big, { filter: 'lowpass', freq: 1400, freqTo: 70, vol: 0.55 * big });
      tone(95, t, 0.55, { type: 'sine', slideTo: 38, vol: 0.55 * big });
      for (let i = 0; i < 12; i++) noise(t + 0.25 + Math.random() * 0.9, 0.035, { filter: 'highpass', freq: 4200, vol: 0.07 });
    },
    crash() { noise(null, 1.8, { filter: 'highpass', freq: 4500, vol: 0.32 }); noise(null, 0.6, { filter: 'lowpass', freq: 600, vol: 0.4 }); },
    drumroll(dur = 1.6) {
      const t = now();
      for (let x = 0; x < dur; x += 0.045) noise(t + x, 0.06, { filter: 'bandpass', freq: 1700, q: 1.2, vol: 0.06 + 0.28 * (x / dur) });
    },
    sparkle() {
      const t = now(), sc = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7'];
      for (let i = 0; i < 5; i++) tone(sc[(Math.random() * sc.length) | 0], t + i * 0.06, 0.35, { type: 'sine', vol: 0.09 });
    },
    success() {
      const t = now();
      ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => tone(n, t + i * 0.09, 0.3, { type: 'square', vol: 0.08, lp: 3500 }));
      tone('E6', t + 0.38, 0.5, { type: 'square', vol: 0.07, lp: 3500 });
    },
    fail() { const t = now(); tone(240, t, 0.28, { type: 'square', slideTo: 170, vol: 0.09, lp: 1500 }); tone(200, t + 0.3, 0.4, { type: 'square', slideTo: 120, vol: 0.09, lp: 1500 }); },
    tick() { tone(1500, null, 0.05, { type: 'sine', vol: 0.15 }); },
    count(hi) { tone(hi ? 1320 : 880, null, 0.25, { type: 'square', vol: 0.1, lp: 3000 }); },
    fanfare() {
      const t = now(), o = { type: 'sawtooth', vol: 0.07, lp: 2600 };
      [['G4', 0], ['G4', 0.12], ['G4', 0.24], ['C5', 0.36]].forEach(([n, d]) => tone(n, t + d, 0.2, o));
      [['E5', 0.6], ['G5', 0.6], ['C6', 0.6]].forEach(([n, d]) => tone(n, t + d, 1.4, { ...o, sustain: 0.5 }));
      ['C3', 'G3', 'C4'].forEach((n) => tone(n, t + 0.6, 1.4, { type: 'triangle', vol: 0.18, sustain: 0.5 }));
      noise(t + 0.6, 1.4, { filter: 'highpass', freq: 5000, vol: 0.18 });
    },
    candle() { noise(null, 0.45, { filter: 'bandpass', freq: 900, freqTo: 250, q: 0.7, vol: 0.35, attack: 0.03 }); },
    shake() { const t = now(); for (let i = 0; i < 6; i++) noise(t + i * 0.05, 0.04, { filter: 'bandpass', freq: 900 + i * 120, q: 4, vol: 0.25 }); tone(180, t, 0.15, { type: 'square', vol: 0.06, lp: 800 }); },
    change() { const t = now(); tone('E5', t, 0.1, { type: 'square', vol: 0.06 }); tone('A5', t + 0.07, 0.12, { type: 'square', vol: 0.06 }); },
  };

  /* ---- ハッピーバースデー（パブリックドメインの旋律）---- */
  const HB = [
    ['G4', 0.75], ['G4', 0.25], ['A4', 1, 'C'], ['G4', 1], ['C5', 1], ['B4', 2, 'G'],
    ['G4', 0.75], ['G4', 0.25], ['A4', 1, 'G7'], ['G4', 1], ['D5', 1], ['C5', 2, 'C'],
    ['G4', 0.75], ['G4', 0.25], ['G5', 1, 'C'], ['E5', 1], ['C5', 1], ['B4', 1, 'F'], ['A4', 1],
    ['F5', 0.75], ['F5', 0.25], ['E5', 1, 'C'], ['C5', 1], ['D5', 1, 'G7'], ['C5', 3, 'C'],
  ];
  const CHORDS = { C: ['C3', 'E3', 'G3'], G: ['G2', 'B2', 'D3'], G7: ['G2', 'B2', 'F3'], F: ['F2', 'A2', 'C3'] };
  function chord(name, when, dur = 1.6, vol = 0.09) {
    (CHORDS[name] || []).forEach((n, i) => piano(n, (when ?? now()) + i * 0.015, dur, vol));
  }
  let songTimers = [];
  function playSong({ beat = 0.56, onNote, onEnd, sparkleBells = true } = {}) {
    stopSong();
    if (!ctx) { onEnd && onEnd(); return 0; }
    let t = now() + 0.15, ms = 150;
    HB.forEach(([n, b, c], i) => {
      piano(n, t, Math.max(0.6, b * beat * 1.6), 0.34);
      if (sparkleBells) tone(f(n) * 2, t, 0.5, { type: 'sine', vol: 0.05 });
      if (c) chord(c, t, b * beat * 3, 0.08);
      const at = ms;
      songTimers.push(setTimeout(() => onNote && onNote(i, n), at));
      t += b * beat; ms += b * beat * 1000;
    });
    songTimers.push(setTimeout(() => onEnd && onEnd(), ms + 600));
    return ms + 600;
  }
  function stopSong() { songTimers.forEach(clearTimeout); songTimers = []; }

  /* ---- BGM（オリジナルの短いループ）---- */
  const TRACKS = {
    countdown: {
      bpm: 116, lead: { type: 'triangle', vol: 0.2 },
      mel: 'E5 - G5 - C6 - G5 - | A5 - G5 - E5 - D5 - | F5 - A5 - D6 - A5 - | G5 - - - G5 A5 B5 - | C6 - B5 - A5 - G5 - | E5 - F5 - G5 - E5 - | D5 - E5 - F5 - D5 - | C5 - G4 - C5 - - -',
      bass: 'C3 G3 C3 G3 | F3 C3 F3 C3 | D3 A3 D3 A3 | G2 D3 G2 B2 | A2 E3 A2 E3 | C3 G3 C3 G3 | G2 D3 G2 D3 | C3 G2 C3 -',
      drums: false,
    },
    party: {
      bpm: 138, lead: { type: 'square', vol: 0.07, lp: 2800 },
      mel: 'C5 E5 G5 E5 C6 - G5 - | A5 F5 A5 C6 F6 - C6 - | B5 G5 B5 D6 G6 - D6 - | C6 - G5 - E5 - C5 - | E5 G5 C6 G5 E6 - C6 - | D6 C6 A5 F5 A5 - C6 - | B5 A5 G5 F5 E5 - D5 - | C5 - G4 - C5 - - -',
      bass: 'C3 G3 C3 G3 | F3 C4 F3 C4 | G3 D4 G3 D4 | C3 G3 C3 G3 | C3 G3 C3 G3 | F3 C4 F3 C4 | G3 D4 G3 D4 | C3 G3 C3 -',
      drums: true,
    },
  };
  const parse = (s) => s.replace(/\|/g, ' ').trim().split(/\s+/);
  let bgmTimer = null, bgmName = null;
  function bgm(name) {
    if (bgmName === name) return;
    stopBgm();
    if (!ctx || !TRACKS[name]) return;
    bgmName = name;
    const tr = TRACKS[name], mel = parse(tr.mel), bass = parse(tr.bass), spb = 60 / tr.bpm / 2;
    let step = 0, next = now() + 0.1;
    const run = () => {
      while (next < now() + 0.3) {
        const m = mel[step % mel.length];
        if (m !== '-') {
          let len = 1; while (mel[(step + len) % mel.length] === '-' && len < 4) len++;
          tone(m, next, len * spb * 0.95, { ...tr.lead, dest: music, attack: 0.01 });
        }
        if (step % 2 === 0) {
          const b = bass[(step / 2) % bass.length];
          if (b !== '-') tone(b, next, spb * 1.8, { type: 'triangle', vol: 0.28, dest: music });
        }
        if (tr.drums) {
          if (step % 4 === 0) tone(150, next, 0.18, { type: 'sine', slideTo: 45, vol: 0.5, dest: music });
          if (step % 8 === 4) noise(next, 0.15, { filter: 'bandpass', freq: 1800, vol: 0.25, dest: music });
          if (step % 2 === 1) noise(next, 0.04, { filter: 'highpass', freq: 7000, vol: 0.12, dest: music });
        } else if (step % 4 === 2) {
          noise(next, 0.03, { filter: 'highpass', freq: 8000, vol: 0.06, dest: music });
        }
        next += spb; step++;
      }
    };
    run(); bgmTimer = setInterval(run, 80);
  }
  function stopBgm() { clearInterval(bgmTimer); bgmTimer = null; bgmName = null; }

  /* ---- おしゃべり（iPadの読み上げ）---- */
  let jaVoice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices();
    jaVoice = vs.find((v) => v.lang === 'ja-JP' && /Kyoko|O-ren|Hattori/i.test(v.name)) || vs.find((v) => v.lang && v.lang.startsWith('ja')) || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function say(text, { pitch = 1.35, rate = 1.0 } = {}) {
    if (muted || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP'; if (jaVoice) u.voice = jaVoice;
      u.pitch = pitch; u.rate = rate; u.volume = 1;
      speechSynthesis.speak(u);
    } catch (e) { /* 読み上げなし */ }
  }

  function setMuted(m) {
    muted = m; localStorage.setItem('ken8-muted', m ? '1' : '0');
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.95, now(), 0.05);
    if (m && 'speechSynthesis' in window) speechSynthesis.cancel();
  }

  return {
    unlock, tone, noise, piano, chord, playSong, stopSong, bgm, stopBgm, say, setMuted,
    get muted() { return muted; }, get ready() { return !!ctx; }, NOTE, HB, ...fx,
  };
})();
