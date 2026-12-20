/* Nango Night Crossing v3 extras: wardrobe art, music player, ranking client (no dependencies) */
(function (global) {
  'use strict';

  // ---------- Wardrobe (bought with coins earned in play only) ----------
  const ITEMS = [
    { id: 'cap', kind: 'hat', price: 40, name: 'Street Cap' },
    { id: 'beanie', kind: 'hat', price: 80, name: 'Snow Beanie' },
    { id: 'party', kind: 'hat', price: 120, name: 'Party Cone' },
    { id: 'straw', kind: 'hat', price: 160, name: 'Beach Straw' },
    { id: 'shades', kind: 'hat', price: 220, name: 'Cool Shades' },
    { id: 'headset', kind: 'hat', price: 300, name: 'Neon Headset' },
    { id: 'santa', kind: 'hat', price: 400, name: 'Santa Hat' },
    { id: 'crown', kind: 'hat', price: 800, name: 'Gold Crown' },
    { id: 'hearts', kind: 'trail', price: 100, name: 'Heart Trail' },
    { id: 'bubbles', kind: 'trail', price: 180, name: 'Bubble Trail' },
    { id: 'stars', kind: 'trail', price: 300, name: 'Star Trail' },
    { id: 'rainbow', kind: 'trail', price: 600, name: 'Rainbow Trail' }
  ];

  // Head anchors as fractions of each official sprite (cx, hat base y, head width, eye y)
  const ANCHORS = {
    front: { cx: 0.45, y: 0.20, w: 0.62, eye: 0.43, eyes: 2 },
    back: { cx: 0.43, y: 0.20, w: 0.60, eye: 0.43, eyes: 0 },
    left: { cx: 0.40, y: 0.21, w: 0.62, eye: 0.43, eyes: -1 },
    right: { cx: 0.60, y: 0.21, w: 0.62, eye: 0.43, eyes: 1 },
    excited: { cx: 0.43, y: 0.21, w: 0.70, eye: 0.53, eyes: 2, shift: -0.02 },
    surprised: { cx: 0.43, y: 0.21, w: 0.70, eye: 0.50, eyes: 2, shift: -0.02 }
  };

  function path(c, pts, close) {
    c.beginPath();
    pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); });
    if (close !== false) c.closePath();
  }

  /** Draw a hat over a sprite drawn at (x, y, w, h) in context c. */
  function drawHat(c, id, pose, x, y, w, h) {
    const a = ANCHORS[pose] || ANCHORS.front;
    const cx = x + a.cx * w;
    const by = y + a.y * h;
    const hw = a.w * w;
    const u = hw / 100; // 100 units = head width
    const dir = pose === 'left' ? -1 : 1;
    c.save();
    c.translate(cx, by);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = '#0b1020';
    c.lineWidth = Math.max(1, 5 * u);
    const fillStroke = function (color) { c.fillStyle = color; c.fill(); c.stroke(); };

    if (id === 'cap') {
      c.beginPath(); c.moveTo(-42 * u, 4 * u); c.bezierCurveTo(-42 * u, -48 * u, 42 * u, -48 * u, 42 * u, 4 * u); c.closePath(); fillStroke('#ef4444');
      if (pose === 'back') {
        c.beginPath(); c.arc(0, 2 * u, 13 * u, Math.PI, 0); fillStroke('#fca5a5');
      } else {
        const s = pose === 'front' || pose === 'excited' || pose === 'surprised' ? 0 : dir;
        c.beginPath(); c.ellipse(s * 46 * u, 4 * u, (s ? 34 : 46) * u, 9 * u, 0, 0, Math.PI * 2); fillStroke('#b91c1c');
        c.fillStyle = '#ffc020'; c.beginPath(); c.arc(s * 12 * u, -16 * u, 8 * u, 0, Math.PI * 2); c.fill();
      }
    } else if (id === 'beanie') {
      c.beginPath(); c.moveTo(-44 * u, 4 * u); c.bezierCurveTo(-46 * u, -56 * u, 46 * u, -56 * u, 44 * u, 4 * u); c.closePath(); fillStroke('#38bdf8');
      c.strokeStyle = '#e0f2fe'; c.lineWidth = 5 * u; path(c, [[-34 * u, -20 * u], [-17 * u, -28 * u], [0, -20 * u], [17 * u, -28 * u], [34 * u, -20 * u]], false); c.stroke();
      c.strokeStyle = '#0b1020'; c.lineWidth = 5 * u;
      c.beginPath(); c.rect(-48 * u, -4 * u, 96 * u, 15 * u); fillStroke('#e0f2fe');
      c.beginPath(); c.arc(0, -47 * u, 13 * u, 0, Math.PI * 2); fillStroke('#ffffff');
    } else if (id === 'party') {
      path(c, [[-30 * u, 4 * u], [4 * u, -78 * u], [32 * u, 4 * u]]); fillStroke('#ec4899');
      c.fillStyle = '#fde047'; [[-8, -10], [12, -18], [2, -42]].forEach(function (p) { c.beginPath(); c.arc(p[0] * u, p[1] * u, 6 * u, 0, Math.PI * 2); c.fill(); });
      c.beginPath(); c.arc(4 * u, -78 * u, 11 * u, 0, Math.PI * 2); fillStroke('#fde047');
    } else if (id === 'straw') {
      c.beginPath(); c.ellipse(0, 4 * u, 72 * u, 15 * u, 0, 0, Math.PI * 2); fillStroke('#eab308');
      c.beginPath(); c.moveTo(-34 * u, 2 * u); c.bezierCurveTo(-34 * u, -48 * u, 34 * u, -48 * u, 34 * u, 2 * u); c.closePath(); fillStroke('#facc15');
      c.fillStyle = '#dc2626'; c.fillRect(-33 * u, -12 * u, 66 * u, 11 * u);
    } else if (id === 'santa') {
      c.beginPath(); c.moveTo(-42 * u, 4 * u); c.bezierCurveTo(-36 * u, -62 * u, 20 * u, -74 * u, 58 * u, -28 * u); c.bezierCurveTo(40 * u, -34 * u, 40 * u, -12 * u, 42 * u, 4 * u); c.closePath(); fillStroke('#dc2626');
      c.beginPath(); c.rect(-50 * u, -5 * u, 100 * u, 16 * u); fillStroke('#ffffff');
      c.beginPath(); c.arc(60 * u, -24 * u, 12 * u, 0, Math.PI * 2); fillStroke('#ffffff');
    } else if (id === 'crown') {
      path(c, [[-38 * u, 6 * u], [-44 * u, -42 * u], [-20 * u, -18 * u], [0, -54 * u], [20 * u, -18 * u], [44 * u, -42 * u], [38 * u, 6 * u]]); fillStroke('#ffc020');
      [['#ef4444', 0, -8], ['#38bdf8', -22, -6], ['#4ade80', 22, -6]].forEach(function (g) { c.fillStyle = g[0]; c.beginPath(); c.arc(g[1] * u, g[2] * u, 6 * u, 0, Math.PI * 2); c.fill(); });
    } else if (id === 'headset') {
      c.lineWidth = 15 * u; c.strokeStyle = '#0b1020'; c.beginPath(); c.arc(0, 28 * u, 52 * u, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
      c.lineWidth = 8 * u; c.strokeStyle = '#22d3ee'; c.beginPath(); c.arc(0, 28 * u, 52 * u, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
      c.strokeStyle = '#0b1020'; c.lineWidth = 5 * u;
      const cups = pose === 'left' || pose === 'right' ? [[dir * 8, 40]] : [[-50, 34], [50, 34]];
      cups.forEach(function (p) { c.beginPath(); c.ellipse(p[0] * u, p[1] * u, 14 * u, 21 * u, 0, 0, Math.PI * 2); fillStroke('#e879f9'); });
    } else if (id === 'shades' && a.eyes !== 0) {
      const ey = (a.eye - a.y) * h;
      c.lineWidth = 4 * u;
      const lens = function (lx, lw) {
        c.beginPath(); c.moveTo((lx - lw / 2) * u, ey - 13 * u); c.lineTo((lx + lw / 2) * u, ey - 13 * u);
        c.bezierCurveTo((lx + lw / 2) * u, ey + 20 * u, (lx - lw / 2) * u, ey + 20 * u, (lx - lw / 2) * u, ey - 13 * u); c.closePath(); fillStroke('#111827');
        c.fillStyle = 'rgba(56,189,248,0.75)'; c.fillRect((lx - lw / 2 + 5) * u, ey - 9 * u, lw * 0.5 * u, 5 * u);
      };
      if (a.eyes === 2) {
        const s = (a.shift || 0) * 100;
        path(c, [[-46 * u, ey - 12 * u], [46 * u, ey - 12 * u]], false); c.stroke();
        lens(-21 + s, 36); lens(21 + s, 36);
      } else {
        path(c, [[a.eyes * 44 * u, ey - 12 * u], [a.eyes * -20 * u, ey - 12 * u]], false); c.stroke();
        lens(a.eyes * 30, 34);
      }
    }
    c.restore();
  }

  function drawTrailDot(c, id, x, y, r, alpha, phase) {
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    if (id === 'hearts') {
      c.fillStyle = '#fb7185';
      c.beginPath(); c.moveTo(x, y + r * 0.8);
      c.bezierCurveTo(x - r * 1.5, y - r * 0.3, x - r * 0.7, y - r * 1.2, x, y - r * 0.35);
      c.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.5, y - r * 0.3, x, y + r * 0.8); c.fill();
    } else if (id === 'bubbles') {
      c.strokeStyle = '#7dd3fc'; c.fillStyle = 'rgba(186,230,253,0.35)'; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, r * 0.8, 0, Math.PI * 2); c.fill(); c.stroke();
    } else if (id === 'stars') {
      c.fillStyle = '#fde047'; c.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const rr = i % 2 ? r * 0.45 : r; const an = phase + i * Math.PI / 5;
        c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
      }
      c.closePath(); c.fill();
    } else if (id === 'rainbow') {
      ['#ef4444', '#f59e0b', '#facc15', '#4ade80', '#38bdf8', '#a78bfa'].forEach(function (col, i) {
        c.fillStyle = col; c.fillRect(x - r * 1.1 + i * r * 0.37, y - r * 0.5, r * 0.38, r);
      });
    }
    c.restore();
  }

  // ---------- Music: several songs, random order, never the same song twice in a row ----------
  const TRACKS = [
    { file: 'night-market-groove.mp3', title: 'Night Market Groove' },
    { file: 'neon-chase.mp3', title: 'Neon Chase' },
    { file: 'last-train-swing.mp3', title: 'Last Train Swing' },
    { file: 'sunny-boardwalk.mp3', title: 'Sunny Boardwalk' },
    { file: 'snow-lights.mp3', title: 'Snow Lights' },
    { file: 'one-more-run.mp3', title: 'One More Run' }
  ];

  const BGM = (function () {
    let el = null;
    let on = true;       // music setting
    let sound = true;    // master sound setting
    let unlocked = false;
    let bag = [];
    let current = -1;
    let fails = 0;
    let ducked = false;
    let slow = false;
    let fade = 1;
    let fadeTimer = 0;
    let songKey = null;
    const listeners = [];

    function nextIndex() {
      if (!bag.length) {
        bag = TRACKS.map(function (_, i) { return i; });
        for (let i = bag.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
        }
        if (bag.length > 1 && bag[0] === current) bag.push(bag.shift());
      }
      return bag.shift();
    }
    function apply() {
      if (!el) return;
      el.volume = (ducked ? 0.45 : 1) * fade;
      try { el.preservesPitch = true; el.playbackRate = slow ? 0.8 : 1; } catch (_) { /* optional */ }
    }
    function emit() { listeners.forEach(function (fn) { fn(); }); }
    function canPlay() { return on && sound && unlocked && !document.hidden && fails < TRACKS.length; }
    function load() {
      current = nextIndex();
      if (!el) {
        el = new Audio();
        el.preload = 'auto';
        el.addEventListener('ended', function () { next(); });
        el.addEventListener('playing', function () { fails = 0; emit(); });
        el.addEventListener('error', function () {
          fails += 1; emit();
          if (fails < TRACKS.length) setTimeout(next, 400);
        });
      }
      el.src = './assets/bgm/' + TRACKS[current].file;
      apply();
      emit();
    }
    function play() {
      if (!canPlay()) return;
      if (!el || current < 0) load();
      const p = el.play();
      if (p && p.catch) p.catch(function () { /* waits for the next tap */ });
    }
    function next() {
      if (fails >= TRACKS.length) return;
      load();
      play();
    }
    /** Change the song by itself: new stage or district (key), or the same song for over a minute. */
    function auto(key) {
      const first = songKey === null;
      const change = !first && (key !== songKey || (el && el.currentTime > 60));
      songKey = key;
      if (!change || !el || !canPlay()) return;
      clearInterval(fadeTimer);
      let step = 0;
      fadeTimer = setInterval(function () {
        step += 1;
        if (step === 6) next();
        fade = step < 6 ? 1 - step / 6 : Math.min(1, (step - 5) / 8);
        apply();
        if (step >= 13) clearInterval(fadeTimer);
      }, 50);
    }
    function sync() { if (canPlay()) play(); else if (el) el.pause(); emit(); }
    document.addEventListener('visibilitychange', sync);

    return {
      TRACKS: TRACKS,
      unlock: function () { if (!unlocked) { unlocked = true; } if (canPlay() && (!el || el.paused)) play(); },
      next: function () { unlocked = true; next(); },
      auto: auto,
      setOn: function (v) { on = !!v; sync(); },
      setSound: function (v) { sound = !!v; sync(); },
      isOn: function () { return on; },
      isFailed: function () { return fails >= TRACKS.length; },
      isPlaying: function () { return !!el && !el.paused && !el.ended && el.readyState >= 2; },
      duck: function (v) { ducked = !!v; apply(); },
      slow: function (v) { slow = !!v; apply(); },
      title: function () { return current >= 0 ? TRACKS[current].title : ''; },
      index: function () { return current; },
      onChange: function (fn) { listeners.push(fn); }
    };
  })();

  // ---------- Ranking client ----------
  const API = 'https://script.google.com/macros/s/AKfycbylwCSLG6jo7lts4tFMw4okw1gNrfN72YKFn7UNSnU95nrugha8N27K2JS556vEkqOE/exec';
  const NAME_RE = /^[A-Za-z0-9_]{3,12}$/;
  const A = ['Neon', 'Lucky', 'Turbo', 'Sunny', 'Moon', 'Swift', 'Jelly', 'Pixel', 'Mango', 'Cosmic'];
  const B = ['Fox', 'Cat', 'Rider', 'Hopper', 'Comet', 'Panda', 'Ninja', 'Otter', 'Star', 'Dash'];

  async function call(body, ms) {
    const ctl = new AbortController();
    const timer = setTimeout(function () { ctl.abort(); }, ms || 12000);
    try {
      const r = await fetch(API, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', signal: ctl.signal });
      return await r.json();
    } catch (_) {
      return { ok: false, error: 'offline' };
    } finally {
      clearTimeout(timer);
    }
  }
  function newKey() {
    const b = new Uint8Array(16);
    global.crypto.getRandomValues(b);
    return Array.from(b, function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }

  const Board = {
    validName: function (n) { return NAME_RE.test(n); },
    suggest: function () {
      const pick = function (l) { return l[Math.floor(Math.random() * l.length)]; };
      let n = '';
      do { n = pick(A) + pick(B); } while (n.length > 10);
      return n + String(10 + Math.floor(Math.random() * 90));
    },
    newKey: newKey,
    week: function () { return Math.floor((Date.now() / 86400000 + 3) / 7); },
    claim: function (key, name) { return call({ a: 'name', k: key, n: name }, 8000); },
    submit: function (key, rec) { return call({ a: 'submit', k: key, r: rec.rows, s: rec.score, t: rec.time, o: rec.outfit || '' }, 15000); },
    top: function (key) { return call({ a: 'top', k: key }, 12000); }
  };

  global.NangoExtras = { ITEMS: ITEMS, drawHat: drawHat, drawTrailDot: drawTrailDot, BGM: BGM, Board: Board };
})(window);
