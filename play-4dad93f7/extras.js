/*! Nango Night Crossing | Copyright (c) 2026 NANGMAN. All rights reserved. | Build NNC-3.5-20261221-08b2bd06 | No copying or redistribution without written permission. */
/* Nango Night Crossing v3 extras: music player, ranking client (no dependencies) */
(function (global) {
  'use strict';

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

  global.NangoExtras = { BGM: BGM, Board: Board };
})(window);
