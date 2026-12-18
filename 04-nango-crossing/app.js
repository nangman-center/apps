/* Nango Night Crossing — 2D Top-Down Neon Night Market Arcade Engine
 * Zero external dependencies · Official Nango sprites · Web Audio SFX · Daily Seed · 1080x1350 Card
 */
(function (global) {
  'use strict';

  const I18N = global.NangoI18n;
  const COLS = 9;
  const START_COL = 4;
  const STORAGE_KEY = 'nango-night-crossing-v1';
  const SLOW_DURATION = 3.0;
  const SLOW_FACTOR = 0.5;
  const HOLD_DASH_MS = 200;
  const SWIPE_THRESHOLD = 22;
  const COMBO_WINDOW = 1.5;

  // Cookie-free Umami event helper (async-safe queue + allowlisted keys; fails silently if blocked; never sends #hash)
  const TRACK_ALLOWED_KEYS = new Set(['from', 'to', 'mode', 'method', 'type', 'via']);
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

  // Safe localStorage wrapper
  function loadPersisted() {
    const base = {
      bestDistance: 0,
      bestScore: 0,
      bestDashes: 0,
      totalRuns: 0,
      dailyBest: {},
      streakDays: 0,
      lastPlayedDate: '',
      soundEnabled: true,
      preferredMode: 'daily',
      history: []
    };
    try {
      const raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      const history = Array.isArray(parsed.history) ? parsed.history.slice(0, 10) : [];
      const bestDistance = Math.max(
        Number(parsed.bestDistance) || 0,
        history.reduce((m, r) => Math.max(m, Number(r.rows) || 0), 0)
      );
      const bestScore = Math.max(
        Number(parsed.bestScore) || 0,
        history.reduce((m, r) => Math.max(m, Number(r.score) || 0), 0)
      );
      return {
        bestDistance,
        bestScore,
        bestDashes: Number(parsed.bestDashes) || 0,
        totalRuns: Math.max(Number(parsed.totalRuns) || 0, history.length),
        dailyBest: parsed.dailyBest && typeof parsed.dailyBest === 'object' ? parsed.dailyBest : {},
        streakDays: Number(parsed.streakDays) || 0,
        lastPlayedDate: typeof parsed.lastPlayedDate === 'string' ? parsed.lastPlayedDate : '',
        soundEnabled: parsed.soundEnabled !== false,
        preferredMode: parsed.preferredMode === 'endless' ? 'endless' : 'daily',
        history
      };
    } catch (_) {
      return base;
    }
  }

  function savePersisted(data) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      }
    } catch (_) {
      // Ignore storage errors in private/restricted browsers
    }
  }

  // Procedural Web Audio 8-bit/Synth Sound Engine
  const SFX = (function () {
    let ctx = null;
    let enabled = true;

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

    function tone(freq, dur, type, vol, freqEnd, delay) {
      const ac = ensureCtx();
      if (!ac) return;
      try {
        const t0 = ac.currentTime + (delay || 0);
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        if (freqEnd) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
        }
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol || 0.08, t0 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch (_) {
        // ignore audio errors
      }
    }

    return {
      setEnabled: function (v) { enabled = !!v; },
      isEnabled: function () { return enabled; },
      unlock: function () { ensureCtx(); },
      hop: function (comboStep) {
        const notes = [440, 523.25, 659.25, 783.99];
        const f = notes[Math.min(comboStep, notes.length - 1)];
        tone(f, 0.085, 'triangle', 0.09, f * 1.28);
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
      charm: function () {
        tone(880, 0.08, 'sine', 0.08, 1174.66, 0);
        tone(1174.66, 0.12, 'triangle', 0.07, 1567.98, 0.05);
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
    : (persisted.preferredMode === 'endless' ? 'endless' : 'daily');
  let seedDate = activeChallenge && activeChallenge.mode === 'daily' ? activeChallenge.date : getTodayKey();
  let rng = mulberry32(1);
  let lastRunResult = null;

  // Game State
  const state = {
    phase: 'idle', // 'idle' | 'playing' | 'dying' | 'gameover'
    runSeedDate: seedDate,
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
    charmsCollected: 0,
    nearMisses: 0,
    slowTimer: 0,
    comboStreak: 0,
    comboTimer: 0,
    dashReady: false,
    cameraRow: -2.2,
    shakeTime: 0,
    shakeMag: 0,
    isNewBest: false,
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
      moveKind: 'hop', // 'hop' | 'dash' | 'slide'
      moveT: 0,
      moveDur: 0.11,
      invulnMidAir: false,
      dashShieldTimer: 0,
      afterimages: []
    },
    inputQueue: null,
    inputQueueTime: 0,
    lanes: new Map(),
    maxGeneratedRow: -4,
    particles: [],
    popups: []
  };

  // Pointer gesture state
  const pointer = {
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

  // Canvas metrics
  let canvas = null;
  let ctx = null;
  let viewW = 420;
  let viewH = 680;
  let tileSize = 46;
  let dpr = 1;

  function cacheDom() {
    const ids = [
      'game-frame', 'game-canvas', 'canvas-wrap', 'card-canvas',
      'ui-game-title', 'btn-mode-daily', 'btn-mode-endless', 'btn-sound', 'icon-sound-label', 'lang-select',
      'challenge-banner', 'ui-challenge-badge', 'ui-challenge-text', 'btn-clear-challenge',
      'ui-label-rows', 'ui-label-score', 'ui-label-best', 'ui-label-dash',
      'hud-rows', 'hud-score', 'hud-best', 'hud-dash-meter', 'pip-1', 'pip-2', 'pip-3',
      'slow-bar-wrap', 'ui-slow-active', 'slow-bar-fill', 'slow-bar-time',
      'start-hint', 'ui-start-hint', 'ui-seed-tag', 'ui-streak-tag',
      'result-overlay', 'result-nango-img', 'result-kicker', 'result-title', 'result-cause', 'result-new-best', 'result-next-goal',
      'result-vs-box', 'result-vs-verdict', 'result-vs-nums',
      'ui-res-rows', 'ui-res-score', 'ui-res-dashes', 'ui-res-slows',
      'res-val-rows', 'res-val-score', 'res-val-dashes', 'res-val-slows',
      'btn-play-again', 'btn-save-card', 'btn-share-card', 'btn-challenge-link', 'result-toast',
      'ui-leg-slow', 'ui-leg-dash', 'ui-leg-rain', 'ui-guide-jump',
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

  function applyLanguage() {
    document.documentElement.lang = lang;
    document.title = t('pageTitle');
    dom['lang-select'].value = lang;

    dom['ui-game-title'].textContent = t('gameTitle');
    dom['btn-mode-daily'].textContent = t('modeDaily');
    dom['btn-mode-endless'].textContent = t('modeEndless');
    dom['ui-label-rows'].textContent = t('labelRows');
    dom['ui-label-score'].textContent = t('labelScore');
    dom['ui-label-best'].textContent = t('labelBest');
    dom['ui-slow-active'].textContent = t('slowActive');
    dom['ui-start-hint'].textContent = t('startHint');
    dom['ui-leg-slow'].textContent = t('legSlow');
    dom['ui-leg-dash'].textContent = t('legDash');
    dom['ui-leg-rain'].textContent = t('legRain');
    dom['ui-guide-jump'].textContent = t('guideJump');

    dom['ui-res-rows'].textContent = t('resRows');
    dom['ui-res-score'].textContent = t('resScore');
    dom['ui-res-dashes'].textContent = t('resDashes');
    dom['ui-res-slows'].textContent = t('resSlows');
    dom['btn-play-again'].textContent = t('playAgain');
    dom['btn-save-card'].textContent = t('saveCard');
    dom['btn-share-card'].textContent = t('shareCard');
    dom['btn-challenge-link'].textContent = t('challengeBtn');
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

    updateSoundButton();
    updateModeUI();
    updateChallengeBanner();
    updateHud();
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
    dom['btn-mode-daily'].classList.toggle('is-active', gameMode === 'daily');
    dom['btn-mode-endless'].classList.toggle('is-active', gameMode === 'endless');
    if (gameMode === 'daily') {
      dom['ui-seed-tag'].textContent = `${t('seedDaily')} · ${seedDate}`;
    } else {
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
      bestRows: persisted.bestDistance,
      bestScore: persisted.bestScore
    });
  }

  function updateHud() {
    dom['hud-rows'].textContent = String(state.maxRow);
    dom['hud-score'].textContent = String(state.score);
    const dailyKey = state.runSeedDate || seedDate;
    const bestDisplay = gameMode === 'daily'
      ? Math.max(Number(persisted.dailyBest[dailyKey]) || 0, state.maxRow)
      : Math.max(persisted.bestDistance, state.maxRow);
    dom['hud-best'].textContent = String(bestDisplay);

    const pipsLit = state.dashReady ? 3 : Math.min(3, state.comboStreak);
    dom['pip-1'].classList.toggle('is-lit', pipsLit >= 1);
    dom['pip-2'].classList.toggle('is-lit', pipsLit >= 2);
    dom['pip-3'].classList.toggle('is-lit', pipsLit >= 3);
    dom['hud-dash-meter'].classList.toggle('is-ready', state.dashReady);
    dom['ui-label-dash'].textContent = state.dashReady ? t('dashReady') : t('labelDash');

    if (state.slowTimer > 0) {
      dom['slow-bar-wrap'].hidden = false;
      const pct = Math.max(0, Math.min(100, (state.slowTimer / SLOW_DURATION) * 100));
      dom['slow-bar-fill'].style.width = `${pct.toFixed(1)}%`;
      dom['slow-bar-time'].textContent = `${state.slowTimer.toFixed(1)}s`;
    } else {
      dom['slow-bar-wrap'].hidden = true;
    }
  }

  // Procedural Night Market Lane Generator
  function getZone(row) {
    if (row < 20) return 0; // Neon Alley Entrance
    if (row < 40) return 1; // Lantern Market Rush
    if (row < 70) return 2; // Midnight Express District
    return 3;               // Rooftop Dash Overdrive
  }

  function createVehiclesForRoad(row, dir, speed, kind) {
    const vehicles = [];
    const span = COLS + 5; // wrap width [-2.5 .. COLS+2.5]
    const zone = getZone(row);
    const len = kind === 'cart' ? 1.85 : 1.05;
    // Generous opening & mid-game gaps (rows 0-74) for 60-150s runs; dense overdrive from row 75+
    const minGap = row < 20 ? 5.4 : row < 45 ? 5.1 : row < 75 ? 4.6 : 3.4;
    let count;
    if (row <= 4) {
      count = 1;
    } else if (kind === 'cart') {
      count = row < 18
        ? 1
        : row < 35
          ? (rng() < 0.42 ? 2 : 1)
          : row < 80
            ? 2
            : row < 105
              ? (rng() < 0.35 ? 3 : 2)
              : (rng() < 0.6 ? 3 : 2);
    } else {
      count = row < 15
        ? (rng() < 0.48 ? 2 : 1)
        : row < 80
          ? 2
          : row < 98
            ? (rng() < 0.35 ? 3 : 2)
            : (rng() < 0.35 ? 4 : 3);
    }

    const slot = span / count;
    const usableJitter = Math.max(0.1, slot - len - minGap);
    const offset = rng() * span;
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
      let x = (offset + i * slot + rng() * usableJitter) % span;
      x -= 2.5;
      vehicles.push({
        x: x,
        len: len,
        kind: kind,
        style: zone >= 2 ? 'van' : 'cart',
        color: kind === 'cart'
          ? cartColors[Math.floor(rng() * cartColors.length)]
          : scooterColors[Math.floor(rng() * scooterColors.length)],
        nearMissed: false
      });
    }
    return vehicles;
  }

  function generateLane(row) {
    if (state.lanes.has(row)) return state.lanes.get(row);

    const prevLane = state.lanes.get(row - 1);
    const prevHadPuddleCols = prevLane && prevLane.puddles ? prevLane.puddles : [];

    // Car-free opening promenade: rows <= 2 (Row 0 start, Rows 1-2 safe walkway so first tap never dies)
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

    // Signature Twist #1: Row 5 guaranteed Signal Slow Switch, then every 10 rows (15, 25, 35...)
    const isSignalRow = row === 5 || (row > 5 && (row - 5) % 10 === 0);
    if (isSignalRow) {
      const switchCol = row === 5 ? 4 : (2 + Math.floor(rng() * 5));
      const obstacles = new Set();
      // Place 1-2 decorative night market stalls far from switchCol and not blocking previous puddles
      const candidateCols = [0, 1, 7, 8];
      candidateCols.forEach(function (c) {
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

    // Determine lane type based on difficulty zone & variety
    const zone = getZone(row);
    let type = 'road';

    if (row === 3 || row === 4) {
      // Two calm opening lanes right before Row 5 Signal Slow Switch
      type = 'road';
    } else if (row === 8) {
      // Guarantee Row 8 is a wet rain-puddle road so players feel all 3 twists early
      type = 'road';
    } else {
      // Count consecutive non-sidewalk rows
      let runRoad = 0;
      for (let r = row - 1; r >= Math.max(0, row - 6); r -= 1) {
        const l = state.lanes.get(r);
        if (l && l.type !== 'sidewalk') runRoad += 1;
        else break;
      }

      // Zone 0 (0-19): max 2 consecutive roads; Zone 1-2 (20-69): max 3; Zone 3 (70-94: 4, 95+: 5)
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
      // Keep at least 5 columns open, and never block directly ahead of a puddle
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
        railState: 'idle', // 'idle' | 'warn' | 'pass'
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

    // Road lane: smooth 4-zone speed escalation (gentle rows 0-39, thrilling rush rows 40+)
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

    // Twist #3: Rain puddle slide tiles (guaranteed on Row 8, then tactical placements from Row 9+)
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

    // Optional lantern charm collectible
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
      vehicles: createVehiclesForRoad(row, dir, speed, kind),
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
    while (state.maxGeneratedRow < targetRow) {
      state.maxGeneratedRow += 1;
      generateLane(state.maxGeneratedRow);
    }
    // Prune far-behind lanes to keep memory flat forever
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

  // Reset / Start new run (< 50ms instant restart!)
  function resetRun() {
    clearHoldTimer();
    const seedStr = gameMode === 'daily'
      ? `nango-daily-${seedDate}`
      : `nango-endless-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
    rng = mulberry32(hashString(seedStr));

    state.phase = 'idle';
    state.runSeedDate = seedDate;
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
    state.charmsCollected = 0;
    state.nearMisses = 0;
    state.slowTimer = 0;
    state.comboStreak = 0;
    state.comboTimer = 0;
    state.dashReady = false;
    state.cameraRow = -2.2;
    state.shakeTime = 0;
    state.shakeMag = 0;
    state.isNewBest = false;
    state.inputQueue = null;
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
    p.invulnMidAir = false;
    p.dashShieldTimer = 0;
    p.afterimages = [];

    ensureLanesUpTo(26);
    // Warm up lane motion slightly so traffic looks alive right at load
    for (let i = 0; i < 60; i += 1) {
      updateLanes(1 / 60);
    }

    dom['result-overlay'].hidden = true;
    dom['result-toast'].textContent = '';
    dom['start-hint'].hidden = false;
    updateModeUI();
    updateHud();
  }

  function isTileBlocked(col, row) {
    if (col < 0 || col >= COLS) return true;
    if (row < Math.floor(state.cameraRow) - 1) return true;
    const lane = state.lanes.get(row);
    if (!lane) return false;
    return lane.type === 'sidewalk' && lane.obstacles && lane.obstacles.has(col);
  }

  // Attempt player move ('up' | 'down' | 'left' | 'right' | 'dash')
  function queueOrDoAction(action) {
    if (state.phase === 'dying' || state.phase === 'gameover') return;
    SFX.unlock();

    if (state.phase === 'idle') {
      state.phase = 'playing';
      dom['start-hint'].hidden = true;
    }

    if (state.player.moving) {
      // Do not buffer stale pre-landing inputs while soaring in a 2-row Golden Dash
      if (state.player.moveKind === 'dash') return;
      state.inputQueue = action;
      state.inputQueueTime = 0.16;
      return;
    }

    executeAction(action);
  }

  function executeAction(action) {
    const p = state.player;

    if (action === 'dash') {
      if (!state.dashReady) {
        // Spec: if Dash gauge is not full, holding performs normal 1-step forward hop
        executeAction('up');
        return;
      }
      // Golden 2-Row Dash: jump 2 rows forward, soaring over row+1
      let targetRow = p.row + 2;
      let targetCol = p.col;
      ensureLanesUpTo(targetRow + 22);

      // Avoid landing inside a solid sidewalk stall on row+2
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
      p.afterimages = [];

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

    if (isTileBlocked(targetCol, targetRow)) {
      // Tiny bump nudge feedback
      spawnParticles(p.col + 0.5 + dc * 0.3, p.row + 0.5 + dr * 0.3, '#94a3b8', 4, 1.5);
      return;
    }

    // Check near-miss when hopping off a busy road lane
    checkNearMissOnDepart(p.col, p.row);

    // Update combo rhythm for Golden Dash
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
    p.moveDur = 0.105;
    p.invulnMidAir = false;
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

  function onTileLanded() {
    const p = state.player;
    p.col = p.toCol;
    p.row = p.toRow;
    p.x = p.col;
    p.y = p.row;
    p.z = 0;
    p.moving = false;
    const wasDash = p.moveKind === 'dash';
    p.invulnMidAir = false;
    if (wasDash) {
      // Brief golden landing shield (0.34s) so Golden Dash feels empowering rather than a landing trap
      p.dashShieldTimer = 0.34;
    }

    if (p.row > state.maxRow) {
      const gained = p.row - state.maxRow;
      state.maxRow = p.row;
      state.score += gained * 10;

      // Announce new night market district when crossing rows 20 / 40 / 70
      const newZone = getZone(state.maxRow);
      if (newZone > state.currentZone) {
        state.currentZone = newZone;
        const zoneNames = I18N.getPack(lang).zones || I18N.getPack('en').zones;
        const zoneColors = ['#ffc020', '#f472b6', '#a78bfa', '#38bdf8'];
        state.zoneBannerText = (zoneNames && zoneNames[newZone]) || `ZONE ${newZone + 1}`;
        state.zoneBannerColor = zoneColors[newZone] || '#ffc020';
        state.zoneBannerTimer = 2.4;
        SFX.zoneUp();
      }
    }

    ensureLanesUpTo(p.row + 22);
    const lane = state.lanes.get(p.row);
    if (lane) {
      // Twist #1: Signal Slow Switch
      if (lane.switchCol === p.col && !lane.switchUsed) {
        lane.switchUsed = true;
        state.slowTimer = SLOW_DURATION;
        state.slowsTriggered += 1;
        state.score += 25;
        SFX.slowSwitch();
        triggerShake(3.2, 0.12);
        spawnParticles(p.col + 0.5, p.row + 0.5, '#38bdf8', 18, 4.0);
        addPopup(p.col + 0.5, p.row + 0.6, t('calloutSlow'), '#38bdf8');
      }

      // Collectible lantern charm
      if (lane.charmCol === p.col && !lane.charmTaken) {
        lane.charmTaken = true;
        state.charmsCollected += 1;
        state.score += 10;
        SFX.charm();
        spawnParticles(p.col + 0.5, p.row + 0.5, '#ffc020', 10, 3.0);
        addPopup(p.col + 0.5, p.row + 0.65, t('calloutCharm'), '#fde047');
      }

      // Twist #3: Rain Puddle Slide (+1 extra row forward!)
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
    state.deathTimer = 0.38;
    state.deathCause = cause;
    clearHoldTimer();
    SFX.bonk();
    triggerShake(9, 0.28);
    spawnParticles(state.player.x + 0.5, state.player.y + 0.5, '#ff5b6e', 20, 4.8);
    spawnParticles(state.player.x + 0.5, state.player.y + 0.5, '#ffc020', 12, 3.8);
  }

  function finalizeGameOver() {
    state.phase = 'gameover';
    state.gameOverAt = performance.now();

    // Always attribute daily records to the actual alley date generated for this run
    const runDate = state.runSeedDate || seedDate;
    const prevBestDist = persisted.bestDistance;
    const prevDailyBest = Number(persisted.dailyBest[runDate]) || 0;
    const isNewBest = gameMode === 'daily'
      ? (state.maxRow > prevDailyBest && state.maxRow > 0)
      : (state.maxRow > prevBestDist && state.maxRow > 0);
    state.isNewBest = isNewBest;

    persisted.totalRuns += 1;
    if (state.maxRow > persisted.bestDistance) persisted.bestDistance = state.maxRow;
    if (state.score > persisted.bestScore) persisted.bestScore = state.score;
    if (state.dashesUsed > persisted.bestDashes) persisted.bestDashes = state.dashesUsed;

    if (gameMode === 'daily') {
      persisted.dailyBest[runDate] = Math.max(prevDailyBest, state.maxRow);
    }

    // Daily streak tracking
    const today = getTodayKey();
    if (persisted.lastPlayedDate !== today) {
      if (persisted.lastPlayedDate === getYesterdayKey()) {
        persisted.streakDays += 1;
      } else {
        persisted.streakDays = 1;
      }
      persisted.lastPlayedDate = today;
    }

    const entry = {
      mode: gameMode,
      date: runDate,
      rows: state.maxRow,
      score: state.score,
      dashes: state.dashesUsed,
      slows: state.slowsTriggered
    };
    persisted.history.unshift(entry);
    persisted.history = persisted.history.slice(0, 10);
    savePersisted(persisted);

    lastRunResult = {
      mode: gameMode,
      date: runDate,
      rows: state.maxRow,
      score: state.score,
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
    dom['result-kicker'].textContent = res.mode === 'daily'
      ? `${t('kickerDaily')} · ${res.date}`
      : t('kickerEndless');
    dom['result-title'].textContent = getRankTitle(res.rows);

    const causeMap = {
      scooter: 'causeScooter',
      cart: 'causeCart',
      train: 'causeTrain',
      scroll: 'causeScroll'
    };
    dom['result-cause'].textContent = t(causeMap[res.cause] || 'causeScooter');
    dom['result-new-best'].hidden = !res.isNewBest;
    dom['result-nango-img'].src = res.isNewBest || res.rows >= 40
      ? ASSET_PATHS.excited
      : ASSET_PATHS.happy;

    dom['res-val-rows'].textContent = String(res.rows);
    dom['res-val-score'].textContent = String(res.score);
    dom['res-val-dashes'].textContent = String(res.dashes);
    dom['res-val-slows'].textContent = String(res.slows);

    const nextRank = getNextRankInfo(res.rows);
    if (dom['result-next-goal']) {
      dom['result-next-goal'].hidden = false;
      dom['result-next-goal'].textContent = nextRank
        ? t('nextRankGoal', { n: nextRank.remaining, title: nextRank.title })
        : t('maxRankGoal');
    }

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
    } else {
      dom['result-vs-box'].hidden = true;
    }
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
            // Play bell if rail is near the visible viewport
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
    if (p.invulnMidAir || p.dashShieldTimer > 0) return; // Golden Dash soars cleanly & shields landing moment

    // Back-scroll curfew sweep check
    if (p.y < state.cameraRow - 0.15) {
      triggerDeath('scroll');
      return;
    }

    // Check current row lane (and target row if >55% into hop/slide)
    const checkRow = p.moving && p.moveT > 0.55 ? p.toRow : Math.round(p.y);
    const lane = state.lanes.get(checkRow);
    if (!lane) return;

    // Forgiving arcade player core hurtbox (44% of tile width) so bumper grazes feel exciting, not cheap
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
    state.time += dt;

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }
    if (state.zoneBannerTimer > 0) {
      state.zoneBannerTimer = Math.max(0, state.zoneBannerTimer - dt);
    }

    // Hold progress ring animation
    if (pointer.active && !pointer.swipeFired && !pointer.holdFired && state.dashReady) {
      pointer.holdProgress = Math.min(1, (performance.now() - pointer.t0) / HOLD_DASH_MS);
    } else {
      pointer.holdProgress = 0;
    }

    // Particles & popups always animate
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
      updateHud();
    }

    if (!state.dashReady && state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.comboStreak = 0;
        state.comboTimer = 0;
        updateHud();
      }
    }

    if (state.inputQueue && state.inputQueueTime > 0) {
      state.inputQueueTime -= dt;
      if (state.inputQueueTime <= 0) state.inputQueue = null;
    }

    updateLanes(dt);

    // Player movement interpolation
    const p = state.player;
    if (p.dashShieldTimer > 0) {
      p.dashShieldTimer = Math.max(0, p.dashShieldTimer - dt);
    }
    if (p.moving) {
      p.moveT += dt / p.moveDur;
      if (p.moveKind === 'dash' && Math.random() < 0.7) {
        p.afterimages.push({ x: p.x, y: p.y, z: p.z, alpha: 0.55 });
      }
      if (p.moveT >= 1) {
        onTileLanded();
        if (state.inputQueue && !p.moving && state.phase === 'playing') {
          const nextAct = state.inputQueue;
          state.inputQueue = null;
          executeAction(nextAct);
        }
      } else {
        const u = p.moveT;
        const ease = 1 - Math.pow(1 - u, 2);
        p.x = p.fromCol + (p.toCol - p.fromCol) * ease;
        p.y = p.fromRow + (p.toRow - p.fromRow) * ease;
        if (p.moveKind === 'dash') {
          p.z = Math.sin(u * Math.PI) * 1.15;
        } else if (p.moveKind === 'hop') {
          p.z = Math.sin(u * Math.PI) * 0.44;
        } else {
          // Rain slide stays low on wet surface
          p.z = Math.sin(u * Math.PI) * 0.12;
        }
      }
    }

    // Fade dash afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i -= 1) {
      p.afterimages[i].alpha -= dt * 2.8;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }

    // Camera & back-scroll curfew pressure
    const desiredCam = p.y - 3.35;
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
    checkCollisions();
  }

  // Rendering helpers
  function rowToScreenY(worldRow) {
    // Bottom of canvas corresponds to cameraRow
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

    if (lane.type === 'sidewalk') {
      // District-tinted night market stone walkway
      const walkColors = ['#1b2238', '#271b36', '#152536', '#26183d'];
      ctx.fillStyle = lane.isSignalStrip ? '#13263a' : (walkColors[zone] || '#1b2238');
      ctx.fillRect(0, sy, viewW, tileSize + 1);

      // Subtle paving stone grid
      ctx.strokeStyle = 'rgba(255,255,255,0.055)';
      ctx.lineWidth = 1;
      for (let c = 0; c < COLS; c += 1) {
        ctx.strokeRect(c * tileSize + 0.5, sy + 0.5, tileSize - 1, tileSize - 1);
      }

      // Top & bottom sidewalk curb highlights (tinted per district)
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

      // Decorative warm neon lanterns at edges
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

      // Twist #1: Glowing Signal Slow Switch pad
      if (lane.switchCol >= 0) {
        const sx = lane.switchCol * tileSize;
        const cx = sx + tileSize * 0.5;
        const cy = sy + tileSize * 0.5;
        const pulse = 0.5 + 0.5 * Math.sin(state.time * 5.2);

        // Crosswalk stripes flanking switch
        ctx.fillStyle = lane.switchUsed ? 'rgba(148,163,184,0.15)' : 'rgba(56,189,248,0.22)';
        for (let k = 0; k < 3; k += 1) {
          ctx.fillRect(sx + 5 + k * (tileSize - 10) / 3, sy + 3, (tileSize - 18) / 3, tileSize - 6);
        }

        if (!lane.switchUsed) {
          // Outer pulsing neon ring
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 + pulse * 0.55})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, tileSize * (0.34 + pulse * 0.1), 0, Math.PI * 2);
          ctx.stroke();

          // Switch pad core
          ctx.fillStyle = '#0ea5e9';
          ctx.beginPath();
          ctx.arc(cx, cy, tileSize * 0.29, 0, Math.PI * 2);
          ctx.fill();

          // Traffic light hourglass/clock mark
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

      // Street food stall / lantern crate obstacles
      if (lane.obstacles) {
        lane.obstacles.forEach(function (col) {
          const ox = col * tileSize + 4;
          const oy = sy + 4;
          const ow = tileSize - 8;
          const oh = tileSize - 8;
          // Shadow
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          drawRoundedRect(ctx, ox + 2, oy + 4, ow, oh, 7);
          ctx.fill();
          // Pojangmacha striped canopy
          ctx.fillStyle = (col + lane.row) % 2 === 0 ? '#be123c' : '#b45309';
          drawRoundedRect(ctx, ox, oy, ow, oh, 7);
          ctx.fill();
          // Stripes
          ctx.fillStyle = 'rgba(255, 243, 199, 0.28)';
          ctx.fillRect(ox + ow * 0.22, oy + 2, ow * 0.16, oh - 4);
          ctx.fillRect(ox + ow * 0.62, oy + 2, ow * 0.16, oh - 4);
          // Warm lantern rim
          ctx.strokeStyle = '#ffc020';
          ctx.lineWidth = 1.6;
          drawRoundedRect(ctx, ox + 1, oy + 1, ow - 2, oh - 2, 6);
          ctx.stroke();
        });
      }
      return;
    }

    if (lane.type === 'rail') {
      // Midnight Express Rail bed
      ctx.fillStyle = '#121524';
      ctx.fillRect(0, sy, viewW, tileSize + 1);

      // Wooden/steel sleepers
      ctx.fillStyle = '#272c44';
      for (let x = 4; x < viewW; x += 14) {
        ctx.fillRect(x, sy + 5, 6, tileSize - 10);
      }
      // Twin metallic rails
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, sy + tileSize * 0.26, viewW, 3);
      ctx.fillRect(0, sy + tileSize * 0.74 - 3, viewW, 3);

      // Warning state flashing beacons + track tint
      if (lane.railState === 'warn') {
        const blink = Math.floor(state.time * 12) % 2 === 0;
        ctx.fillStyle = blink ? 'rgba(255, 91, 110, 0.28)' : 'rgba(255, 192, 32, 0.12)';
        ctx.fillRect(0, sy, viewW, tileSize);

        // Edge beacons
        [12, viewW - 12].forEach(function (bx) {
          ctx.fillStyle = blink ? '#ff3b5c' : '#ffc020';
          ctx.beginPath();
          ctx.arc(bx, sy + tileSize * 0.5, 7, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Charm on rail
      renderCharm(lane, sy);

      // Express train
      if (lane.railState === 'pass') {
        const tx = lane.trainX * tileSize;
        const tw = lane.trainLen * tileSize;
        const ty = sy + 4;
        const th = tileSize - 8;

        // Headlight beam
        const noseX = lane.dir > 0 ? tx + tw : tx;
        const grad = ctx.createLinearGradient(noseX, 0, noseX + lane.dir * tileSize * 2.8, 0);
        grad.addColorStop(0, 'rgba(255, 238, 160, 0.65)');
        grad.addColorStop(1, 'rgba(255, 238, 160, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(lane.dir > 0 ? noseX : noseX - tileSize * 2.8, ty - 2, tileSize * 2.8, th + 4);

        // Train body
        ctx.fillStyle = '#e2e8f0';
        drawRoundedRect(ctx, tx, ty, tw, th, 9);
        ctx.fill();

        // Neon stripe
        ctx.fillStyle = '#ff3b5c';
        ctx.fillRect(tx + 6, ty + th * 0.44, tw - 12, 4);

        // Lit windows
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

    // Road lane (district-themed wet midnight asphalt)
    const roadEven = ['#111629', '#1c142c', '#0e1f2d', '#1d112b'];
    const roadOdd  = ['#141a30', '#211734', '#112536', '#251538'];
    ctx.fillStyle = lane.row % 2 === 0 ? (roadEven[zone] || roadEven[0]) : (roadOdd[zone] || roadOdd[0]);
    ctx.fillRect(0, sy, viewW, tileSize + 1);

    // Dashed neon road stripe along bottom edge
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

    // Twist #3: Rain puddle tiles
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

        // Forward slide chevron cue
        ctx.fillStyle = '#e0f2fe';
        ctx.font = `900 ${Math.round(tileSize * 0.26)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('▲', px, py);
      }
    }

    // Lantern charm collectible
    renderCharm(lane, sy);

    // Vehicles (Delivery scooters & Neon food carts)
    for (let i = 0; i < lane.vehicles.length; i += 1) {
      const v = lane.vehicles[i];
      const vx = v.x * tileSize;
      const vw = v.len * tileSize;
      const vh = v.kind === 'cart' ? tileSize * 0.72 : tileSize * 0.54;
      const vy = sy + (tileSize - vh) * 0.5;

      // Headlight cone on wet asphalt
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

      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      drawRoundedRect(ctx, vx + 2, vy + 4, vw, vh, 8);
      ctx.fill();

      if (v.kind === 'cart') {
        if (v.style === 'van') {
          // Zone 2-3: Sleek midnight delivery van / night taxi
          ctx.fillStyle = v.color;
          drawRoundedRect(ctx, vx, vy, vw, vh, 9);
          ctx.fill();
          // Metallic roof cabin + glowing taxi sign
          ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          drawRoundedRect(ctx, vx + 8, vy + 4, vw - 16, vh - 8, 5);
          ctx.fill();
          ctx.fillStyle = accent;
          drawRoundedRect(ctx, vx + vw * 0.4, vy + vh * 0.34, vw * 0.2, vh * 0.32, 3);
          ctx.fill();
          // Windshield
          const glassX = lane.dir > 0 ? vx + vw - 13 : vx + 4;
          ctx.fillStyle = '#38bdf8';
          drawRoundedRect(ctx, glassX, vy + 5, 8, vh - 10, 3);
          ctx.fill();
        } else {
          // Zone 0-1: Neon food cart / night market stall wagon
          ctx.fillStyle = v.color;
          drawRoundedRect(ctx, vx, vy, vw, vh, 8);
          ctx.fill();
          // Roof awning highlight
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          drawRoundedRect(ctx, vx + 5, vy + 4, vw - 10, vh * 0.4, 4);
          ctx.fill();
          // Windshield
          const glassX = lane.dir > 0 ? vx + vw - 14 : vx + 5;
          ctx.fillStyle = '#0f172a';
          drawRoundedRect(ctx, glassX, vy + 5, 9, vh - 10, 3);
          ctx.fill();
          // Lantern trim bar
          ctx.fillStyle = accent;
          ctx.fillRect(vx + 8, vy + vh - 5, vw - 16, 2.5);
        }
      } else {
        // Compact delivery scooter
        ctx.fillStyle = v.color;
        drawRoundedRect(ctx, vx + 2, vy + 2, vw - 4, vh - 4, 9);
        ctx.fill();
        // Rear delivery thermal box
        const boxX = lane.dir > 0 ? vx + 4 : vx + vw - 17;
        ctx.fillStyle = '#f8fafc';
        drawRoundedRect(ctx, boxX, vy + 4, 13, vh - 8, 3);
        ctx.fill();
        // Rider helmet
        const helmX = lane.dir > 0 ? vx + vw * 0.58 : vx + vw * 0.42;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(helmX, vy + vh * 0.5, vh * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tail light dot
      const tailX = lane.dir > 0 ? vx + 2 : vx + vw - 5;
      ctx.fillStyle = '#ff3b5c';
      ctx.fillRect(tailX, vy + 4, 3, vh - 8);
    }
  }

  function renderCharm(lane, sy) {
    if (lane.charmCol < 0 || lane.charmTaken) return;
    const cx = lane.charmCol * tileSize + tileSize * 0.5;
    const cy = sy + tileSize * 0.5 + Math.sin(state.time * 4.5 + lane.row) * 2.5;
    ctx.fillStyle = 'rgba(255, 192, 32, 0.25)';
    ctx.beginPath();
    ctx.arc(cx, cy, tileSize * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffc020';
    ctx.beginPath();
    ctx.arc(cx, cy, tileSize * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(cx - 2, cy - 2, tileSize * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  function renderPlayer() {
    const p = state.player;
    const cx = (p.x + 0.5) * tileSize;
    const groundY = rowToScreenY(p.y) + tileSize * 0.52;
    const jumpOffset = p.z * tileSize * 0.72;

    // Idle first-10s pulsing golden arrow right in front of Nango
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

    // Golden Dash Ready aura, active landing shield glow & hold-charge radial ring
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

      if (pointer.holdProgress > 0.05) {
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, groundY, tileSize * 0.52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pointer.holdProgress);
        ctx.stroke();
      }
    }

    // Dynamic ground shadow
    const shadowScale = Math.max(0.45, 1 - p.z * 0.4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + tileSize * 0.24, tileSize * 0.33 * shadowScale, tileSize * 0.14 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pick official Nango sprite based on state & direction
    let sprite = IMAGES[p.facing] || IMAGES.back;
    if (state.phase === 'dying' || state.phase === 'gameover') {
      sprite = IMAGES.surprised;
    } else if (p.moving && p.moveKind === 'dash') {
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
      // Fallback silhouette only before sprite finishes decoding
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, groundY - jumpOffset, tileSize * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render() {
    ctx.save();
    ctx.clearRect(0, 0, viewW, viewH);

    // Camera micro-shake
    if (state.shakeTime > 0) {
      const dx = (Math.random() - 0.5) * state.shakeMag * 2;
      const dy = (Math.random() - 0.5) * state.shakeMag * 2;
      ctx.translate(dx, dy);
    }

    // Background fill
    ctx.fillStyle = '#0c1020';
    ctx.fillRect(0, 0, viewW, viewH);

    // Visible row range
    const minRow = Math.floor(state.cameraRow) - 2;
    const maxRow = Math.ceil(state.cameraRow + viewH / tileSize) + 2;
    for (let r = minRow; r <= maxRow; r += 1) {
      const lane = state.lanes.get(r);
      if (!lane) continue;
      const sy = rowToScreenY(r);
      renderLane(lane, sy);
    }

    // Player
    renderPlayer();

    // Particles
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

    // Floating popups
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

    // Zone transition neon banner (rows 20 / 40 / 70)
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

    // Slow-mo atmospheric cyan border glow
    if (state.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, viewW - 6, viewH - 6);
    }

    // Bottom curfew sweep danger glow when player is close to bottom edge
    if (state.phase === 'playing' && state.maxRow >= 2) {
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

    // Midnight neon gradient backdrop
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1024');
    bg.addColorStop(0.5, '#131b36');
    bg.addColorStop(1, '#080b16');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // Ambient night-market neon glows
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

    // Subtle neon road lines
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = 2;
    for (let y = 140; y < H - 180; y += 90) {
      g.beginPath();
      g.moveTo(72, y);
      g.lineTo(W - 72, y);
      g.stroke();
    }

    // Outer frame border
    g.strokeStyle = 'rgba(255, 192, 32, 0.35)';
    g.lineWidth = 4;
    drawRoundedRect(g, 46, 46, W - 92, H - 92, 42);
    g.stroke();

    // Top mode pill
    const badgeText = res.mode === 'daily'
      ? `${t('cardModeDaily')} · ${res.date}`
      : t('cardModeEndless');
    g.fillStyle = 'rgba(56, 189, 248, 0.18)';
    drawRoundedRect(g, 290, 92, 500, 62, 31);
    g.fill();
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 2.5;
    drawRoundedRect(g, 290, 92, 500, 62, 31);
    g.stroke();

    g.fillStyle = '#bae6fd';
    g.font = '900 26px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(badgeText, W / 2, 123);

    // Title
    g.fillStyle = '#ffffff';
    g.font = '900 54px system-ui, sans-serif';
    g.fillText(t('gameTitle'), W / 2, 212);

    // Official Nango hero spotlight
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

    // Rank title
    g.fillStyle = '#ffc020';
    g.font = '900 46px system-ui, sans-serif';
    g.fillText(getRankTitle(res.rows), W / 2, 625);

    // 2x2 Big Stats Grid
    const cards = [
      { label: t('resRows'), val: `${res.rows} ${t('cardDistUnit')}`, color: '#ffc020' },
      { label: t('resScore'), val: `${res.score} ${t('cardPtsUnit')}`, color: '#ffffff' },
      { label: t('resDashes'), val: String(res.dashes), color: '#fde047' },
      { label: t('resSlows'), val: String(res.slows), color: '#38bdf8' }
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

    // Optional VS box on card
    if (activeChallenge) {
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

    // Bottom NANGMAN brand signature (white logo on dark bg, >=25% clear space inside frame)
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
    const hash = `#c=${modeFlag}-${res.rows}-${res.score}-${res.dashes}-${res.date}`;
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
      a.download = `nango-night-crossing-${lastRunResult.rows}rows.png`;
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
    const shareText = `${t('gameTitle')}: ${lastRunResult.rows} ${t('cardDistUnit')} · ${lastRunResult.score} ${t('cardPtsUnit')} (${getRankTitle(lastRunResult.rows)})`;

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
      // Fallback to clipboard copy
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
      // fallback below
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
    viewW = Math.max(280, Math.floor(rect.width));
    viewH = Math.max(320, Math.floor(rect.height));
    dpr = Math.min(2, global.devicePixelRatio || 1);
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tileSize = viewW / COLS;
  }

  // Pointer & Keyboard Input Binding
  function clearHoldTimer() {
    if (pointer.holdTimer) {
      clearTimeout(pointer.holdTimer);
      pointer.holdTimer = null;
    }
    pointer.holdProgress = 0;
  }

  function bindInputs() {
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    canvas.addEventListener('pointerdown', function (e) {
      if (state.phase === 'gameover' || state.phase === 'dying') return;
      e.preventDefault();
      SFX.unlock();
      pointer.active = true;
      pointer.id = e.pointerId;
      pointer.x0 = e.clientX;
      pointer.y0 = e.clientY;
      pointer.t0 = performance.now();
      pointer.swipeFired = false;
      pointer.holdFired = false;
      clearHoldTimer();

      // 0.2s hold triggers Golden 2-Row Dash when charged
      pointer.holdTimer = setTimeout(function () {
        if (!pointer.active || pointer.swipeFired) return;
        if (state.dashReady) {
          pointer.holdFired = true;
          queueOrDoAction('dash');
        }
      }, HOLD_DASH_MS);
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!pointer.active || pointer.id !== e.pointerId || pointer.swipeFired || pointer.holdFired) return;
      const dx = e.clientX - pointer.x0;
      const dy = e.clientY - pointer.y0;
      if (Math.hypot(dx, dy) >= SWIPE_THRESHOLD) {
        clearHoldTimer();
        pointer.swipeFired = true;
        if (Math.abs(dx) > Math.abs(dy)) {
          queueOrDoAction(dx > 0 ? 'right' : 'left');
        } else {
          queueOrDoAction(dy > 0 ? 'down' : 'up');
        }
      }
    });

    function finishPointer(e) {
      if (!pointer.active || (e && pointer.id !== e.pointerId)) return;
      clearHoldTimer();
      const shouldHop = !pointer.swipeFired && !pointer.holdFired;
      pointer.active = false;
      pointer.id = null;
      if (shouldHop && state.phase !== 'gameover' && state.phase !== 'dying') {
        // Both quick tap and uncharged 0.2s hold perform 1-row forward hop (exact spec!)
        queueOrDoAction('up');
      }
    }

    canvas.addEventListener('pointerup', finishPointer);
    canvas.addEventListener('pointercancel', function () {
      clearHoldTimer();
      pointer.active = false;
      pointer.id = null;
    });

    global.addEventListener('keydown', function (e) {
      const interactive = e.target && e.target.closest
        ? e.target.closest('button, a, summary, select, input, textarea')
        : null;
      const k = e.key;
      if (state.phase === 'gameover') {
        if (interactive) {
          // Allow focused result buttons (Save Card, Share, Challenge, etc.) to trigger natively on Enter/Space
          if (k === 'r' || k === 'R') {
            e.preventDefault();
            resetRun();
          }
          return;
        }
        if (k === 'Enter' || k === ' ' || k === 'r' || k === 'R') {
          e.preventDefault();
          if (e.isTrusted && (performance.now() - state.gameOverAt) < 320) return;
          resetRun();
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

    // UI button bindings
    dom['btn-mode-daily'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      if (gameMode === 'daily') return;
      gameMode = 'daily';
      persisted.preferredMode = 'daily';
      savePersisted(persisted);
      seedDate = activeChallenge && activeChallenge.mode === 'daily' ? activeChallenge.date : getTodayKey();
      resetRun();
    });

    dom['btn-mode-endless'].addEventListener('click', function (e) {
      if (e && e.detail > 0) e.currentTarget.blur();
      if (gameMode === 'endless') return;
      gameMode = 'endless';
      persisted.preferredMode = 'endless';
      savePersisted(persisted);
      resetRun();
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
        // Keep current finished run's date/stats intact; next Play Again starts today's alley
        populateResultOverlay(lastRunResult);
        updateModeUI();
      } else {
        // Regenerate alley & seed tag immediately for today's date
        resetRun();
      }
    });

    dom['btn-play-again'].addEventListener('click', function (e) {
      if (e && e.isTrusted && (performance.now() - state.gameOverAt) < 320) return;
      resetRun();
    });

    dom['btn-save-card'].addEventListener('click', handleSaveCard);
    dom['btn-share-card'].addEventListener('click', handleShareCard);
    dom['btn-challenge-link'].addEventListener('click', handleChallengeCopy);

    dom['btn-reset-stats'].addEventListener('click', function () {
      persisted = {
        bestDistance: 0,
        bestScore: 0,
        bestDashes: 0,
        totalRuns: 0,
        dailyBest: {},
        streakDays: 0,
        lastPlayedDate: '',
        soundEnabled: SFX.isEnabled(),
        preferredMode: gameMode,
        history: []
      };
      savePersisted(persisted);
      updateModeUI();
      updateHud();
      updateLifetimeSummary();
      dom['ui-lifetime-summary'].textContent = `${t('lifetimeSummary', { runs: 0, bestRows: 0, bestScore: 0 })} — ${t('resetDone')}`;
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
    resizeCanvas();
    applyLanguage();
    bindInputs();
    resetRun();
    if (activeChallenge) track('challenge_open', { mode: gameMode });
    global.requestAnimationFrame(loop);
  }

  // Expose minimal read-only debug hooks for automated playtesting (no cheat buttons in UI)
  global.NangoGame = {
    getState: function () {
      return {
        phase: state.phase,
        mode: gameMode,
        seedDate: seedDate,
        runSeedDate: state.runSeedDate,
        currentZone: state.currentZone,
        lang: lang,
        row: state.player.row,
        col: state.player.col,
        maxRow: state.maxRow,
        score: state.score,
        comboStreak: state.comboStreak,
        dashReady: state.dashReady,
        slowTimer: state.slowTimer,
        dashesUsed: state.dashesUsed,
        slowsTriggered: state.slowsTriggered,
        slidesTriggered: state.slidesTriggered,
        persisted: persisted
      };
    },
    getLane: function (row) {
      return state.lanes.get(row) || null;
    },
    renderCardDataUrl: function () {
      const sample = lastRunResult || {
        mode: gameMode,
        date: seedDate,
        rows: Math.max(state.maxRow, 42),
        score: Math.max(state.score, 685),
        dashes: Math.max(state.dashesUsed, 4),
        slows: Math.max(state.slowsTriggered, 3),
        cause: 'scooter',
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
