// Finds the car in a photo, on this device only. u2netp (Apache-2.0) run by onnxruntime-web (MIT).
(function (g) {
  'use strict';
  const N = 320, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
  let session = null, broken = 0, turn = Promise.resolve();
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function again() {                             // a failed start stays failed inside the runtime: take a fresh copy of it
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = './lib/ort.wasm.min.js?again=' + broken; s.onload = ok; s.onerror = no; document.head.append(s); });
  }
  function load(base) {
    if (!session) {
      session = start(base); session.catch(() => { session = null; broken++; });
    }
    return session;
  }
  async function start(base) {
      if (broken) await again();
      ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = !!g.Worker;   // works beside the page, so the screen never freezes
      ort.env.wasm.wasmPaths = new URL(base, document.baseURI).href;
      return ort.InferenceSession.create(new URL(base + 'u2netp.onnx', document.baseURI).href, { executionProviders: ['wasm'] });
  }

  function shrink(src, sx, sy, sw, sh) {         // halving steps: the same small picture in every browser
    let c = src, w = sw, h = sh;
    while (w > N * 2 || h > N * 2) {
      const W = Math.max(N, Math.round(w / 2)), H = Math.max(N, Math.round(h / 2)), d = canvas(W, H), x = d.getContext('2d');
      x.drawImage(c, sx, sy, w, h, 0, 0, W, H); c = d; sx = sy = 0; w = W; h = H;
    }
    return [c, sx, sy, w, h];
  }

  async function raw(src, r, mirror) {           // N x N map 0..1 of the main thing in the picture, or in part r of it
    const s = await load('./lib/'), c = canvas(N, N), x = c.getContext('2d', { willReadFrequently: true });
    r = r || [0, 0, src.width, src.height];
    if (mirror) { x.translate(N, 0); x.scale(-1, 1); }
    x.imageSmoothingQuality = 'high'; x.drawImage(...shrink(src, ...r), 0, 0, N, N);
    const p = x.getImageData(0, 0, N, N).data, t = new Float32Array(3 * N * N);
    let top = 1; for (let i = 0; i < p.length; i += 4) top = Math.max(top, p[i], p[i + 1], p[i + 2]);
    for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) t[k * N * N + i] = (p[i * 4 + k] / top - MEAN[k]) / STD[k];
    const job = turn.catch(() => { /* its own caller was told */ }).then(() => s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, N, N]) }));   // one at a time, also when a new photo is chosen midway
    turn = job; const out = await job;
    const d = out[s.outputNames[0]].data; let lo = 1e9, hi = -1e9;
    for (const v of d) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const m = new Float32Array(N * N); for (let i = 0; i < m.length; i++) m[mirror ? i - i % N + N - 1 - i % N : i] = (d[i] - lo) / (hi - lo || 1);
    await new Promise(z => setTimeout(z));       // let the screen move
    return m;
  }

  function largest(m) {                          // keep the biggest connected piece (and pieces nearly as big), fill holes
    const lab = new Int32Array(N * N), size = [0], q = new Int32Array(N * N); let n = 0;
    const flood = (start, ok, id) => { let a = 0, b = 0; q[b++] = start; lab[start] = id;
      while (a < b) { const i = q[a++], x = i % N;
        if (x > 0 && !lab[i - 1] && ok(i - 1)) { lab[i - 1] = id; q[b++] = i - 1; }
        if (x < N - 1 && !lab[i + 1] && ok(i + 1)) { lab[i + 1] = id; q[b++] = i + 1; }
        if (i >= N && !lab[i - N] && ok(i - N)) { lab[i - N] = id; q[b++] = i - N; }
        if (i < N * N - N && !lab[i + N] && ok(i + N)) { lab[i + N] = id; q[b++] = i + N; } } return b; };
    for (let i = 0; i < m.length; i++) if (!lab[i] && m[i] > 0.4) size[++n] = flood(i, j => m[j] > 0.4, n);
    if (!n) return 0;
    const best = Math.max(...size.slice(1)), id = size.indexOf(best);
    for (let i = 0; i < m.length; i++) if (lab[i] && lab[i] !== id) m[i] = 0;
    const near = new Uint8Array(N * N);          // soft fringe only right beside the kept piece
    for (let i = 0; i < m.length; i++) if (lab[i] === id) { const x = i % N, y = (i / N) | 0;
      for (let v = Math.max(0, y - 5); v <= Math.min(N - 1, y + 5); v += 1) near.fill(1, v * N + Math.max(0, x - 5), v * N + Math.min(N, x + 6)); }
    for (let i = 0; i < m.length; i++) if (!near[i]) m[i] = 0;
    lab.fill(0);                                 // holes: background not reachable from the picture's edge
    const bg = j => m[j] <= 0.4;
    for (let k = 0; k < N; k++) for (const i of [k, N * N - 1 - k, k * N, k * N + N - 1]) if (!lab[i] && bg(i)) flood(i, bg, 1);
    const hole = []; for (let i = 0; i < m.length; i++) if (!lab[i] && bg(i)) hole.push(i);
    if (hole.length < best * 0.2) for (const i of hole) m[i] = 1;
    return best / (N * N);
  }

  function box(a, w, h, r) {                     // mean over a (2r+1) square
    const t = new Float32Array(a.length), o = new Float32Array(a.length);
    for (let y = 0; y < h; y++) { let s = 0, c = 0; const R = y * w;
      for (let x = 0; x < Math.min(r, w); x++) { s += a[R + x]; c++; }
      for (let x = 0; x < w; x++) { if (x + r < w) { s += a[R + x + r]; c++; } if (x - r - 1 >= 0) { s -= a[R + x - r - 1]; c--; } t[R + x] = s / c; } }
    for (let x = 0; x < w; x++) { let s = 0, c = 0;
      for (let y = 0; y < Math.min(r, h); y++) { s += t[y * w + x]; c++; }
      for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; c++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; c--; } o[y * w + x] = s / c; } }
    return o;
  }

  function snap(src, small, w, h) {              // guided filter: pulls the soft edge onto the real edge of the car
    const c = canvas(N, N), x = c.getContext('2d'), im = x.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { im.data[i * 4] = small[i] * 255; im.data[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0);
    const d = canvas(w, h), y = d.getContext('2d', { willReadFrequently: true }); y.imageSmoothingQuality = 'high';
    y.drawImage(c, 0, 0, w, h); const pm = y.getImageData(0, 0, w, h).data;
    y.drawImage(src, 0, 0, w, h); const px = y.getImageData(0, 0, w, h).data, n = w * h;
    const I = new Float32Array(n), P = new Float32Array(n), IP = new Float32Array(n), II = new Float32Array(n);
    for (let i = 0; i < n; i++) { const v = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255, p = pm[i * 4] / 255; I[i] = v; P[i] = p; IP[i] = v * p; II[i] = v * v; }
    const r = Math.max(4, Math.round(Math.max(w, h) / 130)), mi = box(I, w, h, r), mp = box(P, w, h, r), a = box(IP, w, h, r), b = box(II, w, h, r);
    for (let i = 0; i < n; i++) { const k = (a[i] - mi[i] * mp[i]) / (b[i] - mi[i] * mi[i] + 0.0012); a[i] = k; b[i] = mp[i] - k * mi[i]; }
    const A = box(a, w, h, r), B = box(b, w, h, r), out = new Uint8ClampedArray(n);
    for (let i = 0; i < n; i++) { let v = (A[i] * I[i] + B[i] - 0.42) / 0.34; v = v < 0 ? 0 : v > 1 ? 1 : v; out[i] = v * v * (3 - 2 * v) * 255; }
    return out;
  }

  function area(m) {                             // box of the kept piece, 0..1
    let a = N, b = N, c = -1, d = -1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (m[y * N + x] > 0.4) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    return [a / N, b / N, (c + 1) / N, (d + 1) / N];
  }

  // Looks at the whole photo to find the car, then only the part around it, so a small car is cut as sharply as a big one.
  // -> {canvas: the car with a clear background, photo: the same part untouched, edge: car runs out of the photo, share} or null when nothing was found
  async function find(src, W, H, step) {
    const at = v => { if (step) step(v); };
    // Two different looks, and a third to decide when they do not agree: one look alone sometimes takes the wall behind the car too.
    const q = 0.09, z = 1 - 2 * q, one = await raw(src); at(0.65); const zoom = await raw(src, [W * q, H * q, W * z, H * z]); at(0.75);
    let same = 0, all = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = Math.floor((q + (y + 0.5) / N * z) * N) * N + Math.floor((q + (x + 0.5) / N * z) * N), a = one[i] > 0.4, b = zoom[y * N + x] > 0.4; if (a || b) { all++; if (a && b) same++; } }
    const two = all && same / all > 0.93 ? one : await raw(src, null, true); at(0.82);
    const first = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, u = Math.floor((x / N - q) / z * N), v = Math.floor((y / N - q) / z * N), a = one[i], b = two[i];
      const c = u >= 0 && v >= 0 && u < N && v < N ? zoom[v * N + u] : (a + b) / 2;
      first[i] = Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
    }
    const share = largest(first);
    if (share < 0.012) return null;
    const b = area(first), mx = (b[2] - b[0]) * 0.14, my = (b[3] - b[1]) * 0.18;
    const x0 = Math.max(0, Math.floor((b[0] - mx) * W)), y0 = Math.max(0, Math.floor((b[1] - my) * H));
    const x1 = Math.min(W, Math.ceil((b[2] + mx) * W)), y1 = Math.min(H, Math.ceil((b[3] + my) * H));
    const k = Math.min(1, 1500 / Math.max(x1 - x0, y1 - y0)), w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k);
    const part = canvas(w, h), x = part.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
    x.drawImage(src, x0, y0, x1 - x0, y1 - y0, 0, 0, w, h);
    let m = await raw(part);
    const c1 = canvas(N, N), g1 = c1.getContext('2d', { willReadFrequently: true }), im = g1.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { im.data[i * 4] = first[i] * 255; im.data[i * 4 + 3] = 255; }
    g1.putImageData(im, 0, 0);
    const c2 = canvas(N, N), g2 = c2.getContext('2d', { willReadFrequently: true });
    g2.drawImage(c1, x0 / W * N, y0 / H * N, (x1 - x0) / W * N, (y1 - y0) / H * N, 0, 0, N, N);
    const f = g2.getImageData(0, 0, N, N).data;  // the first look, on the same part
    for (let i = 0; i < m.length; i++) { const v = f[i * 4] / 255; m[i] = Math.max(Math.min(m[i], v * 3 + 0.08), Math.min(m[i] * 2.2, v) * 0.9); }
    if (largest(m) < 0.03) m = Float32Array.from(m, (_, i) => f[i * 4] / 255);
    at(0.92);
    const photo = canvas(w, h); photo.getContext('2d').drawImage(part, 0, 0);
    const a = snap(part, m, w, h), px = x.getImageData(0, 0, w, h);
    for (let i = 0; i < a.length; i++) px.data[i * 4 + 3] = a[i];
    x.putImageData(px, 0, 0);
    const e = 0.006;
    return { canvas: part, photo, share, edge: b[0] < e || b[2] > 1 - e || b[3] > 1 - e };
  }
  g.CarCut = { load, find };
})(window);
