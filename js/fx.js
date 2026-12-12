/* ===== 花火・紙ふぶき（canvas） ===== */
const FX = (() => {
  const COLORS = ['#FF6B8B', '#4FC3F7', '#9CCC3C', '#FFC93C', '#A78BFA', '#FF8A3D', '#34D3B4', '#FFE14D', '#ffffff'];
  const GOLDS = ['#FFE14D', '#FFC93C', '#FFF3B0', '#F5B700'];
  const L = {};
  let W = 0, H = 0, DPR = 1, last = 0, autoTimer = null, lastBoom = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];

  function init() {
    L.back = mk('fxBack'); L.front = mk('fxFront');
    resize(); addEventListener('resize', resize);
    requestAnimationFrame(loop);
  }
  function mk(id) { const cv = document.getElementById(id); return { cv, g: cv.getContext('2d'), parts: [] }; }
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    Object.values(L).forEach((l) => { l.cv.width = W * DPR; l.cv.height = H * DPR; l.g.setTransform(DPR, 0, 0, DPR, 0, 0); });
  }
  const total = () => L.back.parts.length + L.front.parts.length;

  /* --- 打ち上げ --- */
  function launch(x, ty, pattern, layer = 'back', sound = true) {
    if (!L.back) return;
    x = x ?? rnd(W * 0.12, W * 0.88);
    ty = ty ?? rnd(H * 0.12, H * 0.42);
    const vy = -Math.sqrt(2 * 900 * (H - ty)) * 0.98;
    L[layer].parts.push({ k: 'rocket', x, y: H + 10, px: x, py: H + 10, vx: rnd(-30, 30), vy, ty, pattern, layer, sound });
    if (sound) SND.whistle();
  }

  /* --- 破裂 --- */
  function burst(x, y, pattern = pick(['peony', 'peony', 'ring', 'willow', 'eight']), layer = 'back', sound = true) {
    if (total() > 2600) return;
    const P = L[layer].parts, col = pick(COLORS), col2 = pick(COLORS);
    const R = Math.min(W, H);
    if (sound && performance.now() - lastBoom > 90) { SND.boom(pattern === 'eight' ? 1.2 : 1); lastBoom = performance.now(); }
    P.push({ k: 'flash', x, y, life: 0, max: 0.25, r: R * 0.12 });
    if (pattern === 'eight') {
      const n = 120, r = R * 0.11;
      for (let i = 0; i < n; i++) {
        const top = i < n * 0.45, a = (i / (top ? n * 0.45 : n * 0.55)) * Math.PI * 2;
        const rr = top ? r * 0.85 : r;
        const tx = x + Math.cos(a) * rr, tyy = y + (top ? -r * 0.85 : r) + Math.sin(a) * rr;
        P.push({ k: 'tgt', sx: x, sy: y, tx, ty: tyy, x, y, px: x, py: y, t: 0, dur: 0.55, life: 0, max: rnd(1.8, 2.3), color: pick(GOLDS), size: rnd(2, 3.4) });
      }
      return;
    }
    const n = pattern === 'ring' ? 70 : pattern === 'willow' ? 90 : 100;
    const sp = R * (pattern === 'willow' ? 0.55 : 0.75);
    for (let i = 0; i < n; i++) {
      const a = pattern === 'ring' ? (i / n) * Math.PI * 2 : rnd(0, Math.PI * 2);
      const v = pattern === 'ring' ? sp : sp * Math.sqrt(Math.random());
      P.push({
        k: 'spark', x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0, max: pattern === 'willow' ? rnd(1.8, 2.6) : rnd(1.0, 1.6),
        color: pattern === 'willow' ? pick(GOLDS) : (i % 3 === 0 ? col2 : col),
        size: rnd(1.6, 3), drag: pattern === 'willow' ? 2.6 : 1.7, grav: pattern === 'willow' ? 140 : 220,
      });
    }
  }

  /* --- 紙ふぶき --- */
  function confetti(n = 160, o = {}) {
    const P = L.front.parts;
    for (let i = 0; i < n && total() < 2800; i++) {
      const fromTop = o.x == null;
      const x = fromTop ? rnd(0, W) : o.x, y = fromTop ? rnd(-H * 0.4, -10) : o.y;
      const a = fromTop ? rnd(Math.PI * 0.4, Math.PI * 0.6) : rnd(-Math.PI * 0.95, -Math.PI * 0.05);
      const v = fromTop ? rnd(60, 200) : rnd(300, 900);
      P.push({
        k: 'conf', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: rnd(8, 14), h: rnd(5, 9),
        rot: rnd(0, 6.28), vr: rnd(-8, 8), tilt: rnd(0, 6.28), vt: rnd(4, 10), color: pick(COLORS),
        life: 0, max: rnd(4, 7), cube: Math.random() < 0.25,
      });
    }
  }
  function sparkle(x, y, n = 18, colors = GOLDS) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), v = rnd(80, 320);
      L.front.parts.push({ k: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: rnd(0.5, 0.9), color: pick(colors), size: rnd(5, 11), rot: rnd(0, 6) });
    }
  }

  function show(ms = 5000, every = 380) {
    const end = performance.now() + ms;
    const go = () => { if (performance.now() > end) return; launch(); setTimeout(go, every * rnd(0.6, 1.3)); };
    go();
  }
  function auto(on, every = 1700) {
    clearInterval(autoTimer); autoTimer = null;
    if (on) autoTimer = setInterval(() => { if (!document.hidden) launch(null, null, null, 'back', true); }, every);
  }
  function clear() { Object.values(L).forEach((l) => (l.parts.length = 0)); }

  /* --- 更新と描画 --- */
  function loop(ts) {
    const dt = Math.min(0.033, (ts - last) / 1000 || 0.016); last = ts;
    step(L.back, dt); step(L.front, dt);
    requestAnimationFrame(loop);
  }
  function step(l, dt) {
    const g = l.g, P = l.parts;
    g.clearRect(0, 0, W, H);
    if (!P.length) return;
    g.globalCompositeOperation = 'lighter';
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      if (p.k === 'rocket') {
        p.px = p.x; p.py = p.y; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        g.strokeStyle = 'rgba(255,230,160,.9)'; g.lineWidth = 3; line(g, p.px, p.py + 14, p.x, p.y);
        if (Math.random() < 0.6) P.push({ k: 'spark', x: p.x, y: p.y, px: p.x, py: p.y, vx: rnd(-30, 30), vy: rnd(40, 90), life: 0, max: 0.4, color: '#FFE9A8', size: 1.4, drag: 1, grav: 100 });
        if (p.vy >= -40 || p.y <= p.ty) { P.splice(i, 1); burst(p.x, p.y, p.pattern || undefined, p.layer, p.sound); }
        continue;
      }
      p.life += dt;
      if (p.life >= p.max) { P.splice(i, 1); continue; }
      const fade = 1 - p.life / p.max;
      if (p.k === 'flash') {
        const r = p.r * (0.6 + p.life / p.max), gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        gr.addColorStop(0, `rgba(255,255,230,${0.7 * fade})`); gr.addColorStop(1, 'rgba(255,255,230,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, 6.29); g.fill();
      } else if (p.k === 'spark') {
        p.px = p.x; p.py = p.y;
        const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        g.globalAlpha = fade * (Math.random() < 0.15 ? 0.4 : 1);
        g.strokeStyle = p.color; g.lineWidth = p.size; g.lineCap = 'round';
        line(g, p.px, p.py, p.x, p.y);
      } else if (p.k === 'tgt') {
        p.t += dt; p.px = p.x; p.py = p.y;
        if (p.t < p.dur) { const e = 1 - Math.pow(1 - p.t / p.dur, 3); p.x = p.sx + (p.tx - p.sx) * e; p.y = p.sy + (p.ty - p.sy) * e; }
        else { p.y += 30 * (p.t - p.dur) * dt * 60 * 0.05; }
        g.globalAlpha = fade * (Math.random() < 0.12 ? 0.5 : 1);
        g.strokeStyle = p.color; g.lineWidth = p.size; g.lineCap = 'round';
        line(g, p.px, p.py, p.x + 0.01, p.y + 0.01);
      } else if (p.k === 'star') {
        p.vy += 380 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 6;
        g.globalAlpha = fade; g.fillStyle = p.color; star(g, p.x, p.y, p.size * (0.6 + fade * 0.6), p.rot);
      } else if (p.k === 'conf') {
        g.globalCompositeOperation = 'source-over';
        const d = Math.exp(-1.6 * dt); p.vx = p.vx * d + Math.sin(p.life * 3 + p.tilt) * 30 * dt; p.vy = p.vy * d + 260 * dt;
        if (p.vy > 140) p.vy = 140;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.tilt += p.vt * dt;
        if (p.y > H + 30) { P.splice(i, 1); g.globalCompositeOperation = 'lighter'; continue; }
        g.globalAlpha = Math.min(1, fade * 3);
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(p.tilt));
        g.fillStyle = p.color;
        if (p.cube) { g.fillRect(-p.w / 2, -p.w / 2, p.w, p.w); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-p.w / 2, -p.w / 2, p.w, p.w * 0.25); }
        else g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        g.restore();
        g.globalCompositeOperation = 'lighter';
      }
      g.globalAlpha = 1;
    }
    g.globalCompositeOperation = 'source-over';
  }
  function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function star(g, x, y, r, rot) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.38 : r, a = rot + (i * Math.PI) / 4; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }

  return { init, launch, burst, confetti, sparkle, show, auto, clear, get W() { return W; }, get H() { return H; } };
})();
