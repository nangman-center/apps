/* Ricochet Neon Vault — 2D Synthwave Brick Breaker Engine (Zero External Dependencies) */
(function (global) {
  'use strict';

  const I18N = global.RNV_I18N;
  const STORAGE_KEY = 'rnv_records_v1';
  const SOUND_KEY = 'rnv_sound_v1';
  const MODE_KEY = 'rnv_mode_v1';

  // Logical Canvas Geometry
  const W = 360;
  const H = 516;
  const COLS = 7;
  const PAD_X = 12;
  const CELL_W = (W - PAD_X * 2) / COLS; // 48
  const CELL_H = 48;
  const TOP_Y = 16;
  const BREACH_ROW = 8; // Rows 0..7 active; reaching row 8 = Lockdown
  const BREACH_Y = TOP_Y + BREACH_ROW * CELL_H; // 400
  const LAUNCH_Y = 468;
  const BALL_R = 6.2;
  const BASE_SPEED = 560;
  const MIN_ANGLE = (15 * Math.PI) / 180;
  const MAX_ANGLE = (165 * Math.PI) / 180;
  const RAID_MAX_TURNS = 15;
  const MAX_ACTIVE_BALLS = 88;
  const MAX_PRISM_SPLITS = 3;
  const MAX_TURN_DURATION = 12.0;
  const FIRE_INTERVAL = 0.056;
  const SUBSTEPS = 4;

  // Deterministic PRNG (Mulberry32)
  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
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

  function getTodayStr() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function parseYmdUtc(str) {
    if (typeof str !== 'string') return null;
    const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function isYesterday(prevStr, curStr) {
    const a = parseYmdUtc(prevStr);
    const b = parseYmdUtc(curStr);
    if (a === null || b === null) return false;
    return (b - a) === 86400000;
  }

  function buildShareUrl(hash) {
    let search = '';
    try {
      const params = new URLSearchParams(global.location.search || '');
      params.delete('lang');
      const qs = params.toString();
      if (qs) search = '?' + qs;
    } catch (_) {}
    return global.location.origin + global.location.pathname + search + hash;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  // Web Audio Synthwave Sound Engine (100% procedural, zero external files)
  const SFX = (function () {
    let ctx = null;
    let enabled = true;
    const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

    try {
      const saved = global.localStorage.getItem(SOUND_KEY);
      if (saved === '0') enabled = false;
    } catch (_) {}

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

    function tone(freq, dur, type, gainVal, slideTo) {
      const c = ensureCtx();
      if (!c) return;
      try {
        const now = c.currentTime;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
        }
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainVal || 0.08, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(now);
        osc.stop(now + dur + 0.015);
      } catch (_) {}
    }

    return {
      isEnabled: function () { return enabled; },
      setEnabled: function (v) {
        enabled = !!v;
        try { global.localStorage.setItem(SOUND_KEY, enabled ? '1' : '0'); } catch (_) {}
      },
      unlock: function () { ensureCtx(); },
      fire: function (isLaser) {
        if (isLaser) {
          tone(880, 0.22, 'sawtooth', 0.11, 220);
          tone(1320, 0.18, 'triangle', 0.09, 660);
        } else {
          tone(360, 0.05, 'triangle', 0.045, 520);
        }
      },
      hit: function (comboIndex) {
        const note = SCALE[Math.min(SCALE.length - 1, comboIndex % SCALE.length)];
        const oct = comboIndex >= SCALE.length ? 1.25 : 1;
        tone(note * oct, 0.065, 'triangle', 0.065);
      },
      breakBlock: function (isVault) {
        tone(isVault ? 784 : 587, 0.09, 'square', 0.055, isVault ? 1175 : 880);
      },
      prism: function () {
        tone(740, 0.11, 'sine', 0.08, 1480);
        tone(1108, 0.09, 'triangle', 0.05, 1661);
      },
      pickup: function () {
        tone(523.25, 0.08, 'sine', 0.075, 783.99);
      },
      emp: function () {
        tone(170, 0.28, 'sawtooth', 0.12, 48);
        tone(420, 0.16, 'square', 0.06, 90);
      },
      overcharge: function () {
        tone(440, 0.12, 'triangle', 0.08, 659);
        setTimeout(function () { tone(659, 0.14, 'triangle', 0.08, 880); }, 70);
        setTimeout(function () { tone(880, 0.18, 'sine', 0.09, 1318); }, 140);
      },
      laserBeam: function () {
        tone(1200, 0.24, 'sawtooth', 0.1, 300);
        tone(600, 0.2, 'square', 0.07, 1200);
      },
      win: function () {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
          setTimeout(function () { tone(f, 0.2, 'triangle', 0.085); }, i * 85);
        });
      },
      fail: function () {
        tone(280, 0.22, 'sawtooth', 0.08, 120);
        setTimeout(function () { tone(160, 0.32, 'sawtooth', 0.08, 72); }, 140);
      }
    };
  })();

  // Storage Helpers (localStorage only, no personal data)
  function loadRecords() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          bestDaily: parsed.bestDaily && typeof parsed.bestDaily === 'object' ? parsed.bestDaily : {},
          bestEndless: Number(parsed.bestEndless) || 0,
          streak: Number(parsed.streak) || 0,
          lastDailyDate: typeof parsed.lastDailyDate === 'string' ? parsed.lastDailyDate : ''
        };
      }
    } catch (_) {}
    return { bestDaily: {}, bestEndless: 0, streak: 0, lastDailyDate: '' };
  }

  function saveRecords(rec) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
    } catch (_) {}
  }

  // Friend Challenge Hash Encoding (#c=...)
  function parseChallengeHash() {
    try {
      const h = global.location.hash || '';
      const m = h.match(/#c=([A-Za-z0-9_-]+)/);
      if (!m) return null;
      let b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const obj = JSON.parse(atob(b64));
      if (!obj || (obj.m !== 'raid' && obj.m !== 'endless')) return null;
      const score = Math.max(0, Math.floor(Number(obj.s) || 0));
      const hits = Math.max(0, Math.floor(Number(obj.h) || 0));
      const date = typeof obj.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.d) ? obj.d : getTodayStr();
      return { mode: obj.m, score: score, hits: hits, date: date };
    } catch (_) {
      return null;
    }
  }

  function buildChallengeHash(mode, score, hits, date) {
    const payload = JSON.stringify({ m: mode, s: Math.floor(score), h: Math.floor(hits), d: date });
    return '#c=' + btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // DOM References
  const el = {
    appTitle: document.getElementById('app-title'),
    consoleSub: document.getElementById('console-sub'),
    btnSound: document.getElementById('btn-sound'),
    langSelect: document.getElementById('lang-select'),
    btnModeRaid: document.getElementById('btn-mode-raid'),
    btnModeEndless: document.getElementById('btn-mode-endless'),
    lblTurn: document.getElementById('lbl-turn'),
    lblScore: document.getElementById('lbl-score'),
    lblOrbs: document.getElementById('lbl-orbs'),
    lblBest: document.getElementById('lbl-best'),
    valTurn: document.getElementById('val-turn'),
    valScore: document.getElementById('val-score'),
    valOrbs: document.getElementById('val-orbs'),
    valBest: document.getElementById('val-best'),
    overchargeStrip: document.getElementById('overcharge-strip'),
    lblOvercharge: document.getElementById('lbl-overcharge'),
    valOvercharge: document.getElementById('val-overcharge'),
    overchargeBarWrap: document.getElementById('overcharge-bar-wrap'),
    overchargeFill: document.getElementById('overcharge-fill'),
    challengeBanner: document.getElementById('challenge-banner'),
    challengeText: document.getElementById('challenge-text'),
    btnClearChallenge: document.getElementById('btn-clear-challenge'),
    canvas: document.getElementById('vault-canvas'),
    aimHint: document.getElementById('aim-hint'),
    hintMain: document.getElementById('hint-main'),
    hintSeed: document.getElementById('hint-seed'),
    flightDock: document.getElementById('flight-dock'),
    btnSpeed: document.getElementById('btn-speed'),
    btnRecall: document.getElementById('btn-recall'),
    eventToast: document.getElementById('event-toast'),
    resultLayer: document.getElementById('result-layer'),
    resultStatus: document.getElementById('result-status'),
    resultHeading: document.getElementById('result-heading'),
    resultModeTag: document.getElementById('result-mode-tag'),
    resultStreak: document.getElementById('result-streak'),
    vsBox: document.getElementById('vs-box'),
    resultNextGoal: document.getElementById('result-next-goal'),
    resLblScore: document.getElementById('res-lbl-score'),
    resLblHits: document.getElementById('res-lbl-hits'),
    resLblTurns: document.getElementById('res-lbl-turns'),
    resLblLasers: document.getElementById('res-lbl-lasers'),
    resValScore: document.getElementById('res-val-score'),
    resValHits: document.getElementById('res-val-hits'),
    resValTurns: document.getElementById('res-val-turns'),
    resValLasers: document.getElementById('res-val-lasers'),
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnShare: document.getElementById('btn-share'),
    btnChallenge: document.getElementById('btn-challenge'),
    btnSaveCard: document.getElementById('btn-save-card'),
    actionFeedback: document.getElementById('action-feedback'),
    linkMoreGames: document.getElementById('link-more-games'),
    linkHubFooter: document.getElementById('link-hub-footer'),
    legPrism: document.getElementById('leg-prism'),
    legLaser: document.getElementById('leg-laser'),
    legEmp: document.getElementById('leg-emp'),
    linkGuide: document.getElementById('link-guide'),
    guideTitle: document.getElementById('guide-title'),
    guideIntro: document.getElementById('guide-intro'),
    rule1T: document.getElementById('rule-1-t'),
    rule1P: document.getElementById('rule-1-p'),
    rule2T: document.getElementById('rule-2-t'),
    rule2P: document.getElementById('rule-2-p'),
    rule3T: document.getElementById('rule-3-t'),
    rule3P: document.getElementById('rule-3-p'),
    rule4T: document.getElementById('rule-4-t'),
    rule4P: document.getElementById('rule-4-p'),
    faqTitle: document.getElementById('faq-title'),
    faq1Q: document.getElementById('faq-1-q'),
    faq1A: document.getElementById('faq-1-a'),
    faq2Q: document.getElementById('faq-2-q'),
    faq2A: document.getElementById('faq-2-a'),
    faq3Q: document.getElementById('faq-3-q'),
    faq3A: document.getElementById('faq-3-a'),
    faq4Q: document.getElementById('faq-4-q'),
    faq4A: document.getElementById('faq-4-a'),
    footerCopy: document.getElementById('footer-copy'),
    btnResetData: document.getElementById('btn-reset-data')
  };

  const ctx = el.canvas.getContext('2d');
  const logoImg = new Image();
  logoImg.src = './assets/nangman_logo_wh_2.png';

  // Master Game State
  const state = {
    lang: I18N.detectInitialLang(),
    mode: 'raid', // 'raid' (15-Turn Daily Vault) | 'endless'
    seedDate: getTodayStr(),
    runSeedDate: getTodayStr(), // Locked per run so past challenge links never pollute today's Daily Vault
    challenge: null,
    records: loadRecords(),
    rng: mulberry32(1),

    phase: 'aim', // 'aim' | 'firing' | 'shifting' | 'gameover'
    hasPlayedShot: false,
    won: false,
    gameOverAt: 0,

    turn: 1,
    score: 0,
    orbCount: 5,
    pendingExtraOrbs: 0,
    maxTurnHits: 0,
    turnHits: 0,
    turnOvercharged: false,
    laserArmed: false,
    nextTurnLaser: false,
    lasersUsed: 0,
    prismsTriggered: 0,

    launcherX: W / 2,
    nextLauncherX: null,
    aimAngle: Math.PI / 2,
    isDragging: false,
    dragValid: false,
    dragStartX: 0,
    dragStartY: 0,
    dragCurX: 0,
    dragCurY: 0,

    launchQueue: 0,
    launchTimer: 0,
    firedFirstInTurn: false,
    turnElapsed: 0,
    fastMode: false,
    recalling: false,

    blocks: [],
    pickups: [],
    balls: [],
    particles: [],
    popups: [],
    beams: [],
    shockwaves: [],

    shiftProgress: 0,
    shakeTime: 0,
    shakeMag: 0,
    time: 0,
    toastTimer: 0,
    nextId: 1
  };

  function tr(key, vars) {
    return I18N.t(state.lang, key, vars);
  }

  function getOverchargeThreshold() {
    return Math.max(20, state.orbCount * 3);
  }

  function getRankInfo(score) {
    const ranks = I18N.DICT[state.lang].ranks || I18N.DICT.en.ranks;
    let current = ranks[0];
    let next = ranks[1] || null;
    for (let i = 0; i < ranks.length; i++) {
      if (score >= ranks[i].min) {
        current = ranks[i];
        next = ranks[i + 1] || null;
      }
    }
    return { current: current, next: next };
  }

  function cellRect(col, row, yOffset) {
    const pad = 3;
    return {
      x: PAD_X + col * CELL_W + pad,
      y: TOP_Y + row * CELL_H + pad + (yOffset || 0),
      w: CELL_W - pad * 2,
      h: CELL_H - pad * 2
    };
  }

  function cellCenter(col, row, yOffset) {
    return {
      x: PAD_X + (col + 0.5) * CELL_W,
      y: TOP_Y + (row + 0.5) * CELL_H + (yOffset || 0)
    };
  }

  // Toast helper
  function showToast(text, isPink) {
    el.eventToast.textContent = text;
    el.eventToast.classList.toggle('is-pink', !!isPink);
    el.eventToast.hidden = false;
    state.toastTimer = 2.0;
  }

  function addPopup(x, y, text, color, scale) {
    state.popups.push({
      x: x,
      y: y,
      text: text,
      color: color || '#00f5a0',
      scale: scale || 1,
      life: 0.85,
      maxLife: 0.85
    });
  }

  function addParticles(x, y, color, count, speed) {
    const n = Math.min(count || 10, 22);
    for (let i = 0; i < n; i++) {
      if (state.particles.length > 180) break;
      const a = Math.random() * Math.PI * 2;
      const sp = (speed || 150) * (0.4 + Math.random() * 0.85);
      state.particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 2 + Math.random() * 3.2,
        color: color,
        life: 0.35 + Math.random() * 0.28,
        maxLife: 0.63
      });
    }
  }

  function triggerShake(mag, dur) {
    state.shakeMag = Math.max(state.shakeMag, mag);
    state.shakeTime = Math.max(state.shakeTime, dur);
  }

  // Row / Opening Matrix Generator
  function pickUniqueCols(count, excludeCols) {
    const pool = [];
    for (let c = 0; c < COLS; c++) {
      if (!excludeCols || excludeCols.indexOf(c) === -1) pool.push(c);
    }
    const chosen = [];
    while (chosen.length < count && pool.length > 0) {
      const idx = Math.floor(state.rng() * pool.length);
      chosen.push(pool.splice(idx, 1)[0]);
    }
    return chosen;
  }

  function createBlock(col, row, hp, kind) {
    return {
      id: state.nextId++,
      col: col,
      row: row,
      hp: Math.max(1, Math.round(hp)),
      maxHp: Math.max(1, Math.round(hp)),
      kind: kind || 'normal', // 'normal' | 'armor' | 'vault' | 'emp'
      flash: 0,
      hitScale: 0
    };
  }

  function createPickup(col, row, kind) {
    return {
      id: state.nextId++,
      col: col,
      row: row,
      kind: kind, // 'prism' | 'orb'
      splitsLeft: kind === 'prism' ? MAX_PRISM_SPLITS : 0,
      used: false,
      pulse: state.rng() * Math.PI * 2
    };
  }

  function buildOpeningBoard() {
    state.blocks = [];
    state.pickups = [];

    // Row 1: Inviting top layer (4 neon blocks, 1 violet HP 6 + 3 mint HP 3..5)
    const r1Cols = pickUniqueCols(4);
    r1Cols.forEach(function (c, i) {
      const hp = i === 0 ? 6 : (3 + Math.floor(state.rng() * 3));
      state.blocks.push(createBlock(c, 1, hp, 'normal'));
    });

    // Row 2: Guaranteed Split Prism near center (cols 2..4) + guaranteed +1 Orb + 3 blocks
    const prismCol = 2 + Math.floor(state.rng() * 3);
    state.pickups.push(createPickup(prismCol, 2, 'prism'));
    const orbChoices = pickUniqueCols(1, [prismCol]);
    const orbCol = orbChoices[0];
    state.pickups.push(createPickup(orbCol, 2, 'orb'));

    const r2Blocks = pickUniqueCols(3, [prismCol, orbCol]);
    r2Blocks.forEach(function (c) {
      const hp = 2 + Math.floor(state.rng() * 3); // 2..4
      state.blocks.push(createBlock(c, 2, hp, 'normal'));
    });

    // Row 3: 3 crisp opening blocks with a clean alley to the Split Prism!
    const r3Blocks = pickUniqueCols(3, [prismCol]);
    r3Blocks.forEach(function (c) {
      const hp = 2 + Math.floor(state.rng() * 2); // 2..3
      state.blocks.push(createBlock(c, 3, hp, 'normal'));
    });
  }

  function spawnRowAtTop(turnNum) {
    const occupied = [];
    // Always place +1 Orb pickup (capped gently in late Endless so physics stays lively)
    if (state.orbCount < 28 || turnNum % 2 === 0) {
      const orbCol = Math.floor(state.rng() * COLS);
      state.pickups.push(createPickup(orbCol, 0, 'orb'));
      occupied.push(orbCol);
    }

    // Split Prism every 2 turns (and guaranteed on Turn 3, 5, 7, 9, 11, 13!)
    const wantsPrism = (turnNum % 2 === 1) || state.rng() < 0.35;
    if (wantsPrism) {
      const pCols = pickUniqueCols(1, occupied);
      if (pCols.length) {
        state.pickups.push(createPickup(pCols[0], 0, 'prism'));
        occupied.push(pCols[0]);
      }
    }

    // Determine block count & HP scaling by mode and turn
    let blockCount;
    let baseHp;
    if (state.mode === 'raid') {
      if (turnNum <= 5) {
        blockCount = 3 + (state.rng() < 0.5 ? 1 : 0);
        baseHp = Math.round(state.orbCount * 0.72 + turnNum * 0.95);
      } else if (turnNum <= 10) {
        blockCount = 4 + (state.rng() < 0.5 ? 1 : 0);
        baseHp = Math.round(state.orbCount * 1.48 + turnNum * 2.00);
      } else {
        blockCount = 5;
        baseHp = Math.round(state.orbCount * 1.85 + turnNum * 2.45);
      }
    } else {
      // Endless escalates sharply so games climax within 2~3 minutes
      blockCount = Math.min(5, 3 + Math.floor(turnNum / 3) + (state.rng() < 0.5 ? 1 : 0));
      baseHp = Math.round(Math.pow(turnNum, 1.42) * 1.65 + state.orbCount * 1.25);
    }

    const avail = COLS - occupied.length;
    const count = Math.min(avail, blockCount);
    const cols = pickUniqueCols(count, occupied);

    // Spawn 1 EMP Bomb Core on Turn 4, 7, 10, 13 (or every 3 turns in endless)
    const spawnEmp = (turnNum >= 4 && (turnNum - 1) % 3 === 0);

    cols.forEach(function (c, idx) {
      const jitter = 0.8 + state.rng() * 0.4;
      let hp = Math.max(2, Math.round(baseHp * jitter));
      let kind = 'normal';

      if (spawnEmp && idx === 0) {
        kind = 'emp';
        hp = Math.max(2, Math.round(baseHp * 0.62));
      } else if (state.mode === 'raid' && turnNum >= 11 && idx === (spawnEmp ? 1 : 0)) {
        kind = 'vault';
        hp = Math.round(baseHp * 1.25);
      } else if (turnNum >= 6 && state.rng() < 0.24) {
        kind = 'armor';
        hp = Math.round(baseHp * 1.32);
      }

      state.blocks.push(createBlock(c, 0, hp, kind));
    });
  }

  // Damage & Destruction
  function damageBlock(block, dmg, isLaserHit, fromEmp) {
    if (!block || block.hp <= 0) return;
    const actual = Math.min(block.hp, dmg);
    block.hp -= actual;
    block.flash = 1;
    block.hitScale = 1;

    state.turnHits += 1;
    const mult = block.kind === 'vault' ? 2 : block.kind === 'armor' ? 1.5 : 1;
    state.score += Math.round(10 * mult * (isLaserHit ? 1.5 : 1));

    // Check Overcharge Threshold: max(20, orbCount * 3)
    const thresh = getOverchargeThreshold();
    if (!state.turnOvercharged && state.turnHits >= thresh) {
      state.turnOvercharged = true;
      const isFinalRaidTurn = state.mode === 'raid' && state.turn >= RAID_MAX_TURNS;
      if (isFinalRaidTurn) {
        state.score += 300;
        SFX.overcharge();
        showToast(tr('toastFinalOvercharge'), false);
        addPopup(W / 2, H * 0.42, '+300 OVERCHARGE!', '#00f5a0', 1.15);
      } else {
        state.nextTurnLaser = true;
        SFX.overcharge();
        showToast(tr('toastOvercharge'), false);
      }
      triggerShake(4, 0.18);
    }

    const pos = cellCenter(block.col, block.row);
    if (block.hp <= 0) {
      const destroyBonus = block.kind === 'vault' ? 90 : block.kind === 'armor' ? 45 : 25;
      state.score += destroyBonus;
      const color = block.kind === 'vault' ? '#ff2e97'
        : block.kind === 'emp' ? '#ff7b29'
        : block.kind === 'armor' ? '#b967ff'
        : '#00f5a0';
      addParticles(pos.x, pos.y, color, 14, 180);
      SFX.breakBlock(block.kind === 'vault');

      if (block.kind === 'emp' && !fromEmp) {
        triggerEmpBlast(block.col, block.row);
      }
    } else {
      addParticles(pos.x, pos.y, isLaserHit ? '#00f5a0' : '#ff2e97', 3, 95);
      SFX.hit(state.turnHits);
    }

    updateHud();
  }

  function triggerEmpBlast(col, row) {
    const center = cellCenter(col, row);
    state.shockwaves.push({
      x: center.x,
      y: center.y,
      r: 8,
      maxR: CELL_W * 1.85,
      color: '#ff7b29',
      life: 0.36,
      maxLife: 0.36
    });
    SFX.emp();
    triggerShake(6, 0.24);
    addPopup(center.x, center.y - 8, tr('toastEmp'), '#ff7b29', 1.05);

    const blastDmg = Math.max(4, Math.ceil(state.turn * 0.9) + 2);
    const targets = state.blocks.slice();
    for (let i = 0; i < targets.length; i++) {
      const b = targets[i];
      if (b.hp <= 0) continue;
      if (Math.abs(b.col - col) <= 1 && Math.abs(b.row - row) <= 1) {
        damageBlock(b, blastDmg, false, true);
      }
    }
  }

  function triggerColumnLaser(col) {
    const cx = PAD_X + (col + 0.5) * CELL_W;
    state.beams.push({
      x: cx,
      y1: TOP_Y,
      y2: LAUNCH_Y,
      width: CELL_W * 0.62,
      color: '#00f5a0',
      life: 0.42,
      maxLife: 0.42
    });
    SFX.laserBeam();
    triggerShake(6.5, 0.25);

    const colDmg = Math.max(4, Math.ceil(state.turn * 0.95) + 2);
    const targets = state.blocks.slice();
    for (let i = 0; i < targets.length; i++) {
      const b = targets[i];
      if (b.hp > 0 && b.col === col) {
        damageBlock(b, colDmg, true, false);
      }
    }
  }

  // Firing & Ball Physics
  function startFiring(angle) {
    if (state.phase !== 'aim') return;
    SFX.unlock();

    state.aimAngle = clamp(angle, MIN_ANGLE, MAX_ANGLE);
    state.hasPlayedShot = true;
    el.aimHint.classList.add('is-hidden');

    state.phase = 'firing';
    state.turnHits = 0;
    state.turnOvercharged = false;
    state.nextTurnLaser = false;
    state.pendingExtraOrbs = 0;
    state.nextLauncherX = null;
    state.launchQueue = state.orbCount;
    state.launchTimer = 0;
    state.firedFirstInTurn = false;
    state.turnElapsed = 0;
    state.recalling = false;
    state.balls = [];

    el.flightDock.hidden = false;
    updateSpeedButton();
    updateHud();
  }

  function spawnOrb(isLaser) {
    const vx = Math.cos(state.aimAngle) * BASE_SPEED;
    const vy = -Math.sin(state.aimAngle) * BASE_SPEED;
    state.balls.push({
      x: state.launcherX,
      y: LAUNCH_Y,
      vx: vx,
      vy: vy,
      isLaser: !!isLaser,
      isSplit: false,
      columnFired: false,
      hitIds: {},
      prismIds: {},
      trail: [],
      done: false
    });
    if (isLaser) {
      state.lasersUsed += 1;
    }
    SFX.fire(isLaser);
  }

  function triggerRecall() {
    if (state.phase !== 'firing') return;
    state.recalling = true;
    state.launchQueue = 0;
    if (state.nextLauncherX === null) {
      state.nextLauncherX = state.launcherX;
    }
    for (let i = 0; i < state.balls.length; i++) {
      const b = state.balls[i];
      if (b.done) continue;
      if (b.isSplit) {
        b.done = true;
      } else {
        const dx = state.nextLauncherX - b.x;
        const dy = LAUNCH_Y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        b.vx = (dx / d) * 1400;
        b.vy = (dy / d) * 1400;
      }
    }
  }

  function stepBalls(dt) {
    state.turnElapsed += dt;

    // Launch remaining orbs in queue
    if (state.launchQueue > 0 && !state.recalling) {
      state.launchTimer -= dt;
      while (state.launchQueue > 0 && state.launchTimer <= 0) {
        const useLaser = !state.firedFirstInTurn && state.laserArmed;
        state.firedFirstInTurn = true;
        if (useLaser) {
          state.laserArmed = false;
        }
        spawnOrb(useLaser);
        state.launchQueue -= 1;
        state.launchTimer += FIRE_INTERVAL;
      }
    }

    // Hard turn duration cap: auto-recall stalled orbs so turns stay crisp
    if (state.turnElapsed >= MAX_TURN_DURATION && !state.recalling && state.launchQueue <= 0) {
      triggerRecall();
      showToast(tr('toastAutoRecall'), false);
    }

    // Speed multiplier (manual 2x or automatic anti-stall boost)
    let speedMult = state.fastMode ? 1.85 : 1.0;
    if (state.turnElapsed > 9.5) speedMult = Math.max(speedMult, 2.5);
    else if (state.turnElapsed > 5.0) speedMult = Math.max(speedMult, 1.75);

    const subDt = (dt * (state.recalling ? 1 : speedMult)) / SUBSTEPS;
    const minLeft = PAD_X + BALL_R;
    const maxRight = W - PAD_X - BALL_R;
    const minTop = TOP_Y + BALL_R;

    for (let s = 0; s < SUBSTEPS; s++) {
      for (let i = 0; i < state.balls.length; i++) {
        const b = state.balls[i];
        if (b.done) continue;

        b.x += b.vx * subDt;
        b.y += b.vy * subDt;

        // Recall arrival check
        if (state.recalling) {
          if (b.y >= LAUNCH_Y - 6) {
            b.done = true;
          }
          continue;
        }

        // Outer Vault Wall Bounces
        let wallHit = false;
        if (b.x < minLeft) {
          b.x = minLeft;
          b.vx = Math.abs(b.vx);
          wallHit = true;
        } else if (b.x > maxRight) {
          b.x = maxRight;
          b.vx = -Math.abs(b.vx);
          wallHit = true;
        }
        if (b.y < minTop) {
          b.y = minTop;
          b.vy = Math.abs(b.vy);
          wallHit = true;
        }

        if (wallHit) {
          // Reset per-pass laser hit set on outer wall bank so a banked laser can hit blocks on return
          if (b.isLaser) b.hitIds = {};
          // Prevent flat horizontal endless loops
          const spd = Math.hypot(b.vx, b.vy) || BASE_SPEED;
          if (Math.abs(b.vy) < spd * 0.16) {
            b.vy = (b.vy >= 0 ? 1 : -1) * spd * 0.18;
            const newVx = Math.sqrt(Math.max(1, spd * spd - b.vy * b.vy));
            b.vx = (b.vx >= 0 ? 1 : -1) * newVx;
          }
        }

        // Floor Return Check
        if (b.y >= LAUNCH_Y) {
          b.done = true;
          if (!b.isSplit && state.nextLauncherX === null) {
            state.nextLauncherX = clamp(b.x, PAD_X + 20, W - PAD_X - 20);
          }
          continue;
        }

        // Pickup Interactions (Split Prism & +1 Orb)
        for (let p = 0; p < state.pickups.length; p++) {
          const pk = state.pickups[p];
          if (pk.used) continue;
          const pc = cellCenter(pk.col, pk.row);
          const dist = Math.hypot(b.x - pc.x, b.y - pc.y);

          if (pk.kind === 'orb' && dist < BALL_R + 13) {
            pk.used = true;
            state.pendingExtraOrbs += 1;
            SFX.pickup();
            addParticles(pc.x, pc.y, '#00f5a0', 10, 140);
            addPopup(pc.x, pc.y - 6, '+1 ORB', '#00f5a0', 0.95);
          } else if (pk.kind === 'prism' && pk.splitsLeft > 0 && dist < BALL_R + 15) {
            if (!b.prismIds[pk.id]) {
              b.prismIds[pk.id] = true;
              if (state.balls.length < MAX_ACTIVE_BALLS) {
                pk.splitsLeft -= 1;
                state.prismsTriggered += 1;
                const baseAng = Math.atan2(b.vy, b.vx);
                const spd = Math.hypot(b.vx, b.vy) || BASE_SPEED;
                const spread = 0.28; // ~16 deg divergence
                b.vx = Math.cos(baseAng - spread * 0.5) * spd;
                b.vy = Math.sin(baseAng - spread * 0.5) * spd;

                const twinAng = baseAng + spread;
                state.balls.push({
                  x: pc.x + Math.cos(twinAng) * 6,
                  y: pc.y + Math.sin(twinAng) * 6,
                  vx: Math.cos(twinAng) * spd,
                  vy: Math.sin(twinAng) * spd,
                  isLaser: false,
                  isSplit: true,
                  columnFired: false,
                  hitIds: {},
                  prismIds: (function () { const m = {}; m[pk.id] = true; return m; })(),
                  trail: [],
                  done: false
                });
                SFX.prism();
                addParticles(pc.x, pc.y, '#ff2e97', 8, 130);
                if (pk.splitsLeft === MAX_PRISM_SPLITS - 1) {
                  addPopup(pc.x, pc.y - 10, tr('toastSplit'), '#ff2e97', 0.95);
                }
              }
            }
          }
        }

        // Circle vs AABB Block Collisions
        for (let k = 0; k < state.blocks.length; k++) {
          const blk = state.blocks[k];
          if (blk.hp <= 0) continue;
          const rect = cellRect(blk.col, blk.row);
          const closestX = clamp(b.x, rect.x, rect.x + rect.w);
          const closestY = clamp(b.y, rect.y, rect.y + rect.h);
          const dx = b.x - closestX;
          const dy = b.y - closestY;
          const d2 = dx * dx + dy * dy;

          if (d2 < BALL_R * BALL_R) {
            if (b.isLaser) {
              // Piercing Laser Orb slices straight through blocks + fires full-column plasma beam!
              if (!b.hitIds[blk.id]) {
                b.hitIds[blk.id] = true;
                const pierceDmg = Math.max(4, Math.ceil(state.turn * 1.1) + 2);
                damageBlock(blk, pierceDmg, true, false);
                if (!b.columnFired) {
                  b.columnFired = true;
                  triggerColumnLaser(blk.col);
                }
              }
              continue;
            }

            // Standard Ricochet Reflection + Depenetration
            const dist = Math.sqrt(d2);
            let nx, ny;
            if (dist > 0.0001) {
              nx = dx / dist;
              ny = dy / dist;
              const overlap = BALL_R - dist;
              b.x += nx * (overlap + 0.25);
              b.y += ny * (overlap + 0.25);
            } else {
              // Center inside rect fallback
              const cx = rect.x + rect.w / 2;
              const cy = rect.y + rect.h / 2;
              const ox = rect.w / 2 - Math.abs(b.x - cx);
              const oy = rect.h / 2 - Math.abs(b.y - cy);
              if (ox < oy) {
                nx = b.x < cx ? -1 : 1;
                ny = 0;
              } else {
                nx = 0;
                ny = b.y < cy ? -1 : 1;
              }
            }

            const dot = b.vx * nx + b.vy * ny;
            if (dot < 0) {
              b.vx -= 2 * dot * nx;
              b.vy -= 2 * dot * ny;
            }
            // Guard against ultra-flat trajectory
            const spd = Math.hypot(b.vx, b.vy) || BASE_SPEED;
            if (Math.abs(b.vy) < spd * 0.14) {
              b.vy = (b.vy >= 0 ? 1 : -1) * spd * 0.16;
              b.vx = (b.vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, spd * spd - b.vy * b.vy));
            }

            damageBlock(blk, 1, false, false);
            break; // One reflection per substep
          }
        }
      }
    }

    // Record neon orb trails once per visual frame
    for (let i = 0; i < state.balls.length; i++) {
      const b = state.balls[i];
      if (b.done) continue;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > (b.isLaser ? 11 : 6)) b.trail.shift();
    }

    // Remove dead blocks & finished balls
    state.blocks = state.blocks.filter(function (blk) { return blk.hp > 0; });
    state.balls = state.balls.filter(function (b) { return !b.done; });

    // Check Turn Completion
    if (state.launchQueue <= 0 && state.balls.length === 0) {
      finishTurn();
    }
  }

  function finishTurn() {
    el.flightDock.hidden = true;
    state.recalling = false;
    state.maxTurnHits = Math.max(state.maxTurnHits, state.turnHits);

    // Apply collected orbs & overcharge laser for next turn
    state.orbCount += state.pendingExtraOrbs;
    state.pendingExtraOrbs = 0;
    state.laserArmed = state.nextTurnLaser;
    state.nextTurnLaser = false;

    if (state.nextLauncherX !== null) {
      state.launcherX = state.nextLauncherX;
      state.nextLauncherX = null;
    }

    // Full Board Wipe Bonus!
    if (state.blocks.length === 0) {
      state.score += 500;
      showToast(tr('toastFullWipe'), false);
      addPopup(W / 2, H * 0.35, '+500 WIPE!', '#00f5a0', 1.25);
      SFX.overcharge();
    }

    // Clean up used pickups & expended prisms
    state.pickups = state.pickups.filter(function (pk) {
      if (pk.used) return false;
      if (pk.kind === 'prism' && pk.splitsLeft < MAX_PRISM_SPLITS) return false; // Triggered prisms dissolve cleanly after turn
      return true;
    });

    // Check 15-Turn Raid Victory BEFORE shifting!
    if (state.mode === 'raid' && state.turn >= RAID_MAX_TURNS) {
      // Clear any leftover armed laser flag on the final turn so HUD doesn't say "next shot"
      state.laserArmed = false;
      state.nextTurnLaser = false;
      // Bonus points for completing the 15-turn raid cleanly
      state.score += 400;
      finalizeGameOver(true);
      return;
    }

    // Advance to next turn & begin smooth row shift
    state.turn += 1;
    state.phase = 'shifting';
    state.shiftProgress = 0;

    // Announce layer transitions in 15-Turn Raid
    if (state.mode === 'raid') {
      if (state.turn === 6) showToast(tr('toastLayer2'), true);
      else if (state.turn === 11) showToast(tr('toastLayer3'), true);
    }

    updateHud();
  }

  function completeShift() {
    // Shift existing blocks & pickups down by 1 row
    for (let i = 0; i < state.blocks.length; i++) {
      state.blocks[i].row += 1;
    }
    state.pickups = state.pickups.filter(function (pk) {
      pk.row += 1;
      return pk.row < BREACH_ROW;
    });

    // Spawn new top row at row 0
    spawnRowAtTop(state.turn);

    // Check Lockdown (any block reached BREACH_ROW)
    const breached = state.blocks.some(function (b) { return b.row >= BREACH_ROW; });
    if (breached) {
      finalizeGameOver(false);
      return;
    }

    state.phase = 'aim';
    state.turnHits = 0;
    updateHud();
  }

  function finalizeGameOver(won) {
    state.phase = 'gameover';
    state.won = !!won;
    state.gameOverAt = performance.now();
    el.flightDock.hidden = true;

    if (won) SFX.win();
    else SFX.fail();

    // Update Local High Scores & Daily Streak (strictly attributed to runSeedDate!)
    const rec = state.records;
    const today = getTodayStr();
    if (state.mode === 'raid') {
      const prev = Number(rec.bestDaily[state.runSeedDate]) || 0;
      if (state.score > prev) {
        rec.bestDaily[state.runSeedDate] = state.score;
      }
      if (state.runSeedDate === today) {
        if (rec.lastDailyDate === today) {
          rec.streak = Math.max(1, Number(rec.streak) || 1);
        } else if (isYesterday(rec.lastDailyDate, today)) {
          rec.streak = (Number(rec.streak) || 0) + 1;
          rec.lastDailyDate = today;
        } else {
          rec.streak = 1;
          rec.lastDailyDate = today;
        }
      }
    } else {
      if (state.score > rec.bestEndless) {
        rec.bestEndless = state.score;
      }
    }
    saveRecords(rec);
    updateHud();
    renderResultSheet();
    el.resultLayer.hidden = false;
  }

  function getActiveStreak() {
    const rec = state.records;
    const today = getTodayStr();
    const s = Number(rec.streak) || 0;
    if (s <= 0) return 0;
    if (rec.lastDailyDate === today || isYesterday(rec.lastDailyDate, today)) {
      return s;
    }
    return 0;
  }

  function renderResultSheet() {
    const rankInfo = getRankInfo(state.score);
    const isRaid = state.mode === 'raid';

    el.resultStatus.textContent = isRaid
      ? (state.won ? tr('statusWin') : tr('statusFail'))
      : tr('statusEndless');
    el.resultStatus.classList.toggle('is-fail', isRaid && !state.won);
    el.resultHeading.textContent = rankInfo.current.name;
    el.resultModeTag.textContent = isRaid
      ? tr('tagDaily', { date: state.runSeedDate })
      : tr('tagEndless', { turns: state.turn });

    const activeStreak = getActiveStreak();
    if (activeStreak > 0) {
      el.resultStreak.textContent = tr('streakBadge', { n: activeStreak });
      el.resultStreak.hidden = false;
    } else {
      el.resultStreak.hidden = true;
    }

    el.resValScore.textContent = state.score.toLocaleString();
    el.resValHits.textContent = String(state.maxTurnHits);
    el.resValTurns.textContent = isRaid ? (state.turn + '/' + RAID_MAX_TURNS) : String(state.turn);
    el.resValLasers.textContent = String(state.lasersUsed);

    // Next Rank Motivation Banner
    if (rankInfo.next) {
      const diff = Math.max(1, rankInfo.next.min - state.score);
      el.resultNextGoal.textContent = tr('nextRank', {
        rank: rankInfo.next.name,
        pts: diff.toLocaleString()
      });
    } else {
      el.resultNextGoal.textContent = tr('maxRankReached', { rank: rankInfo.current.name });
    }
    el.resultNextGoal.hidden = false;

    // Friend Challenge Verdict
    if (state.challenge && state.challenge.mode === state.mode) {
      const yours = state.score;
      const theirs = state.challenge.score;
      el.vsBox.hidden = false;
      if (yours > theirs) {
        el.vsBox.classList.remove('is-loss');
        el.vsBox.textContent = tr('vsWin', {
          yours: yours.toLocaleString(),
          theirs: theirs.toLocaleString(),
          diff: (yours - theirs).toLocaleString()
        });
      } else if (yours === theirs) {
        el.vsBox.classList.remove('is-loss');
        el.vsBox.textContent = tr('vsTie', { yours: yours.toLocaleString() });
      } else {
        el.vsBox.classList.add('is-loss');
        el.vsBox.textContent = tr('vsLose', {
          yours: yours.toLocaleString(),
          theirs: theirs.toLocaleString(),
          diff: (theirs - yours).toLocaleString()
        });
      }
    } else {
      el.vsBox.hidden = true;
    }

    el.actionFeedback.textContent = '';
  }

  // Raycast Aiming Preview (with 1st Wall Bounce Reflection)
  function computeAimPreview(angle) {
    const pts = [{ x: state.launcherX, y: LAUNCH_Y }];
    let x = state.launcherX;
    let y = LAUNCH_Y;
    let dx = Math.cos(angle);
    let dy = -Math.sin(angle);
    const step = 4;
    let bounces = 0;
    const maxSteps = 150;

    for (let i = 0; i < maxSteps; i++) {
      x += dx * step;
      y += dy * step;

      // Wall bounce
      if (x <= PAD_X + BALL_R) {
        x = PAD_X + BALL_R;
        pts.push({ x: x, y: y });
        dx = Math.abs(dx);
        bounces += 1;
        if (bounces > 1) break;
      } else if (x >= W - PAD_X - BALL_R) {
        x = W - PAD_X - BALL_R;
        pts.push({ x: x, y: y });
        dx = -Math.abs(dx);
        bounces += 1;
        if (bounces > 1) break;
      }
      if (y <= TOP_Y + BALL_R) {
        y = TOP_Y + BALL_R;
        pts.push({ x: x, y: y });
        break;
      }

      // Stop preview at first block hit (unless laser is armed, which pierces!)
      if (!state.laserArmed) {
        let hitBlock = false;
        for (let k = 0; k < state.blocks.length; k++) {
          const blk = state.blocks[k];
          if (blk.hp <= 0) continue;
          const r = cellRect(blk.col, blk.row);
          if (x + BALL_R > r.x && x - BALL_R < r.x + r.w && y + BALL_R > r.y && y - BALL_R < r.y + r.h) {
            pts.push({ x: x, y: y });
            hitBlock = true;
            break;
          }
        }
        if (hitBlock) break;
      }

      if (bounces === 1 && i > 95) {
        pts.push({ x: x, y: y });
        break;
      }
    }

    if (pts.length === 1 || Math.hypot(pts[pts.length - 1].x - x, pts[pts.length - 1].y - y) > 2) {
      pts.push({ x: x, y: y });
    }
    return pts;
  }

  // Rendering Engine
  function blockColorByHp(blk) {
    if (blk.kind === 'vault') return { stroke: '#ff2e97', fill: 'rgba(255, 46, 151, 0.34)', core: '#ffc020', text: '#ffffff' };
    if (blk.kind === 'emp') return { stroke: '#ff7b29', fill: 'rgba(255, 123, 41, 0.34)', core: '#ffae42', text: '#fff5eb' };
    if (blk.kind === 'armor') return { stroke: '#d946ef', fill: 'rgba(185, 103, 255, 0.28)', core: '#f0abfc', text: '#ffffff' };
    // Normal blocks avoid EMP orange (#ff7b29) so EMP cores stay unmistakable in high-HP turns
    if (blk.hp <= 6) return { stroke: '#00f5a0', fill: 'rgba(0, 245, 160, 0.20)', core: '#00f5a0', text: '#e6fff5' };
    if (blk.hp <= 16) return { stroke: '#38bdf8', fill: 'rgba(56, 189, 248, 0.22)', core: '#38bdf8', text: '#e0f7ff' };
    if (blk.hp <= 30) return { stroke: '#b967ff', fill: 'rgba(185, 103, 255, 0.24)', core: '#b967ff', text: '#f6ebff' };
    return { stroke: '#f43f5e', fill: 'rgba(244, 63, 94, 0.28)', core: '#f43f5e', text: '#ffe8ed' };
  }

  function drawChamferRect(c, x, y, w, h, cut) {
    c.beginPath();
    c.moveTo(x + cut, y);
    c.lineTo(x + w - cut, y);
    c.lineTo(x + w, y + cut);
    c.lineTo(x + w, y + h - cut);
    c.lineTo(x + w - cut, y + h);
    c.lineTo(x + cut, y + h);
    c.lineTo(x, y + h - cut);
    c.lineTo(x, y + cut);
    c.closePath();
  }

  function render() {
    ctx.save();
    // Apply micro screen shake
    if (state.shakeTime > 0) {
      const sx = (Math.random() - 0.5) * state.shakeMag * 2;
      const sy = (Math.random() - 0.5) * state.shakeMag * 2;
      ctx.translate(sx, sy);
    }

    // Background Vault Matrix
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#140424');
    bgGrad.addColorStop(0.75, '#0b0214');
    bgGrad.addColorStop(1, '#1c0530');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle Matrix Grid Lines
    ctx.strokeStyle = 'rgba(185, 103, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let c = 0; c <= COLS; c++) {
      const gx = PAD_X + c * CELL_W;
      ctx.beginPath();
      ctx.moveTo(gx, TOP_Y);
      ctx.lineTo(gx, BREACH_Y);
      ctx.stroke();
    }
    for (let r = 0; r <= BREACH_ROW; r++) {
      const gy = TOP_Y + r * CELL_H;
      ctx.beginPath();
      ctx.moveTo(PAD_X, gy);
      ctx.lineTo(W - PAD_X, gy);
      ctx.stroke();
    }

    // Synthwave Perspective Horizon Floor below Breach Line
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 46, 151, 0.20)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 5; i++) {
      const py = BREACH_Y + Math.pow(i / 5, 1.5) * (H - BREACH_Y);
      ctx.beginPath();
      ctx.moveTo(PAD_X, py);
      ctx.lineTo(W - PAD_X, py);
      ctx.stroke();
    }
    for (let c = -3; c <= 3; c++) {
      const topX = W / 2 + c * 46;
      const botX = W / 2 + c * 86;
      ctx.beginPath();
      ctx.moveTo(topX, BREACH_Y);
      ctx.lineTo(botX, H);
      ctx.stroke();
    }
    ctx.restore();

    // Outer Vault Side Rails
    ctx.strokeStyle = state.laserArmed ? 'rgba(0, 245, 160, 0.55)' : 'rgba(255, 46, 151, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(PAD_X, TOP_Y, W - PAD_X * 2, BREACH_Y - TOP_Y);

    // Breach Danger Line (pulsing stronger if any block is on Row 7!)
    const dangerActive = state.blocks.some(function (b) { return b.row >= BREACH_ROW - 1; });
    const pulseAlpha = dangerActive ? (0.55 + Math.sin(state.time * 10) * 0.35) : 0.32;
    ctx.save();
    ctx.strokeStyle = dangerActive ? 'rgba(255, 46, 151, ' + pulseAlpha.toFixed(2) + ')' : 'rgba(217, 70, 239, 0.35)';
    ctx.lineWidth = dangerActive ? 2.5 : 1.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(PAD_X, BREACH_Y);
    ctx.lineTo(W - PAD_X, BREACH_Y);
    ctx.stroke();
    ctx.restore();

    const shiftY = state.phase === 'shifting' ? state.shiftProgress * CELL_H : 0;

    // Draw Firewall Blocks
    for (let i = 0; i < state.blocks.length; i++) {
      const blk = state.blocks[i];
      const rect = cellRect(blk.col, blk.row, shiftY);
      const pal = blockColorByHp(blk);
      const shrink = blk.hitScale > 0 ? blk.hitScale * 2.5 : 0;
      const rx = rect.x + shrink;
      const ry = rect.y + shrink;
      const rw = rect.w - shrink * 2;
      const rh = rect.h - shrink * 2;

      ctx.save();
      drawChamferRect(ctx, rx, ry, rw, rh, blk.kind === 'armor' ? 9 : 6);
      ctx.fillStyle = blk.flash > 0.15 ? 'rgba(255, 255, 255, 0.65)' : pal.fill;
      ctx.fill();
      ctx.lineWidth = blk.row >= BREACH_ROW - 1 ? 2.4 : 1.8;
      ctx.strokeStyle = blk.row >= BREACH_ROW - 1 && Math.sin(state.time * 12) > 0 ? '#ffffff' : pal.stroke;
      ctx.stroke();

      // Special Core Details
      if (blk.kind === 'armor') {
        drawChamferRect(ctx, rx + 4, ry + 4, rw - 8, rh - 8, 5);
        ctx.strokeStyle = 'rgba(240, 171, 252, 0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (blk.kind === 'vault') {
        ctx.strokeStyle = '#ffc020';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(rx + 4, ry + 4, rw - 8, rh - 8);
      } else if (blk.kind === 'emp') {
        const cx = rx + rw / 2;
        const cy = ry + rh / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 14 + Math.sin(state.time * 7) * 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 123, 41, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Monospace HP Number
      ctx.fillStyle = blk.flash > 0.25 ? '#0b0214' : pal.text;
      ctx.font = '800 15px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(blk.hp), rx + rw / 2, ry + rh / 2 + 1);

      if (blk.kind === 'emp') {
        ctx.font = '700 8px ui-monospace, Consolas, monospace';
        ctx.fillStyle = '#ffcf9e';
        ctx.fillText('EMP', rx + rw / 2, ry + 9);
      } else if (blk.kind === 'vault') {
        ctx.font = '700 8px ui-monospace, Consolas, monospace';
        ctx.fillStyle = '#ffd666';
        ctx.fillText('2×', rx + rw / 2, ry + 9);
      }
      ctx.restore();
    }

    // Draw Pickups (Split Prisms & +1 Orb Nodes)
    for (let p = 0; p < state.pickups.length; p++) {
      const pk = state.pickups[p];
      if (pk.used) continue;
      const pc = cellCenter(pk.col, pk.row, shiftY);
      const pulse = Math.sin(state.time * 5 + pk.pulse);

      ctx.save();
      ctx.translate(pc.x, pc.y);
      if (pk.kind === 'prism') {
        // Rotating Holographic Diamond Split Prism
        const r = 14 + pulse * 1.6;
        ctx.rotate(state.time * 0.85);
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 46, 151, 0.28)';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#00f5a0';
        ctx.stroke();

        // Inner White Prism Core
        ctx.rotate(-state.time * 1.7);
        const ir = 6.5;
        ctx.beginPath();
        ctx.moveTo(0, -ir);
        ctx.lineTo(ir, 0);
        ctx.lineTo(0, ir);
        ctx.lineTo(-ir, 0);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else {
        // +1 Orb Node
        const r = 11 + pulse * 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0, 245, 160, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 245, 160, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#00f5a0';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 10px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+1', 0, 0.5);
      }
      ctx.restore();
    }

    // Draw Full-Column Plasma Laser Beams
    for (let i = 0; i < state.beams.length; i++) {
      const bm = state.beams[i];
      const alpha = bm.life / bm.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createLinearGradient(bm.x - bm.width / 2, 0, bm.x + bm.width / 2, 0);
      g.addColorStop(0, 'rgba(0, 245, 160, 0)');
      g.addColorStop(0.35, 'rgba(0, 245, 160, 0.75)');
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(0.65, 'rgba(0, 245, 160, 0.75)');
      g.addColorStop(1, 'rgba(0, 245, 160, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(bm.x - bm.width / 2, bm.y1, bm.width, bm.y2 - bm.y1);
      ctx.restore();
    }

    // Draw EMP Shockwaves
    for (let i = 0; i < state.shockwaves.length; i++) {
      const sw = state.shockwaves[i];
      const t = 1 - sw.life / sw.maxLife;
      const r = sw.r + (sw.maxR - sw.r) * t;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 5 * (1 - t) + 1;
      ctx.stroke();
      ctx.restore();
    }

    // Draw Aiming Preview Ray (Active drag OR gentle idle ghost guide on Turn 1!)
    if (state.phase === 'aim') {
      const showLive = state.isDragging && state.dragValid;
      const showIdleGuide = !state.hasPlayedShot && !state.isDragging;
      if (showLive || showIdleGuide) {
        const previewAngle = showLive
          ? state.aimAngle
          : (Math.PI / 2 + Math.sin(state.time * 1.45) * 0.34);
        const pts = computeAimPreview(previewAngle);

        ctx.save();
        ctx.strokeStyle = state.laserArmed ? '#00f5a0' : (showLive ? '#ff5db1' : 'rgba(0, 245, 160, 0.52)');
        ctx.lineWidth = state.laserArmed ? 3 : 2.2;
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = -state.time * 42;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();

        // Target reticle at tip
        const tip = pts[pts.length - 1];
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = state.laserArmed ? '#00f5a0' : '#ff2e97';
        ctx.fill();
        ctx.restore();
      }
    }

    // Draw Active Balls & Neon Trails
    for (let i = 0; i < state.balls.length; i++) {
      const b = state.balls[i];
      const baseColor = b.isLaser ? '#00f5a0' : b.isSplit ? '#ff2e97' : '#d8b4fe';

      // Trail
      for (let t = 0; t < b.trail.length; t++) {
        const tp = b.trail[t];
        const frac = (t + 1) / (b.trail.length + 1);
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, BALL_R * frac * (b.isLaser ? 1.15 : 0.8), 0, Math.PI * 2);
        ctx.fillStyle = baseColor;
        ctx.globalAlpha = frac * 0.42;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Orb Glow + Core
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.isLaser ? BALL_R + 3 : BALL_R + 1.5, 0, Math.PI * 2);
      ctx.fillStyle = b.isLaser ? 'rgba(0, 245, 160, 0.45)' : b.isSplit ? 'rgba(255, 46, 151, 0.4)' : 'rgba(185, 103, 255, 0.35)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.isLaser ? BALL_R + 0.8 : BALL_R, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = baseColor;
      ctx.stroke();
    }

    // Draw Pulse Orb Hacking Drone at Launcher Position
    const lx = state.nextLauncherX !== null ? state.nextLauncherX : state.launcherX;
    ctx.save();
    ctx.translate(lx, LAUNCH_Y);
    const droneColor = state.laserArmed ? '#00f5a0' : '#ff2e97';

    // Outer rotating radar arc
    ctx.save();
    ctx.rotate(state.time * (state.laserArmed ? 3.5 : 1.4));
    ctx.strokeStyle = droneColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 0.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 15, Math.PI, Math.PI * 1.65);
    ctx.stroke();
    ctx.restore();

    // Inner drone ring + white core
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = state.laserArmed ? 'rgba(0, 245, 160, 0.32)' : 'rgba(255, 46, 151, 0.25)';
    ctx.fill();
    ctx.strokeStyle = state.laserArmed ? '#00f5a0' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Orb Count Badge below launcher
    const remain = state.phase === 'firing' ? state.launchQueue : state.orbCount;
    if (remain > 0) {
      ctx.fillStyle = state.laserArmed ? '#00f5a0' : '#e9d5ff';
      ctx.font = '800 11px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('×' + remain + (state.laserArmed ? ' LASER' : ''), 0, 28);
    }
    ctx.restore();

    // Draw Particles
    for (let i = 0; i < state.particles.length; i++) {
      const pt = state.particles[i];
      ctx.save();
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }

    // Draw Floating Popups
    for (let i = 0; i < state.popups.length; i++) {
      const pp = state.popups[i];
      const frac = clamp(pp.life / pp.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = frac;
      ctx.font = '800 ' + Math.round(12 * pp.scale) + 'px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090112';
      ctx.fillText(pp.text, pp.x + 1, pp.y + 1);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }

    ctx.restore();
  }

  // Main Animation Loop
  let lastTs = 0;
  function tick(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    state.time += dt;

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) {
        el.eventToast.hidden = true;
      }
    }

    // Update block hit animations
    for (let i = 0; i < state.blocks.length; i++) {
      const b = state.blocks[i];
      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 6);
      if (b.hitScale > 0) b.hitScale = Math.max(0, b.hitScale - dt * 8);
    }

    // Update particles / beams / shockwaves / popups
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.beams.length - 1; i >= 0; i--) {
      state.beams[i].life -= dt;
      if (state.beams[i].life <= 0) state.beams.splice(i, 1);
    }
    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      state.shockwaves[i].life -= dt;
      if (state.shockwaves[i].life <= 0) state.shockwaves.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pp = state.popups[i];
      pp.y -= 28 * dt;
      pp.life -= dt;
      if (pp.life <= 0) state.popups.splice(i, 1);
    }

    if (state.phase === 'firing') {
      stepBalls(dt);
    } else if (state.phase === 'shifting') {
      state.shiftProgress += dt * 5.2;
      if (state.shiftProgress >= 1) {
        state.shiftProgress = 0;
        completeShift();
      }
    }

    render();
    global.requestAnimationFrame(tick);
  }

  // HUD & Language Updates
  function updateHud() {
    el.valTurn.textContent = state.mode === 'raid'
      ? String(state.turn).padStart(2, '0') + '/' + RAID_MAX_TURNS
      : String(state.turn);
    el.valScore.textContent = state.score.toLocaleString();
    el.valOrbs.textContent = String(state.orbCount + state.pendingExtraOrbs);

    const bestVal = state.mode === 'raid'
      ? (Number(state.records.bestDaily[state.runSeedDate]) || 0)
      : (Number(state.records.bestEndless) || 0);
    el.valBest.textContent = Math.max(bestVal, state.score).toLocaleString();

    const thresh = getOverchargeThreshold();
    const armed = state.laserArmed || state.nextTurnLaser;
    el.overchargeStrip.classList.toggle('is-armed', armed);
    if (armed) {
      el.lblOvercharge.textContent = tr('laserArmed');
      el.valOvercharge.textContent = 'READY';
      el.overchargeFill.style.width = '100%';
    } else {
      el.lblOvercharge.textContent = tr('lblOvercharge');
      el.valOvercharge.textContent = state.turnHits + ' / ' + thresh;
      const pct = clamp((state.turnHits / thresh) * 100, 0, 100);
      el.overchargeFill.style.width = pct.toFixed(1) + '%';
    }
    el.overchargeBarWrap.setAttribute('aria-valuemax', String(thresh));
    el.overchargeBarWrap.setAttribute('aria-valuenow', String(Math.min(state.turnHits, thresh)));
  }

  function updateSpeedButton() {
    el.btnSpeed.classList.toggle('is-fast', state.fastMode);
    el.btnSpeed.textContent = state.fastMode ? tr('speedBtnOn') : tr('speedBtn');
  }

  function updateChallengeBanner() {
    if (state.challenge) {
      const mLabel = state.challenge.mode === 'raid' ? tr('modeRaid') : tr('modeEndless');
      el.challengeText.textContent = tr('challengeBanner', {
        mode: mLabel,
        score: state.challenge.score.toLocaleString(),
        hits: state.challenge.hits
      });
      el.challengeBanner.hidden = false;
    } else {
      el.challengeBanner.hidden = true;
    }
  }

  function applyLanguage() {
    document.documentElement.lang = state.lang;
    document.title = tr('pageTitle');
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', tr('metaDesc'));

    el.langSelect.value = state.lang;
    el.appTitle.textContent = tr('appTitle');
    el.consoleSub.textContent = state.mode === 'raid' ? tr('subRaid') : tr('subEndless');
    el.btnSound.textContent = tr('sfx');
    el.btnModeRaid.textContent = tr('modeRaid');
    el.btnModeEndless.textContent = tr('modeEndless');
    el.lblTurn.textContent = tr('lblTurn');
    el.lblScore.textContent = tr('lblScore');
    el.lblOrbs.textContent = tr('lblOrbs');
    el.lblBest.textContent = tr('lblBest');
    el.hintMain.textContent = tr('hintMain');
    el.hintSeed.textContent = state.mode === 'raid'
      ? tr('hintSeedRaid', { date: state.runSeedDate })
      : tr('hintSeedEndless');
    el.btnRecall.textContent = tr('recallBtn');
    el.legPrism.textContent = tr('legPrism');
    el.legLaser.textContent = tr('legLaser');
    el.legEmp.textContent = tr('legEmp');
    el.linkGuide.textContent = tr('guideLink');

    el.resLblScore.textContent = tr('resScore');
    el.resLblHits.textContent = tr('resHits');
    el.resLblTurns.textContent = tr('resTurns');
    el.resLblLasers.textContent = tr('resLasers');
    el.btnPlayAgain.textContent = tr('btnAgain');
    el.btnShare.textContent = tr('btnShare');
    el.btnChallenge.textContent = tr('btnChallenge');
    el.btnSaveCard.textContent = tr('btnSaveCard');
    el.linkMoreGames.textContent = tr('moreGames');
    el.linkHubFooter.textContent = tr('moreGames');

    el.guideTitle.textContent = tr('guideTitle');
    el.guideIntro.textContent = tr('guideIntro');
    el.rule1T.textContent = tr('rule1T');
    el.rule1P.textContent = tr('rule1P');
    el.rule2T.textContent = tr('rule2T');
    el.rule2P.textContent = tr('rule2P');
    el.rule3T.textContent = tr('rule3T');
    el.rule3P.textContent = tr('rule3P');
    el.rule4T.textContent = tr('rule4T');
    el.rule4P.textContent = tr('rule4P');
    el.faqTitle.textContent = tr('faqTitle');
    el.faq1Q.textContent = tr('faq1Q');
    el.faq1A.textContent = tr('faq1A');
    el.faq2Q.textContent = tr('faq2Q');
    el.faq2A.textContent = tr('faq2A');
    el.faq3Q.textContent = tr('faq3Q');
    el.faq3A.textContent = tr('faq3A');
    el.faq4Q.textContent = tr('faq4Q');
    el.faq4A.textContent = tr('faq4A');
    el.footerCopy.textContent = tr('footerCopy');
    el.btnResetData.textContent = tr('resetBtn');

    updateSpeedButton();
    updateChallengeBanner();
    updateHud();
    if (state.phase === 'gameover') {
      renderResultSheet();
    }
  }

  // Reset / Start New Run
  function resetRun() {
    const isRaid = state.mode === 'raid';
    if (!state.challenge || state.challenge.mode !== 'raid') {
      state.seedDate = getTodayStr();
    }
    state.runSeedDate = isRaid ? state.seedDate : getTodayStr();
    const seedStr = isRaid
      ? ('RNV-DAILY-' + state.runSeedDate)
      : ('RNV-ENDLESS-' + Date.now() + '-' + Math.floor(Math.random() * 1e6));
    state.rng = mulberry32(hashSeed(seedStr));

    state.phase = 'aim';
    state.won = false;
    state.hasPlayedShot = false;
    state.turn = 1;
    state.score = 0;
    state.orbCount = 6;
    state.pendingExtraOrbs = 0;
    state.maxTurnHits = 0;
    state.turnHits = 0;
    state.turnOvercharged = false;
    state.laserArmed = false;
    state.nextTurnLaser = false;
    state.lasersUsed = 0;
    state.prismsTriggered = 0;

    state.launcherX = W / 2;
    state.nextLauncherX = null;
    state.aimAngle = Math.PI / 2;
    state.isDragging = false;
    state.dragValid = false;
    state.launchQueue = 0;
    state.balls = [];
    state.particles = [];
    state.popups = [];
    state.beams = [];
    state.shockwaves = [];
    state.fastMode = false;
    state.recalling = false;
    state.shiftProgress = 0;

    buildOpeningBoard();

    el.resultLayer.hidden = true;
    el.flightDock.hidden = true;
    el.aimHint.classList.remove('is-hidden');
    el.btnModeRaid.classList.toggle('is-active', isRaid);
    el.btnModeRaid.setAttribute('aria-selected', String(isRaid));
    el.btnModeEndless.classList.toggle('is-active', !isRaid);
    el.btnModeEndless.setAttribute('aria-selected', String(!isRaid));
    el.consoleSub.textContent = isRaid ? tr('subRaid') : tr('subEndless');
    el.hintSeed.textContent = isRaid
      ? tr('hintSeedRaid', { date: state.runSeedDate })
      : tr('hintSeedEndless');

    updateSpeedButton();
    updateHud();
  }

  // Pointer Controls (Pullback Slingshot + Direct Aim Support)
  function canvasPoint(e) {
    const rect = el.canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  function computeDragAngle() {
    const dx = state.dragCurX - state.dragStartX;
    const dy = state.dragCurY - state.dragStartY;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) return null;

    let vx, vy;
    if (dy > 8) {
      // Slingshot pullback (pull downward/sideways → fire upward opposite vector)
      vx = -dx;
      vy = -dy;
    } else if (state.dragCurY < LAUNCH_Y - 12) {
      // Direct aim toward pointer inside playfield
      vx = state.dragCurX - state.launcherX;
      vy = state.dragCurY - LAUNCH_Y;
    } else {
      vx = -dx;
      vy = -Math.max(26, Math.abs(dx) * 0.38);
    }

    if (vy >= -4) vy = -Math.max(12, Math.abs(vx) * 0.27);
    const angle = Math.atan2(-vy, vx);
    return clamp(angle, MIN_ANGLE, MAX_ANGLE);
  }

  el.canvas.addEventListener('pointerdown', function (e) {
    if (state.phase !== 'aim') return;
    e.preventDefault();
    SFX.unlock();
    const pt = canvasPoint(e);
    state.isDragging = true;
    state.dragStartX = pt.x;
    state.dragStartY = pt.y;
    state.dragCurX = pt.x;
    state.dragCurY = pt.y;
    state.dragValid = false;
    try { el.canvas.setPointerCapture(e.pointerId); } catch (_) {}
  });

  el.canvas.addEventListener('pointermove', function (e) {
    if (!state.isDragging || state.phase !== 'aim') return;
    e.preventDefault();
    const pt = canvasPoint(e);
    state.dragCurX = pt.x;
    state.dragCurY = pt.y;
    const ang = computeDragAngle();
    if (ang !== null) {
      state.aimAngle = ang;
      state.dragValid = true;
    } else {
      state.dragValid = false;
    }
  });

  function endDrag(e) {
    if (!state.isDragging) return;
    state.isDragging = false;
    try { el.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    if (state.phase === 'aim' && state.dragValid) {
      startFiring(state.aimAngle);
    }
    state.dragValid = false;
  }

  el.canvas.addEventListener('pointerup', endDrag);
  el.canvas.addEventListener('pointercancel', function () {
    state.isDragging = false;
    state.dragValid = false;
  });

  // Keyboard Controls (accessible — NEVER hijack focused buttons on result overlay!)
  global.addEventListener('keydown', function (e) {
    const interactive = e.target && e.target.closest && e.target.closest('button, a, summary, select, input, textarea');

    if (state.phase === 'gameover') {
      if (interactive) return; // Allow Enter/Space to operate result buttons normally
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'r' || e.key === 'R') {
        if (e.isTrusted && performance.now() - state.gameOverAt < 320) return;
        e.preventDefault();
        resetRun();
      }
      return;
    }

    if (interactive) return;

    if (state.phase === 'aim') {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        state.aimAngle = clamp(state.aimAngle + 0.07, MIN_ANGLE, MAX_ANGLE);
        state.isDragging = true;
        state.dragValid = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        state.aimAngle = clamp(state.aimAngle - 0.07, MIN_ANGLE, MAX_ANGLE);
        state.isDragging = true;
        state.dragValid = true;
      } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') {
        e.preventDefault();
        state.isDragging = false;
        state.dragValid = false;
        startFiring(state.aimAngle);
      }
    } else if (state.phase === 'firing') {
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        triggerRecall();
      }
    }
  });

  // 1080×1350 PNG Result Card Generator
  function generateResultCardDataUrl() {
    const cw = 1080;
    const ch = 1350;
    const card = document.createElement('canvas');
    card.width = cw;
    card.height = ch;
    const c = card.getContext('2d');

    // Deep Synthwave Background
    const bg = c.createLinearGradient(0, 0, cw, ch);
    bg.addColorStop(0, '#21073b');
    bg.addColorStop(0.55, '#0f031c');
    bg.addColorStop(1, '#26083f');
    c.fillStyle = bg;
    c.fillRect(0, 0, cw, ch);

    // Synthwave Perspective Grid Bottom
    c.strokeStyle = 'rgba(255, 46, 151, 0.22)';
    c.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const y = 960 + Math.pow(i / 8, 1.45) * 390;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(cw, y);
      c.stroke();
    }
    for (let x = -5; x <= 5; x++) {
      c.beginPath();
      c.moveTo(cw / 2 + x * 110, 960);
      c.lineTo(cw / 2 + x * 240, ch);
      c.stroke();
    }

    // Outer Neon Console Border
    c.strokeStyle = '#ff2e97';
    c.lineWidth = 5;
    c.strokeRect(42, 42, cw - 84, ch - 84);
    c.strokeStyle = 'rgba(0, 245, 160, 0.45)';
    c.lineWidth = 2;
    c.strokeRect(56, 56, cw - 112, ch - 112);

    // Header Title + Mode Pill
    c.fillStyle = '#00f5a0';
    c.font = '800 28px ui-monospace, Consolas, monospace';
    c.textAlign = 'left';
    c.fillText(tr('cardTagline'), 90, 134);

    c.fillStyle = '#ffffff';
    c.font = '900 62px system-ui, -apple-system, "Segoe UI", "Noto Sans KR", sans-serif';
    c.fillText(tr('appTitle'), 90, 210);

    const tagTxt = state.mode === 'raid'
      ? tr('tagDaily', { date: state.runSeedDate })
      : tr('tagEndless', { turns: state.turn });
    const cardStreak = getActiveStreak();
    const fullTagTxt = cardStreak > 0 ? (tagTxt + '  ·  ' + tr('streakBadge', { n: cardStreak })) : tagTxt;
    c.fillStyle = 'rgba(255, 46, 151, 0.24)';
    c.fillRect(90, 238, 560, 52);
    c.strokeStyle = '#ff2e97';
    c.lineWidth = 2;
    c.strokeRect(90, 238, 560, 52);
    c.fillStyle = '#ffe5f3';
    c.font = '700 24px ui-monospace, Consolas, monospace';
    c.fillText(fullTagTxt, 114, 272);

    // Geometric Prism & Pulse Orb Artwork
    c.save();
    c.translate(cw - 210, 200);
    c.beginPath();
    c.moveTo(0, -82);
    c.lineTo(82, 0);
    c.lineTo(0, 82);
    c.lineTo(-82, 0);
    c.closePath();
    c.fillStyle = 'rgba(255, 46, 151, 0.28)';
    c.fill();
    c.strokeStyle = '#00f5a0';
    c.lineWidth = 6;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 24, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.restore();

    // Rank Spotlight Card
    const rankInfo = getRankInfo(state.score);
    c.fillStyle = 'rgba(18, 4, 34, 0.88)';
    c.fillRect(90, 340, cw - 180, 290);
    c.strokeStyle = state.won || state.mode === 'endless' ? '#00f5a0' : '#ff2e97';
    c.lineWidth = 4;
    c.strokeRect(90, 340, cw - 180, 290);

    c.textAlign = 'center';
    c.fillStyle = state.won || state.mode === 'endless' ? '#00f5a0' : '#ff2e97';
    c.font = '800 28px ui-monospace, Consolas, monospace';
    const statusLabel = state.mode === 'raid'
      ? (state.won ? tr('statusWin') : tr('statusFail'))
      : tr('statusEndless');
    c.fillText(statusLabel, cw / 2, 405);

    c.fillStyle = '#ffffff';
    c.font = '900 68px system-ui, -apple-system, "Segoe UI", "Noto Sans KR", sans-serif';
    c.fillText(rankInfo.current.name, cw / 2, 498);

    c.fillStyle = '#00f5a0';
    c.font = '900 84px ui-monospace, Consolas, monospace';
    c.fillText(state.score.toLocaleString(), cw / 2, 594);

    // 4 Stat Cells (2x2)
    const stats = [
      { k: tr('resHits'), v: String(state.maxTurnHits), col: '#ff2e97' },
      { k: tr('resTurns'), v: state.mode === 'raid' ? (state.turn + '/' + RAID_MAX_TURNS) : String(state.turn), col: '#ffffff' },
      { k: tr('resLasers'), v: String(state.lasersUsed), col: '#ff7b29' },
      { k: tr('lblOrbs'), v: String(state.orbCount), col: '#00f5a0' }
    ];
    const boxW = 430;
    const boxH = 165;
    for (let i = 0; i < stats.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 90 + col * (boxW + 40);
      const by = 675 + row * (boxH + 34);
      c.fillStyle = 'rgba(20, 5, 38, 0.88)';
      c.fillRect(bx, by, boxW, boxH);
      c.strokeStyle = 'rgba(185, 103, 255, 0.55)';
      c.lineWidth = 3;
      c.strokeRect(bx, by, boxW, boxH);

      c.fillStyle = '#c4b0db';
      c.font = '700 26px ui-monospace, Consolas, monospace';
      c.fillText(stats[i].k, bx + boxW / 2, by + 56);

      c.fillStyle = stats[i].col;
      c.font = '900 58px ui-monospace, Consolas, monospace';
      c.fillText(stats[i].v, bx + boxW / 2, by + 126);
    }

    // Footer Signature + Official Nangman Logo
    c.textAlign = 'left';
    if (logoImg.complete && logoImg.naturalWidth > 0) {
      const lh = 52;
      const lw = (logoImg.naturalWidth / logoImg.naturalHeight) * lh;
      c.drawImage(logoImg, 92, ch - 134, lw, lh);
      c.fillStyle = '#e9dcf7';
      c.font = '700 28px system-ui, -apple-system, "Segoe UI", sans-serif';
      c.fillText(tr('cardBy'), 92 + lw + 18, ch - 98);
    } else {
      c.fillStyle = '#e9dcf7';
      c.font = '700 28px system-ui, -apple-system, "Segoe UI", sans-serif';
      c.fillText(tr('cardBy'), 92, ch - 98);
    }

    c.textAlign = 'right';
    c.fillStyle = '#00f5a0';
    c.font = '700 24px ui-monospace, Consolas, monospace';
    c.fillText('nangman-center.github.io/apps', cw - 90, ch - 98);

    return card.toDataURL('image/png');
  }

  // Button Event Handlers
  el.btnSound.addEventListener('click', function () {
    SFX.setEnabled(!SFX.isEnabled());
    el.btnSound.setAttribute('aria-pressed', String(SFX.isEnabled()));
    if (SFX.isEnabled()) SFX.pickup();
    el.btnSound.blur();
  });

  el.langSelect.addEventListener('change', function () {
    const next = I18N.normalizeLang(el.langSelect.value) || 'en';
    state.lang = next;
    try { global.localStorage.setItem(I18N.LANG_STORAGE_KEY, next); } catch (_) {}
    applyLanguage();
    el.langSelect.blur();
  });

  el.btnModeRaid.addEventListener('click', function () {
    if (state.mode !== 'raid') {
      state.mode = 'raid';
      try { global.localStorage.setItem(MODE_KEY, 'raid'); } catch (_) {}
      state.seedDate = state.challenge && state.challenge.mode === 'raid' ? state.challenge.date : getTodayStr();
      resetRun();
    }
    el.btnModeRaid.blur();
  });

  el.btnModeEndless.addEventListener('click', function () {
    if (state.mode !== 'endless') {
      state.mode = 'endless';
      try { global.localStorage.setItem(MODE_KEY, 'endless'); } catch (_) {}
      resetRun();
    }
    el.btnModeEndless.blur();
  });

  el.btnSpeed.addEventListener('click', function () {
    state.fastMode = !state.fastMode;
    updateSpeedButton();
    el.btnSpeed.blur();
  });

  el.btnRecall.addEventListener('click', function () {
    triggerRecall();
    el.btnRecall.blur();
  });

  el.btnClearChallenge.addEventListener('click', function () {
    state.challenge = null;
    try {
      if (global.history && global.history.replaceState) {
        global.history.replaceState(null, '', global.location.pathname + global.location.search);
      } else {
        global.location.hash = '';
      }
    } catch (_) {}
    state.seedDate = getTodayStr();
    updateChallengeBanner();
    // Preserve current result screen if already finished; otherwise immediately reset to today's Daily Vault
    if (state.phase !== 'gameover') {
      resetRun();
    } else {
      el.vsBox.hidden = true;
    }
    el.btnClearChallenge.blur();
  });

  el.btnPlayAgain.addEventListener('click', function (e) {
    if (e.isTrusted && performance.now() - state.gameOverAt < 320) return;
    resetRun();
  });

  el.btnChallenge.addEventListener('click', function () {
    const hash = buildChallengeHash(state.mode, state.score, state.maxTurnHits, state.runSeedDate);
    const url = buildShareUrl(hash);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        el.actionFeedback.textContent = tr('copiedLink');
      }).catch(function () {
        el.actionFeedback.textContent = hash;
      });
    } else {
      el.actionFeedback.textContent = hash;
    }
  });

  el.btnShare.addEventListener('click', function () {
    const rankInfo = getRankInfo(state.score);
    const mLabel = state.mode === 'raid' ? tr('modeRaid') : tr('modeEndless');
    const hash = buildChallengeHash(state.mode, state.score, state.maxTurnHits, state.runSeedDate);
    const url = buildShareUrl(hash);
    const text = tr('shareText', {
      mode: mLabel,
      score: state.score.toLocaleString(),
      hits: state.maxTurnHits,
      rank: rankInfo.current.name
    });

    if (navigator.share) {
      navigator.share({ title: tr('appTitle'), text: text, url: url }).then(function () {
        el.actionFeedback.textContent = tr('sharedOk');
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text + ' ' + url).catch(function () {});
        }
        el.actionFeedback.textContent = tr('copiedShare');
      });
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text + ' ' + url).then(function () {
        el.actionFeedback.textContent = tr('copiedShare');
      }).catch(function () {
        el.actionFeedback.textContent = text;
      });
    } else {
      el.actionFeedback.textContent = text;
    }
  });

  el.btnSaveCard.addEventListener('click', function () {
    try {
      const dataUrl = generateResultCardDataUrl();
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'ricochet-neon-vault-' + state.runSeedDate + '-' + state.score + '.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      el.actionFeedback.textContent = tr('cardSaved');
    } catch (_) {
      el.actionFeedback.textContent = 'PNG error';
    }
  });

  el.btnResetData.addEventListener('click', function () {
    state.records = { bestDaily: {}, bestEndless: 0, streak: 0, lastDailyDate: '' };
    saveRecords(state.records);
    updateHud();
    if (state.phase === 'gameover') renderResultSheet();
    showToast(tr('resetDone'), false);
  });

  global.addEventListener('hashchange', function () {
    const parsed = parseChallengeHash();
    state.challenge = parsed;
    if (parsed) {
      state.mode = parsed.mode;
      state.seedDate = parsed.mode === 'raid' ? parsed.date : getTodayStr();
      updateChallengeBanner();
      resetRun();
    } else {
      state.seedDate = getTodayStr();
      updateChallengeBanner();
      if (state.phase !== 'gameover') resetRun();
    }
  });

  // High-DPI Canvas Setup
  function setupCanvas() {
    const dpr = Math.min(2, global.devicePixelRatio || 1);
    el.canvas.width = W * dpr;
    el.canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Expose Clean Verification Hook for Automated Playwright Testing
  global.__RNV__ = {
    getState: function () {
      return {
        lang: state.lang,
        mode: state.mode,
        phase: state.phase,
        won: state.won,
        turn: state.turn,
        score: state.score,
        orbCount: state.orbCount,
        pendingExtraOrbs: state.pendingExtraOrbs,
        turnHits: state.turnHits,
        maxTurnHits: state.maxTurnHits,
        overchargeThreshold: getOverchargeThreshold(),
        laserArmed: state.laserArmed,
        nextTurnLaser: state.nextTurnLaser,
        lasersUsed: state.lasersUsed,
        prismsTriggered: state.prismsTriggered,
        blocksCount: state.blocks.length,
        ballsCount: state.balls.length,
        pickups: state.pickups.map(function (p) { return { col: p.col, row: p.row, kind: p.kind, splitsLeft: p.splitsLeft, used: p.used }; }),
        blocks: state.blocks.map(function (b) { return { col: b.col, row: b.row, hp: b.hp, kind: b.kind }; }),
        launcherX: state.launcherX,
        seedDate: state.seedDate,
        runSeedDate: state.runSeedDate,
        records: state.records
      };
    },
    fireAt: function (angleDeg) {
      startFiring((angleDeg * Math.PI) / 180);
    },
    recall: function () {
      triggerRecall();
    },
    forceGameOver: function (won) {
      finalizeGameOver(!!won);
    },
    generateCardDataUrl: function () {
      return generateResultCardDataUrl();
    }
  };

  // Boot Sequence
  setupCanvas();
  el.btnSound.setAttribute('aria-pressed', String(SFX.isEnabled()));
  const initChallenge = parseChallengeHash();
  if (initChallenge) {
    state.challenge = initChallenge;
    state.mode = initChallenge.mode;
    state.seedDate = initChallenge.mode === 'raid' ? initChallenge.date : getTodayStr();
  } else {
    try {
      const savedMode = global.localStorage.getItem(MODE_KEY);
      if (savedMode === 'raid' || savedMode === 'endless') state.mode = savedMode;
    } catch (_) {}
  }
  applyLanguage();
  resetRun();
  global.requestAnimationFrame(tick);
})(window);
