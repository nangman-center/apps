/* Nango Night Crossing v2 — 2D Top-Down Neon Night Market Arcade Engine
 * Two-Thumb Multi-Touch Controls · Stages 1-10 + Daily & Endless · Coins & 3-Star Save v2 · Web Audio Beat & SFX
 */
(function (global) {
  'use strict';

  const I18N = global.NangoI18n;
  const COLS = 9;
  const START_COL = 4;
  const STORAGE_KEY_V1 = 'nango-night-crossing-v1';
  const STORAGE_KEY_V2 = 'nango-night-crossing-v2';
  const SAVE_VERSION = 2;

  const SLOW_DURATION = 3.0;
  const SLOW_FACTOR = 0.5;
  const HOLD_CANVAS_DASH_MS = 200;
  const HOLD_BTN_DASH_MS = 140;
  const SWIPE_THRESHOLD = 22;
  const COMBO_WINDOW = 1.6;

  // Single source of truth for Stages 1-10 (extensible by appending rows here)
  // Stages 1-5: Night Market (one new element introduced per stage)
  // Stages 6-10: Midnight Express District (speed dips once at Stage 6 then rises)
  const STAGES = [
    { id: 1,  district: 0, length: 15, speedMult: 0.88, maxConsecRoad: 1, obstacles: false, slowSwitches: false, puddles: false, rails: 0, targetTime: 9,  bpm: 100, coinCount: 6,  intro: 'cars' },
    { id: 2,  district: 0, length: 20, speedMult: 0.96, maxConsecRoad: 2, obstacles: true,  slowSwitches: false, puddles: false, rails: 0, targetTime: 14, bpm: 108, coinCount: 8,  intro: 'obstacles' },
    { id: 3,  district: 0, length: 25, speedMult: 1.06, maxConsecRoad: 2, obstacles: true,  slowSwitches: true,  puddles: false, rails: 0, targetTime: 17, bpm: 116, coinCount: 10, intro: 'slow' },
    { id: 4,  district: 0, length: 30, speedMult: 1.16, maxConsecRoad: 3, obstacles: true,  slowSwitches: true,  puddles: true,  rails: 0, targetTime: 22, bpm: 124, coinCount: 12, intro: 'rain' },
    { id: 5,  district: 0, length: 35, speedMult: 1.32, maxConsecRoad: 3, obstacles: true,  slowSwitches: true,  puddles: true,  rails: 1, targetTime: 26, bpm: 132, coinCount: 14, intro: 'rail' },
    { id: 6,  district: 1, length: 30, speedMult: 1.12, maxConsecRoad: 3, obstacles: true,  slowSwitches: true,  puddles: true,  rails: 1, targetTime: 20, bpm: 120, coinCount: 12, intro: 'mix' },
    { id: 7,  district: 1, length: 34, speedMult: 1.22, maxConsecRoad: 3, obstacles: true,  slowSwitches: true,  puddles: true,  rails: 2, targetTime: 26, bpm: 126, coinCount: 14, intro: 'mix' },
    { id: 8,  district: 1, length: 38, speedMult: 1.32, maxConsecRoad: 3, obstacles: true,  slowSwitches: true,  puddles: true,  rails: 2, targetTime: 27, bpm: 132, coinCount: 14, intro: 'mix' },
    { id: 9,  district: 1, length: 42, speedMult: 1.40, maxConsecRoad: 3, obstacles: true,  slowSwitches: true,  puddles: true,  rails: 2, targetTime: 30, bpm: 138, coinCount: 16, intro: 'mix' },
    { id: 10, district: 1, length: 45, speedMult: 1.48, maxConsecRoad: 3, obstacles: true,  slowSwitches: true,  puddles: true,  rails: 3, targetTime: 35, bpm: 144, coinCount: 16, intro: 'mix' }
  ];

  // Cookie-free Umami event helper (async-safe queue + allowlisted keys; fails silently if blocked; never sends #hash)
  const TRACK_ALLOWED_KEYS = new Set(['from', 'to', 'mode', 'method', 'type', 'via', 'stage', 'stars']);
  const TRACK_MAX_QUEUE = 20;
  const trackQueue = [];
  let trackSettled = false;

  function flushTrackQueue() {
    trackSettled = true;
    const items = trackQueue.splice(0, trackQueue.length);
    if (!global.umami || typeof global.umami.track !== 'function') return;
    for (const [ev, payload] of items) {
      try {
        global.umami.track(ev, payload);
      } catch (_) {
        // Measurement must never break the game
      }
    }
  }

  function discardTrackQueue() {
    trackSettled = true;
    trackQueue.length = 0;
  }

  (function bindUmamiScript() {
    if (global.umami && typeof global.umami.track === 'function') {
      trackSettled = true;
      return;
    }
    const script = document.querySelector('script[src*="cloud.umami.is/script.js"]');
    if (!script) {
      trackSettled = true;
      return;
    }
    script.addEventListener('load', flushTrackQueue, { once: true });
    script.addEventListener('error', discardTrackQueue, { once: true });
    if (document.readyState === 'complete') {
      discardTrackQueue();
    } else {
      global.addEventListener('load', function () {
        if (global.umami && typeof global.umami.track === 'function') flushTrackQueue();
        else discardTrackQueue();
      }, { once: true });
    }
  })();

  function track(event, data) {
    try {
      const currentLang = typeof lang === 'string' ? lang : (document.documentElement.lang || 'en');
      const payload = { app: '04-nango-crossing', lang: currentLang };
      if (data && typeof data === 'object') {
        for (const [key, value] of Object.entries(data)) {
          if (!TRACK_ALLOWED_KEYS.has(key)) continue;
          if (typeof value === 'boolean') {
            payload[key] = value;
          } else if (typeof value === 'number' && Number.isFinite(value)) {
            payload[key] = Math.round(value * 10000) / 10000;
          } else if (typeof value === 'string') {
            const safe = value.split(/[?#]/)[0].trim().slice(0, 40);
            if (safe) payload[key] = safe;
          }
        }
      }
      if (global.umami && typeof global.umami.track === 'function') {
        if (trackQueue.length) flushTrackQueue();
        global.umami.track(event, payload);
      } else if (!trackSettled && trackQueue.length < TRACK_MAX_QUEUE) {
        trackQueue.push([event, payload]);
      }
    } catch (_) {
      // Measurement must never break the game
    }
  }

  // Deterministic PRNG (Mulberry32)
  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getYesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getStageConfig(id) {
    const clamped = Math.max(1, Math.min(STAGES.length, Number(id) || 1));
    return STAGES[clamped - 1];
  }

  // Versioned localStorage with seamless v1 -> v2 migration
  function createDefaultPersisted(keepPrefs) {
    return {
      version: SAVE_VERSION,
      bestDistance: 0,
      bestScore: 0,
      bestDashes: 0,
      totalRuns: 0,
      dailyBest: {},
      streakDays: 0,
      lastPlayedDate: '',
      coins: 0,
      unlockedStage: 1,
      stageStars: {},
      stageBestTime: {},
      soundEnabled: keepPrefs ? keepPrefs.soundEnabled : true,
      leftHanded: keepPrefs ? keepPrefs.leftHanded : false,
      preferredMode: keepPrefs ? keepPrefs.preferredMode : 'stage',
      history: []
    };
  }

  function sanitizeStageStars(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (let i = 1; i <= STAGES.length; i += 1) {
      const v = Number(raw[String(i)]);
      if (Number.isFinite(v) && v >= 1 && v <= 3) {
        out[String(i)] = Math.floor(v);
      }
    }
    return out;
  }

  function sanitizeStageTimes(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (let i = 1; i <= STAGES.length; i += 1) {
      const v = Number(raw[String(i)]);
      if (Number.isFinite(v) && v > 0 && v < 3600) {
        out[String(i)] = Math.round(v * 10) / 10;
      }
    }
    return out;
  }

  function loadPersisted() {
    const base = createDefaultPersisted(null);
    try {
      if (!global.localStorage) return base;
      const rawV2 = global.localStorage.getItem(STORAGE_KEY_V2);
      const rawV1 = !rawV2 ? global.localStorage.getItem(STORAGE_KEY_V1) : null;
      const raw = rawV2 || rawV1;
      if (!raw) return base;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;

      const history = Array.isArray(parsed.history) ? parsed.history.slice(0, 10) : [];
      const nonStageHistory = history.filter(function (r) { return r && r.mode !== 'stage'; });
      const bestDistance = Math.max(
        Number(parsed.bestDistance) || 0,
        nonStageHistory.reduce((m, r) => Math.max(m, Number(r.rows) || 0), 0)
      );
      const bestScore = Math.max(
        Number(parsed.bestScore) || 0,
        nonStageHistory.reduce((m, r) => Math.max(m, Number(r.score) || 0), 0)
      );

      const isMigratedFromV1 = !rawV2 && !!rawV1;
      let preferredMode = 'stage';
      if (!isMigratedFromV1 && (parsed.preferredMode === 'stage' || parsed.preferredMode === 'daily' || parsed.preferredMode === 'endless')) {
        preferredMode = parsed.preferredMode;
      }

      const stageStars = sanitizeStageStars(parsed.stageStars);
      const highestCleared = Object.keys(stageStars).reduce((m, k) => Math.max(m, Number(k) || 0), 0);
      const unlockedStage = Math.max(
        1,
        Math.min(STAGES.length, Math.max(Number(parsed.unlockedStage) || 1, Math.min(STAGES.length, highestCleared + 1)))
      );

      const data = {
        version: SAVE_VERSION,
        bestDistance,
        bestScore,
        bestDashes: Number(parsed.bestDashes) || 0,
        totalRuns: Math.max(Number(parsed.totalRuns) || 0, history.length),
        dailyBest: parsed.dailyBest && typeof parsed.dailyBest === 'object' ? parsed.dailyBest : {},
        streakDays: Number(parsed.streakDays) || 0,
        lastPlayedDate: typeof parsed.lastPlayedDate === 'string' ? parsed.lastPlayedDate : '',
        coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
        unlockedStage,
        stageStars,
        stageBestTime: sanitizeStageTimes(parsed.stageBestTime),
        soundEnabled: parsed.soundEnabled !== false,
        leftHanded: parsed.leftHanded === true,
        preferredMode,
        history
      };

      if (isMigratedFromV1) {
        savePersisted(data);
      }
      return data;
    } catch (_) {
      return base;
    }
  }

  function savePersisted(data) {
    try {
      if (global.localStorage) {
        data.version = SAVE_VERSION;
        global.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(data));
      }
    } catch (_) {
      // Ignore storage errors in private/restricted browsers
    }
  }

  function getTotalStars() {
    let sum = 0;
    for (let i = 1; i <= STAGES.length; i += 1) {
      sum += Number(persisted.stageStars[String(i)]) || 0;
    }
    return sum;
  }

  // Procedural Web Audio SFX + Stage-Tempo Background Beat Loop (Zero audio files)
  const SFX = (function () {
    let ctx = null;
    let enabled = true;
    let beatInterval = null;
    let beatRunning = false;
    let beatStep = 0;
    let nextBeatTime = 0;
    let beatBpm = 100;
    let beatSlow = false;

    function ensureCtx() {
      if (!enabled) return null;
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        try {
          ctx = new AC();
        } catch (_) {
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function toneAt(ac, freq, dur, type, vol, freqEnd, t0) {
      try {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        if (freqEnd) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
        }
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol || 0.08, t0 + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (_) {
        // ignore audio errors
      }
    }

    function tone(freq, dur, type, vol, freqEnd, delay) {
      const ac = ensureCtx();
      if (!ac) return;
      toneAt(ac, freq, dur, type, vol, freqEnd, ac.currentTime + (delay || 0));
    }

    // Lightweight 8-step night-market chiptune pulse (respects mute & tempo)
    const BASS_PATTERN = [130.81, 0, 164.81, 146.83, 196.0, 0, 174.61, 146.83];

    function scheduleBeatStep(ac, step, t0) {
      const s = step % 8;
      // Soft kick on 0 and 4
      if (s === 0 || s === 4) {
        toneAt(ac, 118, 0.09, 'sine', 0.042, 46, t0);
      }
      // Subtle crisp rim/hat pulse on off-beats
      if (s === 2 || s === 6) {
        toneAt(ac, 920, 0.03, 'triangle', 0.018, 420, t0);
      } else if (s % 2 === 1) {
        toneAt(ac, 1480, 0.02, 'sine', 0.009, 900, t0);
      }
      // Warm neon synth bass note
      const bass = BASS_PATTERN[s];
      if (bass > 0) {
        const pitchScale = beatSlow ? 0.75 : 1.0;
        toneAt(ac, bass * pitchScale, 0.11, 'triangle', 0.024, bass * pitchScale * 0.96, t0);
      }
    }

    function tickBeat() {
      if (!beatRunning || !enabled || document.hidden) return;
      if (!ctx || ctx.state !== 'running') return;
      const effBpm = Math.max(55, beatBpm * (beatSlow ? 0.58 : 1.0));
      const eighthDur = 60 / effBpm / 2;
      const horizon = ctx.currentTime + 0.12;
      if (nextBeatTime < ctx.currentTime - 0.1) {
        nextBeatTime = ctx.currentTime + 0.02;
      }
      while (nextBeatTime < horizon) {
        scheduleBeatStep(ctx, beatStep, nextBeatTime);
        beatStep = (beatStep + 1) % 8;
        nextBeatTime += eighthDur;
      }
    }

    function startBeat(bpm) {
      beatBpm = Math.max(70, Math.min(180, Number(bpm) || 100));
      beatRunning = true;
      if (!enabled) return;
      const ac = ensureCtx();
      if (ac) {
        nextBeatTime = ac.currentTime + 0.04;
      }
      if (!beatInterval) {
        beatInterval = setInterval(tickBeat, 40);
      }
    }

    function stopBeat() {
      beatRunning = false;
      if (beatInterval) {
        clearInterval(beatInterval);
        beatInterval = null;
      }
    }

    return {
      setEnabled: function (v) {
        enabled = !!v;
        if (!enabled) {
          stopBeat();
        } else if (state.phase === 'playing') {
          startBeat(beatBpm);
        }
      },
      isEnabled: function () { return enabled; },
      unlock: function () {
        const ac = ensureCtx();
        if (ac && beatRunning && !beatInterval) {
          nextBeatTime = ac.currentTime + 0.03;
          beatInterval = setInterval(tickBeat, 40);
        }
      },
      startBeat: startBeat,
      stopBeat: stopBeat,
      setBeatTempo: function (bpm, isSlow) {
        beatBpm = Math.max(70, Math.min(180, Number(bpm) || 100));
        beatSlow = !!isSlow;
      },
      getBeatBpm: function () { return beatBpm; },
      isBeatRunning: function () { return beatRunning && enabled; },
      hop: function (comboStep) {
        const notes = [440, 523.25, 659.25, 783.99];
        const f = notes[Math.min(comboStep, notes.length - 1)];
        tone(f, 0.085, 'triangle', 0.085, f * 1.28);
      },
      dashCharged: function () {
        tone(659.25, 0.09, 'sine', 0.09, 783.99, 0);
        tone(987.77, 0.14, 'triangle', 0.09, 1318.5, 0.06);
      },
      goldenDash: function () {
        tone(523.25, 0.11, 'sawtooth', 0.07, 1046.5, 0);
        tone(783.99, 0.13, 'triangle', 0.09, 1567.98, 0.05);
        tone(1046.5, 0.18, 'sine', 0.08, 1760, 0.1);
      },
      slowSwitch: function () {
        tone(740, 0.22, 'sine', 0.1, 370, 0);
        tone(554.37, 0.28, 'triangle', 0.08, 277.18, 0.07);
      },
      puddleSlide: function () {
        tone(340, 0.15, 'sine', 0.08, 680, 0);
        tone(510, 0.12, 'triangle', 0.05, 860, 0.05);
      },
      coin: function () {
        tone(987.77, 0.07, 'sine', 0.08, 1318.51, 0);
        tone(1318.51, 0.12, 'triangle', 0.07, 1760, 0.05);
      },
      nearMiss: function () {
        tone(987.77, 0.07, 'sine', 0.07, 1396.91, 0);
      },
      railBell: function () {
        tone(1180, 0.09, 'square', 0.045, 1160, 0);
        tone(940, 0.11, 'square', 0.04, 920, 0.13);
      },
      trainPass: function () {
        tone(150, 0.34, 'sawtooth', 0.045, 88, 0);
      },
      bonk: function () {
        tone(300, 0.16, 'sawtooth', 0.1, 95, 0);
        tone(190, 0.24, 'triangle', 0.1, 65, 0.08);
      },
      zoneUp: function () {
        tone(523.25, 0.1, 'triangle', 0.075, 659.25, 0);
        tone(659.25, 0.1, 'triangle', 0.075, 783.99, 0.07);
        tone(1046.5, 0.16, 'sine', 0.08, 1174.66, 0.14);
      },
      stageClear: function () {
        tone(523.25, 0.12, 'triangle', 0.09, 523.25, 0);
        tone(659.25, 0.12, 'triangle', 0.09, 659.25, 0.09);
        tone(783.99, 0.14, 'triangle', 0.095, 783.99, 0.18);
        tone(1046.5, 0.28, 'sine', 0.1, 1046.5, 0.27);
      }
    };
  })();

  // Official Nango & NANGMAN sprite loader
  const IMAGES = {};
  const ASSET_PATHS = {
    back: './assets/nango-back.png',
    front: './assets/nango-front.png',
    left: './assets/nango-side-left.png',
    right: './assets/nango-side-right.png',
    hero34: './assets/nango-34.png',
    happy: './assets/nango-face-2-happy.png',
    excited: './assets/nango-face-3-excited.png',
    surprised: './assets/nango-face-5-surprised.png',
    logoWh: './assets/nangman_logo_wh_2.png'
  };

  function preloadImages() {
    Object.keys(ASSET_PATHS).forEach(function (key) {
      const img = new Image();
      img.src = ASSET_PATHS[key];
      IMAGES[key] = img;
    });
  }

  // Parse #c= challenge hash: #c=<mode>-<rows>-<score>-<dashes>-<date>
  function parseChallengeHash() {
    const h = global.location.hash || '';
    if (!h.startsWith('#c=')) return null;
    const raw = h.slice(3).trim();
    const parts = raw.split('-');
    if (parts.length < 4) return null;
    const mode = parts[0] === 'e' ? 'endless' : 'daily';
    const rows = Math.max(0, Math.min(9999, parseInt(parts[1], 10) || 0));
    const score = Math.max(0, Math.min(999999, parseInt(parts[2], 10) || 0));
    const dashes = Math.max(0, Math.min(999, parseInt(parts[3], 10) || 0));
    const date = parts.slice(4).join('-') || getTodayKey();
    if (rows === 0 && score === 0) return null;
    return { mode, rows, score, dashes, date };
  }

  // Main Game Controller
  const dom = {};
  let lang = I18N.detectInitialLang();
  let persisted = loadPersisted();
  let activeChallenge = parseChallengeHash();
  let gameMode = activeChallenge
    ? (activeChallenge.mode === 'endless' ? 'endless' : 'daily')
    : (persisted.preferredMode === 'daily' || persisted.preferredMode === 'endless' ? persisted.preferredMode : 'stage');
  let currentStageId = Math.max(1, Math.min(STAGES.length, persisted.unlockedStage || 1));
  let seedDate = activeChallenge && activeChallenge.mode === 'daily' ? activeChallenge.date : getTodayKey();
  let rng = mulberry32(1);
  let lastRunResult = null;
  let stageRunCounter = 0;

  // Game State
  const state = {
    phase: 'idle', // 'idle' | 'playing' | 'clearing' | 'dying' | 'gameover'
    runSeedDate: seedDate,
    stageId: currentStageId,
    stageConfig: getStageConfig(currentStageId),
    stageTotalCoins: 6,
    runCoins: 0,
    clearTimer: 0,
    gameOverAt: 0,
    currentZone: 0,
    zoneBannerText: '',
    zoneBannerTimer: 0,
    zoneBannerColor: '#f472b6',
    time: 0,
    runTime: 0,
    deathTimer: 0,
    deathCause: 'scooter',
    score: 0,
    maxRow: 0,
    dashesUsed: 0,
    slowsTriggered: 0,
    slidesTriggered: 0,
    nearMisses: 0,
    slowTimer: 0,
    comboStreak: 0,
    comboTimer: 0,
    dashReady: false,
    cameraRow: -2.2,
    shakeTime: 0,
    shakeMag: 0,
    isNewBest: false,
    frameCount: 0,
    lastInputFrame: -1,
    lastMoveStartFrame: -1,
    player: {
      col: START_COL,
      row: 0,
      fromCol: START_COL,
      fromRow: 0,
      toCol: START_COL,
      toRow: 0,
      x: START_COL,
      y: 0,
      z: 0,
      facing: 'front',
      moving: false,
      moveKind: 'hop', // 'hop' | 'dash' | 'slide' | 'dashProbe'
      moveT: 0,
      moveDur: 0.105,
      invulnMidAir: false,
      dashShieldTimer: 0,
      dashUpgradePending: false,
      dashProbeBlocked: false,
      afterimages: []
    },
    inputQueue: [],
    inputQueueTime: 0,
    lanes: new Map(),
    maxGeneratedRow: -4,
    particles: [],
    popups: []
  };

  // Canvas pointer gesture state (preserves v1 tap/swipe/hold directly on board)
  const canvasPointer = {
    active: false,
    id: null,
    x0: 0,
    y0: 0,
    t0: 0,
    swipeFired: false,
    holdFired: false,
    holdTimer: null,
    holdProgress: 0
  };

  // Two-Thumb Multi-Touch Button State (independent pointerId tracking!)
  const activeCtrlPointers = new Map(); // pointerId -> { btn, action }
  let fwdHoldState = null; // { pointerId, t0, hadDashReady, startRow, startCol, upgraded }
  let stageAutoAdvanceTimer = null;

  function clearAutoAdvanceTimer() {
    if (stageAutoAdvanceTimer) {
      clearTimeout(stageAutoAdvanceTimer);
      stageAutoAdvanceTimer = null;
    }
  }

  // Canvas metrics
  let canvas = null;
  let ctx = null;
  let viewW = 420;
  let viewH = 540;
  let tileSize = 46;
  let dpr = 1;

  function cacheDom() {
    const ids = [
      'game-frame', 'play-workspace', 'game-canvas', 'canvas-wrap', 'card-canvas',
      'ui-game-title', 'hud-coins-total',
      'btn-mode-stage', 'btn-mode-daily', 'btn-mode-endless',
      'btn-sound', 'icon-sound-label', 'btn-settings', 'settings-popover', 'ui-setting-left', 'btn-left-handed', 'btn-settings-close',
      'lang-select',
      'challenge-banner', 'ui-challenge-badge', 'ui-challenge-text', 'btn-clear-challenge',
      'ui-label-col1', 'ui-label-col2', 'ui-label-col3', 'ui-label-dash',
      'hud-val-1', 'hud-val-2', 'hud-val-3', 'metric-box-2',
      'hud-dash-meter', 'pip-1', 'pip-2', 'pip-3',
      'slow-bar-wrap', 'ui-slow-active', 'slow-bar-fill', 'slow-bar-time',
      'stage-start-panel', 'ui-stage-zone-tag', 'ui-total-stars-badge', 'ui-start-coins-badge',
      'stage-map-grid', 'ui-selected-stage-info', 'ui-stage-ready-cue',
      'start-hint', 'ui-start-hint', 'ui-seed-tag', 'ui-streak-tag',
      'result-overlay', 'result-nango-img', 'result-kicker', 'result-title', 'result-cause', 'result-new-best',
      'stage-stars-box', 'result-stars-display', 'crit-goal', 'crit-coins', 'crit-time',
      'result-endless-rec', 'ui-endless-rec-text', 'btn-try-endless',
      'result-next-goal', 'result-vs-box', 'result-vs-verdict', 'result-vs-nums',
      'ui-res-1', 'ui-res-2', 'ui-res-3', 'ui-res-4',
      'res-val-1', 'res-val-2', 'res-val-3', 'res-val-4',
      'btn-play-again', 'btn-secondary-1', 'btn-save-card', 'btn-secondary-3', 'result-toast',
      'control-deck', 'btn-ctrl-left', 'btn-ctrl-right', 'btn-ctrl-up', 'ui-ctrl-fwd-sub', 'ctrl-charge-fill',
      'ui-leg-slow', 'ui-leg-dash', 'ui-leg-rain', 'btn-open-map', 'ui-guide-jump',
      'ui-guide-h2', 'ui-guide-intro',
      'ui-rule-1-t', 'ui-rule-1-p', 'ui-rule-2-t', 'ui-rule-2-p', 'ui-rule-3-t', 'ui-rule-3-p', 'ui-rule-4-t', 'ui-rule-4-p',
      'ui-faq-h2', 'ui-faq-1-q', 'ui-faq-1-a', 'ui-faq-2-q', 'ui-faq-2-a', 'ui-faq-3-q', 'ui-faq-3-a', 'ui-faq-4-q', 'ui-faq-4-a',
      'ui-lifetime-summary', 'btn-reset-stats', 'ui-footer-note',
      'link-about', 'link-privacy', 'link-contact'
    ];
    ids.forEach(function (id) {
      dom[id] = document.getElementById(id);
    });
    canvas = dom['game-canvas'];
    ctx = canvas.getContext('2d');
  }

  function t(key, vars) {
    const pack = I18N.getPack(lang);
    const val = pack[key] !== undefined ? pack[key] : I18N.getPack('en')[key];
    return typeof val === 'string' && vars ? I18N.format(val, vars) : val;
  }

  function getRankTitle(rows) {
    const ranks = I18N.getPack(lang).ranks || I18N.getPack('en').ranks;
    let chosen = ranks[0].title;
    for (let i = 0; i < ranks.length; i += 1) {
      if (rows >= ranks[i].min) chosen = ranks[i].title;
    }
    return chosen;
  }

  function getNextRankInfo(rows) {
    const ranks = I18N.getPack(lang).ranks || I18N.getPack('en').ranks;
    for (let i = 0; i < ranks.length; i += 1) {
      if (ranks[i].min > rows) {
        return { remaining: ranks[i].min - rows, title: ranks[i].title };
      }
    }
    return null;
  }

  function formatStarsStr(n) {
    const k = Math.max(0, Math.min(3, Number(n) || 0));
    return '★'.repeat(k) + '☆'.repeat(3 - k);
  }

  function applyLeftHandedUI() {
    const on = !!persisted.leftHanded;
    dom['play-workspace'].classList.toggle('is-left-handed', on);
    dom['btn-left-handed'].setAttribute('aria-checked', on ? 'true' : 'false');
    dom['btn-left-handed'].textContent = on ? t('toggleOn') : t('toggleOff');
  }

  function renderStageMap() {
    const grid = dom['stage-map-grid'];
    if (!grid) return;
    grid.innerHTML = '';

    const selectedCfg = getStageConfig(currentStageId);
    dom['ui-stage-zone-tag'].textContent = selectedCfg.district === 1 ? t('district1') : t('district0');
    dom['ui-total-stars-badge'].textContent = `★ ${getTotalStars()}/${STAGES.length * 3}`;
    dom['ui-start-coins-badge'].textContent = `● ${persisted.coins}`;
    dom['ui-selected-stage-info'].textContent = t('stageSelectedInfo', {
      id: selectedCfg.id,
      len: selectedCfg.length,
      time: selectedCfg.targetTime
    });
    dom['ui-stage-ready-cue'].textContent = t('stageReadyCue');

    STAGES.forEach(function (stg) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stage-node';
      if (stg.district === 1) btn.classList.add('is-district-1');

      const unlocked = stg.id <= persisted.unlockedStage;
      const stars = Number(persisted.stageStars[String(stg.id)]) || 0;
      if (!unlocked) {
        btn.classList.add('is-locked');
        btn.disabled = true;
      } else {
        if (stars > 0) btn.classList.add('is-cleared');
        if (stg.id === currentStageId) btn.classList.add('is-selected');
      }
      btn.dataset.stageId = String(stg.id);
      btn.setAttribute('aria-label', `Stage ${stg.id}`);

      const numSpan = document.createElement('span');
      numSpan.className = 'stage-num';
      numSpan.textContent = String(stg.id);

      const starSpan = document.createElement('span');
      starSpan.className = 'stage-stars';
      starSpan.textContent = unlocked ? (stars > 0 ? formatStarsStr(stars) : '☆☆☆') : '🔒';

      btn.appendChild(numSpan);
      btn.appendChild(starSpan);

      if (unlocked) {
        btn.addEventListener('click', function (e) {
          if (e && e.detail > 0) e.currentTarget.blur();
          currentStageId = stg.id;
          resetRun();
        });
      }
      grid.appendChild(btn);
    });
  }

  function applyLanguage() {
    document.documentElement.lang = lang;
    document.title = t('pageTitle');
    dom['lang-select'].value = lang;

    dom['ui-game-title'].textContent = t('gameTitle');
    dom['btn-mode-stage'].textContent = t('modeStage');
    dom['btn-mode-daily'].textContent = t('modeDaily');
    dom['btn-mode-endless'].textContent = t('modeEndless');
    dom['ui-setting-left'].textContent = t('settingLeftHanded');
    dom['ui-slow-active'].textContent = t('slowActive');
    dom['ui-start-hint'].textContent = t('startHint');
    dom['ui-leg-slow'].textContent = t('legSlow');
    dom['ui-leg-dash'].textContent = t('legDash');
    dom['ui-leg-rain'].textContent = t('legRain');
    dom['btn-open-map'].textContent = t('mapBtn');
    dom['ui-guide-jump'].textContent = t('guideJump');
    dom['ui-endless-rec-text'].textContent = t('endlessRecText');
    dom['btn-try-endless'].textContent = t('tryEndlessBtn');
    dom['btn-save-card'].textContent = t('saveCard');
    dom['result-new-best'].textContent = t('newBest');

    dom['ui-guide-h2'].textContent = t('guideH2');
    dom['ui-guide-intro'].textContent = t('guideIntro');
    dom['ui-rule-1-t'].textContent = t('rule1T');
    dom['ui-rule-1-p'].textContent = t('rule1P');
    dom['ui-rule-2-t'].textContent = t('rule2T');
    dom['ui-rule-2-p'].textContent = t('rule2P');
    dom['ui-rule-3-t'].textContent = t('rule3T');
    dom['ui-rule-3-p'].textContent = t('rule3P');
    dom['ui-rule-4-t'].textContent = t('rule4T');
    dom['ui-rule-4-p'].textContent = t('rule4P');
    dom['ui-faq-h2'].textContent = t('faqH2');
    dom['ui-faq-1-q'].textContent = t('faq1Q');
    dom['ui-faq-1-a'].textContent = t('faq1A');
    dom['ui-faq-2-q'].textContent = t('faq2Q');
    dom['ui-faq-2-a'].textContent = t('faq2A');
    dom['ui-faq-3-q'].textContent = t('faq3Q');
    dom['ui-faq-3-a'].textContent = t('faq3A');
    dom['ui-faq-4-q'].textContent = t('faq4Q');
    dom['ui-faq-4-a'].textContent = t('faq4A');
    dom['btn-reset-stats'].textContent = t('resetStats');
    dom['ui-footer-note'].textContent = t('footerNote');

    const isKo = lang === 'ko';
    const trustSuffix = isKo ? 'ko/' : '';
    if (dom['link-about']) {
      dom['link-about'].textContent = isKo ? '소개' : 'About';
      dom['link-about'].href = '../about/' + trustSuffix;
    }
    if (dom['link-privacy']) {
      dom['link-privacy'].textContent = isKo ? '개인정보' : 'Privacy';
      dom['link-privacy'].href = '../privacy/' + trustSuffix;
    }
    if (dom['link-contact']) {
      dom['link-contact'].textContent = isKo ? '문의' : 'Contact';
      dom['link-contact'].href = '../contact/' + trustSuffix;
    }

    applyLeftHandedUI();
    updateSoundButton();
    updateModeUI();
    updateChallengeBanner();
    updateHud();
    renderStageMap();
    updateLifetimeSummary();
    if (state.phase === 'gameover' && lastRunResult) {
      populateResultOverlay(lastRunResult);
    }
  }

  function updateSoundButton() {
    const on = SFX.isEnabled();
    dom['btn-sound'].setAttribute('aria-pressed', on ? 'true' : 'false');
    dom['icon-sound-label'].textContent = on ? t('sfxOn') : t('sfxOff');
  }

  function updateModeUI() {
    dom['btn-mode-stage'].classList.toggle('is-active', gameMode === 'stage');
    dom['btn-mode-daily'].classList.toggle('is-active', gameMode === 'daily');
    dom['btn-mode-endless'].classList.toggle('is-active', gameMode === 'endless');
    const stage5Cleared = (Number(persisted.stageStars['5']) || 0) > 0;
    dom['btn-mode-endless'].classList.toggle('is-recommended', stage5Cleared);

    dom['btn-open-map'].hidden = gameMode !== 'stage';

    if (gameMode === 'daily') {
      dom['ui-seed-tag'].textContent = `${t('seedDaily')} · ${seedDate}`;
    } else if (gameMode === 'endless') {
      dom['ui-seed-tag'].textContent = t('seedEndless');
    }

    if (persisted.streakDays > 0) {
      dom['ui-streak-tag'].hidden = false;
      dom['ui-streak-tag'].textContent = t('streakLabel', { n: persisted.streakDays });
    } else {
      dom['ui-streak-tag'].hidden = true;
    }
  }

  function updateChallengeBanner() {
    if (activeChallenge) {
      dom['challenge-banner'].hidden = false;
      dom['ui-challenge-text'].textContent = t('challengeBanner', {
        rows: activeChallenge.rows,
        score: activeChallenge.score
      });
    } else {
      dom['challenge-banner'].hidden = true;
    }
  }

  function updateLifetimeSummary() {
    dom['ui-lifetime-summary'].textContent = t('lifetimeSummary', {
      runs: persisted.totalRuns,
      stars: getTotalStars(),
      coins: persisted.coins,
      bestRows: persisted.bestDistance
    });
  }

  function updateHud() {
    dom['hud-coins-total'].textContent = String(persisted.coins);

    if (gameMode === 'stage') {
      const stg = state.stageConfig;
      dom['ui-label-col1'].textContent = `${t('labelStage')} ${stg.id}`;
      dom['hud-val-1'].textContent = `${Math.min(state.maxRow, stg.length)}/${stg.length}`;

      dom['ui-label-col2'].textContent = t('labelTime');
      const over = state.runTime > stg.targetTime;
      dom['hud-val-2'].textContent = `${state.runTime.toFixed(1)}s/${stg.targetTime}s`;
      dom['metric-box-2'].classList.toggle('is-overtime', over);

      dom['ui-label-col3'].textContent = t('labelCoins');
      dom['hud-val-3'].textContent = `${state.runCoins}/${state.stageTotalCoins}`;
    } else {
      dom['ui-label-col1'].textContent = t('labelRows');
      dom['hud-val-1'].textContent = String(state.maxRow);

      dom['ui-label-col2'].textContent = t('labelScore');
      dom['hud-val-2'].textContent = String(state.score);
      dom['metric-box-2'].classList.remove('is-overtime');

      dom['ui-label-col3'].textContent = t('labelBest');
      const dailyKey = state.runSeedDate || seedDate;
      const bestDisplay = gameMode === 'daily'
        ? Math.max(Number(persisted.dailyBest[dailyKey]) || 0, state.maxRow)
        : Math.max(persisted.bestDistance, state.maxRow);
      dom['hud-val-3'].textContent = String(bestDisplay);
    }

    const pipsLit = state.dashReady ? 3 : Math.min(3, state.comboStreak);
    dom['pip-1'].classList.toggle('is-lit', pipsLit >= 1);
    dom['pip-2'].classList.toggle('is-lit', pipsLit >= 2);
    dom['pip-3'].classList.toggle('is-lit', pipsLit >= 3);
    dom['hud-dash-meter'].classList.toggle('is-ready', state.dashReady);
    dom['ui-label-dash'].textContent = state.dashReady ? t('dashReady') : t('labelDash');

    // Sync Forward Thumb Button golden glow
    if (dom['btn-ctrl-up']) {
      dom['btn-ctrl-up'].classList.toggle('is-dash-ready', state.dashReady);
      dom['ui-ctrl-fwd-sub'].textContent = state.dashReady ? t('ctrlDash') : t('ctrlGo');
    }

    if (state.slowTimer > 0) {
      dom['slow-bar-wrap'].hidden = false;
      const pct = Math.max(0, Math.min(100, (state.slowTimer / SLOW_DURATION) * 100));
      dom['slow-bar-fill'].style.width = `${pct.toFixed(1)}%`;
      dom['slow-bar-time'].textContent = `${state.slowTimer.toFixed(1)}s`;
    } else {
      dom['slow-bar-wrap'].hidden = true;
    }
  }

  // Visual theme zone helper (Stage 1-5 = Night Market 0/1; Stage 6-10 = Midnight Express 2/3)
  function getZone(row) {
    if (gameMode === 'stage') {
      const stg = state.stageConfig;
      if (stg.district === 1) {
        return row >= Math.floor(stg.length * 0.55) ? 3 : 2;
      }
      return row >= Math.floor(stg.length * 0.55) ? 1 : 0;
    }
    if (row < 20) return 0;
    if (row < 40) return 1;
    if (row < 70) return 2;
    return 3;
  }

  function createVehiclesForRoad(row, dir, speed, kind, customOpts) {
    const vehicles = [];
    const span = COLS + 5;
    const zone = getZone(row);
    const len = kind === 'cart' ? 1.85 : 1.05;
    const useRng = (customOpts && customOpts.rng) ? customOpts.rng : rng;
    const phaseRng = (customOpts && customOpts.phaseRng) ? customOpts.phaseRng : useRng;

    let minGap;
    let count;
    if (customOpts && customOpts.stage) {
      const sid = customOpts.stage.id;
      minGap = sid === 1 ? 6.6 : sid === 2 ? 6.0 : sid === 3 ? 5.6 : sid === 4 ? 5.2 : sid === 5 ? 4.8 : (5.2 - (sid - 6) * 0.22);
      if (sid === 1) {
        count = 1;
      } else if (sid === 2) {
        count = kind === 'cart' ? 1 : (useRng() < 0.22 ? 2 : 1);
      } else if (sid === 3) {
        count = kind === 'cart' ? 1 : (useRng() < 0.45 ? 2 : 1);
      } else if (sid === 4) {
        count = kind === 'cart' ? (useRng() < 0.30 ? 2 : 1) : (useRng() < 0.65 ? 2 : 1);
      } else if (sid === 5) {
        count = kind === 'cart' ? (useRng() < 0.60 ? 2 : 1) : (useRng() < 0.22 ? 3 : 2);
      } else if (sid === 6) {
        count = kind === 'cart' ? (useRng() < 0.25 ? 2 : 1) : (useRng() < 0.55 ? 2 : 1);
      } else if (sid <= 8) {
        count = kind === 'cart' ? (useRng() < 0.50 ? 2 : 1) : 2;
      } else {
        count = kind === 'cart' ? (useRng() < 0.65 ? 2 : 1) : (useRng() < 0.30 ? 3 : 2);
      }
    } else {
      minGap = row < 20 ? 5.4 : row < 45 ? 5.1 : row < 75 ? 4.6 : 3.4;
      if (row <= 4) {
        count = 1;
      } else if (kind === 'cart') {
        count = row < 18
          ? 1
          : row < 35
            ? (useRng() < 0.42 ? 2 : 1)
            : row < 80
              ? 2
              : row < 105
                ? (useRng() < 0.35 ? 3 : 2)
                : (useRng() < 0.6 ? 3 : 2);
      } else {
        count = row < 15
          ? (useRng() < 0.48 ? 2 : 1)
          : row < 80
            ? 2
            : row < 98
              ? (useRng() < 0.35 ? 3 : 2)
              : (useRng() < 0.35 ? 4 : 3);
      }
    }

    if (customOpts && customOpts.stage) {
      // Never overcrowd a stage lane below passable gap
      while (count > 1 && (span / count) - len < 2.9) {
        count -= 1;
      }
    }

    const slot = span / count;
    const usableJitter = Math.max((customOpts && customOpts.stage) ? 0.08 : 0.1, slot - len - minGap);
    const offset = phaseRng() * span;
    const scooterPalettes = [
      ['#38bdf8', '#ffc020', '#ff5b6e', '#a78bfa'],
      ['#fb7185', '#f59e0b', '#38bdf8', '#e879f9'],
      ['#22d3ee', '#a78bfa', '#34d399', '#f43f5e'],
      ['#facc15', '#38bdf8', '#f472b6', '#4ade80']
    ];
    const cartPalettes = [
      ['#f97316', '#ec4899', '#14b8a6', '#eab308'],
      ['#e11d48', '#f59e0b', '#d946ef', '#fb923c'],
      ['#0284c7', '#7c3aed', '#0d9488', '#e2e8f0'],
      ['#eab308', '#06b6d4', '#ec4899', '#8b5cf6']
    ];
    const scooterColors = scooterPalettes[zone] || scooterPalettes[0];
    const cartColors = cartPalettes[zone] || cartPalettes[0];

    for (let i = 0; i < count; i += 1) {
      let x = (offset + i * slot + phaseRng() * usableJitter) % span;
      x -= 2.5;
      vehicles.push({
        x: x,
        len: len,
        kind: kind,
        style: zone >= 2 ? 'van' : 'cart',
        color: kind === 'cart'
          ? cartColors[Math.floor(useRng() * cartColors.length)]
          : scooterColors[Math.floor(useRng() * scooterColors.length)],
        nearMissed: false
      });
    }
    return vehicles;
  }

  // Deterministic, 100%-passable Stage 1-10 generator (0 blocked placements guaranteed)
  function generateStageBoard(stage) {
    const layoutRng = mulberry32(hashString(`nango-stage-layout-v2-${stage.id}`));
    stageRunCounter += 1;
    const phaseRng = mulberry32(hashString(`nango-stage-phase-${stage.id}-${Date.now()}-${stageRunCounter}-${Math.floor(Math.random() * 1e6)}`));

    state.lanes.clear();
    const len = stage.length;

    // 1. Pre-decide rail rows (well-spaced, never row 0..3 or len-1, never adjacent)
    const railRows = new Set();
    if (stage.rails > 0) {
      const startZone = Math.max(5, Math.floor(len * 0.32));
      const endZone = len - 3;
      const span = Math.max(1, endZone - startZone);
      for (let i = 0; i < stage.rails; i += 1) {
        let r = Math.round(startZone + ((i + 0.5) / stage.rails) * span);
        while (railRows.has(r) || railRows.has(r - 1) || railRows.has(r + 1)) {
          r += 1;
        }
        if (r < len - 1) railRows.add(r);
      }
    }

    // 2. Build row types for 0..len-1
    // Guarantee safe starting area: rows <= 1 are clean sidewalks (0 first-tap deaths)
    const rowTypes = new Map();
    for (let r = -4; r <= 1; r += 1) rowTypes.set(r, 'sidewalk');
    let consecRoad = 0;
    for (let r = 2; r < len; r += 1) {
      if (railRows.has(r)) {
        rowTypes.set(r, 'rail');
        consecRoad = 0;
        continue;
      }
      // Make row right before goal a clean breathing sidewalk or calm road, never rail
      if (r === 2) {
        rowTypes.set(r, 'road');
        consecRoad = 1;
        continue;
      }
      if (consecRoad >= stage.maxConsecRoad) {
        rowTypes.set(r, 'sidewalk');
        consecRoad = 0;
      } else if (railRows.has(r + 1)) {
        // Sidewalk right before an express rail gives clean read & reaction
        rowTypes.set(r, 'sidewalk');
        consecRoad = 0;
      } else {
        const sidewalkChance = stage.maxConsecRoad === 1 ? 1.0 : (stage.id <= 3 ? 0.36 : 0.25);
        if (consecRoad > 0 && layoutRng() < sidewalkChance) {
          rowTypes.set(r, 'sidewalk');
          consecRoad = 0;
        } else {
          rowTypes.set(r, 'road');
          consecRoad += 1;
        }
      }
    }

    // Ensure at least one sidewalk around row 5..9 if slowSwitches enabled
    const switchRows = new Set();
    if (stage.slowSwitches) {
      let lastSwitch = -99;
      for (let r = 5; r < len - 2; r += 1) {
        if (rowTypes.get(r) === 'sidewalk' && (r - lastSwitch) >= 8) {
          switchRows.add(r);
          lastSwitch = r;
        }
      }
      if (switchRows.size === 0) {
        const forced = Math.min(len - 3, 6);
        if (!railRows.has(forced)) {
          rowTypes.set(forced, 'sidewalk');
          switchRows.add(forced);
        }
      }
    }

    // 3. Instantiate lanes row by row with strict open-path connectivity
    let prevOpenCols = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    let prevDir = 0;

    for (let r = -4; r <= len + 12; r += 1) {
      if (r === len) {
        // Goal Gate (Night Market Archway)
        state.lanes.set(r, {
          row: r,
          type: 'goal',
          district: stage.district,
          obstacles: new Set(),
          switchCol: -1,
          switchUsed: false,
          puddles: [],
          charmCol: -1,
          charmTaken: false,
          lanternPhase: layoutRng() * Math.PI * 2
        });
        prevOpenCols = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
        continue;
      }

      if (r > len) {
        // Safe celebratory courtyard behind the gate
        const obs = new Set([0, COLS - 1]);
        state.lanes.set(r, {
          row: r,
          type: 'sidewalk',
          isCourtyard: true,
          obstacles: obs,
          switchCol: -1,
          switchUsed: false,
          puddles: [],
          charmCol: -1,
          charmTaken: false,
          lanternPhase: layoutRng() * Math.PI * 2
        });
        continue;
      }

      const rType = rowTypes.get(r) || 'sidewalk';
      const prevLane = state.lanes.get(r - 1);
      const prevPuddles = (prevLane && prevLane.puddles) ? prevLane.puddles : [];

      if (rType === 'sidewalk') {
        const obstacles = new Set();
        const isSwitchRow = switchRows.has(r);
        let switchCol = -1;
        if (isSwitchRow) {
          switchCol = r <= 9 ? 4 : (2 + Math.floor(layoutRng() * 5));
        }

        if (r <= 1) {
          // Stage 1 has NO obstacles anywhere; Stage 2+ only decorative edge stalls on row <= 0
          if (stage.obstacles && r <= 0) {
            obstacles.add(0);
            obstacles.add(COLS - 1);
          }
        } else if (stage.obstacles) {
          const maxStalls = stage.id === 2 ? 2 : 3;
          const desired = 1 + Math.floor(layoutRng() * maxStalls);
          for (let tries = 0; tries < 14 && obstacles.size < desired; tries += 1) {
            const c = Math.floor(layoutRng() * COLS);
            if (c === switchCol) continue;
            if (prevPuddles.includes(c)) continue;
            obstacles.add(c);
          }
          // Verify connectivity: at least 5 open columns AND at least 2 open columns overlapping prevOpenCols
          const openNow = [];
          for (let c = 0; c < COLS; c += 1) {
            if (!obstacles.has(c)) openNow.push(c);
          }
          const shared = openNow.filter(function (c) { return prevOpenCols.has(c); });
          if (shared.length < 2) {
            // Guarantee center column 4 and 3 are open
            obstacles.delete(4);
            obstacles.delete(3);
          }
        }

        const nextOpen = new Set();
        for (let c = 0; c < COLS; c += 1) {
          if (!obstacles.has(c)) nextOpen.add(c);
        }
        prevOpenCols = nextOpen;

        state.lanes.set(r, {
          row: r,
          type: 'sidewalk',
          isSignalStrip: isSwitchRow,
          obstacles: obstacles,
          switchCol: switchCol,
          switchUsed: false,
          puddles: [],
          charmCol: -1,
          charmTaken: false,
          lanternPhase: layoutRng() * Math.PI * 2
        });
      } else if (rType === 'rail') {
        const dir = layoutRng() < 0.5 ? 1 : -1;
        const period = Math.max(3.6, 5.6 - (stage.id - 5) * 0.22);
        state.lanes.set(r, {
          row: r,
          type: 'rail',
          dir: dir,
          period: period,
          timer: phaseRng() * (period * 0.65),
          warnDuration: 1.25,
          passDuration: 0.72,
          trainSpeed: 19 + stage.district * 2.5 + (stage.id - 5) * 0.6,
          trainLen: 7.2,
          trainX: dir > 0 ? -10 : COLS + 10,
          railState: 'idle',
          bellPlayed: false,
          puddles: [],
          switchCol: -1,
          switchUsed: false,
          charmCol: -1,
          charmTaken: false
        });
        prevOpenCols = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      } else {
        // Road lane tuned from STAGES table
        const dir = prevDir !== 0 && layoutRng() < 0.75 ? -prevDir : (layoutRng() < 0.5 ? 1 : -1);
        prevDir = dir;
        const isCart = r > 2 && layoutRng() < (stage.id <= 2 ? 0.35 : 0.44);
        const kind = isCart ? 'cart' : 'scooter';

        // Base speed scaled directly by stage.speedMult (welcoming Stage 1, crisp climb to Stage 5 & 10)
        const baseCart = 0.42;
        const baseScooter = 0.50;
        const rowRamp = (r / len) * 0.08;
        const jitter = layoutRng() * 0.08;
        const speed = (kind === 'cart' ? baseCart : baseScooter) * stage.speedMult + rowRamp + jitter;

        // Rain puddles (only when stage.puddles is true; always land safely onto sidewalk so puddles feel like fun shortcuts)
        const puddles = [];
        const nextType = rowTypes.get(r + 1);
        const canPuddle = stage.puddles && prevPuddles.length === 0 && r >= 4 && r < len - 2 && nextType === 'sidewalk' && !switchRows.has(r + 1);
        if (canPuddle && layoutRng() < 0.55) {
          const pc = 1 + Math.floor(layoutRng() * (COLS - 2));
          puddles.push(pc);
        }

        state.lanes.set(r, {
          row: r,
          type: 'road',
          dir: dir,
          speed: speed,
          kind: kind,
          vehicles: createVehiclesForRoad(r, dir, speed, kind, { stage: stage, rng: layoutRng, phaseRng: phaseRng }),
          puddles: puddles,
          switchCol: -1,
          switchUsed: false,
          charmCol: -1,
          charmTaken: false
        });
        prevOpenCols = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      }
    }

    // 4. Place exact stage.coinCount coins evenly across rows 2..len-1 on open reachable tiles
    const candidateRows = [];
    for (let r = 2; r < len; r += 1) candidateRows.push(r);
    const desiredCoins = Math.min(stage.coinCount, candidateRows.length);
    let placedCoins = 0;
    for (let i = 0; i < desiredCoins; i += 1) {
      const idx = Math.min(candidateRows.length - 1, Math.floor(((i + 0.5) / desiredCoins) * candidateRows.length));
      const r = candidateRows[idx];
      const lane = state.lanes.get(r);
      if (!lane || lane.charmCol >= 0) continue;
      // Pick an open column in 1..7 not overlapping obstacles, switch, or puddles
      const validCols = [];
      for (let c = 1; c <= COLS - 2; c += 1) {
        if (lane.obstacles && lane.obstacles.has(c)) continue;
        if (lane.switchCol === c) continue;
        if (lane.puddles && lane.puddles.includes(c)) continue;
        validCols.push(c);
      }
      if (validCols.length > 0) {
        lane.charmCol = validCols[Math.floor(layoutRng() * validCols.length)];
        lane.charmTaken = false;
        placedCoins += 1;
      }
    }

    state.stageTotalCoins = Math.max(1, placedCoins);
    state.maxGeneratedRow = len + 12;
  }

  // Procedural Daily / Endless Lane Generator (preserved from v1)
  function generateLane(row) {
    if (state.lanes.has(row)) return state.lanes.get(row);

    const prevLane = state.lanes.get(row - 1);
    const prevHadPuddleCols = prevLane && prevLane.puddles ? prevLane.puddles : [];

    if (row <= 2) {
      const obstacles = new Set();
      if (row <= 0 || row === 2) {
        obstacles.add(0);
        obstacles.add(COLS - 1);
      }
      const lane = {
        row: row,
        type: 'sidewalk',
        obstacles: obstacles,
        switchCol: -1,
        switchUsed: false,
        puddles: [],
        charmCol: -1,
        charmTaken: false,
        lanternPhase: rng() * Math.PI * 2
      };
      state.lanes.set(row, lane);
      return lane;
    }

    const isSignalRow = row === 5 || (row > 5 && (row - 5) % 10 === 0);
    if (isSignalRow) {
      const switchCol = row === 5 ? 4 : (2 + Math.floor(rng() * 5));
      const obstacles = new Set();
      [0, 1, 7, 8].forEach(function (c) {
        if (c !== switchCol && !prevHadPuddleCols.includes(c) && rng() < 0.45) {
          obstacles.add(c);
        }
      });
      const lane = {
        row: row,
        type: 'sidewalk',
        isSignalStrip: true,
        obstacles: obstacles,
        switchCol: switchCol,
        switchUsed: false,
        puddles: [],
        charmCol: -1,
        charmTaken: false,
        lanternPhase: rng() * Math.PI * 2
      };
      state.lanes.set(row, lane);
      return lane;
    }

    const zone = getZone(row);
    let type = 'road';

    if (row === 3 || row === 4 || row === 8) {
      type = 'road';
    } else {
      let runRoad = 0;
      for (let r = row - 1; r >= Math.max(0, row - 6); r -= 1) {
        const l = state.lanes.get(r);
        if (l && l.type !== 'sidewalk') runRoad += 1;
        else break;
      }
      const maxRoadStreak = zone === 0 ? 2 : zone <= 2 ? 3 : (row < 95 ? 4 : 5);
      if (runRoad >= maxRoadStreak) {
        type = 'sidewalk';
      } else if (row === 22 || (row >= 20 && prevLane && prevLane.type !== 'rail' && rng() < (zone === 1 ? 0.13 : zone === 2 ? 0.17 : 0.22))) {
        type = 'rail';
      } else if (prevLane && prevLane.type !== 'sidewalk' && rng() < (zone === 0 ? 0.42 : zone === 1 ? 0.34 : zone === 2 ? 0.26 : 0.18)) {
        type = 'sidewalk';
      } else {
        type = 'road';
      }
    }

    if (type === 'sidewalk') {
      const obstacles = new Set();
      const stallCount = 1 + Math.floor(rng() * 3);
      for (let i = 0; i < stallCount; i += 1) {
        const c = Math.floor(rng() * COLS);
        if (!prevHadPuddleCols.includes(c) && obstacles.size < 3) {
          obstacles.add(c);
        }
      }
      const lane = {
        row: row,
        type: 'sidewalk',
        obstacles: obstacles,
        switchCol: -1,
        switchUsed: false,
        puddles: [],
        charmCol: -1,
        charmTaken: false,
        lanternPhase: rng() * Math.PI * 2
      };
      state.lanes.set(row, lane);
      return lane;
    }

    if (type === 'rail') {
      const dir = rng() < 0.5 ? 1 : -1;
      const basePeriod = zone <= 1 ? 6.0 : zone === 2 ? 5.0 : 3.8;
      const period = Math.max(3.2, basePeriod - rng() * 0.55);
      const lane = {
        row: row,
        type: 'rail',
        dir: dir,
        period: period,
        timer: rng() * (period * 0.65),
        warnDuration: 1.25,
        passDuration: 0.72,
        trainSpeed: 20 + zone * 2.5,
        trainLen: 7.5,
        trainX: dir > 0 ? -10 : COLS + 10,
        railState: 'idle',
        bellPlayed: false,
        puddles: [],
        switchCol: -1,
        switchUsed: false,
        charmCol: rng() < 0.35 ? (1 + Math.floor(rng() * (COLS - 2))) : -1,
        charmTaken: false
      };
      state.lanes.set(row, lane);
      return lane;
    }

    const prevDir = prevLane && prevLane.type === 'road' ? prevLane.dir : 0;
    const dir = prevDir !== 0 && rng() < 0.72 ? -prevDir : (rng() < 0.5 ? 1 : -1);
    const isCart = (row === 3) || (row > 5 && rng() < (zone === 1 ? 0.46 : 0.40));
    const kind = isCart ? 'cart' : 'scooter';
    let baseSpeed;
    if (zone === 0) {
      baseSpeed = kind === 'cart'
        ? (0.52 + row * 0.004 + rng() * 0.10)
        : (0.62 + row * 0.007 + rng() * 0.12);
    } else if (zone === 1) {
      baseSpeed = kind === 'cart'
        ? (0.58 + (row - 20) * 0.008 + rng() * 0.12)
        : (0.72 + (row - 20) * 0.009 + rng() * 0.14);
    } else if (zone === 2) {
      baseSpeed = kind === 'cart'
        ? (0.74 + (row - 40) * 0.011 + rng() * 0.15)
        : (0.88 + (row - 40) * 0.013 + rng() * 0.18);
    } else {
      baseSpeed = kind === 'cart'
        ? (1.12 + Math.min(2.4, (row - 70) * 0.036) + rng() * 0.30)
        : (1.32 + Math.min(3.0, (row - 70) * 0.046) + rng() * 0.38);
    }
    const speed = row <= 4 ? Math.min(baseSpeed, 0.88) : baseSpeed;

    const puddles = [];
    const allowPuddle = row === 8 || (row > 8 && prevHadPuddleCols.length === 0 && !((row + 1) === 5 || ((row + 1) > 5 && ((row + 1) - 5) % 10 === 0)));
    if (allowPuddle && (row === 8 || rng() < (0.18 + zone * 0.04))) {
      if (row === 8) {
        puddles.push(4);
        puddles.push(2);
      } else {
        const pCount = rng() < 0.4 ? 2 : 1;
        for (let i = 0; i < pCount; i += 1) {
          const pc = 1 + Math.floor(rng() * (COLS - 2));
          if (!puddles.includes(pc)) puddles.push(pc);
        }
      }
    }

    let charmCol = -1;
    if (row >= 3 && rng() < 0.26) {
      const cc = 1 + Math.floor(rng() * (COLS - 2));
      if (!puddles.includes(cc)) charmCol = cc;
    }

    const lane = {
      row: row,
      type: 'road',
      dir: dir,
      speed: speed,
      kind: kind,
      vehicles: createVehiclesForRoad(row, dir, speed, kind, null),
      puddles: puddles,
      switchCol: -1,
      switchUsed: false,
      charmCol: charmCol,
      charmTaken: false
    };
    state.lanes.set(row, lane);
    return lane;
  }

  function ensureLanesUpTo(targetRow) {
    if (gameMode === 'stage') return;
    while (state.maxGeneratedRow < targetRow) {
      state.maxGeneratedRow += 1;
      generateLane(state.maxGeneratedRow);
    }
    const minKeep = Math.floor(state.cameraRow) - 6;
    state.lanes.forEach(function (_, r) {
      if (r < minKeep) state.lanes.delete(r);
    });
  }

  // Particle & Floating Text helpers
  function spawnParticles(wx, wy, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.9) * (speed || 2.5);
      state.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        size: 2.5 + Math.random() * 3.5,
        color: color
      });
    }
  }

  function addPopup(wx, wy, text, color) {
    let adjustedY = wy;
    for (let i = 0; i < state.popups.length; i += 1) {
      if (Math.abs(state.popups[i].y - adjustedY) < 0.65) {
        adjustedY = Math.max(adjustedY, state.popups[i].y + 0.62);
      }
    }
    state.popups.push({
      x: wx,
      y: adjustedY,
      text: text,
      color: color || '#ffc020',
      life: 0.95,
      maxLife: 0.95
    });
  }

  function triggerShake(mag, dur) {
    state.shakeMag = Math.max(state.shakeMag, mag);
    state.shakeTime = Math.max(state.shakeTime, dur);
  }

  function getActiveBpm() {
    if (gameMode === 'stage') return state.stageConfig.bpm;
    const zoneBpms = [110, 122, 134, 146];
    return zoneBpms[state.currentZone] || 110;
  }

  // Reset / Start new run (< 50ms instant restart!)
  function resetRun(opts) {
    clearAutoAdvanceTimer();
    clearCanvasHoldTimer();
    clearFwdHold();
    SFX.stopBeat();

    state.phase = 'idle';
    state.runSeedDate = seedDate;
    state.stageId = currentStageId;
    state.stageConfig = getStageConfig(currentStageId);
    state.runCoins = 0;
    state.clearTimer = 0;
    state.gameOverAt = 0;
    state.currentZone = 0;
    state.zoneBannerText = '';
    state.zoneBannerTimer = 0;
    state.runTime = 0;
    state.deathTimer = 0;
    state.deathCause = 'scooter';
    state.score = 0;
    state.maxRow = 0;
    state.dashesUsed = 0;
    state.slowsTriggered = 0;
    state.slidesTriggered = 0;
    state.nearMisses = 0;
    state.slowTimer = 0;
    state.comboStreak = 0;
    state.comboTimer = 0;
    state.dashReady = false;
    state.cameraRow = -2.0;
    state.shakeTime = 0;
    state.shakeMag = 0;
    state.isNewBest = false;
    state.inputQueue = [];
    state.inputQueueTime = 0;
    state.lanes.clear();
    state.maxGeneratedRow = -4;
    state.particles = [];
    state.popups = [];

    const p = state.player;
    p.col = START_COL;
    p.row = 0;
    p.fromCol = START_COL;
    p.fromRow = 0;
    p.toCol = START_COL;
    p.toRow = 0;
    p.x = START_COL;
    p.y = 0;
    p.z = 0;
    p.facing = 'front';
    p.moving = false;
    p.moveKind = 'hop';
    p.moveT = 0;
    p.moveDur = 0.105;
    p.invulnMidAir = false;
    p.dashShieldTimer = 0;
    p.dashUpgradePending = false;
    p.dashProbeBlocked = false;
    p.afterimages = [];

    if (gameMode === 'stage') {
      generateStageBoard(state.stageConfig);
    } else {
      const seedStr = gameMode === 'daily'
        ? `nango-daily-${seedDate}`
        : `nango-endless-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
      rng = mulberry32(hashString(seedStr));
      ensureLanesUpTo(26);
    }

    // Warm up lane motion so traffic is alive right at load
    for (let i = 0; i < 60; i += 1) {
      updateLanes(1 / 60);
    }

    dom['result-overlay'].hidden = true;
    dom['result-toast'].textContent = '';

    const hideMap = opts && opts.autoStart;
    if (gameMode === 'stage') {
      dom['stage-start-panel'].hidden = !!hideMap;
      dom['start-hint'].hidden = true;
      renderStageMap();
    } else {
      dom['stage-start-panel'].hidden = true;
      dom['start-hint'].hidden = !!hideMap;
    }

    if (hideMap) {
      beginPlayingPhase();
    }

    updateModeUI();
    updateHud();
  }

  function beginPlayingPhase() {
    if (state.phase !== 'idle') return;
    state.phase = 'playing';
    dom['stage-start-panel'].hidden = true;
    dom['start-hint'].hidden = true;
    SFX.setBeatTempo(getActiveBpm(), false);
    SFX.startBeat(getActiveBpm());
    if (gameMode === 'stage') {
      track('stage_start', { mode: 'stage', stage: state.stageId });
    }
  }

  function isTileBlocked(col, row) {
    if (col < 0 || col >= COLS) return true;
    if (row < Math.floor(state.cameraRow) - 1) return true;
    if (gameMode === 'stage' && row > state.stageConfig.length) return true;
    const lane = state.lanes.get(row);
    if (!lane) return false;
    return lane.type === 'sidewalk' && lane.obstacles && lane.obstacles.has(col);
  }

  // Upgrade an active forward hop into a Golden 2-Row Dash mid-air when ▲ is held
  function upgradeHopToGoldenDash() {
    const p = state.player;
    if (state.phase !== 'playing' || !state.dashReady) return false;
    if (!p.moving || !p.dashUpgradePending) return false;

    const baseRow = p.fromRow;
    const baseCol = p.fromCol;
    let targetRow = baseRow + 2;
    let targetCol = baseCol;
    if (gameMode === 'stage' && targetRow > state.stageConfig.length) {
      targetRow = state.stageConfig.length;
    }
    ensureLanesUpTo(targetRow + 22);

    if (isTileBlocked(targetCol, targetRow)) {
      if (!isTileBlocked(targetCol - 1, targetRow)) targetCol -= 1;
      else if (!isTileBlocked(targetCol + 1, targetRow)) targetCol += 1;
      else if (!isTileBlocked(baseCol, baseRow + 1)) {
        targetRow = baseRow + 1;
        targetCol = baseCol;
      } else {
        return false;
      }
    }

    state.dashReady = false;
    state.comboStreak = 0;
    state.comboTimer = 0;
    state.dashesUsed += 1;
    state.score += 30;

    p.toCol = targetCol;
    p.toRow = targetRow;
    p.facing = 'back';
    p.moveKind = 'dash';
    p.moveT = Math.min(0.32, p.moveT * 0.45);
    p.moveDur = 0.14;
    p.invulnMidAir = true;
    p.dashUpgradePending = false;
    p.dashProbeBlocked = false;
    p.afterimages = [];

    SFX.goldenDash();
    triggerShake(4.5, 0.14);
    spawnParticles(p.x + 0.5, p.y + 0.5, '#ffc020', 16, 4.2);
    addPopup(targetCol + 0.5, targetRow + 0.4, t('calloutDash'), '#ffc020');
    updateHud();
    return true;
  }

  // Fallback when ▲ hold reaches 140ms right after the initial +1 hop landed on a slow device:
  // strictly cap destination at startRow + 2 so a Golden Dash NEVER overshoots to +3 rows.
  function upgradePostLandToGoldenDash(startCol, startRow) {
    const p = state.player;
    if (state.phase !== 'playing' || !state.dashReady) return false;
    if (p.moving) return false;

    let targetRow = startRow + 2;
    let targetCol = startCol;
    if (gameMode === 'stage' && targetRow > state.stageConfig.length) {
      targetRow = state.stageConfig.length;
    }
    if (p.row >= targetRow) return false;
    ensureLanesUpTo(targetRow + 22);

    if (isTileBlocked(targetCol, targetRow)) {
      if (!isTileBlocked(targetCol - 1, targetRow)) targetCol -= 1;
      else if (!isTileBlocked(targetCol + 1, targetRow)) targetCol += 1;
      else return false;
    }

    state.dashReady = false;
    state.comboStreak = 0;
    state.comboTimer = 0;
    state.dashesUsed += 1;
    state.score += 30;

    p.fromCol = p.col;
    p.fromRow = p.row;
    p.toCol = targetCol;
    p.toRow = targetRow;
    p.facing = 'back';
    p.moving = true;
    p.moveKind = 'dash';
    p.moveT = 0;
    p.moveDur = 0.11;
    p.invulnMidAir = true;
    p.dashUpgradePending = false;
    p.dashProbeBlocked = false;
    p.afterimages = [];
    state.lastMoveStartFrame = state.frameCount;

    SFX.goldenDash();
    triggerShake(4.5, 0.14);
    spawnParticles(p.x + 0.5, p.y + 0.5, '#ffc020', 16, 4.2);
    addPopup(targetCol + 0.5, targetRow + 0.4, t('calloutDash'), '#ffc020');
    updateHud();
    return true;
  }

  function tryUpgradeFwdHoldDash() {
    if (!fwdHoldState || !fwdHoldState.hadDashReady || fwdHoldState.upgraded) return false;
    if (state.phase !== 'playing' || !state.dashReady) return false;
    const p = state.player;
    if (p.moving && p.dashUpgradePending) {
      if (upgradeHopToGoldenDash()) {
        fwdHoldState.upgraded = true;
        return true;
      }
      return false;
    }
    if (!p.moving) {
      if (upgradePostLandToGoldenDash(fwdHoldState.startCol, fwdHoldState.startRow)) {
        fwdHoldState.upgraded = true;
        return true;
      }
    }
    return false;
  }

  // Attempt player move ('up' | 'down' | 'left' | 'right' | 'dash')
  function queueOrDoAction(action, opts) {
    if (state.phase === 'dying' || state.phase === 'gameover' || state.phase === 'clearing') return;
    SFX.unlock();
    state.lastInputFrame = state.frameCount;

    if (state.phase === 'idle') {
      beginPlayingPhase();
    }

    if (state.player.moving) {
      if (state.player.moveKind === 'dash') return;
      if (state.inputQueue.length < 2) {
        state.inputQueue.push({ action: action, opts: opts || null });
      } else {
        state.inputQueue[1] = { action: action, opts: opts || null };
      }
      state.inputQueueTime = 0.22;
      return;
    }

    executeAction(action, opts);
  }

  function executeAction(action, opts) {
    const p = state.player;
    const allowDashUpgrade = !!(opts && opts.allowDashUpgrade);

    if (action === 'dash') {
      if (!state.dashReady) {
        executeAction('up', null);
        return;
      }
      let targetRow = p.row + 2;
      let targetCol = p.col;
      if (gameMode === 'stage' && targetRow > state.stageConfig.length) {
        targetRow = state.stageConfig.length;
      }
      ensureLanesUpTo(targetRow + 22);

      if (isTileBlocked(targetCol, targetRow)) {
        if (!isTileBlocked(targetCol - 1, targetRow)) targetCol -= 1;
        else if (!isTileBlocked(targetCol + 1, targetRow)) targetCol += 1;
        else if (!isTileBlocked(p.col, p.row + 1)) {
          targetRow = p.row + 1;
          targetCol = p.col;
        } else {
          return;
        }
      }

      state.dashReady = false;
      state.comboStreak = 0;
      state.comboTimer = 0;
      state.dashesUsed += 1;
      state.score += 30;

      p.fromCol = p.col;
      p.fromRow = p.row;
      p.toCol = targetCol;
      p.toRow = targetRow;
      p.facing = 'back';
      p.moving = true;
      p.moveKind = 'dash';
      p.moveT = 0;
      p.moveDur = 0.13;
      p.invulnMidAir = true;
      p.dashUpgradePending = false;
      p.dashProbeBlocked = false;
      p.afterimages = [];
      state.lastMoveStartFrame = state.frameCount;

      SFX.goldenDash();
      triggerShake(4.5, 0.14);
      spawnParticles(p.col + 0.5, p.row + 0.5, '#ffc020', 16, 4.2);
      addPopup(targetCol + 0.5, targetRow + 0.4, t('calloutDash'), '#ffc020');
      updateHud();
      return;
    }

    let dc = 0;
    let dr = 0;
    let facing = p.facing;
    if (action === 'up') { dr = 1; facing = 'back'; }
    else if (action === 'down') { dr = -1; facing = 'front'; }
    else if (action === 'left') { dc = -1; facing = 'left'; }
    else if (action === 'right') { dc = 1; facing = 'right'; }

    const targetCol = p.col + dc;
    const targetRow = p.row + dr;
    p.facing = facing;
    ensureLanesUpTo(targetRow + 22);

    const blocked = isTileBlocked(targetCol, targetRow);
    if (blocked) {
      // If Forward button is held with Dash Ready and row+1 is a solid stall, start an upward leap probe
      // so holding >= 140ms leaps right over the stall to row+2; releasing early cancels cleanly!
      if (action === 'up' && allowDashUpgrade && state.dashReady && !isTileBlocked(p.col, p.row + 2)) {
        if (fwdHoldState) {
          fwdHoldState.startCol = p.col;
          fwdHoldState.startRow = p.row;
        }
        p.fromCol = p.col;
        p.fromRow = p.row;
        p.toCol = p.col;
        p.toRow = p.row;
        p.moving = true;
        p.moveKind = 'dashProbe';
        p.moveT = 0;
        p.moveDur = 0.175;
        p.invulnMidAir = false;
        p.dashUpgradePending = true;
        p.dashProbeBlocked = true;
        state.lastMoveStartFrame = state.frameCount;
        SFX.hop(3);
        return;
      }
      spawnParticles(p.col + 0.5 + dc * 0.3, p.row + 0.5 + dr * 0.3, '#94a3b8', 4, 1.5);
      return;
    }

    checkNearMissOnDepart(p.col, p.row);

    const canUpgradeNow = (action === 'up' && allowDashUpgrade && state.dashReady && !!fwdHoldState);

    if (dr > 0) {
      if (!state.dashReady) {
        if (state.comboTimer > 0 || state.comboStreak === 0) {
          state.comboStreak += 1;
        } else {
          state.comboStreak = 1;
        }
        state.comboTimer = COMBO_WINDOW;
        if (state.comboStreak >= 3) {
          state.dashReady = true;
          state.comboStreak = 3;
          SFX.dashCharged();
          addPopup(targetCol + 0.5, targetRow + 0.85, t('calloutDashCharged'), '#ffc020');
          spawnParticles(targetCol + 0.5, targetRow + 0.5, '#ffc020', 10, 3.0);
        }
      }
      SFX.hop(state.dashReady ? 3 : Math.max(0, state.comboStreak - 1));
    } else {
      if (!state.dashReady) {
        state.comboStreak = 0;
        state.comboTimer = 0;
      }
      SFX.hop(0);
    }

    p.fromCol = p.col;
    p.fromRow = p.row;
    p.toCol = targetCol;
    p.toRow = targetRow;
    p.moving = true;
    p.moveKind = 'hop';
    p.moveT = 0;
    // Slightly longer hangtime (0.165s vs 0.105s) ONLY when Dash Ready + holding ▲ so 140ms hold cleanly upgrades mid-air!
    p.moveDur = canUpgradeNow ? 0.165 : 0.105;
    p.invulnMidAir = false;
    p.dashUpgradePending = canUpgradeNow;
    p.dashProbeBlocked = false;
    if (canUpgradeNow && fwdHoldState) {
      fwdHoldState.startCol = p.fromCol;
      fwdHoldState.startRow = p.fromRow;
    }
    state.lastMoveStartFrame = state.frameCount;
    updateHud();
  }

  function checkNearMissOnDepart(col, row) {
    const lane = state.lanes.get(row);
    if (!lane || lane.type !== 'road') return;
    const px = col + 0.5;
    for (let i = 0; i < lane.vehicles.length; i += 1) {
      const v = lane.vehicles[i];
      if (v.nearMissed) continue;
      const frontEdge = lane.dir > 0 ? v.x + v.len : v.x;
      const dist = lane.dir > 0 ? (px - frontEdge) : (frontEdge - px);
      if (dist > 0.05 && dist < 0.95) {
        v.nearMissed = true;
        state.nearMisses += 1;
        state.score += 15;
        SFX.nearMiss();
        addPopup(px, row + 0.6, t('calloutClose'), '#4ade80');
        spawnParticles(px, row + 0.5, '#4ade80', 8, 2.8);
        break;
      }
    }
  }

  function triggerStageClear() {
    if (state.phase !== 'playing') return;
    state.phase = 'clearing';
    state.clearTimer = 0.48;
    clearCanvasHoldTimer();
    clearFwdHold();
    SFX.stopBeat();
    SFX.stageClear();
    spawnParticles(state.player.x + 0.5, state.player.y + 0.5, '#ffc020', 26, 5.2);
    spawnParticles(state.player.x + 0.5, state.player.y + 0.5, '#4ade80', 18, 4.4);
    spawnParticles(state.player.x + 0.5, state.player.y + 0.5, '#38bdf8', 14, 4.0);
    addPopup(state.player.x + 0.5, state.player.y + 0.8, t('calloutGoal'), '#ffc020');
  }

  function onTileLanded() {
    const p = state.player;
    const wasDash = p.moveKind === 'dash';
    const wasProbe = p.moveKind === 'dashProbe';

    p.col = p.toCol;
    p.row = p.toRow;
    p.x = p.col;
    p.y = p.row;
    p.z = 0;
    p.moving = false;
    p.invulnMidAir = false;
    p.dashUpgradePending = false;
    p.dashProbeBlocked = false;

    if (wasProbe) {
      spawnParticles(p.col + 0.5, p.row + 0.8, '#94a3b8', 5, 1.8);
      return;
    }

    if (wasDash) {
      p.dashShieldTimer = 0.34;
    }

    if (p.row > state.maxRow) {
      const gained = p.row - state.maxRow;
      state.maxRow = p.row;
      state.score += gained * 10;

      if (gameMode !== 'stage') {
        const newZone = getZone(state.maxRow);
        if (newZone > state.currentZone) {
          state.currentZone = newZone;
          const zoneNames = I18N.getPack(lang).zones || I18N.getPack('en').zones;
          const zoneColors = ['#ffc020', '#f472b6', '#a78bfa', '#38bdf8'];
          state.zoneBannerText = (zoneNames && zoneNames[newZone]) || `ZONE ${newZone + 1}`;
          state.zoneBannerColor = zoneColors[newZone] || '#ffc020';
          state.zoneBannerTimer = 2.4;
          SFX.setBeatTempo(getActiveBpm(), state.slowTimer > 0);
          SFX.zoneUp();
        }
      }
    }

    // Check Stage Goal Gate!
    if (gameMode === 'stage' && p.row >= state.stageConfig.length) {
      updateHud();
      triggerStageClear();
      return;
    }

    ensureLanesUpTo(p.row + 22);
    const lane = state.lanes.get(p.row);
    if (lane) {
      // Signal Slow Switch
      if (lane.switchCol === p.col && !lane.switchUsed) {
        lane.switchUsed = true;
        state.slowTimer = SLOW_DURATION;
        state.slowsTriggered += 1;
        state.score += 25;
        SFX.setBeatTempo(getActiveBpm(), true);
        SFX.slowSwitch();
        triggerShake(3.2, 0.12);
        spawnParticles(p.col + 0.5, p.row + 0.5, '#38bdf8', 18, 4.0);
        addPopup(p.col + 0.5, p.row + 0.6, t('calloutSlow'), '#38bdf8');
      }

      // Collectible Gold Coin
      if (lane.charmCol === p.col && !lane.charmTaken) {
        lane.charmTaken = true;
        state.runCoins += 1;
        state.score += 10;
        SFX.coin();
        spawnParticles(p.col + 0.5, p.row + 0.5, '#ffc020', 12, 3.2);
        addPopup(p.col + 0.5, p.row + 0.65, t('calloutCoin'), '#fde047');
      }

      // Rain Puddle Slide (+1 extra row forward!)
      if (p.moveKind !== 'slide' && lane.puddles && lane.puddles.includes(p.col)) {
        const nextRow = p.row + 1;
        ensureLanesUpTo(nextRow + 22);
        if (!isTileBlocked(p.col, nextRow)) {
          state.slidesTriggered += 1;
          state.score += 10;
          p.fromCol = p.col;
          p.fromRow = p.row;
          p.toCol = p.col;
          p.toRow = nextRow;
          p.facing = 'back';
          p.moving = true;
          p.moveKind = 'slide';
          p.moveT = 0;
          p.moveDur = 0.135;
          p.invulnMidAir = false;
          SFX.puddleSlide();
          spawnParticles(p.col + 0.5, p.row + 0.5, '#60a5fa', 12, 3.3);
          addPopup(p.col + 0.5, p.row + 0.55, t('calloutSlide'), '#60a5fa');
        }
      }
    }

    updateHud();
  }

  function triggerDeath(cause) {
    if (state.phase !== 'playing') return;
    state.phase = 'dying';
    state.deathTimer = 0.34;
    state.deathCause = cause;
    clearCanvasHoldTimer();
    clearFwdHold();
    SFX.stopBeat();
    SFX.bonk();
    triggerShake(9, 0.26);
    spawnParticles(state.player.x + 0.5, state.player.y + 0.5, '#ff5b6e', 20, 4.8);
    spawnParticles(state.player.x + 0.5, state.player.y + 0.5, '#ffc020', 12, 3.8);
  }

  function updateStreak() {
    const today = getTodayKey();
    if (persisted.lastPlayedDate !== today) {
      if (persisted.lastPlayedDate === getYesterdayKey()) {
        persisted.streakDays += 1;
      } else {
        persisted.streakDays = 1;
      }
      persisted.lastPlayedDate = today;
    }
  }

  function finalizeStageClear() {
    state.phase = 'gameover';
    state.gameOverAt = performance.now();

    const stg = state.stageConfig;
    const coinNeed = Math.ceil(state.stageTotalCoins / 2);
    const metCoins = state.runCoins >= coinNeed;
    const metTime = state.runTime <= stg.targetTime;
    const stars = 1 + (metCoins ? 1 : 0) + (metTime ? 1 : 0);

    const prevStars = Number(persisted.stageStars[String(stg.id)]) || 0;
    const isNewBest = stars > prevStars;
    persisted.stageStars[String(stg.id)] = Math.max(prevStars, stars);

    const roundedTime = Math.round(state.runTime * 10) / 10;
    const prevTime = Number(persisted.stageBestTime[String(stg.id)]) || 0;
    if (!prevTime || roundedTime < prevTime) {
      persisted.stageBestTime[String(stg.id)] = roundedTime;
    }

    if (stg.id < STAGES.length && persisted.unlockedStage <= stg.id) {
      persisted.unlockedStage = stg.id + 1;
    }

    persisted.totalRuns += 1;
    persisted.coins += state.runCoins;
    if (state.dashesUsed > persisted.bestDashes) persisted.bestDashes = state.dashesUsed;
    updateStreak();

    persisted.history.unshift({
      mode: 'stage',
      stageId: stg.id,
      cleared: true,
      stars: stars,
      coins: state.runCoins,
      time: roundedTime,
      rows: stg.length,
      score: state.score,
      dashes: state.dashesUsed,
      slows: state.slowsTriggered
    });
    persisted.history = persisted.history.slice(0, 10);
    savePersisted(persisted);

    lastRunResult = {
      outcome: 'stage_clear',
      mode: 'stage',
      stageId: stg.id,
      stageLen: stg.length,
      district: stg.district,
      stars: stars,
      metCoins: metCoins,
      metTime: metTime,
      coinsGot: state.runCoins,
      coinsTotal: state.stageTotalCoins,
      coinNeed: coinNeed,
      timeSec: roundedTime,
      targetTime: stg.targetTime,
      rows: stg.length,
      score: state.score,
      dashes: state.dashesUsed,
      slows: state.slowsTriggered,
      date: getTodayKey(),
      isNewBest: isNewBest
    };

    populateResultOverlay(lastRunResult);
    updateModeUI();
    updateHud();
    renderStageMap();
    updateLifetimeSummary();
    dom['result-overlay'].hidden = false;
    track('stage_clear', { mode: 'stage', stage: stg.id, stars: stars });

    // Brief 1.2s celebration then auto-start next stage (leave Stage 5 Endless rec & Stage 10 finale open)
    clearAutoAdvanceTimer();
    if (stg.id < STAGES.length && stg.id !== 5) {
      const clearedId = stg.id;
      stageAutoAdvanceTimer = setTimeout(function () {
        stageAutoAdvanceTimer = null;
        if (state.phase === 'gameover' && lastRunResult && lastRunResult.outcome === 'stage_clear' && lastRunResult.stageId === clearedId) {
          handlePrimaryResultAction();
        }
      }, 1200);
    }
  }

  function finalizeGameOver() {
    state.phase = 'gameover';
    state.gameOverAt = performance.now();

    if (gameMode === 'stage') {
      const stg = state.stageConfig;
      persisted.totalRuns += 1;
      persisted.coins += state.runCoins;
      if (state.dashesUsed > persisted.bestDashes) persisted.bestDashes = state.dashesUsed;
      updateStreak();
      savePersisted(persisted);

      lastRunResult = {
        outcome: 'stage_fail',
        mode: 'stage',
        stageId: stg.id,
        stageLen: stg.length,
        district: stg.district,
        coinsGot: state.runCoins,
        coinsTotal: state.stageTotalCoins,
        timeSec: Math.round(state.runTime * 10) / 10,
        targetTime: stg.targetTime,
        rows: state.maxRow,
        score: state.score,
        dashes: state.dashesUsed,
        slows: state.slowsTriggered,
        cause: state.deathCause,
        date: getTodayKey(),
        isNewBest: false
      };

      populateResultOverlay(lastRunResult);
      updateHud();
      renderStageMap();
      updateLifetimeSummary();
      dom['result-overlay'].hidden = false;
      track('result', { mode: 'stage', stage: stg.id });
      return;
    }

    // Daily / Endless Game Over (preserves v1 exact record attribution)
    const runDate = state.runSeedDate || seedDate;
    const prevBestDist = persisted.bestDistance;
    const prevDailyBest = Number(persisted.dailyBest[runDate]) || 0;
    const isNewBest = gameMode === 'daily'
      ? (state.maxRow > prevDailyBest && state.maxRow > 0)
      : (state.maxRow > prevBestDist && state.maxRow > 0);
    state.isNewBest = isNewBest;

    persisted.totalRuns += 1;
    persisted.coins += state.runCoins;
    if (state.maxRow > persisted.bestDistance) persisted.bestDistance = state.maxRow;
    if (state.score > persisted.bestScore) persisted.bestScore = state.score;
    if (state.dashesUsed > persisted.bestDashes) persisted.bestDashes = state.dashesUsed;

    if (gameMode === 'daily') {
      persisted.dailyBest[runDate] = Math.max(prevDailyBest, state.maxRow);
    }
    updateStreak();

    const entry = {
      mode: gameMode,
      date: runDate,
      rows: state.maxRow,
      score: state.score,
      coins: state.runCoins,
      dashes: state.dashesUsed,
      slows: state.slowsTriggered
    };
    persisted.history.unshift(entry);
    persisted.history = persisted.history.slice(0, 10);
    savePersisted(persisted);

    lastRunResult = {
      outcome: 'run_over',
      mode: gameMode,
      date: runDate,
      rows: state.maxRow,
      score: state.score,
      coinsGot: state.runCoins,
      dashes: state.dashesUsed,
      slows: state.slowsTriggered,
      cause: state.deathCause,
      isNewBest: isNewBest
    };

    populateResultOverlay(lastRunResult);
    updateHud();
    updateLifetimeSummary();
    dom['result-overlay'].hidden = false;
    track('result', { mode: gameMode });
  }

  function populateResultOverlay(res) {
    dom['stage-stars-box'].hidden = true;
    dom['result-endless-rec'].hidden = true;
    dom['result-next-goal'].hidden = true;
    dom['result-vs-box'].hidden = true;

    const causeMap = {
      scooter: 'causeScooter',
      cart: 'causeCart',
      train: 'causeTrain',
      scroll: 'causeScroll'
    };

    if (res.outcome === 'stage_clear') {
      dom['result-kicker'].textContent = t('stageClearKicker', { id: res.stageId });
      if (res.stageId >= STAGES.length) {
        dom['result-title'].textContent = t('stageAllClearTitle');
      } else if (res.district === 1) {
        dom['result-title'].textContent = t('stageClearTitleExpr');
      } else {
        dom['result-title'].textContent = t('stageClearTitle');
      }
      dom['result-cause'].textContent = '';
      dom['result-new-best'].hidden = !res.isNewBest;
      dom['result-nango-img'].src = ASSET_PATHS.excited;

      dom['stage-stars-box'].hidden = false;
      dom['result-stars-display'].textContent = formatStarsStr(res.stars);
      dom['crit-goal'].textContent = `✓ ${t('critGoal')}`;
      dom['crit-goal'].className = 'crit-pill is-met';
      dom['crit-coins'].textContent = `${res.metCoins ? '✓' : '○'} ${t('critCoins', { got: res.coinsGot, need: res.coinNeed })}`;
      dom['crit-coins'].className = `crit-pill${res.metCoins ? ' is-met' : ''}`;
      dom['crit-time'].textContent = `${res.metTime ? '✓' : '○'} ${t('critTime', { sec: res.timeSec.toFixed(1), goal: res.targetTime })}`;
      dom['crit-time'].className = `crit-pill${res.metTime ? ' is-met' : ''}`;

      // Stage 5 cleared -> recommend Endless Mode!
      if (res.stageId === 5) {
        dom['result-endless-rec'].hidden = false;
      }

      dom['ui-res-1'].textContent = t('resTime');
      dom['res-val-1'].textContent = `${res.timeSec.toFixed(1)}s`;
      dom['ui-res-2'].textContent = t('resCoins');
      dom['res-val-2'].textContent = `+${res.coinsGot}`;
      dom['ui-res-3'].textContent = t('resScore');
      dom['res-val-3'].textContent = String(res.score);
      dom['ui-res-4'].textContent = t('resDashes');
      dom['res-val-4'].textContent = String(res.dashes);

      if (res.stageId < STAGES.length) {
        dom['btn-play-again'].textContent = t('nextStageBtn', { id: res.stageId + 1 });
      } else {
        dom['btn-play-again'].textContent = t('tryEndlessBtn');
      }
      dom['btn-secondary-1'].textContent = t('retryShort');
      dom['btn-secondary-3'].textContent = t('stageMapShort');
      return;
    }

    if (res.outcome === 'stage_fail') {
      dom['result-kicker'].textContent = t('stageFailKicker', { id: res.stageId });
      dom['result-title'].textContent = t('stageFailTitle');
      dom['result-cause'].textContent = t(causeMap[res.cause] || 'causeScooter');
      dom['result-new-best'].hidden = true;
      dom['result-nango-img'].src = ASSET_PATHS.happy;

      dom['ui-res-1'].textContent = t('resProgress');
      dom['res-val-1'].textContent = `${res.rows}/${res.stageLen}`;
      dom['ui-res-2'].textContent = t('resCoins');
      dom['res-val-2'].textContent = `+${res.coinsGot}`;
      dom['ui-res-3'].textContent = t('resTime');
      dom['res-val-3'].textContent = `${res.timeSec.toFixed(1)}s`;
      dom['ui-res-4'].textContent = t('resDashes');
      dom['res-val-4'].textContent = String(res.dashes);

      dom['btn-play-again'].textContent = t('retryStageBtn', { id: res.stageId });
      dom['btn-secondary-1'].textContent = t('stageMapShort');
      dom['btn-secondary-3'].textContent = t('shareCard');
      return;
    }

    // Daily / Endless result
    dom['result-kicker'].textContent = res.mode === 'daily'
      ? `${t('kickerDaily')} · ${res.date}`
      : t('kickerEndless');
    dom['result-title'].textContent = getRankTitle(res.rows);
    dom['result-cause'].textContent = t(causeMap[res.cause] || 'causeScooter');
    dom['result-new-best'].hidden = !res.isNewBest;
    dom['result-nango-img'].src = res.isNewBest || res.rows >= 40
      ? ASSET_PATHS.excited
      : ASSET_PATHS.happy;

    dom['ui-res-1'].textContent = t('resRows');
    dom['res-val-1'].textContent = String(res.rows);
    dom['ui-res-2'].textContent = t('resScore');
    dom['res-val-2'].textContent = String(res.score);
    dom['ui-res-3'].textContent = t('resCoins');
    dom['res-val-3'].textContent = `+${res.coinsGot || 0}`;
    dom['ui-res-4'].textContent = t('resDashes');
    dom['res-val-4'].textContent = String(res.dashes);

    const nextRank = getNextRankInfo(res.rows);
    dom['result-next-goal'].hidden = false;
    dom['result-next-goal'].textContent = nextRank
      ? t('nextRankGoal', { n: nextRank.remaining, title: nextRank.title })
      : t('maxRankGoal');

    if (activeChallenge) {
      dom['result-vs-box'].hidden = false;
      let verdictKey = 'vsLose';
      if (res.rows > activeChallenge.rows || (res.rows === activeChallenge.rows && res.score > activeChallenge.score)) {
        verdictKey = 'vsWin';
      } else if (res.rows === activeChallenge.rows && res.score === activeChallenge.score) {
        verdictKey = 'vsTie';
      }
      dom['result-vs-verdict'].textContent = t(verdictKey);
      dom['result-vs-nums'].textContent = t('vsNums', {
        myRows: res.rows,
        myScore: res.score,
        fRows: activeChallenge.rows,
        fScore: activeChallenge.score
      });
    }

    dom['btn-play-again'].textContent = t('playAgain');
    dom['btn-secondary-1'].textContent = t('shareCard');
    dom['btn-secondary-3'].textContent = t('challengeBtn');
  }

  // Update simulation
  function updateLanes(dt) {
    const speedScale = state.slowTimer > 0 ? SLOW_FACTOR : 1.0;
    const span = COLS + 5;

    state.lanes.forEach(function (lane) {
      if (lane.type === 'road') {
        const move = lane.dir * lane.speed * speedScale * dt;
        for (let i = 0; i < lane.vehicles.length; i += 1) {
          const v = lane.vehicles[i];
          v.x += move;
          if (lane.dir > 0 && v.x > COLS + 2.5) {
            v.x -= span;
            v.nearMissed = false;
          } else if (lane.dir < 0 && v.x < -2.5 - v.len) {
            v.x += span;
            v.nearMissed = false;
          }
        }
      } else if (lane.type === 'rail') {
        lane.timer += dt * speedScale;
        const warnStart = lane.period - lane.warnDuration;
        if (lane.railState === 'idle') {
          if (lane.timer >= warnStart) {
            lane.railState = 'warn';
            lane.bellPlayed = false;
            if (state.phase === 'playing' && lane.row >= state.cameraRow && lane.row <= state.cameraRow + 13) {
              SFX.railBell();
              lane.bellPlayed = true;
            }
          }
        } else if (lane.railState === 'warn') {
          if (lane.timer >= lane.period) {
            lane.railState = 'pass';
            lane.trainX = lane.dir > 0 ? -lane.trainLen - 1 : COLS + 1;
            if (state.phase === 'playing' && lane.row >= state.cameraRow && lane.row <= state.cameraRow + 13) {
              SFX.trainPass();
            }
          }
        } else if (lane.railState === 'pass') {
          lane.trainX += lane.dir * lane.trainSpeed * speedScale * dt;
          const done = lane.dir > 0 ? (lane.trainX > COLS + 2) : (lane.trainX + lane.trainLen < -2);
          if (done) {
            lane.railState = 'idle';
            lane.timer = 0;
          }
        }
      }
    });
  }

  function checkCollisions() {
    const p = state.player;
    if (p.invulnMidAir || p.dashShieldTimer > 0) return;

    // Back-scroll curfew sweep check (Daily/Endless only — in Stage mode, waiting costs the Time Star rather than unfair scroll death)
    if (gameMode !== 'stage' && p.y < state.cameraRow - 0.15) {
      triggerDeath('scroll');
      return;
    }

    // While player is actively holding ▲ with Dash Ready to upgrade mid-air, wait until landing or upgrade
    if (p.moving && p.dashUpgradePending) {
      return;
    }

    const checkRow = p.moving && p.moveT > 0.55 ? p.toRow : Math.round(p.y);
    const lane = state.lanes.get(checkRow);
    if (!lane) return;

    const pLeft = p.x + 0.28;
    const pRight = p.x + 0.72;

    if (lane.type === 'road') {
      for (let i = 0; i < lane.vehicles.length; i += 1) {
        const v = lane.vehicles[i];
        const vLeft = v.x + 0.14;
        const vRight = v.x + v.len - 0.14;
        if (pRight > vLeft && pLeft < vRight) {
          triggerDeath(v.kind === 'cart' ? 'cart' : 'scooter');
          return;
        }
      }
    } else if (lane.type === 'rail' && lane.railState === 'pass') {
      const tLeft = lane.trainX + 0.1;
      const tRight = lane.trainX + lane.trainLen - 0.1;
      if (pRight > tLeft && pLeft < tRight) {
        triggerDeath('train');
      }
    }
  }

  function update(dt) {
    state.frameCount += 1;
    state.time += dt;

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }
    if (state.zoneBannerTimer > 0) {
      state.zoneBannerTimer = Math.max(0, state.zoneBannerTimer - dt);
    }

    // Hold charge UI feedback (both canvas hold and ▲ button hold)
    if (canvasPointer.active && !canvasPointer.swipeFired && !canvasPointer.holdFired && state.dashReady) {
      canvasPointer.holdProgress = Math.min(1, (performance.now() - canvasPointer.t0) / HOLD_CANVAS_DASH_MS);
    } else {
      canvasPointer.holdProgress = 0;
    }
    if (dom['ctrl-charge-fill']) {
      if (fwdHoldState && !fwdHoldState.upgraded && state.dashReady) {
        const pct = Math.min(100, ((performance.now() - fwdHoldState.t0) / HOLD_BTN_DASH_MS) * 100);
        dom['ctrl-charge-fill'].style.width = `${pct.toFixed(0)}%`;
      } else {
        dom['ctrl-charge-fill'].style.width = '0%';
      }
    }

    // Particles & popups
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      const pop = state.popups[i];
      pop.y += 1.05 * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    if (state.phase === 'idle') {
      updateLanes(dt);
      return;
    }

    if (state.phase === 'clearing') {
      updateLanes(dt * 0.25);
      state.clearTimer -= dt;
      if (state.clearTimer <= 0) {
        finalizeStageClear();
      }
      return;
    }

    if (state.phase === 'dying') {
      updateLanes(dt * 0.35);
      state.deathTimer -= dt;
      if (state.deathTimer <= 0) {
        finalizeGameOver();
      }
      return;
    }

    if (state.phase === 'gameover') {
      updateLanes(dt * 0.45);
      return;
    }

    // Playing phase
    state.runTime += dt;

    if (state.slowTimer > 0) {
      state.slowTimer = Math.max(0, state.slowTimer - dt);
      if (state.slowTimer <= 0) {
        SFX.setBeatTempo(getActiveBpm(), false);
      }
    }

    if (!state.dashReady && state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.comboStreak = 0;
        state.comboTimer = 0;
      }
    }

    if (state.inputQueue.length > 0 && state.inputQueueTime > 0) {
      state.inputQueueTime -= dt;
      if (state.inputQueueTime <= 0) state.inputQueue.length = 0;
    }

    updateLanes(dt);

    // Player movement interpolation
    const p = state.player;
    if (p.dashShieldTimer > 0) {
      p.dashShieldTimer = Math.max(0, p.dashShieldTimer - dt);
    }
    // Check ▲ hold -> Golden Dash upgrade BEFORE landing logic so throttled CPUs never overshoot to +3
    if (fwdHoldState && fwdHoldState.hadDashReady && !fwdHoldState.upgraded && state.dashReady) {
      if ((performance.now() - fwdHoldState.t0) >= HOLD_BTN_DASH_MS) {
        tryUpgradeFwdHoldDash();
      }
    }
    if (p.moving) {
      p.moveT += dt / p.moveDur;
      if (p.moveKind === 'dash' && Math.random() < 0.7) {
        p.afterimages.push({ x: p.x, y: p.y, z: p.z, alpha: 0.55 });
      }
      if (p.moveT >= 1) {
        onTileLanded();
        if (state.inputQueue.length > 0 && !p.moving && state.phase === 'playing') {
          const nextItem = state.inputQueue.shift();
          const useOpts = nextItem.action === 'up' && fwdHoldState && state.dashReady
            ? { allowDashUpgrade: true }
            : nextItem.opts;
          executeAction(nextItem.action, useOpts);
        }
      } else {
        const u = p.moveT;
        const ease = 1 - Math.pow(1 - u, 2);
        if (p.moveKind === 'dashProbe') {
          p.x = p.fromCol;
          p.y = p.fromRow + Math.sin(u * Math.PI) * 0.18;
          p.z = Math.sin(u * Math.PI) * 0.52;
        } else {
          p.x = p.fromCol + (p.toCol - p.fromCol) * ease;
          p.y = p.fromRow + (p.toRow - p.fromRow) * ease;
          if (p.moveKind === 'dash') {
            p.z = Math.sin(u * Math.PI) * 1.15;
          } else if (p.moveKind === 'hop') {
            p.z = Math.sin(u * Math.PI) * 0.44;
          } else {
            p.z = Math.sin(u * Math.PI) * 0.12;
          }
        }
      }
    }

    // Fade dash afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i -= 1) {
      p.afterimages[i].alpha -= dt * 2.8;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }

    // Camera follow
    const desiredCam = p.y - 2.9;
    if (gameMode === 'stage') {
      const maxCam = Math.max(-2.0, state.stageConfig.length - Math.max(4, viewH / tileSize - 2.2));
      const clampedDesired = Math.min(maxCam, Math.max(-2.0, desiredCam));
      state.cameraRow += (clampedDesired - state.cameraRow) * Math.min(1, dt * 8.0);
    } else {
      if (desiredCam > state.cameraRow) {
        state.cameraRow += (desiredCam - state.cameraRow) * Math.min(1, dt * 7.5);
      }
      if (state.maxRow >= 3) {
        const baseScroll = state.maxRow < 20
          ? (0.13 + state.maxRow * 0.0025)
          : state.maxRow < 40
            ? (0.18 + (state.maxRow - 20) * 0.004)
            : state.maxRow < 70
              ? (0.26 + (state.maxRow - 40) * 0.0055)
              : Math.min(1.10, 0.43 + (state.maxRow - 70) * 0.016);
        const scrollScale = state.slowTimer > 0 ? 0.55 : 1.0;
        state.cameraRow += baseScroll * scrollScale * dt;
      }
      ensureLanesUpTo(Math.floor(state.cameraRow) + 22);
    }

    checkCollisions();
    updateHud();
  }

  // Rendering helpers
  function rowToScreenY(worldRow) {
    return viewH - (worldRow - state.cameraRow + 1) * tileSize;
  }

  function drawRoundedRect(c, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  function renderLane(lane, sy) {
    const zone = getZone(lane.row);
    const zoneAccents = ['#ffc020', '#f472b6', '#a78bfa', '#38bdf8'];
    const accent = zoneAccents[zone];

    if (lane.type === 'goal') {
      // Festive Night Market Goal Gate!
      const isExpr = lane.district === 1;
      ctx.fillStyle = isExpr ? '#1c183d' : '#261b18';
      ctx.fillRect(0, sy, viewW, tileSize + 1);

      // Checkered gold/dark finish strip
      const sq = Math.max(8, Math.floor(tileSize / 3));
      for (let x = 0; x < viewW; x += sq) {
        const even = Math.floor(x / sq) % 2 === 0;
        ctx.fillStyle = even ? 'rgba(255, 192, 32, 0.34)' : 'rgba(15, 23, 42, 0.45)';
        ctx.fillRect(x, sy + tileSize - sq, sq, sq);
        ctx.fillStyle = even ? 'rgba(15, 23, 42, 0.45)' : 'rgba(255, 192, 32, 0.34)';
        ctx.fillRect(x, sy + tileSize - sq * 2, sq, sq);
      }

      // Twin ornate gate pillars at edges
      const pillarColor = isExpr ? '#7c3aed' : '#be123c';
      [4, viewW - 22].forEach(function (px) {
        ctx.fillStyle = pillarColor;
        drawRoundedRect(ctx, px, sy + 2, 18, tileSize - 4, 5);
        ctx.fill();
        ctx.strokeStyle = '#ffc020';
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, px, sy + 2, 18, tileSize - 4, 5);
        ctx.stroke();
      });

      // Glowing arch lintel bar across top
      const pulse = 0.72 + 0.28 * Math.sin(state.time * 6);
      ctx.fillStyle = isExpr ? '#38bdf8' : '#ffc020';
      ctx.globalAlpha = pulse;
      ctx.fillRect(18, sy + 3, viewW - 36, 5);
      ctx.globalAlpha = 1;

      // Center GOAL banner pill
      const bw = 114;
      const bh = Math.min(24, tileSize * 0.58);
      const bx = (viewW - bw) / 2;
      const by = sy + (tileSize - bh) / 2;
      ctx.fillStyle = 'rgba(10, 14, 28, 0.9)';
      drawRoundedRect(ctx, bx, by, bw, bh, 12);
      ctx.fill();
      ctx.strokeStyle = '#ffc020';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, bx, by, bw, bh, 12);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = `900 ${Math.max(11, Math.round(tileSize * 0.28))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ GOAL ★', viewW / 2, by + bh / 2 + 0.5);
      return;
    }

    if (lane.type === 'sidewalk') {
      const walkColors = ['#1b2238', '#271b36', '#152536', '#26183d'];
      ctx.fillStyle = lane.isSignalStrip ? '#13263a' : (walkColors[zone] || '#1b2238');
      ctx.fillRect(0, sy, viewW, tileSize + 1);

      ctx.strokeStyle = 'rgba(255,255,255,0.055)';
      ctx.lineWidth = 1;
      for (let c = 0; c < COLS; c += 1) {
        ctx.strokeRect(c * tileSize + 0.5, sy + 0.5, tileSize - 1, tileSize - 1);
      }

      const curbAccents = [
        'rgba(255,192,32,0.18)',
        'rgba(244,114,182,0.28)',
        'rgba(167,139,250,0.28)',
        'rgba(56,189,248,0.34)'
      ];
      ctx.fillStyle = lane.isSignalStrip ? 'rgba(56,189,248,0.38)' : (curbAccents[zone] || curbAccents[0]);
      ctx.fillRect(0, sy, viewW, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, sy + tileSize - 2, viewW, 2);

      if (lane.row > 0) {
        const sway = Math.sin(state.time * 2.5 + lane.lanternPhase) * 2;
        const lColors = ['#ffc020', '#ff5b6e', '#38bdf8'];
        const lc = lColors[Math.abs(lane.row) % lColors.length];
        [6, viewW - 6].forEach(function (lx) {
          ctx.fillStyle = lc;
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.arc(lx, sy + tileSize * 0.5 + sway, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.95;
          ctx.beginPath();
          ctx.arc(lx, sy + tileSize * 0.5 + sway, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        });
      }

      // Signal Slow Switch pad
      if (lane.switchCol >= 0) {
        const sx = lane.switchCol * tileSize;
        const cx = sx + tileSize * 0.5;
        const cy = sy + tileSize * 0.5;
        const pulse = 0.5 + 0.5 * Math.sin(state.time * 5.2);

        ctx.fillStyle = lane.switchUsed ? 'rgba(148,163,184,0.15)' : 'rgba(56,189,248,0.22)';
        for (let k = 0; k < 3; k += 1) {
          ctx.fillRect(sx + 5 + k * (tileSize - 10) / 3, sy + 3, (tileSize - 18) / 3, tileSize - 6);
        }

        if (!lane.switchUsed) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 + pulse * 0.55})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, tileSize * (0.34 + pulse * 0.1), 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#0ea5e9';
          ctx.beginPath();
          ctx.arc(cx, cy, tileSize * 0.29, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.font = `900 ${Math.round(tileSize * 0.23)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('SLOW', cx, cy);
        } else {
          ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
          ctx.beginPath();
          ctx.arc(cx, cy, tileSize * 0.26, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4ade80';
          ctx.font = `900 ${Math.round(tileSize * 0.24)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('OK', cx, cy);
        }
      }

      // Coin on sidewalk
      renderCoin(lane, sy);

      // Street food stall obstacles
      if (lane.obstacles) {
        lane.obstacles.forEach(function (col) {
          const ox = col * tileSize + 4;
          const oy = sy + 4;
          const ow = tileSize - 8;
          const oh = tileSize - 8;
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          drawRoundedRect(ctx, ox + 2, oy + 4, ow, oh, 7);
          ctx.fill();
          ctx.fillStyle = (col + lane.row) % 2 === 0 ? '#be123c' : '#b45309';
          drawRoundedRect(ctx, ox, oy, ow, oh, 7);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 243, 199, 0.28)';
          ctx.fillRect(ox + ow * 0.22, oy + 2, ow * 0.16, oh - 4);
          ctx.fillRect(ox + ow * 0.62, oy + 2, ow * 0.16, oh - 4);
          ctx.strokeStyle = '#ffc020';
          ctx.lineWidth = 1.6;
          drawRoundedRect(ctx, ox + 1, oy + 1, ow - 2, oh - 2, 6);
          ctx.stroke();
        });
      }
      return;
    }

    if (lane.type === 'rail') {
      ctx.fillStyle = '#121524';
      ctx.fillRect(0, sy, viewW, tileSize + 1);

      ctx.fillStyle = '#272c44';
      for (let x = 4; x < viewW; x += 14) {
        ctx.fillRect(x, sy + 5, 6, tileSize - 10);
      }
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, sy + tileSize * 0.26, viewW, 3);
      ctx.fillRect(0, sy + tileSize * 0.74 - 3, viewW, 3);

      if (lane.railState === 'warn') {
        const blink = Math.floor(state.time * 12) % 2 === 0;
        ctx.fillStyle = blink ? 'rgba(255, 91, 110, 0.28)' : 'rgba(255, 192, 32, 0.12)';
        ctx.fillRect(0, sy, viewW, tileSize);

        [12, viewW - 12].forEach(function (bx) {
          ctx.fillStyle = blink ? '#ff3b5c' : '#ffc020';
          ctx.beginPath();
          ctx.arc(bx, sy + tileSize * 0.5, 7, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      renderCoin(lane, sy);

      if (lane.railState === 'pass') {
        const tx = lane.trainX * tileSize;
        const tw = lane.trainLen * tileSize;
        const ty = sy + 4;
        const th = tileSize - 8;

        const noseX = lane.dir > 0 ? tx + tw : tx;
        const grad = ctx.createLinearGradient(noseX, 0, noseX + lane.dir * tileSize * 2.8, 0);
        grad.addColorStop(0, 'rgba(255, 238, 160, 0.65)');
        grad.addColorStop(1, 'rgba(255, 238, 160, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(lane.dir > 0 ? noseX : noseX - tileSize * 2.8, ty - 2, tileSize * 2.8, th + 4);

        ctx.fillStyle = '#e2e8f0';
        drawRoundedRect(ctx, tx, ty, tw, th, 9);
        ctx.fill();

        ctx.fillStyle = '#ff3b5c';
        ctx.fillRect(tx + 6, ty + th * 0.44, tw - 12, 4);

        ctx.fillStyle = '#38bdf8';
        for (let wx = tx + 14; wx < tx + tw - 18; wx += 22) {
          drawRoundedRect(ctx, wx, ty + 5, 13, 7, 2);
          ctx.fill();
          drawRoundedRect(ctx, wx, ty + th - 12, 13, 7, 2);
          ctx.fill();
        }
      }
      return;
    }

    // Road lane
    const roadEven = ['#111629', '#1c142c', '#0e1f2d', '#1d112b'];
    const roadOdd  = ['#141a30', '#211734', '#112536', '#251538'];
    ctx.fillStyle = lane.row % 2 === 0 ? (roadEven[zone] || roadEven[0]) : (roadOdd[zone] || roadOdd[0]);
    ctx.fillRect(0, sy, viewW, tileSize + 1);

    const stripeColors = [
      'rgba(255, 255, 255, 0.11)',
      'rgba(244, 114, 182, 0.22)',
      'rgba(56, 189, 248, 0.22)',
      'rgba(255, 192, 32, 0.26)'
    ];
    ctx.strokeStyle = stripeColors[zone] || stripeColors[0];
    ctx.setLineDash([12, 12]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, sy + tileSize - 1);
    ctx.lineTo(viewW, sy + tileSize - 1);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rain puddles
    if (lane.puddles && lane.puddles.length) {
      for (let i = 0; i < lane.puddles.length; i += 1) {
        const pc = lane.puddles[i];
        const px = pc * tileSize + tileSize * 0.5;
        const py = sy + tileSize * 0.5;
        const rip = (state.time * 1.4 + pc) % 1;

        ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
        ctx.beginPath();
        ctx.ellipse(px, py, tileSize * 0.41, tileSize * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(186, 230, 253, ${0.75 * (1 - rip)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(px, py, tileSize * (0.16 + rip * 0.24), tileSize * (0.1 + rip * 0.17), 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#e0f2fe';
        ctx.font = `900 ${Math.round(tileSize * 0.26)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('▲', px, py);
      }
    }

    renderCoin(lane, sy);

    // Vehicles
    for (let i = 0; i < lane.vehicles.length; i += 1) {
      const v = lane.vehicles[i];
      const vx = v.x * tileSize;
      const vw = v.len * tileSize;
      const vh = v.kind === 'cart' ? tileSize * 0.72 : tileSize * 0.54;
      const vy = sy + (tileSize - vh) * 0.5;

      const frontX = lane.dir > 0 ? vx + vw : vx;
      const beamLen = tileSize * (v.kind === 'cart' ? 1.25 : 1.05);
      const grad = ctx.createLinearGradient(frontX, 0, frontX + lane.dir * beamLen, 0);
      grad.addColorStop(0, 'rgba(255, 245, 190, 0.38)');
      grad.addColorStop(1, 'rgba(255, 245, 190, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(frontX, vy + vh * 0.2);
      ctx.lineTo(frontX + lane.dir * beamLen, vy - 5);
      ctx.lineTo(frontX + lane.dir * beamLen, vy + vh + 5);
      ctx.lineTo(frontX, vy + vh * 0.8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      drawRoundedRect(ctx, vx + 2, vy + 4, vw, vh, 8);
      ctx.fill();

      if (v.kind === 'cart') {
        if (v.style === 'van') {
          ctx.fillStyle = v.color;
          drawRoundedRect(ctx, vx, vy, vw, vh, 9);
          ctx.fill();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          drawRoundedRect(ctx, vx + 8, vy + 4, vw - 16, vh - 8, 5);
          ctx.fill();
          ctx.fillStyle = accent;
          drawRoundedRect(ctx, vx + vw * 0.4, vy + vh * 0.34, vw * 0.2, vh * 0.32, 3);
          ctx.fill();
          const glassX = lane.dir > 0 ? vx + vw - 13 : vx + 4;
          ctx.fillStyle = '#38bdf8';
          drawRoundedRect(ctx, glassX, vy + 5, 8, vh - 10, 3);
          ctx.fill();
        } else {
          ctx.fillStyle = v.color;
          drawRoundedRect(ctx, vx, vy, vw, vh, 8);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          drawRoundedRect(ctx, vx + 5, vy + 4, vw - 10, vh * 0.4, 4);
          ctx.fill();
          const glassX = lane.dir > 0 ? vx + vw - 14 : vx + 5;
          ctx.fillStyle = '#0f172a';
          drawRoundedRect(ctx, glassX, vy + 5, 9, vh - 10, 3);
          ctx.fill();
          ctx.fillStyle = accent;
          ctx.fillRect(vx + 8, vy + vh - 5, vw - 16, 2.5);
        }
      } else {
        ctx.fillStyle = v.color;
        drawRoundedRect(ctx, vx + 2, vy + 2, vw - 4, vh - 4, 9);
        ctx.fill();
        const boxX = lane.dir > 0 ? vx + 4 : vx + vw - 17;
        ctx.fillStyle = '#f8fafc';
        drawRoundedRect(ctx, boxX, vy + 4, 13, vh - 8, 3);
        ctx.fill();
        const helmX = lane.dir > 0 ? vx + vw * 0.58 : vx + vw * 0.42;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(helmX, vy + vh * 0.5, vh * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }

      const tailX = lane.dir > 0 ? vx + 2 : vx + vw - 5;
      ctx.fillStyle = '#ff3b5c';
      ctx.fillRect(tailX, vy + 4, 3, vh - 8);
    }
  }

  // Spinning Gold Coin collectible
  function renderCoin(lane, sy) {
    if (lane.charmCol < 0 || lane.charmTaken) return;
    const cx = lane.charmCol * tileSize + tileSize * 0.5;
    const cy = sy + tileSize * 0.5 + Math.sin(state.time * 4.5 + lane.row) * 2.5;
    const spin = 0.65 + 0.35 * Math.abs(Math.cos(state.time * 4 + lane.row));
    const r = tileSize * 0.21;

    ctx.fillStyle = 'rgba(255, 192, 32, 0.24)';
    ctx.beginPath();
    ctx.arc(cx, cy, tileSize * 0.31, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1.5, r * spin, r, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffc020';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * spin, r, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.65 * spin, r * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  function renderPlayer() {
    const p = state.player;
    const cx = (p.x + 0.5) * tileSize;
    const groundY = rowToScreenY(p.y) + tileSize * 0.52;
    const jumpOffset = p.z * tileSize * 0.72;

    // Idle pulsing golden arrow right in front of Nango
    if (state.phase === 'idle') {
      const targetY = rowToScreenY(1) + tileSize * 0.5 + Math.sin(state.time * 6) * 4;
      ctx.fillStyle = 'rgba(255, 192, 32, 0.25)';
      ctx.beginPath();
      ctx.arc(cx, targetY, tileSize * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffc020';
      ctx.font = `900 ${Math.round(tileSize * 0.42)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▲', cx, targetY);
    }

    // Golden Dash afterimages
    for (let i = 0; i < p.afterimages.length; i += 1) {
      const a = p.afterimages[i];
      const ax = (a.x + 0.5) * tileSize;
      const ay = rowToScreenY(a.y) + tileSize * 0.52 - a.z * tileSize * 0.72;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a.alpha * 0.55);
      ctx.fillStyle = '#ffc020';
      ctx.beginPath();
      ctx.arc(ax, ay, tileSize * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (p.dashShieldTimer > 0 && state.phase === 'playing') {
      const sAlpha = Math.min(1, p.dashShieldTimer / 0.34);
      ctx.fillStyle = `rgba(255, 192, 32, ${(0.24 * sAlpha).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx, groundY - jumpOffset, tileSize * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 243, 176, ${(0.85 * sAlpha).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, groundY - jumpOffset, tileSize * 0.56, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (state.dashReady && state.phase === 'playing') {
      const auraPulse = 0.55 + 0.45 * Math.sin(state.time * 7);
      ctx.strokeStyle = `rgba(255, 192, 32, ${0.45 + auraPulse * 0.45})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, groundY, tileSize * (0.44 + auraPulse * 0.06), 0, Math.PI * 2);
      ctx.stroke();

      if (canvasPointer.holdProgress > 0.05) {
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, groundY, tileSize * 0.52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * canvasPointer.holdProgress);
        ctx.stroke();
      }
    }

    const shadowScale = Math.max(0.45, 1 - p.z * 0.4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + tileSize * 0.24, tileSize * 0.33 * shadowScale, tileSize * 0.14 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    let sprite = IMAGES[p.facing] || IMAGES.back;
    if (state.phase === 'dying' || (state.phase === 'gameover' && lastRunResult && lastRunResult.outcome !== 'stage_clear')) {
      sprite = IMAGES.surprised;
    } else if (state.phase === 'clearing' || (p.moving && p.moveKind === 'dash')) {
      sprite = IMAGES.excited;
    }

    const drawH = tileSize * 1.06;
    const idleBob = state.phase === 'idle' ? Math.sin(state.time * 4.2) * 2.2 : 0;
    const squashX = p.moving ? (p.moveT < 0.25 ? 0.9 : 1.06) : 1;
    const squashY = p.moving ? (p.moveT < 0.25 ? 1.12 : 0.95) : 1;

    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      const aspect = sprite.naturalWidth / sprite.naturalHeight;
      const drawW = drawH * aspect;
      ctx.save();
      ctx.translate(cx, groundY - jumpOffset + idleBob);
      if (state.phase === 'dying') {
        ctx.rotate(Math.sin(state.time * 35) * 0.28);
      }
      ctx.scale(squashX, squashY);
      ctx.drawImage(sprite, -drawW / 2, -drawH * 0.62, drawW, drawH);
      ctx.restore();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, groundY - jumpOffset, tileSize * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render() {
    ctx.save();
    ctx.clearRect(0, 0, viewW, viewH);

    if (state.shakeTime > 0) {
      const dx = (Math.random() - 0.5) * state.shakeMag * 2;
      const dy = (Math.random() - 0.5) * state.shakeMag * 2;
      ctx.translate(dx, dy);
    }

    ctx.fillStyle = '#0c1020';
    ctx.fillRect(0, 0, viewW, viewH);

    const minRow = Math.floor(state.cameraRow) - 2;
    const maxRow = Math.ceil(state.cameraRow + viewH / tileSize) + 2;
    for (let r = minRow; r <= maxRow; r += 1) {
      const lane = state.lanes.get(r);
      if (!lane) continue;
      renderLane(lane, rowToScreenY(r));
    }

    renderPlayer();

    for (let i = 0; i < state.particles.length; i += 1) {
      const pt = state.particles[i];
      const sx = pt.x * tileSize;
      const sy = rowToScreenY(pt.y) + tileSize * 0.5;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(sx, sy, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < state.popups.length; i += 1) {
      const pop = state.popups[i];
      const sx = Math.max(54, Math.min(viewW - 54, pop.x * tileSize));
      const sy = rowToScreenY(pop.y) + tileSize * 0.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pop.life / pop.maxLife * 1.4));
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(8, 11, 22, 0.9)';
      ctx.lineWidth = 4;
      ctx.strokeText(pop.text, sx, sy);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, sx, sy);
      ctx.restore();
    }

    if (state.zoneBannerTimer > 0 && state.zoneBannerText) {
      const fade = Math.min(1, state.zoneBannerTimer * 1.8, (2.4 - state.zoneBannerTimer) * 4.5 + 0.1);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fade));
      const bw = Math.min(viewW - 28, 290);
      const bh = 32;
      const bx = (viewW - bw) / 2;
      const by = 14;
      ctx.fillStyle = 'rgba(10, 14, 28, 0.88)';
      drawRoundedRect(ctx, bx, by, bw, bh, 16);
      ctx.fill();
      ctx.strokeStyle = state.zoneBannerColor;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, bx, by, bw, bh, 16);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.zoneBannerText, viewW / 2, by + bh / 2);
      ctx.restore();
    }

    if (state.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, viewW - 6, viewH - 6);
    }

    if (gameMode !== 'stage' && state.phase === 'playing' && state.maxRow >= 2) {
      const margin = state.player.y - state.cameraRow;
      if (margin < 1.55) {
        const intensity = Math.max(0, Math.min(1, (1.55 - margin) / 1.55));
        const grad = ctx.createLinearGradient(0, viewH - 72, 0, viewH);
        grad.addColorStop(0, 'rgba(255, 59, 92, 0)');
        grad.addColorStop(1, `rgba(255, 59, 92, ${(0.25 + intensity * 0.45).toFixed(2)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, viewH - 72, viewW, 72);

        if (margin < 1.05 && Math.floor(state.time * 8) % 2 === 0) {
          ctx.fillStyle = '#fecdd3';
          ctx.font = '900 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(t('calloutHurry'), viewW / 2, viewH - 16);
        }
      }
    }

    ctx.restore();
  }

  // 1080x1350 Shareable Result Card PNG Generator
  function renderResultCardCanvas(res) {
    const c = dom['card-canvas'];
    const g = c.getContext('2d');
    const W = 1080;
    const H = 1350;

    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1024');
    bg.addColorStop(0.5, '#131b36');
    bg.addColorStop(1, '#080b16');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    const glow1 = g.createRadialGradient(220, 260, 10, 220, 260, 360);
    glow1.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
    glow1.addColorStop(1, 'rgba(56, 189, 248, 0)');
    g.fillStyle = glow1;
    g.fillRect(0, 0, W, H);

    const glow2 = g.createRadialGradient(840, 360, 10, 840, 360, 380);
    glow2.addColorStop(0, 'rgba(255, 192, 32, 0.26)');
    glow2.addColorStop(1, 'rgba(255, 192, 32, 0)');
    g.fillStyle = glow2;
    g.fillRect(0, 0, W, H);

    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = 2;
    for (let y = 140; y < H - 180; y += 90) {
      g.beginPath();
      g.moveTo(72, y);
      g.lineTo(W - 72, y);
      g.stroke();
    }

    g.strokeStyle = 'rgba(255, 192, 32, 0.35)';
    g.lineWidth = 4;
    drawRoundedRect(g, 46, 46, W - 92, H - 92, 42);
    g.stroke();

    let badgeText;
    if (res.mode === 'stage') {
      badgeText = t('cardModeStage', { id: res.stageId || 1, stars: formatStarsStr(res.stars || 0) });
    } else if (res.mode === 'daily') {
      badgeText = `${t('cardModeDaily')} · ${res.date}`;
    } else {
      badgeText = t('cardModeEndless');
    }
    g.fillStyle = 'rgba(56, 189, 248, 0.18)';
    drawRoundedRect(g, 260, 92, 560, 62, 31);
    g.fill();
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 2.5;
    drawRoundedRect(g, 260, 92, 560, 62, 31);
    g.stroke();

    g.fillStyle = '#bae6fd';
    g.font = '900 26px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(badgeText, W / 2, 123);

    g.fillStyle = '#ffffff';
    g.font = '900 54px system-ui, sans-serif';
    g.fillText(t('gameTitle'), W / 2, 212);

    const halo = g.createRadialGradient(W / 2, 425, 20, W / 2, 425, 185);
    halo.addColorStop(0, 'rgba(255, 192, 32, 0.36)');
    halo.addColorStop(1, 'rgba(255, 192, 32, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(W / 2, 425, 185, 0, Math.PI * 2);
    g.fill();

    const heroImg = IMAGES.hero34;
    if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
      const h = 290;
      const w = h * (heroImg.naturalWidth / heroImg.naturalHeight);
      g.drawImage(heroImg, (W - w) / 2, 275, w, h);
    }

    g.fillStyle = '#ffc020';
    g.font = '900 46px system-ui, sans-serif';
    const subHeadline = res.outcome === 'stage_clear'
      ? `${t('stageClearKicker', { id: res.stageId })} ${formatStarsStr(res.stars)}`
      : getRankTitle(res.rows);
    g.fillText(subHeadline, W / 2, 625);

    const cards = res.mode === 'stage'
      ? [
          { label: t('resProgress'), val: `${res.rows}/${res.stageLen || res.rows}`, color: '#ffc020' },
          { label: t('resTime'), val: `${(res.timeSec || 0).toFixed(1)}s`, color: '#ffffff' },
          { label: t('resCoins'), val: `+${res.coinsGot || 0}`, color: '#fde047' },
          { label: t('resScore'), val: `${res.score}`, color: '#38bdf8' }
        ]
      : [
          { label: t('resRows'), val: `${res.rows} ${t('cardDistUnit')}`, color: '#ffc020' },
          { label: t('resScore'), val: `${res.score} ${t('cardPtsUnit')}`, color: '#ffffff' },
          { label: t('resCoins'), val: `+${res.coinsGot || 0}`, color: '#fde047' },
          { label: t('resDashes'), val: String(res.dashes || 0), color: '#38bdf8' }
        ];

    const boxW = 430;
    const boxH = 165;
    const gap = 36;
    const startX = (W - (boxW * 2 + gap)) / 2;
    const startY = 690;

    cards.forEach(function (item, idx) {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = startX + col * (boxW + gap);
      const by = startY + row * (boxH + gap);

      g.fillStyle = 'rgba(255, 255, 255, 0.06)';
      drawRoundedRect(g, bx, by, boxW, boxH, 26);
      g.fill();
      g.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      g.lineWidth = 2;
      drawRoundedRect(g, bx, by, boxW, boxH, 26);
      g.stroke();

      g.fillStyle = '#94a3b8';
      g.font = '700 28px system-ui, sans-serif';
      g.fillText(item.label, bx + boxW / 2, by + 52);

      g.fillStyle = item.color;
      g.font = '900 54px system-ui, sans-serif';
      g.fillText(item.val, bx + boxW / 2, by + 116);
    });

    if (activeChallenge && res.mode !== 'stage') {
      g.fillStyle = 'rgba(56, 189, 248, 0.15)';
      drawRoundedRect(g, 92, 1088, W - 184, 78, 22);
      g.fill();
      g.fillStyle = '#e0f2fe';
      g.font = '800 26px system-ui, sans-serif';
      g.fillText(t('vsNums', {
        myRows: res.rows,
        myScore: res.score,
        fRows: activeChallenge.rows,
        fScore: activeChallenge.score
      }), W / 2, 1127);
    }

    const logo = IMAGES.logoWh;
    const sigY = 1202;
    if (logo && logo.complete && logo.naturalWidth > 0) {
      const lSize = 60;
      g.drawImage(logo, W / 2 - 172, sigY - lSize / 2, lSize, lSize);
    }
    g.fillStyle = '#e2e8f0';
    g.font = '800 30px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText('by NANGMAN', W / 2 - 96, sigY + 2);

    g.textAlign = 'center';
    g.fillStyle = '#94a3b8';
    g.font = '600 22px system-ui, sans-serif';
    g.fillText(t('cardFooter'), W / 2, 1262);

    return c;
  }

  function buildChallengeUrl(res) {
    const modeFlag = res.mode === 'endless' ? 'e' : 'd';
    const hash = `#c=${modeFlag}-${res.rows}-${res.score}-${res.dashes || 0}-${res.date || getTodayKey()}`;
    const base = `${global.location.origin}${global.location.pathname}`;
    return `${base}${hash}`;
  }

  function showToast(msg) {
    dom['result-toast'].textContent = msg;
  }

  function handleSaveCard() {
    if (!lastRunResult) return;
    const c = renderResultCardCanvas(lastRunResult);
    try {
      const url = c.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = lastRunResult.mode === 'stage'
        ? `nango-stage-${lastRunResult.stageId}.png`
        : `nango-night-crossing-${lastRunResult.rows}rows.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      track('card_save', { mode: lastRunResult.mode });
      showToast(t('savedToast'));
    } catch (_) {
      showToast(t('savedToast'));
    }
  }

  async function handleShareCard() {
    if (!lastRunResult) return;
    const link = buildChallengeUrl(lastRunResult);
    const shareText = lastRunResult.mode === 'stage'
      ? `${t('gameTitle')}: Stage ${lastRunResult.stageId} ${formatStarsStr(lastRunResult.stars || 0)} (${lastRunResult.score} ${t('cardPtsUnit')})`
      : `${t('gameTitle')}: ${lastRunResult.rows} ${t('cardDistUnit')} · ${lastRunResult.score} ${t('cardPtsUnit')} (${getRankTitle(lastRunResult.rows)})`;

    try {
      if (global.navigator && typeof global.navigator.share === 'function') {
        const c = renderResultCardCanvas(lastRunResult);
        let shared = false;
        if (typeof c.toBlob === 'function' && global.File && global.navigator.canShare) {
          const blob = await new Promise(function (resolve) { c.toBlob(resolve, 'image/png'); });
          if (blob) {
            const file = new File([blob], 'nango-night-crossing.png', { type: 'image/png' });
            if (global.navigator.canShare({ files: [file] })) {
              await global.navigator.share({ title: t('gameTitle'), text: shareText, url: link, files: [file] });
              shared = true;
            }
          }
        }
        if (!shared) {
          await global.navigator.share({ title: t('gameTitle'), text: shareText, url: link });
        }
        track('card_share', { method: shared ? 'files' : 'url', mode: lastRunResult.mode });
        showToast(t('sharedToast'));
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }

    await copyText(link, t('shareFallbackToast'));
    track('card_share', { method: 'copy_fallback', mode: lastRunResult.mode });
  }

  async function handleChallengeCopy() {
    if (!lastRunResult) return;
    const link = buildChallengeUrl(lastRunResult);
    await copyText(link, t('copiedToast'));
    track('challenge_click', { method: 'copy', mode: lastRunResult.mode });
  }

  async function copyText(text, successMsg) {
    try {
      if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
        await global.navigator.clipboard.writeText(text);
        showToast(successMsg);
        return;
      }
    } catch (_) {
      // fallback
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch (_) {
      // ignore
    }
    showToast(successMsg);
  }

  // Responsive canvas sizing
  function resizeCanvas() {
    const rect = dom['canvas-wrap'].getBoundingClientRect();
    viewW = Math.max(220, Math.floor(rect.width));
    viewH = Math.max(220, Math.floor(rect.height));
    dpr = Math.min(2, global.devicePixelRatio || 1);
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tileSize = viewW / COLS;
  }

  // Pointer & Multi-Touch Controls
  function clearCanvasHoldTimer() {
    if (canvasPointer.holdTimer) {
      clearTimeout(canvasPointer.holdTimer);
      canvasPointer.holdTimer = null;
    }
    canvasPointer.holdProgress = 0;
  }

  function clearFwdHold() {
    fwdHoldState = null;
    if (state.player.dashUpgradePending) {
      state.player.dashUpgradePending = false;
    }
  }

  function releaseCtrlPointer(pointerId) {
    const info = activeCtrlPointers.get(pointerId);
    if (!info) return;
    activeCtrlPointers.delete(pointerId);
    if (info.btn) info.btn.classList.remove('is-pressed');
    if (fwdHoldState && fwdHoldState.pointerId === pointerId) {
      if (fwdHoldState.hadDashReady && !fwdHoldState.upgraded && state.dashReady && state.phase === 'playing') {
        if ((performance.now() - fwdHoldState.t0) >= HOLD_BTN_DASH_MS) {
          tryUpgradeFwdHoldDash();
        }
      }
      clearFwdHold();
    }
  }

  function handlePrimaryResultAction() {
    clearAutoAdvanceTimer();
    if (!lastRunResult) {
      resetRun();
      return;
    }
    if (lastRunResult.outcome === 'stage_clear') {
      if (lastRunResult.stageId < STAGES.length) {
        currentStageId = lastRunResult.stageId + 1;
        resetRun({ autoStart: true });
      } else {
        switchMode('endless');
      }
    } else if (lastRunResult.outcome === 'stage_fail') {
      resetRun({ autoStart: true });
    } else {
      resetRun();
    }
  }

  function switchMode(newMode) {
    clearAutoAdvanceTimer();
    if (gameMode === newMode) return;
    gameMode = newMode;
    persisted.preferredMode = newMode;
    savePersisted(persisted);
    if (newMode === 'daily') {
      seedDate = activeChallenge && activeChallenge.mode === 'daily' ? activeChallenge.date : getTodayKey();
    }
    resetRun();
  }

  function bindInputs() {
    // Prevent context menu / text selection on canvas and two-thumb control deck
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    dom['control-deck'].addEventListener('contextmenu', function (e) { e.preventDefault(); });
    dom['control-deck'].addEventListener('selectstart', function (e) { e.preventDefault(); });

    // Two-Thumb Multi-Touch Controls (pointerdown instant move!)
    const ctrlBtns = [
      { el: dom['btn-ctrl-left'], action: 'left' },
      { el: dom['btn-ctrl-right'], action: 'right' },
      { el: dom['btn-ctrl-up'], action: 'up' }
    ];

    ctrlBtns.forEach(function (item) {
      const btn = item.el;
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      btn.addEventListener('pointerdown', function (e) {
        if (state.phase === 'gameover') {
          if (item.action === 'up') {
            e.preventDefault();
            SFX.unlock();
            if (e.isTrusted && (performance.now() - state.gameOverAt) < 260) return;
            handlePrimaryResultAction();
          }
          return;
        }
        if (state.phase === 'dying' || state.phase === 'clearing') return;
        e.preventDefault();
        SFX.unlock();

        activeCtrlPointers.set(e.pointerId, { btn: btn, action: item.action });
        btn.classList.add('is-pressed');

        if (item.action === 'up') {
          const hadDashReady = state.dashReady;
          clearFwdHold();
          fwdHoldState = {
            pointerId: e.pointerId,
            t0: performance.now(),
            hadDashReady: hadDashReady,
            startCol: state.player.moving ? state.player.toCol : state.player.col,
            startRow: state.player.moving ? state.player.toRow : state.player.row,
            upgraded: false
          };

          // Immediate first step on pointerdown (<= 1-2 frames)!
          // Hold upgrade (>= 140ms) is checked synchronously inside update() BEFORE landing logic.
          queueOrDoAction('up', { allowDashUpgrade: hadDashReady });
        } else {
          // Left / Right move immediately on pointerdown, never blocking other pointers!
          queueOrDoAction(item.action);
        }
      });

      btn.addEventListener('pointerup', function (e) {
        releaseCtrlPointer(e.pointerId);
      });
      btn.addEventListener('pointercancel', function (e) {
        releaseCtrlPointer(e.pointerId);
      });
      btn.addEventListener('pointerleave', function (e) {
        // Release pressed state if finger slides off button
        if (activeCtrlPointers.has(e.pointerId)) {
          releaseCtrlPointer(e.pointerId);
        }
      });
    });

    global.addEventListener('pointerup', function (e) {
      releaseCtrlPointer(e.pointerId);
    });
    global.addEventListener('pointercancel', function (e) {
      releaseCtrlPointer(e.pointerId);
    });

    // Existing Canvas Tap / Swipe / 0.2s Hold preserved 100%
    canvas.addEventListener('pointerdown', function (e) {
      if (state.phase === 'gameover' || state.phase === 'dying' || state.phase === 'clearing') return;
      e.preventDefault();
      SFX.unlock();
      canvasPointer.active = true;
      canvasPointer.id = e.pointerId;
      canvasPointer.x0 = e.clientX;
      canvasPointer.y0 = e.clientY;
      canvasPointer.t0 = performance.now();
      canvasPointer.swipeFired = false;
      canvasPointer.holdFired = false;
      clearCanvasHoldTimer();

      canvasPointer.holdTimer = setTimeout(function () {
        if (!canvasPointer.active || canvasPointer.swipeFired) return;
        if (state.dashReady) {
          canvasPointer.holdFired = true;
          queueOrDoAction('dash');
        }
      }, HOLD_CANVAS_DASH_MS);
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!canvasPointer.active || canvasPointer.id !== e.pointerId || canvasPointer.swipeFired || canvasPointer.holdFired) return;
      const dx = e.clientX - canvasPointer.x0;
      const dy = e.clientY - canvasPointer.y0;
      if (Math.hypot(dx, dy) >= SWIPE_THRESHOLD) {
        clearCanvasHoldTimer();
        canvasPointer.swipeFired = true;
        if (Math.abs(dx) > Math.abs(dy)) {
          queueOrDoAction(dx > 0 ? 'right' : 'left');
        } else {
          queueOrDoAction(dy > 0 ? 'down' : 'up');
        }
      }
    });

    function finishCanvasPointer(e) {
      if (!canvasPointer.active || (e && canvasPointer.id !== e.pointerId)) return;
      clearCanvasHoldTimer();
      const shouldHop = !canvasPointer.swipeFired && !canvasPointer.holdFired;
      canvasPointer.active = false;
      canvasPointer.id = null;
      if (shouldHop && state.phase !== 'gameover' && state.phase !== 'dying' && state.phase !== 'clearing') {
        queueOrDoAction('up');
      }
    }

    canvas.addEventListener('pointerup', finishCanvasPointer);
    canvas.addEventListener('pointercancel', function () {
      clearCanvasHoldTimer();
      canvasPointer.active = false;
      canvasPointer.id = null;
    });

    // Keyboard controls preserved
    global.addEventListener('keydown', function (e) {
      const interactive = e.target && e.target.closest
        ? e.target.closest('button, a, summary, select, input, textarea')
        : null;
      const k = e.key;
      if (state.phase === 'gameover') {
        if (interactive) {
          if (k === 'r' || k === 'R') {
            e.preventDefault();
            resetRun({ autoStart: gameMode === 'stage' });
          }
          return;
        }
        if (k === 'Enter' || k === ' ') {
          e.preventDefault();
          if (e.isTrusted && (performance.now() - state.gameOverAt) < 260) return;
          handlePrimaryResultAction();
        } else if (k === 'r' || k === 'R') {
          e.preventDefault();
          resetRun({ autoStart: gameMode === 'stage' });
        }
        return;
      }
      if (interactive) return;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') {
        e.preventDefault();
        queueOrDoAction('up');
      } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
        e.preventDefault();
        queueOrDoAction('down');
      } else if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
        e.preventDefault();
        queueOrDoAction('left');
      } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
        e.preventDefault();
        queueOrDoAction('right');
      } else if (k === ' ' || k === 'Shift') {
        e.preventDefault();
        queueOrDoAction('dash');
      }
    });

    // Mode buttons
    dom['btn-mode-stage'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      switchMode('stage');
    });
    dom['btn-mode-daily'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      switchMode('daily');
    });
    dom['btn-mode-endless'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      switchMode('endless');
    });

    // Settings popover (single setting: Left-Handed swap)
    dom['btn-settings'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      const willOpen = dom['settings-popover'].hidden;
      dom['settings-popover'].hidden = !willOpen;
      dom['btn-settings'].setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      resizeCanvas();
    });
    dom['btn-settings-close'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      dom['settings-popover'].hidden = true;
      dom['btn-settings'].setAttribute('aria-expanded', 'false');
      resizeCanvas();
    });
    dom['btn-left-handed'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      persisted.leftHanded = !persisted.leftHanded;
      savePersisted(persisted);
      applyLeftHandedUI();
      resizeCanvas();
    });

    // Open Stage Map button in footer
    dom['btn-open-map'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      clearAutoAdvanceTimer();
      if (gameMode !== 'stage') {
        switchMode('stage');
      } else {
        resetRun({ autoStart: false });
      }
    });

    // Clickable "Press ▲ to start" cue button on Stage Map
    if (dom['ui-stage-ready-cue']) {
      dom['ui-stage-ready-cue'].addEventListener('click', function (e) {
        if (e && e.detail > 0) e.currentTarget.blur();
        if (gameMode === 'stage' && state.phase === 'idle') {
          SFX.unlock();
          beginPlayingPhase();
        }
      });
    }

    // Try Endless from Stage 5 recommendation
    dom['btn-try-endless'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      clearAutoAdvanceTimer();
      switchMode('endless');
    });

    global.addEventListener('hashchange', function () {
      activeChallenge = parseChallengeHash();
      if (activeChallenge) {
        gameMode = activeChallenge.mode === 'endless' ? 'endless' : 'daily';
        if (activeChallenge.mode === 'daily') seedDate = activeChallenge.date;
        updateChallengeBanner();
        resetRun();
      } else {
        seedDate = getTodayKey();
        updateChallengeBanner();
        if (state.phase === 'gameover' && lastRunResult) {
          populateResultOverlay(lastRunResult);
          updateModeUI();
        } else {
          resetRun();
        }
      }
    });

    dom['btn-sound'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      const next = !SFX.isEnabled();
      SFX.setEnabled(next);
      persisted.soundEnabled = next;
      savePersisted(persisted);
      updateSoundButton();
      if (next) SFX.hop(1);
    });

    dom['lang-select'].addEventListener('change', function () {
      const prevLang = lang;
      const chosen = I18N.normalizeLang(dom['lang-select'].value) || 'en';
      lang = chosen;
      I18N.saveLang(lang);
      applyLanguage();
      if (chosen !== prevLang) track('lang_change', { from: prevLang, to: chosen });
    });

    dom['btn-clear-challenge'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      activeChallenge = null;
      seedDate = getTodayKey();
      try {
        global.history.replaceState(null, '', global.location.pathname + global.location.search);
      } catch (_) {
        // ignore
      }
      updateChallengeBanner();
      if (state.phase === 'gameover' && lastRunResult) {
        populateResultOverlay(lastRunResult);
        updateModeUI();
      } else {
        resetRun();
      }
    });

    dom['btn-play-again'].addEventListener('click', function (e) {
      if (e && e.isTrusted && (performance.now() - state.gameOverAt) < 260) return;
      handlePrimaryResultAction();
    });

    dom['btn-secondary-1'].addEventListener('click', function () {
      clearAutoAdvanceTimer();
      if (!lastRunResult) return;
      if (lastRunResult.outcome === 'stage_clear') {
        resetRun({ autoStart: true });
      } else if (lastRunResult.outcome === 'stage_fail') {
        resetRun({ autoStart: false });
      } else {
        handleShareCard();
      }
    });

    dom['btn-save-card'].addEventListener('click', function () {
      clearAutoAdvanceTimer();
      handleSaveCard();
    });

    dom['btn-secondary-3'].addEventListener('click', function () {
      clearAutoAdvanceTimer();
      if (!lastRunResult) return;
      if (lastRunResult.outcome === 'stage_clear') {
        currentStageId = Math.min(STAGES.length, lastRunResult.stageId + 1);
        resetRun({ autoStart: false });
      } else if (lastRunResult.outcome === 'stage_fail') {
        handleShareCard();
      } else {
        handleChallengeCopy();
      }
    });

    // Clear Local Records (includes coins, stars, unlocked stages, closes result overlay, returns to Stage 1)
    dom['btn-reset-stats'].addEventListener('click', function () {
      clearAutoAdvanceTimer();
      persisted = createDefaultPersisted({
        soundEnabled: SFX.isEnabled(),
        leftHanded: persisted.leftHanded,
        preferredMode: gameMode
      });
      savePersisted(persisted);
      try {
        if (global.localStorage) global.localStorage.removeItem(STORAGE_KEY_V1);
      } catch (_) {
        // ignore
      }
      currentStageId = 1;
      lastRunResult = null;
      resetRun({ autoStart: false });
      dom['ui-lifetime-summary'].textContent = `${t('lifetimeSummary', { runs: 0, stars: 0, coins: 0, bestRows: 0 })} — ${t('resetDone')}`;
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        SFX.stopBeat();
      } else if (state.phase === 'playing' && SFX.isEnabled()) {
        SFX.startBeat(getActiveBpm());
      }
    });

    global.addEventListener('resize', resizeCanvas);
  }

  // Main Animation Loop
  let lastFrame = 0;
  function loop(ts) {
    if (!lastFrame) lastFrame = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrame) / 1000));
    lastFrame = ts;
    update(dt);
    render();
    global.requestAnimationFrame(loop);
  }

  function init() {
    cacheDom();
    preloadImages();
    SFX.setEnabled(persisted.soundEnabled);
    applyLanguage();
    resizeCanvas();
    bindInputs();
    resetRun();
    if (activeChallenge) track('challenge_open', { mode: gameMode });
    global.requestAnimationFrame(loop);
  }

  // Read-only QA / simulation hooks (no cheat buttons in UI)
  global.NangoGame = {
    STAGES: STAGES,
    getState: function () {
      return {
        phase: state.phase,
        mode: gameMode,
        stageId: state.stageId,
        stageLength: state.stageConfig.length,
        stageTotalCoins: state.stageTotalCoins,
        runCoins: state.runCoins,
        runTime: state.runTime,
        seedDate: seedDate,
        runSeedDate: state.runSeedDate,
        currentZone: state.currentZone,
        lang: lang,
        row: state.player.row,
        col: state.player.col,
        moving: state.player.moving,
        moveKind: state.player.moveKind,
        maxRow: state.maxRow,
        score: state.score,
        comboStreak: state.comboStreak,
        dashReady: state.dashReady,
        slowTimer: state.slowTimer,
        dashesUsed: state.dashesUsed,
        slowsTriggered: state.slowsTriggered,
        slidesTriggered: state.slidesTriggered,
        beatBpm: SFX.getBeatBpm(),
        beatRunning: SFX.isBeatRunning(),
        frameCount: state.frameCount,
        lastInputFrame: state.lastInputFrame,
        lastMoveStartFrame: state.lastMoveStartFrame,
        lastRunResult: lastRunResult,
        persisted: persisted
      };
    },
    getLane: function (row) {
      return state.lanes.get(row) || null;
    },
    selectStageForTest: function (id, autoStart) {
      gameMode = 'stage';
      currentStageId = Math.max(1, Math.min(STAGES.length, Number(id) || 1));
      resetRun({ autoStart: !!autoStart });
    },
    stepForTest: function (dt) {
      update(dt);
    },
    actionForTest: function (act) {
      queueOrDoAction(act);
    },
    renderCardDataUrl: function () {
      const sample = lastRunResult || {
        outcome: 'stage_clear',
        mode: 'stage',
        stageId: state.stageId,
        stageLen: state.stageConfig.length,
        stars: 3,
        coinsGot: 6,
        timeSec: 18.4,
        rows: state.stageConfig.length,
        score: 360,
        dashes: 2,
        slows: 1,
        date: seedDate,
        isNewBest: true
      };
      return renderResultCardCanvas(sample).toDataURL('image/png');
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
