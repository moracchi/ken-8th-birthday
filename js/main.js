/* ===== けんちゃん 8さい たんじょうびページ ===== */
const App = (() => {
  // 生まれた時刻：2026年12月18日 午前10時2分（見ている端末の時刻）
  const BIRTHDAY = new Date(2026, 11, 18, 10, 2, 0).getTime();
  const DAY = 86400000;
  const params = new URLSearchParams(location.search);
  let target = BIRTHDAY;
  // おうちの人の確認用： ?demo=15 → 15秒後に誕生日になる / ?mode=party → いきなり当日 / ?mode=countdown → カウントダウン
  if (params.has('demo')) target = Date.now() + (parseFloat(params.get('demo')) || 15) * 1000;
  if (params.get('mode') === 'countdown' && Date.now() >= target) target = Date.now() + 3 * DAY + 5 * 3600000;
  let mode = params.get('mode') === 'party' || Date.now() >= target ? 'party' : 'countdown';

  const $ = (q) => document.querySelector(q);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let started = false, finalOn = false, tickTimer = null, prevDigits = {}, gameOpen = false, partyStarted = false;

  /* ---------- はじまり ---------- */
  function init() {
    FX.init(); StackGame.init(); Piano.init();
    buildCounter(); buildMeter(); buildTitle(); buildCandles(); buildParade();
    $('#soundBtn').addEventListener('click', toggleSound); paintSound();
    document.querySelectorAll('[data-game]').forEach((b) => b.addEventListener('click', () => openGame(b.dataset.game)));
    $('.chara.ken').addEventListener('pointerdown', () => talk('ken'));
    $('.chara.eight').addEventListener('pointerdown', () => talk('eight'));
    $('#party .pchara.ken').addEventListener('pointerdown', () => hop('#party .pchara.ken', 'ken2'));
    $('#party .pchara.eight').addEventListener('pointerdown', () => hop('#party .pchara.eight', 'eight2'));
    $('#letterBtn').addEventListener('click', openLetter);
    $('#letter').addEventListener('click', (e) => { if (e.target.closest('[data-close]') || e.target.id === 'letter') $('#letter').classList.add('hidden'); });
    $('#againBtn').addEventListener('click', replay);
    $('#party').addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, .candle, .pchara, .modal')) return;
      FX.burst(e.clientX, e.clientY, Math.random() < 0.25 ? 'eight' : undefined, 'back');
    });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault());

    if (mode === 'countdown') {
      $('#countdown').classList.remove('hidden');
      $('#start').classList.remove('hidden');
      $('#start').addEventListener('click', startCountdown, { once: true });
      tick(); tickTimer = setInterval(tick, 200);
    } else {
      showGift();
    }
    preload();
  }
  function preload() {
    ['ken-party.png', 'cake.png', 'party-bg.jpg'].forEach((f) => { const i = new Image(); i.src = 'assets/images/' + f; });
  }
  function startCountdown() {
    SND.unlock(); keepAwake(); started = true;
    $('#start').classList.add('hidden');
    SND.sparkle(); SND.bgm('countdown');
    const d = daysLeft();
    setTimeout(() => talk('ken', d > 0 ? `あと ${sleeps()}かい ねたら 8さい！` : 'いよいよ きょう だよ！'), 500);
    setTimeout(() => SND.say(sleeps() > 0 ? `けんちゃん、あと ${sleeps()}かい ねたら、はっさいだよ！` : 'もうすぐ たんじょうび！'), 600);
  }

  /* ---------- カウントダウン ---------- */
  const COLORS = ['#FF6B8B', '#4FC3F7', '#9CCC3C', '#A78BFA'];
  const UNITS = [['d', 'にち'], ['h', 'じかん'], ['m', 'ふん'], ['s', 'びょう']];
  function buildCounter() {
    const c = $('#counter');
    UNITS.forEach(([u, label], i) => {
      const el = document.createElement('div'); el.className = 'unit'; el.dataset.u = u;
      el.style.setProperty('--tc', COLORS[i]);
      el.innerHTML = `<div class="digits"></div><div class="label">${label}</div>`;
      c.appendChild(el);
    });
  }
  function buildMeter() {
    const m = $('#meter .cells');
    for (let i = 0; i < 8; i++) { const c = document.createElement('span'); c.style.setProperty('--cc', StackGame.COLORS[i + 1]); m.appendChild(c); }
  }
  function daysLeft() { return Math.max(0, (target - Date.now()) / DAY); }
  function sleeps() {
    const a = new Date(); a.setHours(0, 0, 0, 0);
    const b = new Date(target); b.setHours(0, 0, 0, 0);
    return Math.max(0, Math.round((b - a) / DAY));
  }
  function tick() {
    const ms = target - Date.now();
    if (partyStarted || giftShown) return;
    if (ms <= 0) {
      clearInterval(tickTimer);
      // 画面を見ながら0になった → そのまま演出。あとから開いた・戻ってきた → プレゼント箱から
      const live = started && finalOn && document.visibilityState === 'visible' && -ms < 5000;
      if (live) goParty(true); else arriveLater();
      return;
    }
    if (ms <= 10500 && !finalOn) startFinal();
    const sec = Math.floor(ms / 1000);
    const v = { d: Math.floor(sec / 86400), h: Math.floor((sec % 86400) / 3600), m: Math.floor((sec % 3600) / 60), s: sec % 60 };
    UNITS.forEach(([u]) => {
      const str = u === 'd' ? String(v.d) : String(v[u]).padStart(2, '0');
      if (prevDigits[u] === str) return;
      const box = document.querySelector(`.unit[data-u="${u}"] .digits`);
      const old = prevDigits[u] || '';
      if (box.children.length !== str.length) box.innerHTML = [...str].map(() => '<div class="tile"></div>').join('');
      [...str].forEach((ch, i) => {
        const t = box.children[i];
        if (old[i] !== ch || t.textContent !== ch) { t.textContent = ch; t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); }
      });
      prevDigits[u] = str;
    });
    // ワクワクメーター（あと何回ねるかで増える）
    const lit = Math.max(0, Math.min(8, 8 - sleeps()));
    document.querySelectorAll('#meter .cells span').forEach((c, i) => { c.classList.toggle('on', i < lit); c.classList.toggle('blink', i === lit); });
    // 見出し
    const z = sleeps();
    const head = ms < 3600000 ? 'あと すこしで 8さい！ ドキドキ…！' : z <= 0 ? 'きょうの あさ 10じ2ふんに 8さい！' : z === 1 ? 'いよいよ あした 8さい！' : `あと ${z}かい ねたら 8さい！`;
    if ($('#sub').textContent !== head) $('#sub').textContent = head;
    document.body.classList.toggle('soon', ms < DAY);
    document.body.classList.toggle('hurry', ms < 3600000);
  }

  /* --- のこり10びょう --- */
  const YOMI = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう', 'じゅう'];
  function startFinal() {
    finalOn = true;
    if (gameOpen) { StackGame.close(); Piano.close(); }
    SND.stopBgm();
    const f = $('#final'), num = $('#finalNum');
    f.classList.remove('hidden');
    let last = null;
    const run = () => {
      const left = Math.ceil((target - Date.now()) / 1000);
      if (left <= 0) return;
      if (left !== last && left <= 10) {
        last = left; num.textContent = left; num.style.setProperty('--fc', StackGame.COLORS[((left - 1) % 8) + 1]);
        num.classList.remove('go'); void num.offsetWidth; num.classList.add('go');
        SND.count(left <= 3); SND.say(YOMI[left], { rate: 1.2 });
      }
      requestAnimationFrame(run);
    };
    run();
  }

  /* ---------- 当日 ---------- */
  // カウントダウン画面のまま時刻を過ぎていたとき（タブを開きっぱなし・スリープ明けなど）
  function arriveLater() {
    if (partyStarted || giftShown) return;
    mode = 'party'; finalOn = false;
    $('#final').classList.add('hidden'); $('#start').classList.add('hidden');
    if (gameOpen) { StackGame.close(); Piano.close(); }
    SND.stopBgm(); SND.stopSong();
    $('#countdown').classList.add('hidden');
    document.body.classList.remove('soon', 'hurry');
    showGift();
  }
  let giftShown = false;
  function showGift() {
    if (giftShown) return; giftShown = true;
    const gEl = $('#gift'); gEl.classList.remove('hidden');
    let taps = 0;
    const box = $('#giftBox');
    gEl.addEventListener('click', function onTap() {
      if (taps === 0) { SND.unlock(); keepAwake(); }
      taps++;
      $('#giftCount').textContent = taps < 3 ? `（あと ${3 - taps}かい）` : '';
      box.classList.remove('shake', 'shake2'); void box.offsetWidth;
      if (taps < 3) { box.classList.add(taps === 1 ? 'shake' : 'shake2'); SND.shake(); FX.sparkle(innerWidth / 2, innerHeight / 2, 10 * taps); }
      else {
        gEl.removeEventListener('click', onTap);
        box.classList.add('open'); SND.pop(1.2); FX.sparkle(innerWidth / 2, innerHeight / 2, 50);
        setTimeout(() => { gEl.classList.add('hidden'); goParty(false); }, 650);
      }
    });
  }
  function goParty(live) {
    if (partyStarted) return; partyStarted = true;
    mode = 'party'; finalOn = false;
    $('#final').classList.add('hidden');
    $('#countdown').classList.add('hidden'); $('#start').classList.add('hidden');
    if (gameOpen) { StackGame.close(); Piano.close(); }
    SND.stopBgm();
    $('#party').classList.remove('hidden');
    document.body.classList.remove('soon', 'hurry');
    opening(live);
  }
  async function opening() {
    const P = $('#party');
    P.classList.add('intro'); P.classList.remove('show-title', 'show-chars', 'show-cake', 'show-ui');
    resetCandles();
    SND.drumroll(1.5);
    $('#flash').classList.remove('hidden'); $('#flash').className = 'dark';
    await sleep(1500);
    $('#flash').className = 'white'; SND.crash(); SND.boom(1.4);
    const big = $('#bigEight'); big.classList.remove('hidden', 'go'); void big.offsetWidth; big.classList.add('go');
    FX.burst(innerWidth / 2, innerHeight * 0.4, 'eight', 'back', false);
    FX.confetti(220);
    await sleep(500);
    $('#flash').className = 'hidden';
    for (let i = 0; i < 6; i++) setTimeout(() => FX.launch(null, null, i === 5 ? 'eight' : null, 'back', i % 2 === 0), i * 160);
    await sleep(900);
    P.classList.add('show-title');
    document.querySelectorAll('#ptitle .ch').forEach((c, i) => setTimeout(() => SND.pop(0.9 + i * 0.06), i * 70));
    await sleep(1100);
    big.classList.add('hidden');
    P.classList.add('show-chars'); SND.jump(); setTimeout(() => SND.jump(), 200);
    await sleep(500);
    P.classList.add('show-cake'); SND.sparkle();
    SND.fanfare();
    SND.say('けんちゃん、はっさいの おたんじょうび、おめでとう！');
    FX.confetti(180); FX.show(4200, 330);
    await sleep(1400);
    P.classList.add('show-ui');
    P.classList.remove('intro');
    FX.auto(true, 1900);
    setTimeout(() => setHint('ろうそくを タップして ふきけそう！ 🕯️'), 600);
  }
  function replay() {
    SND.stopSong(); SND.stopBgm(); FX.auto(false);
    $('#letter').classList.add('hidden');
    opening();
  }

  /* --- タイトル --- */
  function buildTitle() {
    const lines = [['け', 'ん', 'ち', 'ゃ', 'ん'], ['8', 'さ', 'い', ' ', 'お', 'め', 'で', 'と', 'う', '！']];
    const pal = ['#FF6B8B', '#FF8A3D', '#FFC93C', '#9CCC3C', '#34D3B4', '#4FC3F7', '#A78BFA'];
    let k = 0;
    $('#ptitle').innerHTML = lines.map((ln, li) => `<div class="l${li + 1}">` + ln.map((ch) => {
      if (ch === ' ') return '<span class="sp"> </span>';
      const color = ch === '8' ? '#FFD21F' : pal[k % pal.length];
      const html = `<span class="ch${ch === '8' ? ' eight' : ''}" style="--i:${k};--c:${color}">${ch}</span>`;
      k++;
      return html;
    }).join('') + '</div>').join('');
  }

  /* --- ろうそく --- */
  let blown = 0;
  // ケーキ画像の上面に立てる位置（%）：うしろの列 → まえの列
  const CANDLE_POS = [[36, 16.5], [45.3, 15.8], [54.7, 15.8], [64, 16.5], [32, 23.5], [44, 24.5], [56, 24.5], [68, 23.5]];
  function buildCandles() {
    const wrap = $('#candles');
    for (let i = 0; i < 8; i++) {
      const c = document.createElement('div'); c.className = 'candle';
      c.style.setProperty('--cc', StackGame.COLORS[i + 1]); c.style.setProperty('--i', i);
      c.style.left = CANDLE_POS[i][0] + '%'; c.style.top = CANDLE_POS[i][1] + '%';
      c.innerHTML = '<div class="flame"></div><div class="smoke"></div><div class="stick"></div>';
      c.addEventListener('pointerdown', (e) => { e.stopPropagation(); blow(c); });
      wrap.appendChild(c);
    }
  }
  function resetCandles() { blown = 0; document.querySelectorAll('.candle').forEach((c) => c.classList.remove('out')); }
  function blow(c) {
    if (c.classList.contains('out') || $('#party').classList.contains('intro')) return;
    c.classList.add('out'); blown++;
    SND.candle();
    const r = c.getBoundingClientRect(); FX.sparkle(r.left + r.width / 2, r.top, 8, ['#ffffff', '#cfd8ff']);
    if (blown < 8) setHint(`あと ${8 - blown}ぽん！`);
    else allBlown();
  }
  async function allBlown() {
    setHint('やったー！ ぜんぶ きえたよ！ 🎉');
    FX.auto(false);
    SND.fanfare(); FX.confetti(260);
    for (let i = 0; i < 8; i++) setTimeout(() => FX.launch(innerWidth * (0.1 + 0.8 * (i / 7)), null, i === 7 ? 'eight' : null, 'back', i % 2 === 0), i * 200);
    await sleep(2200);
    const song = $('#songBar'); song.classList.add('show');
    SND.playSong({
      onNote: (i) => {
        hop('#party .pchara.ken'); if (i % 3 === 0) hop('#party .pchara.eight');
        const r = Math.random(); if (r < 0.3) FX.launch(null, null, null, 'back', false);
        song.querySelector('.bar i').style.width = ((i + 1) / SND.HB.length) * 100 + '%';
      },
      onEnd: () => {
        song.classList.remove('show');
        FX.show(3000, 250); FX.confetti(200);
        SND.say('けんちゃん、だいすき！ おめでとう！');
        setTimeout(openLetter, 1400);
        setTimeout(() => { SND.bgm('party'); FX.auto(true, 2200); }, 1800);
        setHint('どこを タップしても はなびが でるよ！');
      },
    });
  }
  let hintTimer;
  function setHint(t) { const h = $('#hint'); h.textContent = t; h.classList.remove('pop'); void h.offsetWidth; h.classList.add('pop'); }

  /* --- パレード（オリジナルの かずブロック） --- */
  function buildParade() {
    const p = $('#parade');
    for (let n = 1; n <= 8; n++) {
      const gEl = document.createElement('div'); gEl.className = 'blk' + (n === 8 ? ' gold' : '');
      gEl.style.setProperty('--bc', StackGame.COLORS[n]); gEl.style.setProperty('--d', `${-n * 2.1}s`);
      const cols = n === 8 ? 2 : 1, rows = n === 8 ? 4 : n;
      gEl.style.setProperty('--cols', cols);
      gEl.innerHTML = `<div class="cubes">${'<i></i>'.repeat(cols * rows)}</div><div class="eyes"><b></b><b></b></div><div class="num">${n}</div>`;
      p.appendChild(gEl);
    }
  }

  /* --- てがみ --- */
  function openLetter() { $('#letter').classList.remove('hidden'); SND.sparkle(); }

  /* ---------- キャラのおしゃべり ---------- */
  const LINES = {
    ken: () => {
      const z = sleeps();
      return [z > 0 ? `あと ${z}かい ねたら 8さい！` : 'もうすぐだ〜！', 'ドキドキ… ワクワク…！', 'ブロックで 8を つくろう！', 'ピアノ ひいてみる？', 'はやく こないかなぁ〜', '8さいに なったら なにしよう？'];
    },
    eight: () => ['ぼく エイト！ 8こ の ブロックで できてるよ！', '2 × 4 ＝ 8 だよ！', '4 ＋ 4 ＝ 8！', '5 ＋ 3 も 8！', '1が 8こで 8！', `けんちゃんの たんじょうびまで あと ${sleeps()}にち！`],
    ken2: () => ['8さいに なったよ！', 'ありがとう！', 'やったー！'],
    eight2: () => ['おめでとう けんちゃん！', '8さいは ぼくと おなじ！', '2 × 4 ＝ 8！'],
  };
  const lastLine = {};
  function talk(who, text) {
    if (!started && mode === 'countdown') return;
    const list = LINES[who]();
    if (!text) { let i; do { i = (Math.random() * list.length) | 0; } while (list.length > 1 && i === lastLine[who]); lastLine[who] = i; text = list[i]; }
    const sel = who === 'ken' ? '.chara.ken' : '.chara.eight';
    const b = $(`${sel} .bubble`); b.textContent = text; b.classList.add('show');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), 2600);
    hop(sel); SND.jump();
    SND.say(text.replace(/×/g, 'かける').replace(/＋/g, 'たす').replace(/＝/g, 'は').replace(/8/g, 'はち').replace(/2/g, 'に').replace(/4/g, 'よん').replace(/5/g, 'ご').replace(/3/g, 'さん').replace(/1/g, 'いち'));
    const r = b.getBoundingClientRect(); FX.sparkle(r.left + r.width / 2, r.bottom, 8);
  }
  function hop(sel, who) {
    const el = $(sel); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
    if (who) {
      SND.jump();
      const r = el.getBoundingClientRect(); FX.sparkle(r.left + r.width / 2, r.top + r.height * 0.3, 16);
      const list = LINES[who](); const b = el.querySelector('.bubble');
      if (b) { b.textContent = list[(Math.random() * list.length) | 0]; b.classList.add('show'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), 2200); }
    }
  }

  /* ---------- ゲーム ---------- */
  function openGame(name) {
    SND.unlock(); gameOpen = true; SND.tap();
    if (name === 'stack') StackGame.open(); else Piano.open();
  }
  function onGameClosed() {
    gameOpen = false;
    if (mode === 'countdown' && started && !finalOn) SND.bgm('countdown');
  }

  /* ---------- そのほか ---------- */
  function toggleSound() { SND.unlock(); SND.setMuted(!SND.muted); paintSound(); }
  function paintSound() { $('#soundBtn').textContent = SND.muted ? '🔇' : '🔊'; }
  let wakeLock = null;
  async function keepAwake() { try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* 非対応 */ } }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (wakeLock) keepAwake();
    if (mode === 'countdown') tick();   // 戻ってきた瞬間に時刻をチェック
  });
  window.addEventListener('pageshow', () => { if (mode === 'countdown') tick(); });
  window.addEventListener('focus', () => { if (mode === 'countdown') tick(); });

  return { init, onGameClosed };
})();
window.addEventListener('DOMContentLoaded', App.init);
