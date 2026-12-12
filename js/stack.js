/* ===== ミニゲーム①：ブロックつみあげ（ぴったり 8 をつくろう） ===== */
const StackGame = (() => {
  const COLORS = { 1: '#FF6B8B', 2: '#4FC3F7', 3: '#9CCC3C', 4: '#FFC93C', 5: '#A78BFA', 6: '#FF8A3D', 7: '#34D3B4', 8: '#F5B700' };
  const GOLD = '#F7C21B', NAVY = '#2b2d5c';
  const SCALE = ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'];
  let root, cv, g, W, H, DPR, s, towerX, baseY, railY, amp;
  let tower, total, cur, falling, debris, state, speed, made, changes, raf, last, goldStep, goldT, phase, wait;
  const $ = (q) => root.querySelector(q);
  const rnd = (a, b) => a + Math.random() * (b - a);

  function init() {
    root = document.getElementById('gameStack');
    cv = $('canvas'); g = cv.getContext('2d');
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); drop(); });
    $('[data-act="change"]').addEventListener('click', change);
    $('[data-act="close"]').addEventListener('click', close);
    addEventListener('resize', () => { if (!root.classList.contains('hidden')) resize(); });
  }
  function open() {
    root.classList.remove('hidden');
    made = 0; speed = 1.5; resize(); resetTower();
    $('.made').textContent = '0';
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    toast('ゆびで タップして ブロックを おとそう！<br>ぴったり <b>8</b> を つくってね', 2600);
  }
  function close() { root.classList.add('hidden'); cancelAnimationFrame(raf); App.onGameClosed(); }

  function resize() {
    DPR = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0);
    s = Math.floor(Math.min(H / 14.6, W / 7.5, 78));
    towerX = W / 2; baseY = H - s * 0.9; railY = Math.max(10, baseY - s * 13.4);
    amp = Math.min(W * 0.38, s * 4.2);
  }

  function resetTower() {
    tower = []; total = 0; debris = debris || []; falling = null; changes = 3; goldStep = -1; phase = Math.random() * 6;
    $('.gold-pop').classList.remove('show');
    newBlock(); state = 'aim'; updateHud();
  }
  function newBlock(prev) {
    const r = 8 - total;
    let n;
    do {
      n = Math.random() < 0.72 && r >= 1 ? 1 + ((Math.random() * Math.min(4, r)) | 0) : 1 + ((Math.random() * 4) | 0);
    } while (prev && n === prev);
    cur = { n, y: railY + s * 0.7 };
  }
  const curX = () => towerX + amp * Math.sin(phase);

  function drop() {
    if (state !== 'aim' || !cur) return;
    falling = { n: cur.n, x: curX(), y: cur.y, vy: 0 };
    cur = null; state = 'drop'; SND.blip(660);
  }
  function change() {
    if (state !== 'aim' || !cur || changes <= 0) return;
    changes--; newBlock(cur.n); SND.change(); updateHud();
  }

  function land() {
    tower.push({ n: falling.n, squash: 1 });
    total += falling.n; falling = null;
    SND.pop(0.8 + total * 0.12);
    updateHud();
    if (total === 8) { state = 'gold'; goldStep = 0; goldT = 0; }
    else if (total > 8) bust();
    else { state = 'wait'; wait = 0.35; }
  }
  function bust() {
    state = 'bust';
    let y = baseY;
    tower.forEach((gr) => {
      for (let i = 0; i < gr.n; i++) {
        y -= s;
        debris.push({ x: towerX - s / 2, y, vx: rnd(-1, 1) * s * 6, vy: rnd(-8, -2) * s, rot: 0, vr: rnd(-6, 6), color: COLORS[gr.n], life: 0 });
      }
    });
    tower = [];
    SND.fail();
    toast('おっとっと！ 8を こえちゃった…<br>もういちど ちょうせん！', 1800);
    setTimeout(resetTower, 1700);
  }
  function miss(x, y, n) {
    for (let i = 0; i < n; i++) debris.push({ x: x - s / 2, y: y + i * s, vx: Math.sign(x - towerX || 1) * s * rnd(2, 5), vy: rnd(-3, 0) * s, rot: 0, vr: rnd(-5, 5) * Math.sign(x - towerX || 1), color: COLORS[n], life: 0 });
    SND.fail();
    toast(['おしい！', 'もうちょっと！', 'まんなかを ねらってね！'][(Math.random() * 3) | 0], 1100);
    state = 'wait'; wait = 0.6;
  }
  function finishGold() {
    made++; $('.made').textContent = made;
    const pop = $('.gold-pop'); pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
    SND.fanfare();
    const r = cv.getBoundingClientRect();
    FX.confetti(140); FX.sparkle(r.left + towerX, r.top + baseY - s * 4, 40);
    SND.say(made === 1 ? 'やったー！ はちが できた！' : `すごい！ はちが ${made}こ できた！`);
    toast(made % 3 === 0 ? `🏆 ${made}こめ！ ブロックマスター！` : `やったー！ 8が できた！<br>${eqText()}`, 2400);
    speed = Math.min(4.2, speed * 1.14);
    setTimeout(resetTower, 2600);
  }
  const eqText = () => (tower.length ? tower.map((t) => t.n).join(' ＋ ') + ' ＝ ' + total : '');

  function updateHud() {
    const r = 8 - total;
    $('.eq').innerHTML = tower.length ? eqText() : 'ブロックを おとしてね';
    $('.need').innerHTML = total > 8 ? 'こえちゃった！' : r === 0 ? 'ぴったり 8！' : `あと <b>${r}</b> で 8！`;
    const cb = $('[data-act="change"]');
    cb.querySelector('span').textContent = changes;
    cb.disabled = changes <= 0;
  }
  let toastTimer;
  function toast(html, ms = 1500) {
    const t = $('.toast'); t.innerHTML = html; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  /* --- ループ --- */
  function loop(ts) {
    const dt = Math.min(0.033, (ts - last) / 1000); last = ts;
    update(dt); draw();
    raf = requestAnimationFrame(loop);
  }
  function update(dt) {
    phase += dt * speed;
    tower.forEach((t) => (t.squash += (1 - t.squash) * Math.min(1, dt * 12)));
    if (state === 'wait') { wait -= dt; if (wait <= 0) { newBlock(); state = 'aim'; } }
    if (state === 'drop' && falling) {
      falling.vy += s * 46 * dt; falling.y += falling.vy * dt;
      const top = baseY - total * s, dx = falling.x - towerX;
      if (falling.y + falling.n * s >= top) {
        if (Math.abs(dx) <= s * 0.62) {
          falling.y = top - falling.n * s; falling.x = towerX;
          const t0 = falling; land(); if (tower.length) tower[tower.length - 1].squash = 0.7; void t0;
        } else if (Math.abs(dx) < s * 1.1 && total > 0) {
          miss(falling.x, falling.y, falling.n); falling = null;
        } else if (falling.y + falling.n * s >= baseY) {
          miss(falling.x, baseY - falling.n * s, falling.n); falling = null;
        }
      }
    }
    if (state === 'gold') {
      goldT += dt;
      if (goldT > 0.13 && goldStep < 8) {
        goldT = 0; SND.piano(SCALE[goldStep], null, 0.9, 0.3); goldStep++;
        if (goldStep === 8) { state = 'goldDone'; setTimeout(finishGold, 250); }
      }
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i]; d.life += dt;
      d.vy += s * 40 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt;
      if (d.y > H + s * 2 || d.life > 4) debris.splice(i, 1);
    }
  }

  /* --- 描画 --- */
  function draw() {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#bfe8ff'); sky.addColorStop(1, '#fff4d6');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    cloud(W * 0.15, H * 0.3, s * 1.2); cloud(W * 0.85, H * 0.45, s); cloud(W * 0.7, H * 0.18, s * 0.8);
    // 地面
    g.fillStyle = '#8fd16a'; g.fillRect(0, baseY, W, H - baseY);
    g.fillStyle = '#6fb84a'; g.fillRect(0, baseY, W, s * 0.18);
    // 8 のめもり
    g.font = `900 ${s * 0.42}px "M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      const y = baseY - (i + 1) * s;
      g.strokeStyle = 'rgba(43,45,92,.22)'; g.lineWidth = 2; g.setLineDash([6, 6]);
      rr(towerX - s / 2, y, s, s, s * 0.16); g.stroke(); g.setLineDash([]);
      const on = i < total && total <= 8;
      g.fillStyle = on ? NAVY : 'rgba(43,45,92,.35)';
      g.fillText(String(i + 1), towerX - s * 1.05, y + s / 2);
    }
    g.fillStyle = '#ff4f81'; g.font = `900 ${s * 0.5}px "M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", sans-serif`;
    g.fillText('ゴール', towerX + s * 2.1, baseY - 8 * s + s / 2);
    star(towerX + s * 1.25, baseY - 8 * s + s / 2, s * 0.24, '#FFC93C');
    // タワー
    let y = baseY, cubeIndex = 0;
    tower.forEach((gr) => {
      const h = gr.n * s, sq = gr.squash;
      const top = y - h * sq;
      for (let i = 0; i < gr.n; i++) {
        const isGold = state === 'gold' || state === 'goldDone' ? cubeIndex + (gr.n - 1 - i) < goldStep : false;
        cube(towerX - s / 2 - (s * (1 / sq - 1)) / 2, top + i * s * sq, s / sq * 1, s * sq, isGold ? GOLD : COLORS[gr.n]);
      }
      if (state !== 'goldDone') { face(towerX, top, s, sq); badge(towerX + s * 0.78, top + h * sq / 2, gr.n); }
      cubeIndex += gr.n; y = top;
    });
    if (state === 'goldDone') face(towerX, baseY - 8 * s, s * 1.15, 1, true);
    // レールとクレーン
    g.fillStyle = '#ff8a3d'; rr(W * 0.04, railY - s * 0.2, W * 0.92, s * 0.26, s * 0.13); g.fill();
    g.strokeStyle = NAVY; g.lineWidth = 3; g.stroke();
    const cx = curX();
    if (cur) {
      g.fillStyle = '#ffd34d'; rr(cx - s * 0.45, railY - s * 0.32, s * 0.9, s * 0.42, s * 0.1); g.fill(); g.stroke();
      g.strokeStyle = NAVY; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, railY + s * 0.1); g.lineTo(cx, cur.y); g.stroke();
      group(cx, cur.y, cur.n, true);
      // 落下ガイド
      g.strokeStyle = 'rgba(255,79,129,.35)'; g.setLineDash([4, 8]); g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx, cur.y + cur.n * s + 4); g.lineTo(cx, baseY - total * s - 4); g.stroke(); g.setLineDash([]);
    }
    if (falling) group(falling.x, falling.y, falling.n, true);
    debris.forEach((d) => {
      g.save(); g.translate(d.x + s / 2, d.y + s / 2); g.rotate(d.rot);
      g.globalAlpha = Math.max(0, 1 - d.life / 4); cube(-s / 2, -s / 2, s, s, d.color); g.restore();
    });
  }
  function group(cx, top, n, withBadge) {
    for (let i = 0; i < n; i++) cube(cx - s / 2, top + i * s, s, s, COLORS[n]);
    face(cx, top, s, 1);
    if (withBadge) badge(cx + s * 0.78, top + (n * s) / 2, n);
  }
  function cube(x, y, w, h, color) {
    const r = Math.min(w, h) * 0.16;
    g.fillStyle = shade(color, -0.22); rr(x, y, w, h, r); g.fill();
    g.fillStyle = color; rr(x, y, w, h * 0.88, r); g.fill();
    g.fillStyle = 'rgba(255,255,255,.38)'; rr(x + w * 0.12, y + h * 0.1, w * 0.36, h * 0.13, r * 0.6); g.fill();
    g.strokeStyle = NAVY; g.lineWidth = Math.max(2, w * 0.05); rr(x, y, w, h, r); g.stroke();
  }
  function face(cx, top, size, sq, big) {
    const ey = top + size * 0.42 * sq, ex = size * 0.2, er = size * 0.12;
    [-1, 1].forEach((d) => {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx + d * ex, ey, er, er * 1.15 * sq, 0, 0, 6.29); g.fill();
      g.strokeStyle = NAVY; g.lineWidth = 2; g.stroke();
      g.fillStyle = NAVY; g.beginPath(); g.arc(cx + d * ex, ey + er * 0.15, er * 0.58, 0, 6.29); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + d * ex + er * 0.2, ey - er * 0.15, er * 0.2, 0, 6.29); g.fill();
    });
    g.strokeStyle = NAVY; g.lineWidth = Math.max(2, size * 0.05); g.lineCap = 'round';
    g.beginPath(); g.arc(cx, top + size * 0.62 * sq, size * (big ? 0.16 : 0.11), 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    if (big) { g.fillStyle = 'rgba(255,100,130,.5)'; [-1, 1].forEach((d) => { g.beginPath(); g.ellipse(cx + d * size * 0.36, top + size * 0.6, size * 0.08, size * 0.05, 0, 0, 6.29); g.fill(); }); }
  }
  function badge(x, y, n) {
    const r = s * 0.27;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * 0.6, y, r, 0, 6.29); g.fill();
    g.strokeStyle = NAVY; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = NAVY; g.font = `900 ${r * 1.3}px "M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), x + r * 0.6, y + r * 0.06);
  }
  function cloud(x, y, r) {
    g.fillStyle = 'rgba(255,255,255,.85)';
    [[0, 0, 1], [-0.9, 0.25, 0.7], [0.9, 0.25, 0.75], [0.35, -0.4, 0.7]].forEach(([dx, dy, k]) => { g.beginPath(); g.arc(x + dx * r, y + dy * r, r * k, 0, 6.29); g.fill(); });
  }
  function star(x, y, r, color) {
    g.fillStyle = color; g.beginPath();
    for (let i = 0; i < 10; i++) { const rr2 = i % 2 ? r * 0.45 : r, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
    g.closePath(); g.fill(); g.strokeStyle = NAVY; g.lineWidth = 2; g.stroke();
  }
  function rr(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.max(0, Math.min(255, Math.round(c + (k < 0 ? c * k : (255 - c) * k))));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }

  // 動作確認用（ゲームの状態を見るだけ）
  const peek = () => ({ state, total, made, dx: cur ? curX() - towerX : null, n: cur ? cur.n : null });
  return { init, open, close, COLORS, peek };
})();
