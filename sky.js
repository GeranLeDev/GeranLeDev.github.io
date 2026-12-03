/* Fond animé : un nuage de points qui dessine une forme (texte) puis se disperse.
   Sky.shape('MG') / Sky.shape(null) pour disperser, Sky.alpha(x), Sky.pause(bool). */
const Sky = (() => {
  const cv = document.getElementById('sky');
  const ctx = cv.getContext('2d', { alpha: false });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lite = matchMedia('(max-width: 720px)').matches;
  let W = 0, H = 0, dpr = 1, N = lite ? 700 : 1600;
  let pts = [], targetAlpha = .9, alpha = 0, paused = false, stopped = false, hidden = false, running = false, lastW = 0, lastH = 0, current = 'MG', anchorX = .7, anchorY = .46;
  const mouse = { x: -9999, y: -9999 };
  const BG = '#050505';

  function resize() {
    // ignorer les petits changements de hauteur (barre d'adresse mobile)
    if (pts.length && innerWidth === lastW && Math.abs(innerHeight - lastH) < 120) return;
    lastW = innerWidth; lastH = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, lite ? 1.5 : 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!pts.length) init();
    shape(current, true);
  }

  function init() {
    pts = Array.from({ length: N }, () => ({
      x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0,
      tx: null, ty: null, s: Math.random() < .08 ? 2.2 : 1.4,
      hot: Math.random() < .06, ph: Math.random() * Math.PI * 2,
    }));
  }

  // échantillonne les pixels d'un texte pour obtenir des positions cibles
  function sample(text) {
    const off = document.createElement('canvas');
    const size = Math.min(W * (lite ? .62 : .3), H * .52) * (text.length > 2 ? .62 : 1);
    off.width = W; off.height = H;
    const o = off.getContext('2d');
    o.fillStyle = '#fff'; o.textAlign = 'center'; o.textBaseline = 'middle';
    o.font = `800 ${size}px Geist, system-ui, sans-serif`;
    const ax = lite ? .5 : anchorX, ay = lite ? .3 : anchorY;
    // garder la forme dans la colonne du site (max 1280 px, même marge que le texte)
    const pad = Math.min(72, Math.max(20, W * .05));
    const right = (W - Math.min(W, 1280)) / 2 + Math.min(W, 1280) - pad;
    const half = o.measureText(text).width / 2;
    const x = lite ? W * ax : Math.min(W * ax, right - half);
    o.fillText(text, x, H * ay);
    const data = o.getImageData(0, 0, W, H).data;
    const step = Math.max(3, Math.round(size / 58));
    const out = [];
    for (let y = 0; y < H; y += step)
      for (let x = 0; x < W; x += step)
        if (data[(y * W + x) * 4 + 3] > 128) out.push([x, y]);
    for (let i = out.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  function shape(text, force) {
    if (text === current && !force) return;
    current = text;
    if (!W || !pts.length) return; // pas encore prêt : resize() appliquera la forme
    const t = text ? sample(text) : [];
    pts.forEach((p, i) => {
      if (i < t.length) { p.tx = t[i][0]; p.ty = t[i][1]; }
      else { p.tx = null; p.ty = null; }
    });
  }

  // petit champ de flux pseudo-aléatoire, sans bibliothèque
  const flow = (x, y, t) => Math.sin(x * .0042 + t * .00021) * 1.3 + Math.cos(y * .0051 - t * .00017) * 1.1;

  const idle = () => paused || stopped || hidden;
  function wake() { if (!running && !idle()) { running = true; requestAnimationFrame(frame); } }

  function frame(t) {
    if (idle()) { running = false; return; }
    requestAnimationFrame(frame);
    alpha += (targetAlpha - alpha) * .05;
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = alpha;
    for (const p of pts) {
      if (p.tx !== null) {
        p.vx += (p.tx - p.x) * .012; p.vy += (p.ty - p.y) * .012;
        p.vx += Math.cos(t * .002 + p.ph) * .05; p.vy += Math.sin(t * .002 + p.ph) * .05;
      } else {
        const a = flow(p.x, p.y, t);
        p.vx += Math.cos(a) * .06; p.vy += Math.sin(a) * .06;
      }
      const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
      if (d2 < 14400) { const f = (1 - d2 / 14400) * 2.4 / Math.sqrt(d2 + 1); p.vx += dx * f; p.vy += dy * f; }
      p.vx *= .86; p.vy *= .86;
      p.x += p.vx; p.y += p.vy;
      if (p.tx === null) {
        if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
        if (p.y < -10) p.y = H + 10; else if (p.y > H + 10) p.y = -10;
      }
      ctx.fillStyle = p.hot ? '#ff5a1f' : (p.tx !== null ? '#f2f0ea' : '#6d6a63');
      ctx.fillRect(p.x, p.y, p.s, p.s);
    }
    ctx.globalAlpha = 1;
  }

  addEventListener('resize', () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 150); });
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; wake(); });

  // attendre la police pour que le texte échantillonné ait la bonne forme
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    resize();
    if (reduce) { targetAlpha = .5; alpha = .5; running = true; frame(0); running = false; paused = true; return; }
    wake();
  });

  return {
    shape: s => shape(s),
    alpha: a => { targetAlpha = a; },
    pause: v => { if (!reduce) { paused = v; wake(); } },
    stop: v => { stopped = v; wake(); },
    anchor: (x, y) => { anchorX = x; anchorY = y; shape(current, true); },
  };
})();
