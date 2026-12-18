/* Pulse60: Brain Rhythm Check — Core Application Logic
   Runs locally in browser with no sign-up; optional cookie-free Umami click counts. */
(() => {
  'use strict';

  const I18N = window.PULSE60_I18N;
  const LANGS = I18N.LANGS;
  const STORAGE_KEY = 'pulse60_brain_rhythm_v1';
  const HUB_LANG_KEY = 'nangman-lang';
  const PUBLIC_BASE = 'https://nangman-center.github.io/apps/03-brain-rhythm/';

  const COLORS = [
    { id: 'red', hex: '#dc2626', shape: '●' },
    { id: 'blue', hex: '#2563eb', shape: '▲' },
    { id: 'green', hex: '#059669', shape: '■' },
    { id: 'orange', hex: '#df6d00', shape: '◆' }
  ];

  const ARCHETYPE_THEMES = {
    HHH: { panel: '#d9f8ed', accent: '#047857', dot: '#7fdcc0' },
    HHL: { panel: '#e5ebff', accent: '#2e3fc2', dot: '#adbbf2' },
    HLH: { panel: '#dcfce7', accent: '#065f46', dot: '#86efac' },
    HLL: { panel: '#fff0c6', accent: '#9a4d00', dot: '#f5cd70' },
    LHH: { panel: '#e5ebff', accent: '#3145ba', dot: '#b2bff2' },
    LHL: { panel: '#e0f2fe', accent: '#0369a1', dot: '#93c5fd' },
    LLH: { panel: '#d9f8ed', accent: '#00664e', dot: '#96e0c8' },
    LLL: { panel: '#fff0c6', accent: '#814500', dot: '#f5d079' }
  };

  // Cookie-free Umami event helper (async-safe queue + allowlisted keys; fails silently if blocked; never sends inputs or #hash)
  const TRACK_ALLOWED_KEYS = new Set(['from', 'to', 'mode', 'via', 'method', 'type']);
  const TRACK_MAX_QUEUE = 20;
  const trackQueue = [];
  let trackSettled = false;

  function flushTrackQueue() {
    trackSettled = true;
    const items = trackQueue.splice(0, trackQueue.length);
    if (!window.umami || typeof window.umami.track !== 'function') return;
    for (const [ev, payload] of items) {
      try {
        window.umami.track(ev, payload);
      } catch { /* measurement must never break the app */ }
    }
  }

  function discardTrackQueue() {
    trackSettled = true;
    trackQueue.length = 0;
  }

  (function bindUmamiScript() {
    if (window.umami && typeof window.umami.track === 'function') {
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
      window.addEventListener('load', () => {
        if (window.umami && typeof window.umami.track === 'function') flushTrackQueue();
        else discardTrackQueue();
      }, { once: true });
    }
  })();

  function track(event, data) {
    try {
      const lang = typeof state !== 'undefined' && state ? state.lang : (document.documentElement.lang || 'en');
      const payload = { app: '03-brain-rhythm', lang };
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
      if (window.umami && typeof window.umami.track === 'function') {
        if (trackQueue.length) flushTrackQueue();
        window.umami.track(event, payload);
      } else if (!trackSettled && trackQueue.length < TRACK_MAX_QUEUE) {
        trackQueue.push([event, payload]);
      }
    } catch { /* measurement must never break the app */ }
  }

  // Safe localStorage access (handles SecurityError when storage is blocked)
  function storageRead(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
  }
  function storageWrite(key, value) {
    try { window.localStorage.setItem(key, value); } catch { /* ignore blocked storage */ }
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function detectInitialLang(savedLang) {
    try {
      const q = new URLSearchParams(window.location.search).get('lang');
      if (q && LANGS.includes(q)) return q;
    } catch { /* ignore */ }
    if (savedLang && LANGS.includes(savedLang)) return savedLang;
    const hubLang = storageRead(HUB_LANG_KEY);
    if (hubLang && LANGS.includes(hubLang)) return hubLang;
    const browserList = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages
      : [navigator.language || 'en'];
    for (const raw of browserList) {
      const prefix = String(raw || '').toLowerCase().split('-')[0];
      if (LANGS.includes(prefix)) return prefix;
    }
    return 'en';
  }

  function parseChallengeHash() {
    const hash = window.location.hash || '';
    const match = hash.match(/^#c=(\d{1,3})-(\d{2,4})-(\d{1,3})-(\d{1,3})-([HL]{3})$/);
    if (!match) return null;
    const score = clamp(parseInt(match[1], 10), 0, 100);
    const avgMs = clamp(parseInt(match[2], 10), 80, 3000);
    const memory = clamp(parseInt(match[3], 10), 0, 100);
    const focus = clamp(parseInt(match[4], 10), 0, 100);
    const code = match[5];
    return { score, avgMs, memory, focus, code };
  }

  function loadPersisted() {
    const fallback = {
      lang: null,
      soundOn: true,
      dailyMode: false,
      goalMs: 280,
      bestScore: null,
      fastestMs: null,
      totalRuns: 0,
      history: []
    };
    const raw = storageRead(STORAGE_KEY);
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      const history = Array.isArray(parsed.history)
        ? parsed.history.filter(item =>
            item &&
            typeof item.score === 'number' && Number.isFinite(item.score) &&
            typeof item.avgMs === 'number' && Number.isFinite(item.avgMs) &&
            typeof item.code === 'string' && /^[HL]{3}$/.test(item.code)
          ).slice(0, 10)
        : [];
      const derivedBest = history.length ? Math.max(...history.map(h => h.score)) : null;
      const derivedFastest = history.length ? Math.min(...history.map(h => h.avgMs)) : null;
      const derivedRuns = history.length;

      const parsedBest = typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) && parsed.bestScore >= 0 && parsed.bestScore <= 100
        ? Math.round(parsed.bestScore)
        : null;
      const parsedFastest = typeof parsed.fastestMs === 'number' && Number.isFinite(parsed.fastestMs) && parsed.fastestMs > 0
        ? Math.round(parsed.fastestMs)
        : null;
      const parsedRuns = typeof parsed.totalRuns === 'number' && Number.isFinite(parsed.totalRuns) && parsed.totalRuns >= 0
        ? Math.floor(parsed.totalRuns)
        : null;

      const bestScore = parsedBest !== null && derivedBest !== null
        ? Math.max(parsedBest, derivedBest)
        : (parsedBest !== null ? parsedBest : derivedBest);
      const fastestMs = parsedFastest !== null && derivedFastest !== null
        ? Math.min(parsedFastest, derivedFastest)
        : (parsedFastest !== null ? parsedFastest : derivedFastest);
      const totalRuns = parsedRuns !== null
        ? Math.max(parsedRuns, derivedRuns)
        : derivedRuns;

      const goalVal = Number(parsed.goalMs);
      return {
        lang: LANGS.includes(parsed.lang) ? parsed.lang : null,
        soundOn: typeof parsed.soundOn === 'boolean' ? parsed.soundOn : true,
        dailyMode: typeof parsed.dailyMode === 'boolean' ? parsed.dailyMode : false,
        goalMs: Number.isFinite(goalVal) && goalVal >= 100 && goalVal <= 999 ? Math.round(goalVal) : 280,
        bestScore,
        fastestMs,
        totalRuns,
        history
      };
    } catch {
      return fallback;
    }
  }

  const persisted = loadPersisted();

  const state = {
    lang: detectInitialLang(persisted.lang),
    soundOn: persisted.soundOn,
    dailyMode: persisted.dailyMode,
    goalMs: persisted.goalMs,
    bestScore: persisted.bestScore,
    fastestMs: persisted.fastestMs,
    totalRuns: persisted.totalRuns,
    history: persisted.history,
    view: 'home', // 'home' | 'play' | 'result'
    challenge: parseChallengeHash(),
    currentResult: null,
    isSampleResult: false,
    cardFile: null,
    cardDataUrl: '',
    cardRenderSeq: 0,
    run: null,
    timers: []
  };

  function saveState() {
    storageWrite(STORAGE_KEY, JSON.stringify({
      lang: state.lang,
      soundOn: state.soundOn,
      dailyMode: state.dailyMode,
      goalMs: state.goalMs,
      bestScore: state.bestScore,
      fastestMs: state.fastestMs,
      totalRuns: state.totalRuns,
      history: state.history.slice(0, 10)
    }));
  }

  // Translation helper
  function t(key, vars = {}) {
    const dict = I18N.STRINGS[state.lang] || I18N.STRINGS.en;
    const raw = dict[key] !== undefined ? dict[key] : (I18N.STRINGS.en[key] ?? key);
    if (typeof raw !== 'string') return raw;
    return raw.replace(/\{(\w+)\}/g, (whole, name) => (vars[name] !== undefined ? String(vars[name]) : whole));
  }

  // Lightweight Web Audio synth (zero external audio files)
  let audioCtx = null;
  function playTone(freq, durationMs = 90, type = 'sine', gainVal = 0.08) {
    if (!state.soundOn) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const now = audioCtx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + durationMs / 1000 + 0.02);
    } catch { /* audio unavailable */ }
  }

  // Managed timeouts so exiting mid-run cancels everything cleanly
  function schedule(fn, ms) {
    const id = window.setTimeout(() => {
      state.timers = state.timers.filter(item => item !== id);
      fn();
    }, ms);
    state.timers.push(id);
    return id;
  }

  function clearAllTimers() {
    for (const id of state.timers) window.clearTimeout(id);
    state.timers = [];
  }

  // DOM References
  const $ = id => document.getElementById(id);
  const el = {
    langBar: $('lang-bar'),
    brandTitle: $('brand-title'),
    brandTag: $('brand-tag'),
    btnSound: $('btn-sound'),
    soundIco: $('sound-ico'),
    txtSound: $('txt-sound'),
    challengeBanner: $('challenge-banner'),
    challengeBannerTitle: $('challenge-banner-title'),
    challengeBannerBody: $('challenge-banner-body'),
    btnDismissChallenge: $('btn-dismiss-challenge'),
    viewHome: $('view-home'),
    viewPlay: $('view-play'),
    viewResult: $('view-result'),
    heroTitle: $('hero-title'),
    heroSub: $('hero-sub'),
    statBest: $('stat-best'),
    statFastest: $('stat-fastest'),
    statRuns: $('stat-runs'),
    lblStatBest: $('lbl-stat-best'),
    lblStatFastest: $('lbl-stat-fastest'),
    lblStatRuns: $('lbl-stat-runs'),
    toggleDaily: $('toggle-daily'),
    txtDailyLabel: $('txt-daily-label'),
    txtDailyDesc: $('txt-daily-desc'),
    inputGoalMs: $('input-goal-ms'),
    txtGoalLabel: $('txt-goal-label'),
    txtGoalHint: $('txt-goal-hint'),
    goalError: $('goal-error'),
    btnStart: $('btn-start'),
    btnSample: $('btn-sample'),
    btnLastResult: $('btn-last-result'),
    txtHowTitle: $('txt-how-title'),
    txtS1Title: $('txt-s1-title'),
    txtS1Desc: $('txt-s1-desc'),
    txtS2Title: $('txt-s2-title'),
    txtS2Desc: $('txt-s2-desc'),
    txtS3Title: $('txt-s3-title'),
    txtS3Desc: $('txt-s3-desc'),
    txtHistoryTitle: $('txt-history-title'),
    btnClearHistory: $('btn-clear-history'),
    historyList: $('history-list'),
    historyEmpty: $('history-empty'),
    stageBadge: $('stage-badge'),
    btnExitPlay: $('btn-exit-play'),
    playProgress: $('play-progress'),
    stageReflex: $('stage-reflex'),
    reflexArena: $('reflex-arena'),
    reflexGlyph: $('reflex-glyph'),
    reflexHeadline: $('reflex-headline'),
    reflexSub: $('reflex-sub'),
    trialPills: $('trial-pills'),
    stageMemory: $('stage-memory'),
    memoryStatus: $('memory-status'),
    echoGrid: $('echo-grid'),
    stageFocus: $('stage-focus'),
    focusInstruction: $('focus-instruction'),
    focusProgress: $('focus-progress'),
    stroopWord: $('stroop-word'),
    stroopFeedback: $('stroop-feedback'),
    stroopChoices: $('stroop-choices'),
    sampleNotice: $('sample-notice'),
    resultKicker: $('result-kicker'),
    resultScore: $('result-score'),
    resultOutOf: $('result-out-of'),
    resultTypeName: $('result-type-name'),
    resultTypeTag: $('result-type-tag'),
    resultGoalBadge: $('result-goal-badge'),
    vsBox: $('vs-box'),
    vsTitle: $('vs-title'),
    vsYouLbl: $('vs-you-lbl'),
    vsFriendLbl: $('vs-friend-lbl'),
    vsYouScore: $('vs-you-score'),
    vsYouMs: $('vs-you-ms'),
    vsFriendScore: $('vs-friend-score'),
    vsFriendMs: $('vs-friend-ms'),
    vsVerdict: $('vs-verdict'),
    lblMReflex: $('lbl-m-reflex'),
    valMReflex: $('val-m-reflex'),
    barReflex: $('bar-reflex'),
    lblMMemory: $('lbl-m-memory'),
    valMMemory: $('val-m-memory'),
    barMemory: $('bar-memory'),
    lblMFocus: $('lbl-m-focus'),
    valMFocus: $('val-m-focus'),
    barFocus: $('bar-focus'),
    resultCardImg: $('result-card-img'),
    txtCardHint: $('txt-card-hint'),
    resultShareRow: $('result-share-row'),
    btnSaveCard: $('btn-save-card'),
    btnShareCard: $('btn-share-card'),
    btnChallengeLink: $('btn-challenge-link'),
    btnPlayAgain: $('btn-play-again'),
    btnBackHome: $('btn-back-home'),
    txtDisclaimer: $('txt-disclaimer'),
    txtFaqTitle: $('txt-faq-title'),
    txtGuideNote: $('txt-guide-note'),
    txtFaq1Q: $('txt-faq-1-q'),
    txtFaq1A: $('txt-faq-1-a'),
    txtFaq2Q: $('txt-faq-2-q'),
    txtFaq2A: $('txt-faq-2-a'),
    txtFaq3Q: $('txt-faq-3-q'),
    txtFaq3A: $('txt-faq-3-a'),
    linkAbout: $('link-about'),
    linkPrivacy: $('link-privacy'),
    linkContact: $('link-contact'),
    copyDialog: $('copy-dialog'),
    copyDialogTitle: $('copy-dialog-title'),
    btnDialogClose: $('btn-dialog-close'),
    dialogUrl: $('dialog-url'),
    btnDialogCopy: $('btn-dialog-copy'),
    toast: $('toast')
  };

  let toastTimer = null;
  function showToast(msg) {
    if (toastTimer) window.clearTimeout(toastTimer);
    el.toast.textContent = msg;
    el.toast.hidden = false;
    toastTimer = window.setTimeout(() => {
      el.toast.hidden = true;
      toastTimer = null;
    }, 3200);
  }

  // Build static interactive DOM pieces
  function initLangBar() {
    el.langBar.innerHTML = '';
    for (const code of LANGS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lang-pill';
      btn.dataset.lang = code;
      btn.lang = code;
      btn.textContent = I18N.LABELS[code];
      btn.setAttribute('aria-pressed', String(code === state.lang));
      btn.addEventListener('click', () => setLang(code));
      el.langBar.appendChild(btn);
    }
  }

  function initEchoGrid() {
    el.echoGrid.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'echo-tile';
      btn.dataset.idx = String(i);
      btn.textContent = String(i + 1);
      btn.setAttribute('aria-label', `Tile ${i + 1}`);
      btn.addEventListener('click', () => onEchoTileTap(i));
      el.echoGrid.appendChild(btn);
    }
  }

  function initStroopChoices() {
    el.stroopChoices.innerHTML = '';
    for (const c of COLORS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-btn';
      btn.dataset.color = c.id;
      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.backgroundColor = c.hex;
      swatch.textContent = c.shape;
      swatch.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.className = 'color-label';
      btn.appendChild(swatch);
      btn.appendChild(label);
      btn.addEventListener('click', () => onStroopAnswer(c.id));
      el.stroopChoices.appendChild(btn);
    }
  }

  function setLang(code) {
    if (!LANGS.includes(code)) return;
    const prevLang = state.lang;
    state.lang = code;
    saveState();
    if (code === 'en' || code === 'ko') storageWrite(HUB_LANG_KEY, code);
    applyStrings();
    if (state.view === 'play') refreshActiveStageText();
    if (state.view === 'result' && state.currentResult) renderResultView(state.currentResult, state.isSampleResult);
    if (code !== prevLang) track('lang_change', { from: prevLang, to: code });
  }

  function applyStrings() {
    document.documentElement.lang = state.lang;
    document.title = t('pageTitle');

    for (const btn of el.langBar.querySelectorAll('.lang-pill')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === state.lang));
    }

    el.brandTitle.textContent = t('appName');
    el.brandTag.textContent = t('appTag');
    el.txtSound.textContent = t('soundLabel');
    el.btnSound.setAttribute('aria-pressed', String(state.soundOn));
    el.soundIco.textContent = state.soundOn ? '🔊' : '🔇';

    el.heroTitle.textContent = t('heroTitle');
    el.heroSub.textContent = t('heroSub');
    el.lblStatBest.textContent = t('statBest');
    el.lblStatFastest.textContent = t('statFastest');
    el.lblStatRuns.textContent = t('statRuns');

    el.txtDailyLabel.textContent = t('dailyLabel');
    el.txtDailyDesc.textContent = t('dailyDesc', { date: todayIso() });
    el.toggleDaily.checked = state.dailyMode;

    el.txtGoalLabel.textContent = t('goalLabel');
    el.txtGoalHint.textContent = t('goalHint');
    el.inputGoalMs.value = String(state.goalMs);

    el.btnStart.textContent = t('startBtn');
    el.btnSample.textContent = t('sampleBtn');
    el.btnLastResult.textContent = t('lastResultBtn');

    el.txtHowTitle.textContent = t('howTitle');
    el.txtS1Title.textContent = t('s1Title');
    el.txtS1Desc.textContent = t('s1Desc');
    el.txtS2Title.textContent = t('s2Title');
    el.txtS2Desc.textContent = t('s2Desc');
    el.txtS3Title.textContent = t('s3Title');
    el.txtS3Desc.textContent = t('s3Desc');

    el.txtHistoryTitle.textContent = t('historyTitle');
    el.btnClearHistory.textContent = t('clearHistoryBtn');
    el.historyEmpty.textContent = t('historyEmpty');
    el.btnExitPlay.textContent = t('exitBtn');
    el.focusInstruction.textContent = t('focusInstruction');

    // Update Stroop button localized labels
    const colorMap = t('colors');
    for (const btn of el.stroopChoices.querySelectorAll('.color-btn')) {
      const cid = btn.dataset.color;
      btn.querySelector('.color-label').textContent = colorMap[cid] || cid.toUpperCase();
    }

    el.resultKicker.textContent = t('resultKicker');
    el.sampleNotice.textContent = t('sampleNotice');
    el.resultOutOf.textContent = t('outOf100');
    el.vsTitle.textContent = t('vsTitle');
    el.vsYouLbl.textContent = t('vsYou');
    el.vsFriendLbl.textContent = t('vsFriend');
    el.lblMReflex.textContent = t('metricReflex');
    el.lblMMemory.textContent = t('metricMemory');
    el.lblMFocus.textContent = t('metricFocus');
    el.txtCardHint.textContent = t('cardHint');
    el.btnSaveCard.textContent = t('saveCardBtn');
    el.btnShareCard.textContent = t('shareCardBtn');
    el.btnChallengeLink.textContent = t('challengeBtn');
    el.btnPlayAgain.textContent = t('playAgainBtn');
    el.btnBackHome.textContent = t('backHomeBtn');

    el.copyDialogTitle.textContent = t('copyDialogTitle');
    el.btnDialogCopy.textContent = t('copyDialogBtn');
    el.btnDialogClose.textContent = t('copyDialogClose');
    el.txtDisclaimer.textContent = t('disclaimer');
    if (el.txtFaqTitle) el.txtFaqTitle.textContent = t('faqTitle');
    if (el.txtGuideNote) el.txtGuideNote.textContent = t('guideNote');
    if (el.txtFaq1Q) el.txtFaq1Q.textContent = t('faq1Q');
    if (el.txtFaq1A) el.txtFaq1A.textContent = t('faq1A');
    if (el.txtFaq2Q) el.txtFaq2Q.textContent = t('faq2Q');
    if (el.txtFaq2A) el.txtFaq2A.textContent = t('faq2A');
    if (el.txtFaq3Q) el.txtFaq3Q.textContent = t('faq3Q');
    if (el.txtFaq3A) el.txtFaq3A.textContent = t('faq3A');
    const trustSuffix = state.lang === 'ko' ? 'ko/' : '';
    if (el.linkAbout) {
      el.linkAbout.textContent = t('linkAbout');
      el.linkAbout.href = `../about/${trustSuffix}`;
    }
    if (el.linkPrivacy) {
      el.linkPrivacy.textContent = t('linkPrivacy');
      el.linkPrivacy.href = `../privacy/${trustSuffix}`;
    }
    if (el.linkContact) {
      el.linkContact.textContent = t('linkContact');
      el.linkContact.href = `../contact/${trustSuffix}`;
    }

    renderChallengeBanner();
    renderHomeStatsAndHistory();
  }

  function renderChallengeBanner() {
    if (!state.challenge) {
      el.challengeBanner.hidden = true;
      return;
    }
    el.challengeBanner.hidden = false;
    el.challengeBannerTitle.textContent = t('challengeBannerTitle');
    el.challengeBannerBody.textContent = t('challengeBannerBody', {
      score: state.challenge.score,
      ms: state.challenge.avgMs
    });
    el.btnDismissChallenge.textContent = t('dismissChallenge');
  }

  function renderHomeStatsAndHistory() {
    const hist = state.history;
    el.statRuns.textContent = String(state.totalRuns);
    el.statBest.textContent = state.bestScore !== null ? String(state.bestScore) : t('noneYet');
    el.statFastest.textContent = state.fastestMs !== null ? `${state.fastestMs} ms` : t('noneYet');
    el.btnLastResult.hidden = hist.length === 0;
    el.btnClearHistory.hidden = hist.length === 0 && state.totalRuns === 0;
    if (hist.length === 0) {
      el.historyList.innerHTML = '';
      el.historyEmpty.hidden = false;
      return;
    }
    el.historyEmpty.hidden = true;

    const archetypes = t('archetypes');
    el.historyList.innerHTML = '';
    for (const item of hist.slice(0, 5)) {
      const li = document.createElement('li');
      li.className = 'history-item';

      const left = document.createElement('div');
      left.className = 'history-left';
      const typeDiv = document.createElement('div');
      typeDiv.className = 'history-type';
      typeDiv.textContent = (archetypes[item.code] && archetypes[item.code].name) || item.code;
      if (item.daily) {
        const tag = document.createElement('span');
        tag.className = 'mini-tag';
        tag.textContent = t('historyDailyTag');
        typeDiv.appendChild(tag);
      }
      const dateDiv = document.createElement('div');
      dateDiv.className = 'history-date';
      dateDiv.textContent = item.date || '';
      left.appendChild(typeDiv);
      left.appendChild(dateDiv);

      const right = document.createElement('div');
      right.className = 'history-right';
      right.textContent = `${item.score}/100 · ${item.avgMs} ms`;

      li.appendChild(left);
      li.appendChild(right);
      el.historyList.appendChild(li);
    }
  }

  function setView(viewName) {
    state.view = viewName;
    el.viewHome.hidden = viewName !== 'home';
    el.viewPlay.hidden = viewName !== 'play';
    el.viewResult.hidden = viewName !== 'result';
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ---------- GAME ENGINE ----------

  function makeRng(daily) {
    if (!daily) return Math.random;
    return mulberry32(hashString('pulse60-' + todayIso()));
  }

  function generateMemorySequences(rng) {
    const lengths = [3, 4, 5];
    return lengths.map(len => {
      const seq = [];
      for (let i = 0; i < len; i++) {
        let next = Math.floor(rng() * 9);
        if (i > 0 && next === seq[i - 1]) next = (next + 1 + Math.floor(rng() * 8)) % 9;
        seq.push(next);
      }
      return seq;
    });
  }

  function generateStroopItems(rng) {
    const items = [];
    for (let i = 0; i < 8; i++) {
      const wordIdx = Math.floor(rng() * COLORS.length);
      let inkIdx = Math.floor(rng() * (COLORS.length - 1));
      if (inkIdx >= wordIdx) inkIdx += 1; // always incongruent for real Stroop effect
      items.push({
        wordId: COLORS[wordIdx].id,
        inkId: COLORS[inkIdx].id,
        inkHex: COLORS[inkIdx].hex
      });
    }
    return items;
  }

  function startRun() {
    clearAllTimers();
    const rng = makeRng(state.dailyMode);
    state.run = {
      daily: state.dailyMode,
      rng,
      stage: 1, // 1=reflex, 2=memory, 3=focus
      reflex: {
        phase: 'idle', // 'idle' | 'wait' | 'go' | 'early' | 'done'
        trial: 0,
        times: [],
        goAt: 0
      },
      memory: {
        sequences: generateMemorySequences(rng),
        round: 0,
        step: 0,
        hits: 0,
        accepting: false
      },
      focus: {
        items: generateStroopItems(rng),
        index: 0,
        hits: 0,
        times: [],
        shownAt: 0,
        accepting: false
      }
    };
    setView('play');
    enterReflexStage();
  }

  function exitPlay() {
    clearAllTimers();
    state.run = null;
    setView('home');
  }

  function setPlayProgress(pct) {
    el.playProgress.style.width = `${clamp(pct, 0, 100)}%`;
  }

  function refreshActiveStageText() {
    const r = state.run;
    if (!r) return;
    el.stageBadge.textContent = t('stageBadge', { n: r.stage });
    if (r.stage === 1) renderReflexUI();
    if (r.stage === 2) {
      const seq = r.memory.sequences[r.memory.round];
      if (seq) {
        el.memoryStatus.textContent = r.memory.accepting
          ? t('memoryTurn', { done: r.memory.step, len: seq.length })
          : t('memoryWatch', { r: r.memory.round + 1, len: seq.length });
      }
    }
    if (r.stage === 3) {
      const item = r.focus.items[r.focus.index];
      if (item) {
        const colorMap = t('colors');
        el.stroopWord.textContent = colorMap[item.wordId] || item.wordId.toUpperCase();
        el.focusProgress.textContent = t('focusProgress', { n: r.focus.index + 1 });
      }
    }
  }

  // --- Stage 1: Reflex Pulse ---
  function enterReflexStage() {
    const r = state.run;
    r.stage = 1;
    el.stageBadge.textContent = t('stageBadge', { n: 1 });
    el.stageReflex.hidden = false;
    el.stageMemory.hidden = true;
    el.stageFocus.hidden = true;
    setPlayProgress(5);
    renderReflexPills();
    renderReflexUI();
  }

  function renderReflexPills() {
    const times = state.run ? state.run.reflex.times : [];
    const pills = el.trialPills.querySelectorAll('.trial-pill');
    pills.forEach((pill, idx) => {
      if (times[idx] !== undefined) {
        pill.textContent = `#${idx + 1} ${times[idx]} ms`;
        pill.classList.add('filled');
      } else {
        pill.textContent = `#${idx + 1} —`;
        pill.classList.remove('filled');
      }
    });
  }

  function renderReflexUI() {
    const rf = state.run.reflex;
    el.reflexArena.className = `reflex-arena state-${rf.phase}`;
    if (rf.phase === 'idle') {
      el.reflexGlyph.textContent = '⚡';
      el.reflexHeadline.textContent = t('reflexStartTap', { n: rf.trial + 1 });
      el.reflexSub.textContent = t('reflexReady');
    } else if (rf.phase === 'wait') {
      el.reflexGlyph.textContent = '●';
      el.reflexHeadline.textContent = t('reflexWait');
      el.reflexSub.textContent = t('reflexWaitSub');
    } else if (rf.phase === 'go') {
      el.reflexGlyph.textContent = '✓';
      el.reflexHeadline.textContent = t('reflexGo');
      el.reflexSub.textContent = t('reflexGoSub');
    } else if (rf.phase === 'early') {
      el.reflexGlyph.textContent = '!';
      el.reflexHeadline.textContent = t('reflexEarly');
      el.reflexSub.textContent = t('reflexEarlySub');
    } else if (rf.phase === 'done') {
      const lastMs = rf.times[rf.times.length - 1] || 0;
      el.reflexGlyph.textContent = '⚡';
      el.reflexHeadline.textContent = t('reflexRecorded', { ms: lastMs });
      el.reflexSub.textContent = rf.times.length >= 3
        ? t('reflexNextSub')
        : t('reflexRecordedSub', { n: rf.times.length });
    }
  }

  function beginReflexWait() {
    const rf = state.run.reflex;
    clearAllTimers();
    rf.phase = 'wait';
    renderReflexUI();
    const delay = 1350 + Math.floor(state.run.rng() * 1850);
    schedule(() => {
      if (!state.run || state.run.stage !== 1) return;
      rf.phase = 'go';
      rf.goAt = performance.now();
      renderReflexUI();
    }, delay);
  }

  function onReflexTrigger() {
    if (!state.run || state.run.stage !== 1) return;
    const rf = state.run.reflex;

    if (rf.phase === 'idle') {
      beginReflexWait();
      return;
    }
    if (rf.phase === 'wait') {
      clearAllTimers();
      rf.phase = 'early';
      playTone(220, 140, 'sawtooth', 0.06);
      renderReflexUI();
      schedule(() => {
        if (!state.run || state.run.stage !== 1) return;
        beginReflexWait();
      }, 900);
      return;
    }
    if (rf.phase === 'go') {
      const elapsed = clamp(Math.round(performance.now() - rf.goAt), 90, 2500);
      rf.times.push(elapsed);
      rf.trial = rf.times.length;
      rf.phase = 'done';
      playTone(880, 90, 'sine', 0.09);
      renderReflexPills();
      renderReflexUI();
      setPlayProgress(5 + rf.times.length * 10);

      schedule(() => {
        if (!state.run || state.run.stage !== 1) return;
        if (rf.times.length < 3) {
          beginReflexWait();
        } else {
          enterMemoryStage();
        }
      }, 780);
    }
  }

  // --- Stage 2: Pattern Echo ---
  function enterMemoryStage() {
    clearAllTimers();
    const r = state.run;
    r.stage = 2;
    el.stageBadge.textContent = t('stageBadge', { n: 2 });
    el.stageReflex.hidden = true;
    el.stageMemory.hidden = false;
    el.stageFocus.hidden = true;
    setPlayProgress(38);
    startMemoryRound(0);
  }

  function setEchoTilesDisabled(disabled) {
    for (const tile of el.echoGrid.querySelectorAll('.echo-tile')) {
      tile.disabled = disabled;
      tile.classList.remove('lit', 'ok', 'bad');
    }
  }

  function startMemoryRound(roundIdx) {
    const m = state.run.memory;
    m.round = roundIdx;
    m.step = 0;
    m.accepting = false;
    const seq = m.sequences[roundIdx];
    setEchoTilesDisabled(true);
    el.memoryStatus.textContent = t('memoryWatch', { r: roundIdx + 1, len: seq.length });

    const tiles = el.echoGrid.querySelectorAll('.echo-tile');
    const tones = [392, 440, 494, 523, 587, 659, 698, 784, 880];

    seq.forEach((tileIdx, stepOrder) => {
      const startAt = 520 + stepOrder * 660;
      schedule(() => {
        if (!state.run || state.run.stage !== 2) return;
        tiles[tileIdx].classList.add('lit');
        playTone(tones[tileIdx], 180, 'sine', 0.08);
      }, startAt);
      schedule(() => {
        if (!state.run || state.run.stage !== 2) return;
        tiles[tileIdx].classList.remove('lit');
      }, startAt + 430);
    });

    const readyAt = 520 + seq.length * 660 + 120;
    schedule(() => {
      if (!state.run || state.run.stage !== 2) return;
      m.accepting = true;
      setEchoTilesDisabled(false);
      el.memoryStatus.textContent = t('memoryTurn', { done: 0, len: seq.length });
    }, readyAt);
  }

  function onEchoTileTap(tileIdx) {
    if (!state.run || state.run.stage !== 2 || !state.run.memory.accepting) return;
    const m = state.run.memory;
    const seq = m.sequences[m.round];
    const tiles = el.echoGrid.querySelectorAll('.echo-tile');
    const expected = seq[m.step];

    if (tileIdx === expected) {
      m.hits += 1;
      m.step += 1;
      tiles[tileIdx].classList.add('ok');
      playTone(540 + m.step * 60, 100, 'sine', 0.08);
      schedule(() => tiles[tileIdx].classList.remove('ok'), 220);

      if (m.step >= seq.length) {
        m.accepting = false;
        setEchoTilesDisabled(true);
        el.memoryStatus.textContent = t('memoryPerfect', { pts: seq.length, len: seq.length });
        setPlayProgress(38 + (m.round + 1) * 10);
        schedule(() => advanceMemoryOrNext(), 700);
      } else {
        el.memoryStatus.textContent = t('memoryTurn', { done: m.step, len: seq.length });
      }
    } else {
      m.accepting = false;
      setEchoTilesDisabled(true);
      tiles[tileIdx].classList.add('bad');
      tiles[expected].classList.add('lit');
      playTone(210, 180, 'sawtooth', 0.06);
      el.memoryStatus.textContent = t('memoryPartial', { pts: m.step, len: seq.length });
      setPlayProgress(38 + (m.round + 1) * 10);
      schedule(() => advanceMemoryOrNext(), 880);
    }
  }

  function advanceMemoryOrNext() {
    if (!state.run || state.run.stage !== 2) return;
    const m = state.run.memory;
    if (m.round + 1 < m.sequences.length) {
      startMemoryRound(m.round + 1);
    } else {
      enterFocusStage();
    }
  }

  // --- Stage 3: Color Shift (Stroop) ---
  function enterFocusStage() {
    clearAllTimers();
    const r = state.run;
    r.stage = 3;
    el.stageBadge.textContent = t('stageBadge', { n: 3 });
    el.stageReflex.hidden = true;
    el.stageMemory.hidden = true;
    el.stageFocus.hidden = false;
    setPlayProgress(70);
    showStroopItem(0);
  }

  function showStroopItem(idx) {
    const f = state.run.focus;
    f.index = idx;
    f.accepting = true;
    f.shownAt = performance.now();
    const item = f.items[idx];
    const colorMap = t('colors');
    el.focusProgress.textContent = t('focusProgress', { n: idx + 1 });
    el.stroopWord.textContent = colorMap[item.wordId] || item.wordId.toUpperCase();
    el.stroopWord.style.color = item.inkHex;
    el.stroopFeedback.textContent = '';
    setPlayProgress(70 + idx * 3.5);
  }

  function onStroopAnswer(colorId) {
    if (!state.run || state.run.stage !== 3 || !state.run.focus.accepting) return;
    const f = state.run.focus;
    f.accepting = false;
    const item = f.items[f.index];
    const elapsed = clamp(Math.round(performance.now() - f.shownAt), 120, 6000);
    f.times.push(elapsed);

    if (colorId === item.inkId) {
      f.hits += 1;
      el.stroopFeedback.textContent = t('focusCorrect');
      el.stroopFeedback.style.color = '#047857';
      playTone(760, 75, 'sine', 0.08);
    } else {
      el.stroopFeedback.textContent = t('focusWrong');
      el.stroopFeedback.style.color = '#dc2626';
      playTone(230, 120, 'sawtooth', 0.06);
    }

    schedule(() => {
      if (!state.run || state.run.stage !== 3) return;
      if (f.index + 1 < f.items.length) {
        showStroopItem(f.index + 1);
      } else {
        finishRun();
      }
    }, 280);
  }

  // --- Scoring & Result ---
  function computeResult(run) {
    const avgMs = Math.round(run.reflex.times.reduce((a, b) => a + b, 0) / Math.max(1, run.reflex.times.length));
    const reflexScore = clamp(Math.round(100 - Math.max(0, avgMs - 180) * 0.25), 20, 100);

    const memHits = clamp(run.memory.hits, 0, 12);
    const memoryScore = memHits === 0 ? 15 : clamp(Math.round((memHits / 12) * 100), 15, 100);

    const focusHits = clamp(run.focus.hits, 0, 8);
    const focusAvgMs = Math.round(run.focus.times.reduce((a, b) => a + b, 0) / Math.max(1, run.focus.times.length));
    const accPart = (focusHits / 8) * 75;
    const speedRatio = clamp(1 - Math.max(0, focusAvgMs - 750) / 1850, 0, 1);
    const speedPart = speedRatio * 25 * (focusHits / 8);
    const focusScore = clamp(Math.round(accPart + speedPart), 15, 100);

    const score = clamp(Math.round(reflexScore * 0.36 + memoryScore * 0.32 + focusScore * 0.32), 15, 100);
    const code = `${reflexScore >= 70 ? 'H' : 'L'}${memoryScore >= 70 ? 'H' : 'L'}${focusScore >= 70 ? 'H' : 'L'}`;

    return {
      score,
      avgMs,
      reflexScore,
      memoryScore,
      memoryHits: memHits,
      focusScore,
      focusHits,
      focusAvgMs,
      code,
      daily: Boolean(run.daily),
      date: todayIso()
    };
  }

  function finishRun() {
    clearAllTimers();
    setPlayProgress(100);
    const result = computeResult(state.run);
    state.run = null;
    state.bestScore = state.bestScore === null ? result.score : Math.max(state.bestScore, result.score);
    state.fastestMs = state.fastestMs === null ? result.avgMs : Math.min(state.fastestMs, result.avgMs);
    state.totalRuns += 1;
    state.history.unshift(result);
    state.history = state.history.slice(0, 10);
    saveState();
    renderHomeStatsAndHistory();
    playTone(587, 90, 'sine', 0.08);
    schedule(() => playTone(880, 160, 'sine', 0.09), 110);
    track('result', { mode: result.daily ? 'daily' : 'free' });
    openResult(result, false);
  }

  function openSampleResult() {
    const sample = {
      score: 86,
      avgMs: 238,
      reflexScore: 86,
      memoryScore: 92,
      memoryHits: 11,
      focusScore: 81,
      focusHits: 7,
      focusAvgMs: 920,
      code: 'HHH',
      daily: state.dailyMode,
      date: todayIso()
    };
    openResult(sample, true);
  }

  function openResult(result, isSample) {
    state.currentResult = result;
    state.isSampleResult = isSample;
    setView('result');
    renderResultView(result, isSample);
  }

  function renderResultView(res, isSample) {
    el.sampleNotice.hidden = !isSample;
    el.resultScore.textContent = String(res.score);

    const archetypes = t('archetypes');
    const arch = archetypes[res.code] || archetypes.HHH;
    el.resultTypeName.textContent = arch.name;
    el.resultTypeTag.textContent = arch.tagline;

    // Goal badge
    const diff = res.avgMs - state.goalMs;
    if (diff <= 0) {
      el.resultGoalBadge.textContent = t('goalMet', { goal: state.goalMs });
      el.resultGoalBadge.classList.add('met');
    } else {
      el.resultGoalBadge.textContent = t('goalMissed', { goal: state.goalMs, diff });
      el.resultGoalBadge.classList.remove('met');
    }

    // Metrics
    el.valMReflex.textContent = `${res.reflexScore} · ${t('reflexSub', { ms: res.avgMs })}`;
    el.barReflex.style.width = `${res.reflexScore}%`;
    el.valMMemory.textContent = `${res.memoryScore} · ${t('memorySub', { hit: res.memoryHits })}`;
    el.barMemory.style.width = `${res.memoryScore}%`;
    el.valMFocus.textContent = `${res.focusScore} · ${t('focusSub', { hit: res.focusHits, ms: res.focusAvgMs })}`;
    el.barFocus.style.width = `${res.focusScore}%`;

    // Friend vs comparison
    if (state.challenge && !isSample) {
      el.vsBox.hidden = false;
      el.vsYouScore.textContent = String(res.score);
      el.vsYouMs.textContent = `${res.avgMs} ms`;
      el.vsFriendScore.textContent = String(state.challenge.score);
      el.vsFriendMs.textContent = `${state.challenge.avgMs} ms`;
      const delta = res.score - state.challenge.score;
      if (delta > 0) el.vsVerdict.textContent = t('vsWin', { diff: delta });
      else if (delta === 0) el.vsVerdict.textContent = t('vsTie');
      else el.vsVerdict.textContent = t('vsLose', { diff: Math.abs(delta) });
    } else {
      el.vsBox.hidden = true;
    }

    // Hide save/share/challenge buttons on sample preview; promote Start 60s Check
    el.resultShareRow.hidden = isSample;
    el.btnSaveCard.hidden = isSample;
    el.btnShareCard.hidden = isSample;
    el.btnChallengeLink.hidden = isSample;
    el.btnPlayAgain.textContent = isSample ? t('startBtn') : t('playAgainBtn');
    el.btnPlayAgain.classList.toggle('btn-primary', isSample);
    el.btnPlayAgain.classList.toggle('btn-secondary', !isSample);

    // Pre-render 1080x1350 shareable card immediately so Web Share works synchronously on tap
    generateCardAssets(res, isSample);
  }

  // ---------- 1080x1350 RESULT CARD CANVAS GENERATOR ----------

  let cachedLogo = null;
  function loadLogoImage() {
    if (cachedLogo) return Promise.resolve(cachedLogo);
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => { cachedLogo = img; resolve(img); };
      img.onerror = () => resolve(null);
      img.src = './nangman_logo_bk_2.png';
    });
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const clean = String(text || '').trim().replace(/\s+/g, ' ');
    if (!clean) return [''];
    const hasSpaces = clean.includes(' ');
    const tokens = hasSpaces ? clean.split(' ') : Array.from(clean);
    const joiner = hasSpaces ? ' ' : '';
    const lines = [];
    let current = '';

    for (const token of tokens) {
      const candidate = current ? current + joiner + token : token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (ctx.measureText(token).width > maxWidth) {
          let piece = '';
          for (const ch of Array.from(token)) {
            if (ctx.measureText(piece + ch).width > maxWidth && piece) {
              lines.push(piece);
              piece = ch;
            } else {
              piece += ch;
            }
          }
          current = piece;
        } else {
          current = token;
        }
      }
      if (lines.length >= maxLines) break;
    }
    if (current && lines.length < maxLines) lines.push(current);
    return lines.slice(0, maxLines);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
    }
    ctx.closePath();
  }

  async function renderResultCardCanvas(res, isSample = false) {
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1350;
    const ctx = c.getContext('2d');
    const fontFamily = '"Segoe UI","Apple SD Gothic Neo","Noto Sans KR","Hiragino Sans","Meiryo",sans-serif';
    const theme = ARCHETYPE_THEMES[res.code] || ARCHETYPE_THEMES.HHH;
    const arch = (t('archetypes')[res.code]) || t('archetypes').HHH;
    const logo = await loadLogoImage();

    // Paper background
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, 1080, 1350);

    // Top bar
    ctx.fillStyle = '#172341';
    roundRect(ctx, 64, 56, 62, 62, 16);
    ctx.fill();
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(76, 89);
    ctx.lineTo(86, 89);
    ctx.lineTo(92, 74);
    ctx.lineTo(100, 103);
    ctx.lineTo(106, 82);
    ctx.lineTo(114, 89);
    ctx.stroke();

    ctx.fillStyle = '#172341';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `800 38px ${fontFamily}`;
    ctx.fillText(t('appName'), 144, 87);

    // Mode pill on top right
    const modeText = isSample
      ? t('cardModeSample')
      : (res.daily ? `${t('cardModeDaily')} · ${res.date}` : t('cardModeFree'));
    ctx.font = `800 24px ${fontFamily}`;
    const pillW = Math.min(430, ctx.measureText(modeText).width + 48);
    ctx.fillStyle = theme.panel;
    roundRect(ctx, 1016 - pillW, 62, pillW, 50, 25);
    ctx.fill();
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    ctx.fillText(modeText, 1016 - pillW / 2, 87);

    // Main panel
    ctx.fillStyle = theme.panel;
    roundRect(ctx, 56, 152, 968, 1020, 56);
    ctx.fill();

    // Subtle dot matrix in top half of panel
    ctx.save();
    roundRect(ctx, 56, 152, 968, 1020, 56);
    ctx.clip();
    ctx.fillStyle = theme.dot;
    ctx.globalAlpha = 0.45;
    for (let y = 176; y < 600; y += 34) {
      for (let x = 80; x < 1000; x += 34) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Score circle ring
    const cx = 540;
    const cy = 352;
    ctx.beginPath();
    ctx.arc(cx, cy, 146, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 134, 0, Math.PI * 2);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 18;
    ctx.stroke();

    const startAng = -Math.PI / 2;
    const endAng = startAng + (Math.PI * 2 * (res.score / 100));
    ctx.beginPath();
    ctx.arc(cx, cy, 134, startAng, endAng);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = '#172341';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 104px ${fontFamily}`;
    ctx.fillText(String(res.score), cx, cy - 14);
    ctx.fillStyle = '#515d73';
    const overallText = t('overallLabel');
    let overallSize = 24;
    do {
      ctx.font = `700 ${overallSize}px ${fontFamily}`;
      if (ctx.measureText(overallText).width <= 196) break;
      overallSize -= 2;
    } while (overallSize > 16);
    ctx.fillText(overallText, cx, cy + 56);

    // Archetype title + tagline
    ctx.fillStyle = '#172341';
    let titleSize = 62;
    ctx.font = `900 ${titleSize}px ${fontFamily}`;
    let titleLines = wrapLines(ctx, arch.name, 860, 2);
    if (titleLines.length > 1) {
      titleSize = 52;
      ctx.font = `900 ${titleSize}px ${fontFamily}`;
      titleLines = wrapLines(ctx, arch.name, 860, 2);
    }
    titleLines.forEach((line, i) => {
      ctx.fillText(line, cx, 560 + i * (titleSize * 1.18));
    });

    const tagBaseY = titleLines.length > 1 ? 682 : 636;
    ctx.fillStyle = theme.accent;
    ctx.font = `600 32px ${fontFamily}`;
    const tagLines = wrapLines(ctx, arch.tagline, 840, 2);
    tagLines.forEach((line, i) => {
      ctx.fillText(line, cx, tagBaseY + i * 44);
    });

    // 3 Metric cards inside panel
    const metrics = [
      { label: t('metricReflex'), sub: t('reflexSub', { ms: res.avgMs }), val: res.reflexScore, bar: '#10b981' },
      { label: t('metricMemory'), sub: t('memorySub', { hit: res.memoryHits }), val: res.memoryScore, bar: '#3646c9' },
      { label: t('metricFocus'), sub: t('focusSub', { hit: res.focusHits, ms: res.focusAvgMs }), val: res.focusScore, bar: '#f59e0b' }
    ];

    metrics.forEach((m, idx) => {
      const boxY = 768 + idx * 124;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, 108, boxY, 864, 104, 24);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#172341';
      ctx.font = `800 30px ${fontFamily}`;
      ctx.fillText(m.label, 140, boxY + 34);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#4b5874';
      ctx.font = `700 28px ${fontFamily}`;
      ctx.fillText(`${m.val} · ${m.sub}`, 940, boxY + 34);

      ctx.fillStyle = '#e2e8f0';
      roundRect(ctx, 140, boxY + 66, 800, 18, 9);
      ctx.fill();

      ctx.fillStyle = m.bar;
      roundRect(ctx, 140, boxY + 66, Math.max(24, Math.round(800 * (m.val / 100))), 18, 9);
      ctx.fill();
    });

    // Footer signature (NANGMAN brand logo + address + disclaimer)
    if (logo) {
      const h = 58;
      const w = Math.round((logo.naturalWidth / Math.max(1, logo.naturalHeight)) * h);
      ctx.drawImage(logo, 68, 1208, w, h);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#515d73';
    ctx.font = `400 24px ${fontFamily}`;
    ctx.fillText('by', 142, 1238);
    ctx.fillStyle = '#111111';
    ctx.font = `800 24px ${fontFamily}`;
    ctx.fillText('NANGMAN', 178, 1238);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#172341';
    ctx.font = `700 24px ${fontFamily}`;
    ctx.fillText('nangman-center.github.io/apps/03-brain-rhythm/', 1012, 1232);
    ctx.fillStyle = '#64748b';
    ctx.font = `500 20px ${fontFamily}`;
    ctx.fillText(t('cardFooterNote'), 1012, 1268);

    return c;
  }

  async function generateCardAssets(res, isSample = false) {
    const seq = ++state.cardRenderSeq;
    try {
      const canvas = await renderResultCardCanvas(res, isSample);
      if (seq !== state.cardRenderSeq) return;
      state.cardDataUrl = canvas.toDataURL('image/png');
      el.resultCardImg.src = state.cardDataUrl;
      canvas.toBlob(blob => {
        if (seq !== state.cardRenderSeq || !blob) return;
        try {
          state.cardFile = new File([blob], `pulse60-${res.score}.png`, { type: 'image/png' });
        } catch {
          state.cardFile = null;
        }
      }, 'image/png');
    } catch {
      state.cardFile = null;
    }
  }

  function downloadCardPng(opts) {
    if (state.isSampleResult || !state.cardDataUrl) return;
    const a = document.createElement('a');
    a.href = state.cardDataUrl;
    a.download = `pulse60-${state.currentResult ? state.currentResult.score : 'card'}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    track('card_save', opts && opts.fallback ? { via: 'share_fallback' } : {});
    showToast(t('toastCardSaved'));
  }

  async function shareCardAction() {
    const res = state.currentResult;
    if (state.isSampleResult || !res) return;
    const url = buildChallengeUrl(res);
    const arch = (t('archetypes')[res.code]) || t('archetypes').HHH;
    const text = `${t('appName')} — ${res.score}/100 (${res.avgMs} ms) · ${arch.name} ${url}`;
    if (state.cardFile && navigator.share && navigator.canShare && navigator.canShare({ files: [state.cardFile] })) {
      try {
        await navigator.share({ files: [state.cardFile], title: t('pageTitle'), text });
        track('card_share');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    downloadCardPng({ fallback: true });
    showToast(t('toastCardFallback'));
  }

  function buildChallengeUrl(res) {
    const base = window.location.protocol.startsWith('http')
      ? window.location.origin + window.location.pathname
      : PUBLIC_BASE;
    return `${base}#c=${res.score}-${res.avgMs}-${res.memoryScore}-${res.focusScore}-${res.code}`;
  }

  async function shareChallengeLink() {
    const res = state.currentResult;
    if (state.isSampleResult || !res) return;
    const url = buildChallengeUrl(res);
    const title = t('pageTitle');
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        track('challenge_click', { method: 'share' });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        track('challenge_click', { method: 'copy' });
        showToast(t('toastLinkCopied'));
        return;
      }
    } catch { /* fallback to modal */ }

    track('challenge_click', { method: 'dialog' });
    el.dialogUrl.value = url;
    if (typeof el.copyDialog.showModal === 'function') {
      el.copyDialog.showModal();
      el.dialogUrl.select();
    } else {
      showToast(url);
    }
  }

  // ---------- EVENTS ----------

  function bindEvents() {
    el.btnSound.addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      saveState();
      el.btnSound.setAttribute('aria-pressed', String(state.soundOn));
      el.soundIco.textContent = state.soundOn ? '🔊' : '🔇';
      if (state.soundOn) playTone(660, 70, 'sine', 0.06);
    });

    el.toggleDaily.addEventListener('change', () => {
      state.dailyMode = Boolean(el.toggleDaily.checked);
      saveState();
    });

    el.inputGoalMs.addEventListener('input', () => {
      const raw = String(el.inputGoalMs.value || '').trim();
      if (!raw) {
        el.goalError.textContent = t('goalError');
        el.goalError.hidden = false;
        return;
      }
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 100 || num > 999) {
        el.goalError.textContent = t('goalError');
        el.goalError.hidden = false;
        return;
      }
      el.goalError.hidden = true;
      state.goalMs = Math.round(num);
      saveState();
    });

    el.inputGoalMs.addEventListener('blur', () => {
      const num = Number(el.inputGoalMs.value);
      if (!Number.isFinite(num) || num < 100 || num > 999) {
        el.inputGoalMs.value = String(state.goalMs);
        el.goalError.hidden = true;
      }
    });

    el.btnStart.addEventListener('click', startRun);
    el.btnSample.addEventListener('click', openSampleResult);
    el.btnLastResult.addEventListener('click', () => {
      if (state.history.length > 0) openResult(state.history[0], false);
    });
    el.btnClearHistory.addEventListener('click', () => {
      state.history = [];
      state.bestScore = null;
      state.fastestMs = null;
      state.totalRuns = 0;
      saveState();
      renderHomeStatsAndHistory();
      showToast(t('toastHistoryCleared'));
    });

    el.btnDismissChallenge.addEventListener('click', () => {
      state.challenge = null;
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch { /* ignore */ }
      renderChallengeBanner();
    });

    el.btnExitPlay.addEventListener('click', exitPlay);

    // Use pointerdown for zero click latency on reflex arena; avoid double-firing with click
    let pointerHandled = false;
    el.reflexArena.addEventListener('pointerdown', e => {
      e.preventDefault();
      pointerHandled = true;
      onReflexTrigger();
      window.setTimeout(() => { pointerHandled = false; }, 350);
    });
    el.reflexArena.addEventListener('click', () => {
      if (pointerHandled) return;
      onReflexTrigger();
    });
    el.reflexArena.addEventListener('keydown', e => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        onReflexTrigger();
      }
    });

    el.btnSaveCard.addEventListener('click', downloadCardPng);
    el.btnShareCard.addEventListener('click', shareCardAction);
    el.btnChallengeLink.addEventListener('click', shareChallengeLink);
    el.btnPlayAgain.addEventListener('click', startRun);
    el.btnBackHome.addEventListener('click', () => setView('home'));

    el.btnDialogClose.addEventListener('click', () => el.copyDialog.close());
    el.btnDialogCopy.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(el.dialogUrl.value);
          track('link_copy', { type: 'challenge' });
        }
        el.copyDialog.close();
        showToast(t('toastLinkCopied'));
      } catch {
        el.dialogUrl.select();
      }
    });

    window.addEventListener('hashchange', () => {
      state.challenge = parseChallengeHash();
      renderChallengeBanner();
    });
  }

  // Expose minimal read-only debug/test hook without polluting globals
  window.PULSE60_DEBUG = {
    getState: () => ({
      lang: state.lang,
      view: state.view,
      goalMs: state.goalMs,
      dailyMode: state.dailyMode,
      bestScore: state.bestScore,
      fastestMs: state.fastestMs,
      totalRuns: state.totalRuns,
      historyCount: state.history.length,
      isSampleResult: state.isSampleResult,
      stage: state.run ? state.run.stage : null,
      reflexPhase: state.run ? state.run.reflex.phase : null,
      memorySeq: state.run ? state.run.memory.sequences[state.run.memory.round] : null,
      focusInk: state.run && state.run.focus.items[state.run.focus.index]
        ? state.run.focus.items[state.run.focus.index].inkId
        : null
    })
  };

  initLangBar();
  initEchoGrid();
  initStroopChoices();
  bindEvents();
  applyStrings();
  setView('home');
  if (state.challenge) track('challenge_open');
})();
