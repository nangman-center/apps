(function () {
  'use strict';
  const $ = id => document.getElementById(id), W = 1080;
  // hz: horizon height in the picture. lum: how bright a car should look there. rgb: colour of the light. sh: shadow strength
  const SCENES = [
    { id: 'paris', set: 'city', hz: 0.475, lum: 0.62, rgb: [1.07, 1.00, 0.90], sh: 0.85, sun: [0.42, 0.1], side: ['#ffcf8a', '#8fa3c4', 0.35] },
    { id: 'fuji', set: 'nature', hz: 0.455, lum: 0.64, rgb: [1.00, 1.00, 1.02], sh: 0.85, sun: [-0.2, 0.09] },
    { id: 'goldengate', set: 'city', hz: 0.40, lum: 0.54, rgb: [1.10, 1.00, 0.87], sh: 0.85, sun: [-0.4, 0.1], side: ['#8aa0c0', '#ffc27a', 0.35] },
    { id: 'tokyo', set: 'night', hz: 0.40, lum: 0.19, min: 0.46, rgb: [0.97, 0.95, 1.06], sh: 0.95, wet: 0.6, side: ['#12b4c8', '#e8323c', 0.6] },
    { id: 'alps', set: 'nature', hz: 0.455, lum: 0.64, rgb: [1.00, 1.00, 1.02], sh: 0.85, sun: [0.2, 0.09] },
    { id: 'canyon', set: 'nature', hz: 0.42, lum: 0.52, rgb: [1.12, 0.98, 0.86], sh: 0.85, sun: [-0.4, 0.1], side: ['#8a7aa0', '#ff9a55', 0.42] },
    { id: 'london', set: 'city', hz: 0.45, lum: 0.60, rgb: [1.04, 1.00, 0.95], sh: 0.8, sun: [0.3, 0.09], side: ['#ffd9a0', '#93a5c0', 0.3] },
    { id: 'newyork', set: 'city', hz: 0.45, lum: 0.42, rgb: [0.97, 0.98, 1.08], sh: 0.85, side: ['#ffb27a', '#7d8fd0', 0.35] },
    { id: 'santorini', set: 'city', hz: 0.42, lum: 0.64, rgb: [1.05, 1.00, 0.94], sh: 0.8, sun: [0.35, 0.09], side: ['#ffd9a0', '#8fb0d8', 0.3] },
    { id: 'iceland', set: 'night', hz: 0.45, lum: 0.2, min: 0.5, rgb: [0.95, 1.00, 1.04], sh: 0.95, wet: 0.35, side: ['#7aa8a8', '#5fb890', 0.26] },
    { id: 'giza', set: 'nature', hz: 0.455, lum: 0.58, rgb: [1.09, 1.00, 0.88], sh: 0.85, sun: [0.42, 0.1], side: ['#ffc98a', '#9a93a8', 0.35] },
    { id: 'cappadocia', set: 'nature', hz: 0.45, lum: 0.44, rgb: [1.05, 0.98, 0.95], sh: 0.9, sun: [-0.3, 0.2], side: ['#8f8fb8', '#ffb35c', 0.42] }];
  const RATIO = { 45: 1350, 916: 1920, 11: 1080 };
  const store = { get(k) { try { return localStorage.getItem('carscene:' + k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem('carscene:' + k, v); } catch (_) { /* private mode */ } } };
  const LANGS = Object.keys(WORDS), pick = (navigator.languages || [navigator.language || 'en']).map(l => l.slice(0, 2)).find(l => LANGS.includes(l));
  let lang = LANGS.includes(store.get('lang')) ? store.get('lang') : pick || 'en', set = 'all';
  let car = null, lit = null, shade = null, rim = null, cast = null, flank = null, stale = false, mirror = null, glow = null, floor = [], bright = 0.5, white = [1, 1, 1], scene = SCENES[0], ratio = '45', pos = { x: 0.5, dy: 0, flip: false }, editing = null, brush = 'erase', undo = [], bg = {}, url = '', run = 0, blob = null;
  const say = k => WORDS[lang][k] || WORDS.en[k];
  const count = (n, d) => { try { if (window.umami) window.umami.track(n, d); } catch (_) { /* counting is never needed */ } };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const px = c => c.getContext('2d', { willReadFrequently: true });

  function words() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = say(e.dataset.t); });
    document.querySelectorAll('[data-l]').forEach(e => e.setAttribute('aria-label', say(e.dataset.l)));
    document.querySelectorAll('[data-h]').forEach(e => { e.href = '../' + e.dataset.h + '/' + (lang === 'ko' ? 'ko/' : ''); });
    $('scenes').querySelectorAll('button').forEach(b => { b.lastChild.textContent = say(b.dataset.s); });
    $('result').alt = say('result'); $('lang').value = lang; document.title = say('title');
  }
  function press(box, key, val) { box.querySelectorAll('[data-' + key + ']').forEach(b => b.setAttribute('aria-pressed', b.dataset[key] === val)); }
  function wait(text, v) { $('wait').hidden = !text; if (text) { $('wait').firstChild.textContent = text; $('wait').lastChild.value = v; } }
  function reword(old) {                          // sentences already on the screen follow the language
    for (const e of [$('msg'), $('wait').firstChild, $('ask').children.length === 1 ? $('ask').firstChild : null]) { const k = e && e.textContent && Object.keys(WORDS[old]).find(q => WORDS[old][q] === e.textContent); if (k) e.textContent = say(k); }
  }
  function tell(text) { $('msg').hidden = !text; $('msg').textContent = text || ''; }
  function image(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }); }
  function scenery(s) { if (!bg[s.id]) { bg[s.id] = image('scenes/' + s.id + '.webp'); bg[s.id].catch(() => { delete bg[s.id]; }); } return bg[s.id]; }

  // ---------- the car: light and shadow ----------
  function measure() {                            // mean brightness, the line where the car meets the ground, its real box
    const w = 300, h = Math.max(1, Math.round(car.canvas.height * w / car.canvas.width)), c = canvas(w, h), x = px(c); x.drawImage(car.canvas, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, low = new Array(w).fill(-1); let s = 0, n = 0, top = h, l = w, r = 0, b = 0;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const k = (y * w + i) * 4; if (d[k + 3] > 140) { low[i] = y; if (y < top) top = y; if (y > b) b = y; if (i < l) l = i; if (i > r) r = i; s += (d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11) / 255; n++; } }
    bright = n ? s / n : 0.5;
    const L = []; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 200) L.push(i); L.sort((a, q) => d[a * 4] + d[a * 4 + 1] + d[a * 4 + 2] - d[q * 4] - d[q * 4 + 1] - d[q * 4 + 2]);
    const v = [0, 0, 0], u = L.slice(L.length * 0.6 | 0, L.length * 0.95 | 0); for (const i of u) for (let k = 0; k < 3; k++) v[k] += d[i * 4 + k];
    const hi = Math.max(...v), sat = hi ? 1 - Math.min(...v) / hi : 1, fix = Math.min(1, Math.max(0, (0.42 - sat) / 0.2)) * 0.75, mid = (v[0] + v[1] + v[2]) / 3;
    white = v.map(c => c ? Math.pow(mid / c, fix) : 1);   // white cars under yellow lamps become white again; strongly coloured cars stay
    const hull = [];                              // lower outline pulled tight like a string: touches the tyres
    for (let i = 0; i < w; i++) { if (low[i] < 0) continue; const p = [i, low[i]];
      while (hull.length > 1) { const a = hull[hull.length - 2], q = hull[hull.length - 1]; if ((q[0] - a[0]) * (p[1] - a[1]) - (q[1] - a[1]) * (p[0] - a[0]) >= 0) hull.pop(); else break; }
      hull.push(p); }
    car.box = n ? { l: l / w, r: (r + 1) / w, t: top / h, b: (b + 1) / h } : { l: 0, r: 1, t: 0, b: 1 };
    floor = new Array(w).fill(-1);
    for (let i = 1; i < hull.length; i++) for (let x0 = hull[i - 1][0], q = x0; q <= hull[i][0]; q++) floor[q] = hull[i - 1][1] + (hull[i][1] - hull[i - 1][1]) * (q - x0) / Math.max(1, hull[i][0] - x0);
    rim = canvas(w, h); { const g = px(rim), im = g.createImageData(w, h), soft = g.createImageData(w, h); for (let i = 3; i < d.length; i += 4) soft.data[i] = d[i]; soften(soft.data, w, h, 2, 1);
      for (let i = 3; i < d.length; i += 4) { const v = (i / 4 / w - top) / Math.max(1, b - top); im.data[i] = Math.min(255, Math.max(0, 255 - soft.data[i]) * 1.6) * (d[i] / 255) * Math.min(1, Math.max(0, (0.6 - v) / 0.25)); } g.putImageData(im, 0, 0); }
    cast = () => {
    const sun = scene.sun || [0, 0], pad = 80, H = h + pad * 2, V = w + pad * 2, tall = h * (car.box.b - car.box.t);
    const layer = (up, down, side, blur, a, dx = 0) => {
      const k = canvas(V, H), g = px(k); if (!hull.length) return k;
      g.fillStyle = '#000'; g.beginPath();
      hull.forEach((p, i) => { const e = i === 0 ? -side : i === hull.length - 1 ? side : 0; g.lineTo(p[0] + pad + e + dx, p[1] + pad + down); });
      hull.slice().reverse().forEach(p => g.lineTo(p[0] + pad, p[1] + pad - up)); g.fill();
      const im = g.getImageData(0, 0, V, H); soften(im.data, V, H, blur, a); g.putImageData(im, 0, 0); return k; };
    shade = canvas(V, H); const g = shade.getContext('2d');
    g.drawImage(layer(tall * 0.1, tall * 0.13, 10, 12, 0.5), 0, 0);                                    // sky light kept off the ground around the car
    if (sun[1]) g.drawImage(layer(tall * 0.12, tall * sun[1], 2, 4, 0.55, tall * sun[0] * (pos.flip ? -1 : 1)), 0, 0);          // the sun's own shadow
    g.drawImage(layer(tall * 0.12, tall * 0.05, 4, 5, 0.7), 0, 0); g.drawImage(layer(tall * 0.13, 2, -2, 2, 1), 0, 0);   // under the sills, then where the tyres touch
    shade.pad = pad / w; shade.k = V / w; shade.kh = H / h; shade.ph = pad / h; shade.of = scene.id + pos.flip; };
    shade = null;
  }
  function soften(d, w, h, r, a) {
    let s = new Float32Array(w * h), t = new Float32Array(w * h); for (let i = 0; i < s.length; i++) s[i] = d[i * 4 + 3] * a;
    for (let n = 0; n < 3; n++) for (const [step, line, count2, len] of [[1, w, h, w], [w, 1, w, h]]) {
      for (let j = 0; j < count2; j++) { let sum = 0; const o = j * line; for (let i = -r; i < len; i++) { if (i + r < len) sum += s[o + (i + r) * step]; if (i - r - 1 >= 0) sum -= s[o + (i - r - 1) * step]; if (i >= 0) t[o + i * step] = sum / (2 * r + 1); } }
      [s, t] = [t, s]; }
    for (let i = 0; i < s.length; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; d[i * 4 + 3] = s[i]; }
  }
  function relight() {                            // the car takes the light of the scene
    if (!shade || shade.of !== scene.id + pos.flip) cast();
    const w = car.canvas.width, h = car.canvas.height; if (!lit || lit.width !== w || lit.height !== h) lit = canvas(w, h);
    const im = px(car.canvas).getImageData(0, 0, w, h), d = im.data, u = $('light').value / 100;
    const g = Math.min(1.45, Math.max(scene.min || 0.62, Math.pow(scene.lum / Math.max(0.05, bright), 0.55))) * u, low = car.box.t + (car.box.b - car.box.t) * 0.62;
    const T = scene.rgb.map((q, j) => { const c = q * white[j]; const a = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { const v = i / 255 * g * c; a[i] = 255 * (v > 0.8 ? 0.8 + 0.2 * (1 - Math.exp(-(v - 0.8) / 0.2)) : v); } return a; });
    for (let y = 0; y < h; y++) { const f = y / h > low ? 1 - 0.3 * Math.min(1, (y / h - low) / Math.max(0.01, car.box.b - low)) : 1;   // darker towards the ground
      for (let i = y * w * 4, e = i + w * 4; i < e; i += 4) if (d[i + 3]) { d[i] = T[0][d[i]] * f; d[i + 1] = T[1][d[i + 1]] * f; d[i + 2] = T[2][d[i + 2]] * f; } }
    lit.getContext('2d').putImageData(im, 0, 0);
    if (scene.side) {                             // one flank faces the light, the other the shade
      const t = canvas(300, Math.max(1, Math.round(h * 300 / w))), q = t.getContext('2d'), [a, b2, v] = scene.side, z = q.createLinearGradient(car.box.l * 300, 0, car.box.r * 300, 0), e = pos.flip ? [b2, a] : [a, b2];
      z.addColorStop(0, e[0]); z.addColorStop(0.5, '#808080'); z.addColorStop(1, e[1]); q.drawImage(lit, 0, 0, 300, t.height); q.globalCompositeOperation = 'source-in'; q.fillStyle = z; q.fillRect(0, 0, 300, t.height);
      if (!flank || flank.width !== w || flank.height !== h) flank = canvas(w, h);
      const n = flank, m = n.getContext('2d'), o = lit.getContext('2d'); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, w, h); m.imageSmoothingQuality = 'high'; m.drawImage(t, 0, 0, w, h); m.globalCompositeOperation = 'destination-in'; m.drawImage(lit, 0, 0);
      o.save(); o.globalCompositeOperation = 'soft-light'; o.globalAlpha = v; o.drawImage(n, 0, 0); o.restore();
    }
    mirror = null; if (scene.wet && floor.length) {           // wet ground: the car hangs upside down below the line where it stands
      const sw = floor.length, sh = Math.round(h * sw / w), t = canvas(sw, sh); t.getContext('2d').drawImage(lit, 0, 0, sw, sh);
      const a = px(t).getImageData(0, 0, sw, sh).data; mirror = canvas(sw, sh * 2); const m = px(mirror), o = m.createImageData(sw, sh * 2), tall = sh * (car.box.b - car.box.t);
      for (let q = 0; q < sw; q++) { if (floor[q] < 0) continue; const f = Math.round(floor[q]);
        for (let y = 0; y <= f; y++) { const k = (y * sw + q) * 4, to = 2 * f - y; if (!a[k + 3] || to >= sh * 2) continue; const n = (to * sw + q) * 4, far = Math.max(0, 1 - (f - y) / (tall * 0.75)); o.data[n] = a[k]; o.data[n + 1] = a[k + 1]; o.data[n + 2] = a[k + 2]; o.data[n + 3] = a[k + 3] * far * far * scene.wet; } }
      m.putImageData(o, 0, 0);
      const b1 = canvas(sw >> 1, Math.max(1, sh >> 2)), z = b1.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(mirror, 0, 0, b1.width, b1.height); m.clearRect(0, 0, sw, sh * 2); m.imageSmoothingQuality = 'high'; m.drawImage(b1, 0, 0, sw, sh * 2);   // streaky, like real wet asphalt
    }
  }

  // ---------- the picture ----------
  function frame() {                              // where the car stands: a camera at chest height sees the horizon near the roof
    const H = RATIO[ratio], k = Math.max(W / 1024, H / 1536), over = (1536 * k - H) * (ratio === '11' ? 0.4 : 0.1), hz = scene.hz * 1536 * k - over;
    const b = car.box, bw = (b.r - b.l) * car.canvas.width, s = W * 0.86 / bw * $('size').value / 100, bh = (b.b - b.t) * car.canvas.height * s;
    const ground = Math.min(H * 0.93, hz + bh * 0.86) + pos.dy * H;
    return { H, k, over, s, x: pos.x * W - (b.l + b.r) / 2 * car.canvas.width * s, y: ground - b.b * car.canvas.height * s };
  }
  async function draw(c, mark) {
    const me = scene, im = await scenery(me); if (me !== scene || !car) return false;
    const f = frame(); if (c.width !== W || c.height !== f.H) { c.width = W; c.height = f.H; }
    const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingQuality = 'high';
    x.drawImage(im, (W - 1024 * f.k) / 2, -f.over, 1024 * f.k, 1536 * f.k);
    const w = car.canvas.width * f.s, h = car.canvas.height * f.s;
    x.save(); if (pos.flip) { x.translate(2 * pos.x * W, 0); x.scale(-1, 1); }
    x.globalAlpha = scene.sh; x.drawImage(shade, f.x - shade.pad * w, f.y - shade.ph * h, w * shade.k, h * shade.kh); x.globalAlpha = 1;
    if (mirror) x.drawImage(mirror, f.x, f.y, w, h * 2);
    x.drawImage(lit, f.x, f.y, w, h); x.restore();
    if (rim) {                                    // light of the place creeps over the edge of the car
      glow = glow || canvas(1, 1); glow.width = 270; glow.height = Math.round(f.H / 4); const g = glow.getContext('2d'), q = 0.25, t = canvas(18, Math.round(f.H / 60)), y = t.getContext('2d');
      g.save(); if (pos.flip) { g.translate(2 * pos.x * 270, 0); g.scale(-1, 1); } g.drawImage(rim, f.x * q, f.y * q, w * q, h * q); g.restore();
      y.imageSmoothingQuality = 'high'; y.drawImage(im, (W - 1024 * f.k) / 2 / 60, -f.over / 60, 1024 * f.k / 60, 1536 * f.k / 60);
      g.globalCompositeOperation = 'source-in'; g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, 270, glow.height); g.globalCompositeOperation = 'source-over';
      x.save(); x.globalCompositeOperation = 'screen'; x.globalAlpha = 0.5; x.drawImage(glow, 0, 0, W, f.H); x.restore();
    }
    if (mark) { x.font = '600 24px system-ui,sans-serif'; x.textAlign = 'right'; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 6; x.fillStyle = 'rgba(255,255,255,.82)'; x.fillText('nangman-center.github.io/apps', W - 26, f.H - 26); x.shadowBlur = 0; }
    return true;
  }
  let due = false;
  function show() { if (due) return; due = true; requestAnimationFrame(async () => { due = false; if (!car) return; if (editing) return paintEdit(); if (stale) { stale = false; relight(); } try { await draw($('view')); } catch (_) { tell(say('net')); } }); }

  // ---------- open a photo ----------
  async function open(src, demo) {
    const me = ++run; car = null; editing = null; undo = []; $('place').classList.remove('none'); pos = { x: 0.5, dy: 0, flip: false }; $('flip').setAttribute('aria-pressed', false); $('size').value = $('light').value = 100;
    $('home').hidden = true; $('work').hidden = false; $('edit').hidden = true; $('place').hidden = false; $('save').disabled = $('fix').disabled = true; tell(''); wait(say('get'), 0.05); scrollTo(0, 0);
    let im;
    try { im = await image(src); } catch (_) { if (me === run) { stop('bad'); } return; }
    if (me !== run) return;
    const k = Math.min(1, 2600 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k), c = canvas(w, h); c.getContext('2d').drawImage(im, 0, 0, w, h);
    const v = $('view'), q = Math.min(1, W / w); v.width = w * q; v.height = h * q; v.getContext('2d').drawImage(c, 0, 0, v.width, v.height);
    let p = 0.05; const tick = setInterval(() => { if (me === run) wait(say('get'), p = Math.min(0.5, p + 0.02)); }, 300);
    try { await CarCut.load('./lib/'); } catch (_) { clearInterval(tick); if (me === run) stop('net'); return; }
    clearInterval(tick); if (me !== run) return;
    wait(say('cut'), 0.55); await new Promise(r => setTimeout(r, 60));
    let o = null; try { o = await CarCut.find(c, w, h, x => { if (me !== run) throw new Error('another photo'); wait(say('cut'), x); }); } catch (_) { if (me === run) { count('car-fail'); stop('fail'); } return; }
    if (me !== run) return;
    if (!o) { count('car-none'); return stop('none'); }
    car = o; measure(); relight(); wait(''); $('save').disabled = $('fix').disabled = false; if (o.edge) tell(say('edge')); show(); count(demo ? 'car-demo' : 'car-cut');
  }
  function stop(k) { wait(''); tell(say(k)); $('place').classList.add('none'); }

  // ---------- touch up ----------
  function paintEdit() {
    const v = $('view'), k = Math.min(1, W / car.canvas.width); const w = Math.round(car.canvas.width * k), h = Math.round(car.canvas.height * k); if (v.width !== w || v.height !== h) { v.width = w; v.height = h; }
    const x = v.getContext('2d'); x.globalAlpha = 1; x.fillStyle = '#1d7a4c'; x.fillRect(0, 0, w, h); x.globalAlpha = 0.28; x.drawImage(car.photo, 0, 0, w, h); x.globalAlpha = 1; x.drawImage(car.canvas, 0, 0, w, h);
    if (editing.at) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(editing.at[0] * w, editing.at[1] * h, radius() * k, 0, 7); x.stroke(); }
  }
  const radius = () => $('thick').value / 1000 * car.canvas.width;
  function dab(ax, ay, bx, by) {
    const c = car.canvas, x = px(c), r = radius(); x.save(); x.lineCap = x.lineJoin = 'round';
    if (brush === 'erase') { x.globalCompositeOperation = 'destination-out'; x.lineWidth = r * 2; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx + 0.01, by); x.stroke(); }
    else { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (r / 3))); x.beginPath(); for (let i = 0; i <= n; i++) { const u = ax + (bx - ax) * i / n, v = ay + (by - ay) * i / n; x.moveTo(u + r, v); x.arc(u, v, r, 0, 7); } x.clip();
      if (brush === 'back') x.drawImage(car.photo, 0, 0); else { x.globalCompositeOperation = 'source-atop'; x.imageSmoothingEnabled = true; x.drawImage(editing.soft, 0, 0, c.width, c.height); } }
    x.restore();
  }
  function edit(on) {
    editing = on ? { at: null, soft: null } : null; $('edit').hidden = !on; $('place').hidden = on; tell(on ? say('brush') : '');
    if (on) { const s = Math.max(6, Math.round(car.photo.width / 46)), t = canvas(s, Math.max(2, Math.round(car.photo.height * s / car.photo.width))); t.getContext('2d').drawImage(car.photo, 0, 0, t.width, t.height); editing.soft = t; undo = []; $('undo').disabled = true; }
    else { measure(); relight(); }
    show();
  }

  // ---------- fingers ----------
  const pts = new Map(); let pinch = 0, last = null;
  const spot = e => { const r = $('view').getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  $('view').addEventListener('pointerdown', e => {
    if (!car) return; $('view').setPointerCapture(e.pointerId); pts.set(e.pointerId, spot(e)); last = spot(e); e.preventDefault();
    if (editing && pts.size === 1) { undo.push(px(car.canvas).getImageData(0, 0, car.canvas.width, car.canvas.height)); if (undo.length > 6) undo.shift(); $('undo').disabled = false; const [u, v] = last, w = car.canvas.width, h = car.canvas.height; dab(u * w, v * h, u * w, v * h); editing.at = last; show(); }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]) / $('size').value || 0.001; }
  });
  $('view').addEventListener('pointermove', e => {
    if (!car) return; const p = spot(e); if (!pts.has(e.pointerId)) { if (editing) { editing.at = p; show(); } return; }
    pts.set(e.pointerId, p);
    if (editing) { if (pts.size === 1) { const w = car.canvas.width, h = car.canvas.height; dab(last[0] * w, last[1] * h, p[0] * w, p[1] * h); editing.at = p; } }
    else if (pts.size > 2) return;
    else if (pts.size === 2) { const [a, b] = [...pts.values()]; $('size').value = Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch; }
    else { pos.x = Math.min(1.1, Math.max(-0.1, pos.x + p[0] - last[0])); pos.dy = Math.min(0.4, Math.max(-0.35, pos.dy + p[1] - last[1])); }
    last = p; show();
  });
  for (const n of ['pointerup', 'pointercancel']) $('view').addEventListener(n, e => { pts.delete(e.pointerId); last = [...pts.values()][0] || null; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]) / $('size').value || 0.001; } });
  $('view').addEventListener('keydown', e => { const m = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key]; if (!m || !car || editing) return; e.preventDefault(); pos.x = Math.min(1.1, Math.max(-0.1, pos.x + m[0])); pos.dy = Math.min(0.4, Math.max(-0.35, pos.dy + m[1])); show(); });

  // ---------- buttons ----------
  SCENES.forEach(s => { const b = document.createElement('button'), i = new Image(); b.type = 'button'; b.dataset.s = s.id; i.src = 'scenes/' + s.id + '_s.webp'; i.alt = ''; i.width = i.height = 72; b.append(i, document.createTextNode('')); b.onclick = () => { scene = s; press($('scenes'), 's', s.id); if (car) { relight(); show(); } count('car-scene', { scene: s.id }); }; $('scenes').append(b); });
  $('ratio').querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { ratio = b.dataset.r; press($('ratio'), 'r', ratio); show(); }; });
  $('brush').querySelectorAll('[data-b]').forEach(b => { b.onclick = () => { brush = b.dataset.b; press($('brush'), 'b', brush); }; });
  $('flip').onclick = () => { if (!car) return; pos.flip = !pos.flip; $('flip').setAttribute('aria-pressed', pos.flip); stale = true; show(); };
  $('size').oninput = show; $('light').oninput = () => { stale = true; show(); };
  $('thick').oninput = () => { if (editing) { editing.at = [0.5, 0.5]; show(); } };
  $('fix').onclick = () => edit(true); $('ok').onclick = () => edit(false);
  $('undo').onclick = () => { const im = undo.pop(); if (im) px(car.canvas).putImageData(im, 0, 0); $('undo').disabled = !undo.length; show(); };
  $('file').addEventListener('click', () => { CarCut.load('./lib/').catch(() => { /* told after the choice */ }); });   // starts while the person looks through the photos
  $('other').onclick = () => $('file').click();
  $('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); open(url, false); };
  $('demo').onclick = () => open('demo/photo.webp', true);
  $('slide').oninput = e => $('compare').style.setProperty('--p', e.target.value + '%');
  LANGS.forEach(l => { const o = document.createElement('option'); o.value = l; o.textContent = WORDS[l].lang; $('lang').append(o); });
  $('lang').onchange = () => { const old = lang; lang = $('lang').value; reword(old); store.set('lang', lang); words(); };
  $('sets').querySelectorAll('[data-g]').forEach(b => { b.onclick = () => { set = b.dataset.g; press($('sets'), 'g', set); $('scenes').querySelectorAll('button').forEach((k, i) => { k.hidden = set !== 'all' && SCENES[i].set !== set; }); $('scenes').scrollLeft = 0; }; });
  $('save').onclick = async () => {
    $('save').disabled = true;
    try {
      if (stale) { stale = false; relight(); } const c = canvas(1, 1); if (!await draw(c, true)) return;
      blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.93)); if (!blob) return;
      if ($('result').src.startsWith('blob:')) URL.revokeObjectURL($('result').src);
      $('result').src = $('down').href = URL.createObjectURL(blob);
      const f = new File([blob], 'my-car.jpg', { type: 'image/jpeg' }); $('share').hidden = !(navigator.canShare && navigator.canShare({ files: [f] }));
      $('ask').hidden = !!store.get('ask'); $('done').showModal(); count('car-done', { scene: scene.id, ratio });
    } catch (_) { tell(say('net')); } finally { $('save').disabled = false; }
  };
  $('share').onclick = async () => { if ($('share').disabled) return; $('share').disabled = true; count('car-share'); try { await navigator.share({ files: [new File([blob], 'my-car.jpg', { type: 'image/jpeg' })] }); } catch (_) { /* closed by the person */ } finally { $('share').disabled = false; } };
  $('down').onclick = () => count('car-save');
  $('ask').querySelectorAll('[data-v]').forEach(b => { b.onclick = () => { count('car-want-' + b.dataset.v); store.set('ask', b.dataset.v); $('ask').innerHTML = ''; const p = document.createElement('p'); p.textContent = say('thanks'); $('ask').append(p); }; });
  $('close').onclick = $('x').onclick = () => $('done').close(); $('done').onclick = e => { if (e.target === $('done')) $('done').close(); };
  press($('sets'), 'g', set); press($('scenes'), 's', scene.id); press($('ratio'), 'r', ratio); press($('brush'), 'b', brush); words();
})();
