/* PayLog KR — Korea Minimum Wage, Shift Calendar & Severance Calculator Engine */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'paylog_kr_state_v1';
  var LANG_KEY = 'paylog_kr_lang';
  var MIN_WAGES = { 2026: 10320, 2027: 10700 };

  function getTodayLocalIso() {
    var now = new Date();
    return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
  }

  function buildDefaultState() {
    var todayIso = getTodayLocalIso();
    var todayYear = parseInt(todayIso.slice(0, 4), 10);
    var presetYear = todayYear >= 2027 ? 2027 : 2026;
    var defaultHourly = MIN_WAGES[presetYear] || MIN_WAGES[2026];
    var monthIso = todayIso.slice(0, 7);
    var sevEndDt = parseDateUTC(todayIso) || new Date(Date.UTC(2026, 11, 19));
    var sevStartDt = new Date(Date.UTC(sevEndDt.getUTCFullYear() - 2, sevEndDt.getUTCMonth(), sevEndDt.getUTCDate()));
    if (sevStartDt.getUTCMonth() !== sevEndDt.getUTCMonth()) {
      sevStartDt = new Date(Date.UTC(sevEndDt.getUTCFullYear() - 2, sevEndDt.getUTCMonth() + 1, 0));
    }
    var sevStartIso = dateToIsoUTC(sevStartDt);

    return {
      tab: 'pay',
      year: presetYear,
      size: '5plus',
      hourly: defaultHourly,
      weeklyHours: 40,
      fullAttend: true,
      otHours: 12,
      nightHours: 8,
      hol8Hours: 0,
      holOverHours: 0,
      deductPct: 0,
      maskCard: true,
      month: monthIso,
      selectedDate: todayIso,
      shifts: {},
      sevStart: sevStartIso,
      sevEnd: todayIso,
      sev3mPay: 7200000,
      sevWeeklyHrs: 40,
      sevBonus: 0,
      sevLeave: 0,
      sevOrdinary: 0
    };
  }

  /* ---- Cookieless Umami Safe Analytics (never sends user wages/notes/dates) ---- */
  var analyticsQueue = [];
  var analyticsFlushTimer = null;

  function trackEvent(name, props) {
    var allowed = ['app_open', 'lang_change', 'result', 'card_save', 'card_share', 'link_share', 'link_copy'];
    if (allowed.indexOf(name) === -1) return;
    var safeProps = {};
    if (props) {
      ['lang', 'tab', 'size', 'year', 'masked', 'action'].forEach(function (k) {
        if (props[k] !== undefined) safeProps[k] = String(props[k]);
      });
    }
    try {
      if (global.umami && typeof global.umami.track === 'function') {
        global.umami.track(name, safeProps);
        return;
      }
      if (analyticsQueue.length < 20) {
        analyticsQueue.push({ name: name, props: safeProps });
      }
      if (!analyticsFlushTimer) {
        var attempts = 0;
        analyticsFlushTimer = global.setInterval(function () {
          attempts++;
          if (global.umami && typeof global.umami.track === 'function') {
            while (analyticsQueue.length) {
              var item = analyticsQueue.shift();
              try { global.umami.track(item.name, item.props); } catch (_) {}
            }
            global.clearInterval(analyticsFlushTimer);
            analyticsFlushTimer = null;
          } else if (attempts >= 20) {
            analyticsQueue.length = 0;
            global.clearInterval(analyticsFlushTimer);
            analyticsFlushTimer = null;
          }
        }, 500);
      }
    } catch (_) {}
  }

  /* ---- Safe Helpers ---- */
  function clamp(num, min, max) {
    if (!Number.isFinite(num)) return min;
    return Math.min(max, Math.max(min, num));
  }

  function parseNum(val, min, max, fallback) {
    if (val === '' || val === null || val === undefined) return fallback;
    var n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return clamp(n, min, max);
  }

  function fmtKrw(amount) {
    var safe = Number.isFinite(amount) ? Math.round(amount) : 0;
    return '₩' + safe.toLocaleString('en-US');
  }

  function fmtHrs(h) {
    var safe = Number.isFinite(h) ? h : 0;
    var rounded = Math.round(safe * 10) / 10;
    return Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1);
  }

  function safeReadStorage(key) {
    try { return global.localStorage.getItem(key); } catch (_) { return null; }
  }

  function safeWriteStorage(key, val) {
    try { global.localStorage.setItem(key, val); } catch (_) {}
  }

  function safeRemoveStorage(key) {
    try { global.localStorage.removeItem(key); } catch (_) {}
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function parseDateUTC(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return null;
    var p = iso.split('-').map(Number);
    var dt = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    if (dt.getUTCFullYear() !== p[0] || dt.getUTCMonth() !== p[1] - 1 || dt.getUTCDate() !== p[2]) return null;
    return dt;
  }

  function dateToIsoUTC(dt) {
    return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
  }

  function subtractCalendarMonthsUTC(dt, months) {
    var y = dt.getUTCFullYear();
    var m = dt.getUTCMonth() - months;
    var d = dt.getUTCDate();
    while (m < 0) { m += 12; y -= 1; }
    var lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(d, lastDay)));
  }

  function getWeekMondayIso(iso) {
    var dt = parseDateUTC(iso);
    if (!dt) return '';
    var day = dt.getUTCDay() || 7; // Mon=1 .. Sun=7
    dt.setUTCDate(dt.getUTCDate() - (day - 1));
    return dateToIsoUTC(dt);
  }

  function getWeekSundayIso(mondayIso) {
    var dt = parseDateUTC(mondayIso);
    if (!dt) return '';
    dt.setUTCDate(dt.getUTCDate() + 6);
    return dateToIsoUTC(dt);
  }

  function parseTimeMin(str) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(str || ''));
    if (!m) return 0;
    var hh = clamp(parseInt(m[1], 10), 0, 23);
    var mm = clamp(parseInt(m[2], 10), 0, 59);
    return hh * 60 + mm;
  }

  function overlapMinutes(a1, a2, b1, b2) {
    return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
  }

  /* ---- Core Payroll Calculation Functions ---- */
  function getMultipliers(size) {
    if (size === 'under5') {
      return { ot: 1.0, nightAdd: 0.0, hol8: 1.0, holOver: 1.0 };
    }
    return { ot: 1.5, nightAdd: 0.5, hol8: 1.5, holOver: 2.0 };
  }

  function computeMonthlyPay(st) {
    var hourly = parseNum(st.hourly, 0, 1000000, 0);
    var weekly = parseNum(st.weeklyHours, 0, 68, 0);
    var fullAttend = Boolean(st.fullAttend);
    var inputOtH = parseNum(st.otHours, 0, 200, 0);
    var nightH = parseNum(st.nightHours, 0, 250, 0);
    var hol8H = parseNum(st.hol8Hours, 0, 120, 0);
    var holOverH = parseNum(st.holOverHours, 0, 120, 0);
    var deductPct = parseNum(st.deductPct, 0, 50, 0);

    var contractWeekly = Math.min(weekly, 40);
    var weeklyOver40 = Math.max(0, weekly - 40);
    var weeklyOtMonthlyH = weeklyOver40 * (365 / 84);

    var juhyuEligible = contractWeekly >= 15 && fullAttend;
    var weeklyJuhyuH = juhyuEligible ? (contractWeekly / 40) * 8 : 0;
    var totalStdH = Math.ceil((contractWeekly + weeklyJuhyuH) * (365 / 84));
    var baseH = juhyuEligible ? Math.min(totalStdH, Math.round(contractWeekly * (365 / 84))) : totalStdH;
    var juhyuH = juhyuEligible ? Math.max(0, totalStdH - baseH) : 0;

    var otH = inputOtH + weeklyOtMonthlyH;
    var mult = getMultipliers(st.size);
    var basePay = Math.round(baseH * hourly);
    var juhyuPay = Math.round(juhyuH * hourly);
    var otPay = Math.round(otH * hourly * mult.ot);
    var nightPay = Math.round(nightH * hourly * mult.nightAdd);
    var holPay = Math.round(hol8H * hourly * mult.hol8 + holOverH * hourly * mult.holOver);
    var grossPay = basePay + juhyuPay + otPay + nightPay + holPay;
    var netPay = Math.round(grossPay * (1 - deductPct / 100));
    var totalHours = totalStdH + otH + hol8H + holOverH;

    return {
      hourly: hourly,
      weekly: weekly,
      contractWeekly: contractWeekly,
      weeklyOver40: weeklyOver40,
      weeklyOtMonthlyH: weeklyOtMonthlyH,
      inputOtH: inputOtH,
      juhyuEligible: juhyuEligible,
      weeklyJuhyuH: weeklyJuhyuH,
      baseH: baseH,
      juhyuH: juhyuH,
      stdH: totalStdH,
      otH: otH,
      nightH: nightH,
      holH: hol8H + holOverH,
      totalHours: totalHours,
      mult: mult,
      basePay: basePay,
      juhyuPay: juhyuPay,
      otPay: otPay,
      nightPay: nightPay,
      holPay: holPay,
      grossPay: grossPay,
      deductPct: deductPct,
      netPay: netPay
    };
  }

  function computeSingleShift(shift, defaultHourly, defaultSize) {
    var hourly = (shift && shift.hourly !== undefined && shift.hourly !== null && shift.hourly !== '' && Number.isFinite(Number(shift.hourly)))
      ? parseNum(shift.hourly, 0, 1000000, 0)
      : parseNum(defaultHourly, 0, 1000000, 0);
    var size = (shift && (shift.size === '5plus' || shift.size === 'under5'))
      ? shift.size
      : (defaultSize === 'under5' ? 'under5' : '5plus');

    var startMin = parseTimeMin(shift.start);
    var endMin = parseTimeMin(shift.end);
    if (endMin <= startMin) endMin += 1440; // Overnight shift
    var elapsedMin = endMin - startMin;
    var breakMin = clamp(parseNum(shift.breakMin, 0, 480, 0), 0, elapsedMin);
    var netMin = Math.max(0, elapsedMin - breakMin);

    var rawNightMin =
      overlapMinutes(startMin, endMin, 0, 360) +
      overlapMinutes(startMin, endMin, 1320, 1800) +
      overlapMinutes(startMin, endMin, 2760, 2880);
    var nightMin = elapsedMin > 0 ? Math.round(rawNightMin * (netMin / elapsedMin)) : 0;

    var netH = netMin / 60;
    var nightH = nightMin / 60;
    var isHoliday = Boolean(shift.isHoliday);
    var mult = getMultipliers(size);

    var regH = 0;
    var otH = 0;
    var hol8H = 0;
    var holOverH = 0;

    if (isHoliday) {
      hol8H = Math.min(netH, 8);
      holOverH = Math.max(0, netH - 8);
    } else {
      regH = Math.min(netH, 8);
      otH = Math.max(0, netH - 8);
    }

    var pay = Math.round(
      regH * hourly +
      otH * hourly * mult.ot +
      hol8H * hourly * mult.hol8 +
      holOverH * hourly * mult.holOver +
      nightH * hourly * mult.nightAdd
    );

    return {
      hourly: hourly,
      size: size,
      netH: netH,
      regH: regH,
      dailyRegH: regH,
      dailyOtH: otH,
      weeklyOtH: 0,
      otH: otH,
      hol8H: hol8H,
      holOverH: holOverH,
      nightH: nightH,
      isHoliday: isHoliday,
      regPay: Math.round(regH * hourly),
      pay: pay
    };
  }

  function computeMonthSummary(st) {
    var prefix = st.month + '-';
    var fallbackHourly = parseNum(st.hourly, 0, 1000000, 0);
    var fallbackSize = st.size === 'under5' ? 'under5' : '5plus';
    var allShifts = st.shifts || {};
    var allDates = Object.keys(allShifts).filter(function (d) {
      return Boolean(parseDateUTC(d) && allShifts[d]);
    }).sort();

    // Group all logged shifts by Mon-Sun week so cross-month weeks share 40h OT & Juhyu math
    var weekGroups = {};
    allDates.forEach(function (d) {
      var monday = getWeekMondayIso(d);
      if (!monday) return;
      if (!weekGroups[monday]) weekGroups[monday] = [];
      weekGroups[monday].push(d);
    });

    var calcByDate = {};
    var juhyuPay = 0;
    var juhyuH = 0;

    Object.keys(weekGroups).sort().forEach(function (monday) {
      var wDates = weekGroups[monday];
      var weekRegAccum = 0;
      var weekEffRegSum = 0;
      var weekEffRegPayWeighted = 0;

      wDates.forEach(function (d) {
        var s = allShifts[d];
        var base = computeSingleShift(s, fallbackHourly, fallbackSize);
        var mult = getMultipliers(base.size);
        var effectiveRegH = base.regH;
        var weeklyOtH = 0;

        if (!base.isHoliday) {
          var remainingCap = Math.max(0, 40 - weekRegAccum);
          effectiveRegH = Math.min(base.dailyRegH, remainingCap);
          weeklyOtH = Math.max(0, base.dailyRegH - effectiveRegH);
          weekRegAccum += base.dailyRegH;
          weekEffRegSum += effectiveRegH;
          weekEffRegPayWeighted += effectiveRegH * base.hourly;
        }

        var totalOtH = base.dailyOtH + weeklyOtH;
        var adjustedPay = Math.round(
          effectiveRegH * base.hourly +
          totalOtH * base.hourly * mult.ot +
          base.hol8H * base.hourly * mult.hol8 +
          base.holOverH * base.hourly * mult.holOver +
          base.nightH * base.hourly * mult.nightAdd
        );

        calcByDate[d] = {
          hourly: base.hourly,
          size: base.size,
          netH: base.netH,
          regH: effectiveRegH,
          dailyRegH: base.dailyRegH,
          dailyOtH: base.dailyOtH,
          weeklyOtH: weeklyOtH,
          otH: totalOtH,
          hol8H: base.hol8H,
          holOverH: base.holOverH,
          nightH: base.nightH,
          isHoliday: base.isHoliday,
          regPay: Math.round(effectiveRegH * base.hourly),
          pay: adjustedPay
        };
      });

      // Assign Weekly Holiday Allowance (Art. 55) once to the month in which the week ends (Sunday)
      var sunday = getWeekSundayIso(monday);
      var endMonth = sunday ? sunday.slice(0, 7) : '';
      if (endMonth === st.month && weekRegAccum >= 15) {
        var jh = (Math.min(weekRegAccum, 40) / 40) * 8;
        var avgWeekHourly = weekEffRegSum > 0 ? (weekEffRegPayWeighted / weekEffRegSum) : fallbackHourly;
        juhyuH += jh;
        juhyuPay += Math.round(jh * avgWeekHourly);
      }
    });

    var totalH = 0;
    var regH = 0;
    var otH = 0;
    var nightH = 0;
    var holH = 0;
    var regPay = 0;
    var shiftPayTotal = 0;
    var rows = [];
    var rowByDate = {};

    allDates.forEach(function (d) {
      if (d.indexOf(prefix) !== 0) return;
      var s = allShifts[d];
      var calc = calcByDate[d];
      if (!s || !calc) return;
      totalH += calc.netH;
      regH += calc.regH;
      otH += calc.otH;
      nightH += calc.nightH;
      holH += (calc.hol8H + calc.holOverH);
      regPay += calc.regPay;
      shiftPayTotal += calc.pay;
      var row = { date: d, shift: s, calc: calc };
      rows.push(row);
      rowByDate[d] = row;
    });

    return {
      month: st.month,
      count: rows.length,
      totalH: totalH,
      regH: regH,
      otH: otH,
      nightH: nightH,
      holH: holH,
      regPay: regPay,
      juhyuH: juhyuH,
      juhyuPay: juhyuPay,
      shiftPayTotal: shiftPayTotal,
      grossPay: shiftPayTotal + juhyuPay,
      rows: rows,
      rowByDate: rowByDate
    };
  }

  function computeSeverance(st) {
    var startDt = parseDateUTC(st.sevStart);
    var endDt = parseDateUTC(st.sevEnd);
    var pay3m = parseNum(st.sev3mPay, 0, 500000000, 0);
    var weeklyHrs = parseNum(st.sevWeeklyHrs, 0, 68, 0);
    var bonus12 = parseNum(st.sevBonus, 0, 200000000, 0);
    var leave12 = parseNum(st.sevLeave, 0, 50000000, 0);
    var ordinaryDaily = parseNum(st.sevOrdinary, 0, 5000000, 0);

    if (!startDt || !endDt || endDt < startDt) {
      return {
        validDates: false,
        eligible: false,
        reason: 'invalid_date',
        serviceDays: 0,
        serviceYears: 0,
        days3m: 0,
        avgDaily: 0,
        appliedDaily: 0,
        basis: 'avg',
        total: 0
      };
    }

    var serviceDays = Math.round((endDt - startDt) / 86400000) + 1;
    var resignDt = new Date(endDt.getTime() + 86400000);
    var threeMonthsAgo = subtractCalendarMonthsUTC(resignDt, 3);
    var days3m = Math.max(1, Math.round((resignDt - threeMonthsAgo) / 86400000));

    var wage3mTotal = pay3m + (bonus12 * 3 / 12) + (leave12 * 3 / 12);
    var avgDaily = wage3mTotal / days3m;
    var useOrd = ordinaryDaily > avgDaily;
    var appliedDaily = useOrd ? ordinaryDaily : avgDaily;

    var eligible = serviceDays >= 365 && weeklyHrs >= 15;
    var reason = 'ok';
    if (serviceDays < 365) reason = 'short_days';
    else if (weeklyHrs < 15) reason = 'short_hrs';

    var total = eligible ? Math.round(appliedDaily * 30 * (serviceDays / 365)) : 0;

    return {
      validDates: true,
      eligible: eligible,
      reason: reason,
      serviceDays: serviceDays,
      serviceYears: serviceDays / 365,
      days3m: days3m,
      avgDaily: avgDaily,
      appliedDaily: appliedDaily,
      basis: useOrd ? 'ord' : 'avg',
      total: total
    };
  }

  /* ---- Application State ---- */
  var currentLang = global.PayLogI18n.detectLang();
  var state = loadState();
  var logoWhiteImg = null;
  var latestCardBlob = null;
  var latestCardUrl = null;
  var cardBlobTimer = null;
  var cardBlobDirty = false;
  var toastTimer = null;

  function loadState() {
    var st = buildDefaultState();
    var raw = safeReadStorage(STORAGE_KEY);
    if (!raw) return st;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return st;
      if (['pay', 'log', 'sev'].indexOf(parsed.tab) !== -1) st.tab = parsed.tab;
      if (parsed.year === 2026 || parsed.year === 2027) st.year = parsed.year;
      if (parsed.size === '5plus' || parsed.size === 'under5') st.size = parsed.size;
      st.hourly = parseNum(parsed.hourly, 0, 1000000, st.hourly);
      st.weeklyHours = parseNum(parsed.weeklyHours, 0, 68, st.weeklyHours);
      st.fullAttend = parsed.fullAttend !== undefined ? Boolean(parsed.fullAttend) : true;
      st.otHours = parseNum(parsed.otHours, 0, 200, st.otHours);
      st.nightHours = parseNum(parsed.nightHours, 0, 250, st.nightHours);
      st.hol8Hours = parseNum(parsed.hol8Hours, 0, 120, 0);
      st.holOverHours = parseNum(parsed.holOverHours, 0, 120, 0);
      st.deductPct = parseNum(parsed.deductPct, 0, 50, 0);
      st.maskCard = parsed.maskCard !== undefined ? Boolean(parsed.maskCard) : true;
      if (/^\d{4}-\d{2}$/.test(String(parsed.month || ''))) st.month = parsed.month;
      if (parseDateUTC(parsed.selectedDate)) st.selectedDate = parsed.selectedDate;
      if (parseDateUTC(parsed.sevStart)) st.sevStart = parsed.sevStart;
      if (parseDateUTC(parsed.sevEnd)) st.sevEnd = parsed.sevEnd;
      st.sev3mPay = parseNum(parsed.sev3mPay, 0, 500000000, st.sev3mPay);
      st.sevWeeklyHrs = parseNum(parsed.sevWeeklyHrs, 0, 68, st.sevWeeklyHrs);
      st.sevBonus = parseNum(parsed.sevBonus, 0, 200000000, 0);
      st.sevLeave = parseNum(parsed.sevLeave, 0, 50000000, 0);
      st.sevOrdinary = parseNum(parsed.sevOrdinary, 0, 5000000, 0);
      if (parsed.shifts && typeof parsed.shifts === 'object') {
        Object.keys(parsed.shifts).forEach(function (d) {
          var clean = sanitizeShift(d, parsed.shifts[d], st.hourly, st.size);
          if (clean) st.shifts[d] = clean;
        });
      }
    } catch (_) {}
    return st;
  }

  function sanitizeShift(dateKey, raw, fallbackHourly, fallbackSize) {
    if (!parseDateUTC(dateKey) || !raw || typeof raw !== 'object') return null;
    if (!/^\d{1,2}:\d{2}$/.test(String(raw.start || ''))) return null;
    if (!/^\d{1,2}:\d{2}$/.test(String(raw.end || ''))) return null;
    var shift = {
      start: String(raw.start).slice(0, 5),
      end: String(raw.end).slice(0, 5),
      breakMin: parseNum(raw.breakMin, 0, 480, 60),
      isHoliday: Boolean(raw.isHoliday),
      note: String(raw.note || '').slice(0, 60)
    };
    if (raw.hourly !== undefined && raw.hourly !== null && raw.hourly !== '' && Number.isFinite(Number(raw.hourly))) {
      shift.hourly = parseNum(raw.hourly, 0, 1000000, 0);
    } else if (fallbackHourly !== undefined && Number.isFinite(Number(fallbackHourly))) {
      shift.hourly = parseNum(fallbackHourly, 0, 1000000, 0);
    }
    if (raw.size === '5plus' || raw.size === 'under5') {
      shift.size = raw.size;
    } else if (fallbackSize === '5plus' || fallbackSize === 'under5') {
      shift.size = fallbackSize;
    }
    return shift;
  }

  function saveState() {
    safeWriteStorage(STORAGE_KEY, JSON.stringify(state));
  }

  /* ---- DOM References ---- */
  function $(id) { return document.getElementById(id); }
  function t(key, vars) { return global.PayLogI18n.t(currentLang, key, vars); }

  function showToast(msg) {
    var el = $('toast-msg');
    if (!el) return;
    el.textContent = msg;
    if (toastTimer) global.clearTimeout(toastTimer);
    toastTimer = global.setTimeout(function () {
      el.textContent = '';
    }, 3600);
  }

  /* ---- Language Application ---- */
  function applyTranslations() {
    document.documentElement.lang = currentLang;
    document.title = t('pageTitle');
    $('lang-select').value = currentLang;

    var map = {
      'ui-brand-title': 'brandTitle',
      'ui-brand-sub': 'brandSub',
      'lbl-lang': 'lblLang',
      'ui-notice-badge': 'noticeBadge',
      'ui-notice-text': 'noticeText',
      'ui-tab-pay': 'tabPay',
      'ui-tab-log': 'tabLog',
      'ui-tab-sev': 'tabSev',
      'lbl-year-preset': 'lblYearPreset',
      'btn-year-2026': 'btnYear2026',
      'btn-year-2027': 'btnYear2027',
      'lbl-workplace-size': 'lblWorkplaceSize',
      'btn-size-5plus': 'btnSize5plus',
      'btn-size-under5': 'btnSizeUnder5',
      'lbl-hourly-wage': 'lblHourlyWage',
      'ui-min-alert-title': 'minAlertTitle',
      'ui-pay-heading': 'payHeading',
      'lbl-weekly-hours': 'lblWeeklyHours',
      'lbl-juhyu-title': 'lblJuhyuTitle',
      'lbl-full-attend': 'lblFullAttend',
      'lbl-ot-hours': 'lblOtHours',
      'lbl-night-hours': 'lblNightHours',
      'lbl-hol8-hours': 'lblHol8Hours',
      'lbl-holover-hours': 'lblHolOverHours',
      'unit-hr-1': 'unitHrWk',
      'unit-hr-2': 'unitHrMo',
      'unit-hr-3': 'unitHrMo',
      'unit-hr-4': 'unitHrMo',
      'unit-hr-5': 'unitHrMo',
      'unit-hr-6': 'unitHrWk',
      'lbl-deduct': 'lblDeduct',
      'btn-ded-0': 'btnDed0',
      'btn-ded-33': 'btnDed33',
      'btn-ded-97': 'btnDed97',
      'ui-deduct-note': 'deductNote',
      'ui-res-kicker': 'resKicker',
      'lbl-log-gross': 'lblLogGross',
      'lbl-log-hours': 'lblLogHours',
      'lbl-log-juhyu': 'lblLogJuhyu',
      'leg-cal-reg': 'legCalReg',
      'leg-cal-ot': 'legCalOt',
      'leg-cal-hol': 'legCalHol',
      'btn-delete-shift': 'btnDeleteShift',
      'btn-pre-day': 'btnPreDay',
      'btn-pre-ot': 'btnPreOt',
      'btn-pre-night': 'btnPreNight',
      'btn-pre-hol': 'btnPreHol',
      'lbl-shift-start': 'lblShiftStart',
      'lbl-shift-end': 'lblShiftEnd',
      'lbl-shift-break': 'lblShiftBreak',
      'lbl-shift-holiday': 'lblShiftHoliday',
      'lbl-shift-note': 'lblShiftNote',
      'btn-save-shift': 'btnSaveShift',
      'btn-load-demo': 'btnLoadDemo',
      'ui-export-title': 'exportTitle',
      'ui-free-tag': 'freeTag',
      'btn-export-csv': 'btnExportCsv',
      'btn-export-json': 'btnExportJson',
      'btn-import-json': 'btnImportJson',
      'btn-clear-month': 'btnClearMonth',
      'ui-sev-heading': 'sevHeading',
      'lbl-sev-start': 'lblSevStart',
      'lbl-sev-end': 'lblSevEnd',
      'lbl-sev-3m': 'lblSev3m',
      'lbl-sev-weekly': 'lblSevWeekly',
      'lbl-sev-bonus': 'lblSevBonus',
      'lbl-sev-leave': 'lblSevLeave',
      'lbl-sev-ordinary': 'lblSevOrdinary',
      'ui-sev-kicker': 'sevKicker',
      'sev-bd-days-lbl': 'sevBdDaysLbl',
      'sev-bd-3m-lbl': 'sevBd3mLbl',
      'sev-bd-avg-lbl': 'sevBdAvgLbl',
      'ui-share-heading': 'shareHeading',
      'ui-share-sub': 'shareSub',
      'lbl-mask-card': 'lblMaskCard',
      'btn-save-card': 'btnSaveCard',
      'btn-share-card': 'btnShareCard',
      'btn-share-link': 'btnShareLink',
      'guide-title': 'guideTitle',
      'guide-intro': 'guideIntro',
      'guide-step-1': 'guideStep1',
      'guide-step-2': 'guideStep2',
      'guide-step-3': 'guideStep3',
      'guide-step-4': 'guideStep4',
      'ui-help-title': 'helpTitle',
      'ui-help-body': 'helpBody',
      'faq-title': 'faqTitle',
      'faq-1-q': 'faq1Q',
      'faq-1-a': 'faq1A',
      'faq-2-q': 'faq2Q',
      'faq-2-a': 'faq2A',
      'faq-3-q': 'faq3Q',
      'faq-3-a': 'faq3A',
      'faq-4-q': 'faq4Q',
      'faq-4-a': 'faq4A',
      'faq-5-q': 'faq5Q',
      'faq-5-a': 'faq5A',
      'faq-6-q': 'faq6Q',
      'faq-6-a': 'faq6A',
      'footer-privacy': 'footerPrivacy',
      'link-hub': 'linkHub',
      'link-about': 'linkAbout',
      'link-privacy': 'linkPrivacy',
      'link-contact': 'linkContact',
      'btn-reset-all': 'btnResetAll'
    };

    Object.keys(map).forEach(function (id) {
      var el = $(id);
      if (el) el.textContent = t(map[id]);
    });

    $('shift-note').placeholder = t('phShiftNote');

    // Weekday headers
    var wdContainer = $('cal-weekdays');
    var wds = global.PayLogI18n.DICT[currentLang].weekdays || global.PayLogI18n.DICT.en.weekdays;
    wdContainer.innerHTML = '';
    wds.forEach(function (label) {
      var sp = document.createElement('span');
      sp.textContent = label;
      wdContainer.appendChild(sp);
    });

    // Trust page links localize to ko/ when Korean
    var suffix = currentLang === 'ko' ? 'ko/' : '';
    $('link-hub').setAttribute('href', '../' + suffix);
    $('link-about').setAttribute('href', '../about/' + suffix);
    $('link-privacy').setAttribute('href', '../privacy/' + suffix);
    $('link-contact').setAttribute('href', '../contact/' + suffix);
  }

  /* ---- Sync Inputs From State ---- */
  function syncInputsFromState() {
    $('input-hourly').value = state.hourly;
    $('input-weekly-hours').value = state.weeklyHours;
    $('check-full-attend').checked = state.fullAttend;
    $('input-ot-hours').value = state.otHours;
    $('input-night-hours').value = state.nightHours;
    $('input-hol8-hours').value = state.hol8Hours;
    $('input-holover-hours').value = state.holOverHours;
    $('input-deduct-pct').value = state.deductPct;
    $('check-mask-card').checked = state.maskCard;

    $('sev-start').value = state.sevStart;
    $('sev-end').value = state.sevEnd;
    $('sev-3m-pay').value = state.sev3mPay;
    $('sev-weekly-hrs').value = state.sevWeeklyHrs;
    $('sev-bonus').value = state.sevBonus;
    $('sev-leave').value = state.sevLeave;
    $('sev-ordinary').value = state.sevOrdinary;
  }

  function loadSelectedShiftToEditor() {
    var s = state.shifts[state.selectedDate];
    $('ui-editor-date').textContent = t('editorDate', { date: state.selectedDate });
    if (s) {
      $('shift-start').value = s.start;
      $('shift-end').value = s.end;
      $('shift-break').value = s.breakMin;
      $('shift-holiday').checked = Boolean(s.isHoliday);
      $('shift-note').value = s.note || '';
      $('btn-delete-shift').hidden = false;
    } else {
      $('shift-start').value = '09:00';
      $('shift-end').value = '18:00';
      $('shift-break').value = 60;
      $('shift-holiday').checked = false;
      $('shift-note').value = '';
      $('btn-delete-shift').hidden = true;
    }
    // Every time another shift is opened, changing its wage must be chosen again
    if ($('shift-use-current')) $('shift-use-current').checked = false;
    renderShiftPreview();
  }

  /* A logged shift keeps the wage and workplace size it was saved with.
     Current settings apply only to new shifts, or when the user ticks the box on that shift. */
  function getEditorRate() {
    var current = {
      hourly: parseNum(state.hourly, 0, 1000000, MIN_WAGES[state.year] || 10320),
      size: state.size === 'under5' ? 'under5' : '5plus'
    };
    var existing = state.shifts[state.selectedDate];
    if (!existing) return { current: current, saved: null, differs: false, applied: current };
    var kept = computeSingleShift(existing, current.hourly, current.size);
    var saved = { hourly: kept.hourly, size: kept.size };
    var differs = saved.hourly !== current.hourly || saved.size !== current.size;
    var box = $('shift-use-current');
    var useCurrent = differs && Boolean(box && box.checked);
    return { current: current, saved: saved, differs: differs, applied: useCurrent ? current : saved };
  }

  function rateVars(rate) {
    return {
      wage: fmtKrw(rate.hourly),
      size: t(rate.size === 'under5' ? 'btnSizeUnder5' : 'btnSize5plus')
    };
  }

  function renderShiftWage(rate) {
    var line = $('ui-shift-wage');
    var row = $('row-shift-use-current');
    if (!line || !row) return;
    line.textContent = t(rate.saved ? 'shiftWageSaved' : 'shiftWageNew', rateVars(rate.saved || rate.current));
    row.hidden = !rate.differs;
    if (!rate.differs) $('shift-use-current').checked = false;
    $('lbl-shift-use-current').textContent = t('lblShiftUseCurrent', rateVars(rate.current));
  }

  function renderShiftPreview() {
    var draft = {
      start: $('shift-start').value || '09:00',
      end: $('shift-end').value || '18:00',
      breakMin: parseNum($('shift-break').value, 0, 480, 0),
      isHoliday: $('shift-holiday').checked
    };
    var rate = getEditorRate();
    renderShiftWage(rate);
    var calc = computeSingleShift(draft, rate.applied.hourly, rate.applied.size);
    if (calc.isHoliday) {
      $('ui-shift-preview').textContent = t('shiftPreviewHol', {
        net: fmtHrs(calc.netH),
        h8: fmtHrs(calc.hol8H),
        ho: fmtHrs(calc.holOverH),
        night: fmtHrs(calc.nightH),
        pay: fmtKrw(calc.pay)
      });
    } else {
      $('ui-shift-preview').textContent = t('shiftPreview', {
        net: fmtHrs(calc.netH),
        reg: fmtHrs(calc.regH),
        ot: fmtHrs(calc.otH),
        night: fmtHrs(calc.nightH),
        pay: fmtKrw(calc.pay)
      });
    }
  }

  /* ---- Render All Views ---- */
  function renderTabs() {
    ['pay', 'log', 'sev'].forEach(function (id) {
      var active = state.tab === id;
      var btn = $('tab-btn-' + id);
      var panel = $('panel-' + id);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      panel.hidden = !active;
    });
  }

  function renderSharedSettings() {
    $('btn-year-2026').classList.toggle('is-active', state.year === 2026);
    $('btn-year-2027').classList.toggle('is-active', state.year === 2027);
    $('btn-size-5plus').classList.toggle('is-active', state.size === '5plus');
    $('btn-size-under5').classList.toggle('is-active', state.size === 'under5');

    var pill = $('ui-size-pill');
    if (state.size === '5plus') {
      pill.textContent = t('sizePill5plus');
      pill.className = 'hint-pill is-ok';
      $('ui-size-desc').textContent = t('sizeDesc5plus');
    } else {
      pill.textContent = t('sizePillUnder5');
      pill.className = 'hint-pill is-warn';
      $('ui-size-desc').textContent = t('sizeDescUnder5');
    }

    var minWage = MIN_WAGES[state.year] || 10320;
    var alertEl = $('min-wage-alert');
    if (state.hourly > 0 && state.hourly < minWage) {
      alertEl.hidden = false;
      $('ui-min-alert-body').textContent = t('minAlertBody', {
        input: Math.round(state.hourly).toLocaleString('en-US'),
        year: state.year,
        min: minWage.toLocaleString('en-US')
      });
    } else {
      alertEl.hidden = true;
    }
  }

  function renderMonthlyPay() {
    var r = computeMonthlyPay(state);

    var jBadge = $('ui-juhyu-status');
    if (r.juhyuEligible) {
      jBadge.textContent = t('juhyuEligible', { hrs: fmtHrs(r.weeklyJuhyuH) });
      jBadge.classList.remove('is-off');
    } else {
      jBadge.textContent = t('juhyuNotEligible');
      jBadge.classList.add('is-off');
    }

    [0, 3.3, 9.7].forEach(function (v) {
      var btn = v === 0 ? $('btn-ded-0') : (v === 3.3 ? $('btn-ded-33') : $('btn-ded-97'));
      if (btn) btn.classList.toggle('is-active', Math.abs(r.deductPct - v) < 0.05);
    });

    $('out-pay-gross').textContent = fmtKrw(r.grossPay);
    var netLine = $('out-pay-net-line');
    if (r.deductPct > 0) {
      netLine.hidden = false;
      netLine.textContent = t('resNetLine', { pct: r.deductPct, net: fmtKrw(r.netPay) });
    } else {
      netLine.hidden = true;
    }

    $('out-pay-hours-chip').textContent = fmtHrs(r.totalHours) + 'h';
    $('out-pay-year-chip').textContent = String(state.year);

    $('bd-lbl-base').textContent = t('bdBase', { hrs: r.baseH });
    $('bd-val-base').textContent = fmtKrw(r.basePay);
    $('bd-lbl-juhyu').textContent = t('bdJuhyu', { hrs: r.juhyuH });
    $('bd-val-juhyu').textContent = fmtKrw(r.juhyuPay);
    $('bd-lbl-ot').textContent = t('bdOt', { hrs: fmtHrs(r.otH), mult: '×' + r.mult.ot.toFixed(1) });
    $('bd-val-ot').textContent = fmtKrw(r.otPay);
    $('bd-lbl-night').textContent = t('bdNight', { mult: '+×' + r.mult.nightAdd.toFixed(1) });
    $('bd-val-night').textContent = fmtKrw(r.nightPay);
    $('bd-lbl-holiday').textContent = t('bdHoliday', { hrs: fmtHrs(r.holH) });
    $('bd-val-holiday').textContent = fmtKrw(r.holPay);

    var extraPay = r.otPay + r.nightPay + r.holPay;
    var denom = r.grossPay > 0 ? r.grossPay : 1;
    var pBase = Math.round((r.basePay / denom) * 100);
    var pJuhyu = Math.round((r.juhyuPay / denom) * 100);
    var pExtra = Math.max(0, 100 - pBase - pJuhyu);
    if (r.grossPay === 0) { pBase = 0; pJuhyu = 0; pExtra = 0; }

    $('seg-base').style.width = pBase + '%';
    $('seg-juhyu').style.width = pJuhyu + '%';
    $('seg-extra').style.width = pExtra + '%';

    $('leg-base').innerHTML = '<i class="dot dot-base"></i>' + escapeHtml(t('legBase', { pct: pBase }));
    $('leg-juhyu').innerHTML = '<i class="dot dot-juhyu"></i>' + escapeHtml(t('legJuhyu', { pct: pJuhyu }));
    $('leg-extra').innerHTML = '<i class="dot dot-extra"></i>' + escapeHtml(t('legExtra', { pct: pExtra }));

    $('out-pay-formula').textContent = t('payFormula', {
      baseH: r.baseH,
      juhyuH: r.juhyuH,
      stdH: r.stdH,
      wage: Math.round(r.hourly).toLocaleString('en-US')
    });

    var weeklyOtNoteEl = $('ui-weekly-ot-note');
    if (weeklyOtNoteEl) {
      if (r.weeklyOtMonthlyH > 0) {
        weeklyOtNoteEl.hidden = false;
        weeklyOtNoteEl.textContent = t('weeklyOtSplitNote', { hrs: fmtHrs(r.weeklyOtMonthlyH) });
      } else {
        weeklyOtNoteEl.hidden = true;
      }
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function renderShiftLog() {
    var summary = computeMonthSummary(state);
    $('ui-month-title').textContent = state.month;
    $('ui-month-sub').textContent = t('monthShiftsCount', { n: summary.count });
    $('out-log-gross').textContent = fmtKrw(summary.grossPay);
    $('out-log-hours').textContent = fmtHrs(summary.totalH) + 'h / ' + fmtHrs(summary.otH) + 'h / ' + fmtHrs(summary.nightH) + 'h';
    $('out-log-juhyu').textContent = fmtKrw(summary.juhyuPay);

    // Calendar grid
    var parts = state.month.split('-').map(Number);
    var y = parts[0];
    var m = parts[1];
    var firstDay = new Date(Date.UTC(y, m - 1, 1));
    var daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    var startOffset = (firstDay.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6

    var grid = $('cal-grid');
    grid.innerHTML = '';

    for (var i = 0; i < startOffset; i++) {
      var blank = document.createElement('div');
      blank.className = 'cal-cell is-empty';
      blank.setAttribute('aria-hidden', 'true');
      grid.appendChild(blank);
    }

    for (var day = 1; day <= daysInMonth; day++) {
      var iso = y + '-' + pad2(m) + '-' + pad2(day);
      var rowForDay = summary.rowByDate[iso];
      var s = rowForDay ? rowForDay.shift : state.shifts[iso];
      var cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cal-cell';
      if (iso === state.selectedDate) cell.classList.add('is-selected');
      if (s) cell.classList.add('has-shift');
      cell.setAttribute('data-date', iso);
      cell.setAttribute('aria-label', iso);

      var dayEl = document.createElement('span');
      dayEl.className = 'cal-day';
      dayEl.textContent = String(day);
      cell.appendChild(dayEl);

      var hrsEl = document.createElement('span');
      hrsEl.className = 'cal-hrs';
      var dotsEl = document.createElement('span');
      dotsEl.className = 'cal-dots';

      if (s) {
        var c = rowForDay ? rowForDay.calc : computeSingleShift(s, state.hourly, state.size);
        hrsEl.textContent = fmtHrs(c.netH) + 'h';
        if (c.isHoliday) {
          var dh = document.createElement('i');
          dh.className = 'c-dot is-hol';
          dotsEl.appendChild(dh);
        } else {
          var dr = document.createElement('i');
          dr.className = 'c-dot is-reg';
          dotsEl.appendChild(dr);
        }
        if (c.otH > 0 || c.nightH > 0) {
          var dot = document.createElement('i');
          dot.className = 'c-dot is-ot';
          dotsEl.appendChild(dot);
        }
      }

      cell.appendChild(hrsEl);
      cell.appendChild(dotsEl);
      grid.appendChild(cell);
    }

    // Shift list
    var listEl = $('shift-list');
    listEl.innerHTML = '';
    if (!summary.rows.length) {
      var liEmpty = document.createElement('li');
      liEmpty.className = 'empty-list-msg';
      liEmpty.textContent = t('emptyShifts');
      listEl.appendChild(liEmpty);
    } else {
      summary.rows.forEach(function (row) {
        var li = document.createElement('li');
        li.className = 'shift-item';
        li.setAttribute('data-date', row.date);

        var left = document.createElement('div');
        left.className = 'shift-item-main';

        var top = document.createElement('div');
        top.className = 'shift-item-top';
        top.textContent = row.date + ' · ' + row.shift.start + '–' + row.shift.end + (row.shift.isHoliday ? ' [' + t('shiftTagHoliday') + ']' : '');

        var sub = document.createElement('div');
        sub.className = 'shift-item-sub';
        var meta = fmtHrs(row.calc.netH) + 'h';
        if (row.calc.otH > 0) meta += ' · ' + t('tagOt') + ' ' + fmtHrs(row.calc.otH) + 'h';
        if (row.calc.nightH > 0) meta += ' · ' + t('tagNight') + ' ' + fmtHrs(row.calc.nightH) + 'h';
        if (row.calc.hourly !== state.hourly) meta += ' · ' + fmtKrw(row.calc.hourly) + '/h';
        if (row.shift.note) meta += ' · ' + row.shift.note;
        sub.textContent = meta;

        left.appendChild(top);
        left.appendChild(sub);

        var right = document.createElement('div');
        right.className = 'shift-item-pay';
        right.textContent = fmtKrw(row.calc.pay);

        li.appendChild(left);
        li.appendChild(right);
        listEl.appendChild(li);
      });
    }

    renderShiftPreview();
  }

  function renderSeverance() {
    var r = computeSeverance(state);
    $('out-sev-total').textContent = fmtKrw(r.total);

    var pill = $('out-sev-status');
    if (r.eligible) {
      pill.textContent = t('sevStatusOk');
      pill.className = 'status-pill is-ok';
    } else if (r.reason === 'short_days') {
      pill.textContent = t('sevStatusShortDays');
      pill.className = 'status-pill is-no';
    } else if (r.reason === 'short_hrs') {
      pill.textContent = t('sevStatusShortHrs');
      pill.className = 'status-pill is-no';
    } else {
      pill.textContent = t('sevStatusInvalidDate');
      pill.className = 'status-pill is-no';
    }

    $('sev-bd-days-val').textContent = t('sevBdDaysVal', {
      days: r.serviceDays.toLocaleString('en-US'),
      yrs: r.serviceYears.toFixed(2)
    });
    $('sev-bd-3m-val').textContent = t('sevBd3mVal', { days: r.days3m });
    $('sev-bd-avg-val').textContent = t('sevBdAvgVal', {
      wage: fmtKrw(r.appliedDaily),
      basis: r.basis === 'ord' ? t('sevBasisOrd') : t('sevBasisAvg')
    });
    $('out-sev-formula').textContent = t('sevFormula', {
      daily: fmtKrw(r.appliedDaily),
      days: r.serviceDays
    });
  }

  /* ---- 1080x1350 Shareable PNG Summary Card Renderer ---- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function renderSummaryCard() {
    var canvas = $('card-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var W = 1080;
    var H = 1350;
    var fontStack = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans KR", "Malgun Gothic", "Microsoft YaHei", sans-serif';
    var masked = Boolean(state.maskCard);

    // Rich deep emerald background
    var grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#072a23');
    grad.addColorStop(0.55, '#0b3d33');
    grad.addColorStop(1, '#081b26');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric ring decoration (safely positioned below header)
    ctx.save();
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.08)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(920, 1020, 260, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(920, 1020, 340, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Header badge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    roundRect(ctx, 72, 68, 280, 56, 28);
    ctx.fill();
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '800 26px ' + fontStack;
    ctx.textAlign = 'left';
    ctx.fillText('PayLog KR · ' + state.year, 102, 105);

    // Workplace size pill (top right)
    var sizeText = state.size === '5plus' ? t('cardLabelSize5') : t('cardLabelSizeU5');
    ctx.fillStyle = state.size === '5plus' ? 'rgba(16, 185, 129, 0.24)' : 'rgba(245, 158, 11, 0.26)';
    roundRect(ctx, 410, 68, 598, 56, 28);
    ctx.fill();
    ctx.fillStyle = state.size === '5plus' ? '#d1fae5' : '#fde68a';
    ctx.font = '700 24px ' + fontStack;
    ctx.textAlign = 'center';
    ctx.fillText(sizeText, 709, 105, 560);

    // Main Card Title
    ctx.textAlign = 'left';
    var cardHeading = state.tab === 'log' ? t('cardTitleLog') : (state.tab === 'sev' ? t('cardTitleSev') : t('cardTitlePay'));
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px ' + fontStack;
    ctx.fillText(cardHeading, 72, 212, 936);

    // Hero Metric Box
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    roundRect(ctx, 72, 256, 936, 234, 30);
    ctx.fill();
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    var kicker = state.tab === 'sev' ? t('cardLabelSev') : t('cardLabelGross');
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '800 25px ' + fontStack;
    ctx.fillText(kicker, 112, 316, 856);

    var heroValue = '';
    var subMeta = '';
    var rows = [];

    if (state.tab === 'pay') {
      var mp = computeMonthlyPay(state);
      var denom = mp.grossPay > 0 ? mp.grossPay : 1;
      var pBase = mp.grossPay > 0 ? Math.round((mp.basePay / denom) * 100) : 0;
      var pJuhyu = mp.grossPay > 0 ? Math.round((mp.juhyuPay / denom) * 100) : 0;
      var pOt = mp.grossPay > 0 ? Math.round((mp.otPay / denom) * 100) : 0;
      var pNight = mp.grossPay > 0 ? Math.round((mp.nightPay / denom) * 100) : 0;
      var pHol = mp.grossPay > 0 ? Math.max(0, 100 - pBase - pJuhyu - pOt - pNight) : 0;

      heroValue = masked ? t('cardMaskedVal') : fmtKrw(mp.grossPay);
      var isPresetWage = mp.hourly === MIN_WAGES[state.year];
      var rateMeta = masked
        ? (isPresetWage ? t('cardSubPreset', { year: state.year }) : t('cardSubCustom'))
        : (fmtKrw(mp.hourly) + '/h');
      subMeta = fmtHrs(mp.totalHours) + 'h · ' + rateMeta;
      rows = [
        [t('cardLineBase'), mp.baseH + 'h', masked ? pBase + '%' : fmtKrw(mp.basePay)],
        [t('cardLineJuhyu'), mp.juhyuH + 'h', masked ? pJuhyu + '%' : fmtKrw(mp.juhyuPay)],
        [t('cardLineOt'), fmtHrs(mp.otH) + 'h (×' + mp.mult.ot.toFixed(1) + ')', masked ? pOt + '%' : fmtKrw(mp.otPay)],
        [t('cardLineNight'), fmtHrs(mp.nightH) + 'h (+×' + mp.mult.nightAdd.toFixed(1) + ')', masked ? pNight + '%' : fmtKrw(mp.nightPay)],
        [t('cardLineHoliday'), fmtHrs(mp.holH) + 'h', masked ? pHol + '%' : fmtKrw(mp.holPay)]
      ];
    } else if (state.tab === 'log') {
      var ms = computeMonthSummary(state);
      heroValue = masked ? t('cardMaskedVal') : fmtKrw(ms.grossPay);
      subMeta = ms.month + ' · ' + t('monthShiftsCount', { n: ms.count });
      rows = [
        [t('cardLineShifts'), String(ms.count), fmtHrs(ms.totalH) + 'h'],
        [t('cardLineBase'), fmtHrs(ms.regH) + 'h', masked ? '1.0×' : fmtKrw(ms.regPay)],
        [t('cardLineOt'), fmtHrs(ms.otH) + 'h', '×' + getMultipliers(state.size).ot.toFixed(1)],
        [t('cardLineNight'), fmtHrs(ms.nightH) + 'h', '+×' + getMultipliers(state.size).nightAdd.toFixed(1)],
        [t('cardLineJuhyu'), fmtHrs(ms.juhyuH) + 'h', masked ? t('cardJuhyuRef') : fmtKrw(ms.juhyuPay)]
      ];
    } else {
      var sv = computeSeverance(state);
      heroValue = masked ? t('cardMaskedVal') : fmtKrw(sv.total);
      subMeta = sv.eligible ? t('sevStatusOk') : (sv.reason === 'short_days' ? t('sevStatusShortDays') : t('sevStatusShortHrs'));
      rows = [
        [t('cardLineService'), t('unitDaysShort', { n: sv.serviceDays }), t('unitYrsShort', { n: sv.serviceYears.toFixed(2) })],
        [t('cardLine3mDays'), t('unitDaysShort', { n: sv.days3m }), state.sevEnd],
        [t('cardLineDaily'), sv.basis === 'ord' ? t('sevBasisOrd') : t('sevBasisAvg'), masked ? t('cardMaskedShort') : fmtKrw(sv.appliedDaily)],
        [t('cardLineWeeklyAvg'), fmtHrs(state.sevWeeklyHrs) + ' ' + t('unitHrWk'), state.sevWeeklyHrs >= 15 ? '≥ 15h' : '< 15h']
      ];
    }

    ctx.fillStyle = masked ? '#fde68a' : '#ffffff';
    ctx.font = (masked ? '900 54px ' : '900 84px ') + fontStack;
    ctx.fillText(heroValue, 112, 408, 856);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 28px ' + fontStack;
    ctx.fillText(subMeta, 112, 460, 856);

    // Breakdown Table Card
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    roundRect(ctx, 72, 526, 936, 560, 30);
    ctx.fill();

    var yPos = 602;
    rows.forEach(function (item, idx) {
      if (idx > 0) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(114, yPos - 52);
        ctx.lineTo(966, yPos - 52);
        ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 31px ' + fontStack;
      ctx.fillText(item[0], 114, yPos, 380);

      ctx.fillStyle = '#64748b';
      ctx.font = '700 27px ' + fontStack;
      ctx.textAlign = 'center';
      ctx.fillText(item[1], 600, yPos, 220);

      ctx.fillStyle = '#0d7a5f';
      ctx.font = '900 32px ' + fontStack;
      ctx.textAlign = 'right';
      ctx.fillText(item[2], 966, yPos, 260);
      yPos += 104;
    });

    // Footer Disclaimer & NANGMAN Signature
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.84)';
    ctx.font = '600 23px ' + fontStack;
    ctx.fillText(t('cardFooterDisclaimer'), 72, 1152, 936);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(72, 1184);
    ctx.lineTo(1008, 1184);
    ctx.stroke();

    // Properly proportioned NANGMAN white logo (keep aspect ratio)
    if (logoWhiteImg && logoWhiteImg.complete && logoWhiteImg.naturalWidth > 0) {
      var targetH = 58;
      var targetW = Math.round((logoWhiteImg.naturalWidth / logoWhiteImg.naturalHeight) * targetH);
      ctx.drawImage(logoWhiteImg, 72, 1216, targetW, targetH);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 28px ' + fontStack;
      ctx.fillText('by NANGMAN · Mini Apps', 72 + targetW + 20, 1255);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 28px ' + fontStack;
      ctx.fillText('by NANGMAN · Mini Apps', 72, 1255);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#99f6e4';
    ctx.font = '700 24px ' + fontStack;
    ctx.fillText('PayLog KR · 8 Languages', 1008, 1255);

    cardBlobDirty = true;
    scheduleCardPreviewExport(false);
  }

  function flushCardPreviewExport() {
    var canvas = $('card-canvas');
    if (!canvas) return;
    cardBlobDirty = false;
    try {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) return;
          latestCardBlob = blob;
          var nextUrl = URL.createObjectURL(blob);
          var prevUrl = latestCardUrl;
          latestCardUrl = nextUrl;
          var img = $('card-preview-img');
          if (img) img.src = nextUrl;
          if (prevUrl) global.setTimeout(function () { URL.revokeObjectURL(prevUrl); }, 2000);
        }, 'image/png');
      } else {
        var img = $('card-preview-img');
        if (img) img.src = canvas.toDataURL('image/png');
      }
    } catch (_) {}
  }

  function scheduleCardPreviewExport(immediate) {
    if (cardBlobTimer) {
      global.clearTimeout(cardBlobTimer);
      cardBlobTimer = null;
    }
    if (immediate || !latestCardUrl) {
      flushCardPreviewExport();
      return;
    }
    cardBlobTimer = global.setTimeout(function () {
      cardBlobTimer = null;
      flushCardPreviewExport();
    }, 140);
  }

  function renderAll() {
    renderTabs();
    renderSharedSettings();
    renderMonthlyPay();
    renderShiftLog();
    renderSeverance();
    renderSummaryCard();
  }

  /* ---- CSV / JSON Export & Demo Month ---- */
  function csvCell(v) {
    var s = String(v === null || v === undefined ? '' : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function downloadFile(content, filename, mime) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    global.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportCsv() {
    var summary = computeMonthSummary(state);
    var headers = ['Date', 'Start', 'End', 'BreakMin', 'Holiday', 'NetHours', 'RegularHours', 'OvertimeHours', 'NightHours', 'EstimatedPayKRW', 'WorkplaceSize', 'HourlyWageKRW', 'Note'];
    var lines = [headers.map(csvCell).join(',')];
    var sizesSeen = {};
    var wagesSeen = {};
    summary.rows.forEach(function (r) {
      sizesSeen[r.calc.size] = true;
      wagesSeen[r.calc.hourly] = true;
      lines.push([
        r.date,
        r.shift.start,
        r.shift.end,
        r.shift.breakMin,
        r.shift.isHoliday ? 'YES' : 'NO',
        r.calc.netH.toFixed(2),
        r.calc.regH.toFixed(2),
        r.calc.otH.toFixed(2),
        r.calc.nightH.toFixed(2),
        r.calc.pay,
        r.calc.size,
        r.calc.hourly,
        r.shift.note || ''
      ].map(csvCell).join(','));
    });
    var sizeKeys = Object.keys(sizesSeen);
    var wageKeys = Object.keys(wagesSeen);
    lines.push([
      'MONTH_TOTAL', '', '', '', '',
      summary.totalH.toFixed(2),
      summary.regH.toFixed(2),
      summary.otH.toFixed(2),
      summary.nightH.toFixed(2),
      summary.grossPay,
      sizeKeys.length === 1 ? sizeKeys[0] : (sizeKeys.length > 1 ? 'MIXED' : state.size),
      wageKeys.length === 1 ? wageKeys[0] : (wageKeys.length > 1 ? 'MIXED' : state.hourly),
      'Includes Est. Weekly Holiday ' + summary.juhyuPay
    ].map(csvCell).join(','));

    downloadFile('\uFEFF' + lines.join('\r\n'), 'PayLogKR_' + state.month + '.csv', 'text/csv;charset=utf-8');
    showToast(t('toastCsvExported'));
    trackEvent('result', { lang: currentLang, tab: 'log', action: 'csv_export' });
  }

  function exportJsonBackup() {
    var payload = {
      app: 'PayLog KR',
      version: 2,
      exportedAt: new Date().toISOString(),
      year: state.year,
      size: state.size,
      hourly: state.hourly,
      shifts: state.shifts
    };
    downloadFile(JSON.stringify(payload, null, 2), 'PayLogKR_backup_' + state.month + '.json', 'application/json;charset=utf-8');
    showToast(t('toastJsonExported'));
    trackEvent('result', { lang: currentLang, tab: 'log', action: 'json_backup' });
  }

  function importJsonBackup(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object' || !parsed.shifts || typeof parsed.shifts !== 'object') {
          showToast(t('toastJsonInvalid'));
          return;
        }
        var backupHourly = (parsed.hourly !== undefined && parsed.hourly !== null && parsed.hourly !== '' && Number.isFinite(Number(parsed.hourly)))
          ? parseNum(parsed.hourly, 0, 1000000, state.hourly)
          : state.hourly;
        var backupSize = (parsed.size === '5plus' || parsed.size === 'under5') ? parsed.size : state.size;
        var restored = 0;
        Object.keys(parsed.shifts).forEach(function (d) {
          var clean = sanitizeShift(d, parsed.shifts[d], backupHourly, backupSize);
          if (clean) {
            state.shifts[d] = clean;
            restored++;
          }
        });
        if (restored === 0) {
          showToast(t('toastJsonInvalid'));
          return;
        }
        if (parsed.year === 2026 || parsed.year === 2027) state.year = parsed.year;
        if (parsed.size === '5plus' || parsed.size === 'under5') state.size = parsed.size;
        if (parsed.hourly !== undefined && parsed.hourly !== null && parsed.hourly !== '' && Number.isFinite(Number(parsed.hourly))) {
          state.hourly = parseNum(parsed.hourly, 0, 1000000, state.hourly);
        }
        syncInputsFromState();
        saveState();
        renderAll();
        loadSelectedShiftToEditor();
        showToast(t('toastJsonRestored', { n: restored }));
      } catch (_) {
        showToast(t('toastJsonInvalid'));
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function loadDemoMonth() {
    if (!global.confirm(t('confirmLoadDemo', { month: state.month }))) return;
    var parts = state.month.split('-').map(Number);
    var y = parts[0];
    var m = parts[1];
    var daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    var slot = 0;
    var added = 0;
    var shiftHourly = parseNum(state.hourly, 0, 1000000, MIN_WAGES[state.year] || 10320);
    var shiftSize = state.size === 'under5' ? 'under5' : '5plus';

    for (var day = 1; day <= daysInMonth && slot < 20; day++) {
      var dt = new Date(Date.UTC(y, m - 1, day));
      var dow = dt.getUTCDay(); // 0=Sun, 6=Sat
      var iso = y + '-' + pad2(m) + '-' + pad2(day);
      if (dow === 0) continue;
      if (dow === 6 && slot === 10) {
        if (!state.shifts[iso]) {
          state.shifts[iso] = { start: '09:00', end: '18:00', breakMin: 60, isHoliday: true, note: 'Weekend Holiday', hourly: shiftHourly, size: shiftSize };
          added++;
        }
        slot++;
      } else if (dow >= 1 && dow <= 5) {
        if (!state.shifts[iso]) {
          if (slot === 3 || slot === 8 || slot === 14 || slot === 17) {
            state.shifts[iso] = { start: '09:00', end: '21:00', breakMin: 60, isHoliday: false, note: 'Overtime +3h', hourly: shiftHourly, size: shiftSize };
          } else if (slot === 5 || slot === 15) {
            state.shifts[iso] = { start: '22:00', end: '06:00', breakMin: 60, isHoliday: false, note: 'Night Shift', hourly: shiftHourly, size: shiftSize };
          } else {
            state.shifts[iso] = { start: '09:00', end: '18:00', breakMin: 60, isHoliday: false, note: 'Regular', hourly: shiftHourly, size: shiftSize };
          }
          added++;
        }
        slot++;
      }
    }
    saveState();
    renderAll();
    loadSelectedShiftToEditor();
    showToast(t('toastDemoLoaded', { n: added }));
    trackEvent('result', { lang: currentLang, tab: 'log', action: 'demo_loaded' });
  }

  function shiftMonth(delta) {
    var p = state.month.split('-').map(Number);
    var dt = new Date(Date.UTC(p[0], p[1] - 1 + delta, 1));
    state.month = dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1);
    state.selectedDate = state.month + '-01';
    saveState();
    renderAll();
    loadSelectedShiftToEditor();
  }

  /* ---- Share & Save Card ---- */
  function saveCardPng() {
    var canvas = $('card-canvas');
    if (latestCardBlob && !cardBlobDirty) {
      downloadFile(latestCardBlob, 'PayLogKR_' + state.tab + '_' + state.year + '.png', 'image/png');
    } else if (canvas) {
      var a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'PayLogKR_' + state.tab + '_' + state.year + '.png';
      a.click();
      flushCardPreviewExport();
    }
    showToast(t('toastCardSaved'));
    trackEvent('card_save', { lang: currentLang, tab: state.tab, masked: state.maskCard });
  }

  function shareCardPng() {
    var canvas = $('card-canvas');
    if (cardBlobDirty && canvas && canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (blob) {
          latestCardBlob = blob;
          cardBlobDirty = false;
        }
        performShareCardPng();
      }, 'image/png');
      return;
    }
    performShareCardPng();
  }

  function performShareCardPng() {
    var file = null;
    try {
      if (latestCardBlob && typeof File === 'function') {
        file = new File([latestCardBlob], 'PayLogKR_summary.png', { type: 'image/png' });
      }
    } catch (_) {}

    if (file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      navigator.share({
        title: t('brandTitle'),
        text: t('brandSub'),
        files: [file]
      }).then(function () {
        showToast(t('toastCardShared'));
        trackEvent('card_share', { lang: currentLang, tab: state.tab, masked: state.maskCard });
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        saveCardPng();
        showToast(t('toastShareUnsupported'));
      });
    } else {
      saveCardPng();
      showToast(t('toastShareUnsupported'));
    }
  }

  function shareToolLink() {
    var baseUrl = global.location.origin + global.location.pathname;
    var shareUrl = currentLang === 'en' ? baseUrl : (baseUrl + '?lang=' + encodeURIComponent(currentLang));
    if (navigator.share) {
      navigator.share({ title: t('brandTitle'), text: t('brandSub'), url: shareUrl }).then(function () {
        trackEvent('link_share', { lang: currentLang, tab: state.tab });
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyUrlFallback(shareUrl);
      });
    } else {
      copyUrlFallback(shareUrl);
    }
  }

  function tryLegacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = Boolean(document.execCommand && document.execCommand('copy'));
      document.body.removeChild(ta);
      return ok;
    } catch (_) {
      return false;
    }
  }

  function copyUrlFallback(url) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        showToast(t('toastLinkCopied'));
        trackEvent('link_copy', { lang: currentLang, tab: state.tab });
      }).catch(function () {
        if (tryLegacyCopy(url)) {
          showToast(t('toastLinkCopied'));
          trackEvent('link_copy', { lang: currentLang, tab: state.tab });
        } else {
          showToast(t('toastLinkCopyFailed', { url: url }));
        }
      });
    } else if (tryLegacyCopy(url)) {
      showToast(t('toastLinkCopied'));
      trackEvent('link_copy', { lang: currentLang, tab: state.tab });
    } else {
      showToast(t('toastLinkCopyFailed', { url: url }));
    }
  }

  /* ---- Event Bindings ---- */
  function bindEvents() {
    // Language change
    $('lang-select').addEventListener('change', function (e) {
      var next = e.target.value;
      if (global.PayLogI18n.SUPPORTED_LANGS.indexOf(next) !== -1) {
        currentLang = next;
        safeWriteStorage(LANG_KEY, currentLang);
        applyTranslations();
        renderAll();
        loadSelectedShiftToEditor();
        trackEvent('lang_change', { lang: currentLang });
      }
    });

    // Tabs
    ['pay', 'log', 'sev'].forEach(function (id) {
      $('tab-btn-' + id).addEventListener('click', function () {
        state.tab = id;
        saveState();
        renderTabs();
        renderSummaryCard();
        trackEvent('result', { lang: currentLang, tab: id, size: state.size, year: state.year });
      });
    });

    // Year presets
    [2026, 2027].forEach(function (yr) {
      $('btn-year-' + yr).addEventListener('click', function () {
        state.year = yr;
        state.hourly = MIN_WAGES[yr];
        $('input-hourly').value = state.hourly;
        saveState();
        renderAll();
      });
    });

    // Workplace size
    ['5plus', 'under5'].forEach(function (sz) {
      $('btn-size-' + sz).addEventListener('click', function () {
        state.size = sz;
        saveState();
        renderAll();
        trackEvent('result', { lang: currentLang, tab: state.tab, size: sz });
      });
    });

    // Shared Hourly Wage
    $('input-hourly').addEventListener('input', function (e) {
      state.hourly = parseNum(e.target.value, 0, 1000000, 0);
      saveState();
      renderAll();
    });

    // Monthly Pay inputs
    var payBindings = [
      ['input-weekly-hours', 'weeklyHours', 0, 68],
      ['input-ot-hours', 'otHours', 0, 200],
      ['input-night-hours', 'nightHours', 0, 250],
      ['input-hol8-hours', 'hol8Hours', 0, 120],
      ['input-holover-hours', 'holOverHours', 0, 120],
      ['input-deduct-pct', 'deductPct', 0, 50]
    ];
    payBindings.forEach(function (b) {
      $(b[0]).addEventListener('input', function (e) {
        state[b[1]] = parseNum(e.target.value, b[2], b[3], 0);
        saveState();
        renderMonthlyPay();
        renderSummaryCard();
      });
    });

    $('check-full-attend').addEventListener('change', function (e) {
      state.fullAttend = e.target.checked;
      saveState();
      renderMonthlyPay();
      renderSummaryCard();
    });

    // Deduction preset buttons
    document.querySelectorAll('[data-deduct]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.deductPct = parseNum(btn.getAttribute('data-deduct'), 0, 50, 0);
        $('input-deduct-pct').value = state.deductPct;
        saveState();
        renderMonthlyPay();
        renderSummaryCard();
      });
    });

    // Shift Log navigation & calendar clicks
    $('btn-prev-month').addEventListener('click', function () { shiftMonth(-1); });
    $('btn-next-month').addEventListener('click', function () { shiftMonth(1); });

    $('cal-grid').addEventListener('click', function (e) {
      var btn = e.target.closest('.cal-cell[data-date]');
      if (!btn) return;
      state.selectedDate = btn.getAttribute('data-date');
      saveState();
      renderShiftLog();
      loadSelectedShiftToEditor();
    });

    $('shift-list').addEventListener('click', function (e) {
      var li = e.target.closest('.shift-item[data-date]');
      if (!li) return;
      state.selectedDate = li.getAttribute('data-date');
      saveState();
      renderShiftLog();
      loadSelectedShiftToEditor();
    });

    // Shift presets
    var presets = {
      day: { start: '09:00', end: '18:00', breakMin: 60, isHoliday: false },
      ot: { start: '09:00', end: '21:00', breakMin: 60, isHoliday: false },
      night: { start: '22:00', end: '06:00', breakMin: 60, isHoliday: false },
      holiday: { start: '09:00', end: '18:00', breakMin: 60, isHoliday: true }
    };
    document.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = presets[btn.getAttribute('data-preset')];
        if (!p) return;
        $('shift-start').value = p.start;
        $('shift-end').value = p.end;
        $('shift-break').value = p.breakMin;
        $('shift-holiday').checked = p.isHoliday;
        renderShiftPreview();
      });
    });

    ['shift-start', 'shift-end', 'shift-break', 'shift-holiday', 'shift-use-current'].forEach(function (id) {
      if (!$(id)) return;
      $(id).addEventListener('input', renderShiftPreview);
      $(id).addEventListener('change', renderShiftPreview);
    });

    $('btn-save-shift').addEventListener('click', function () {
      var rate = getEditorRate().applied;
      var clean = sanitizeShift(state.selectedDate, {
        start: $('shift-start').value || '09:00',
        end: $('shift-end').value || '18:00',
        breakMin: parseNum($('shift-break').value, 0, 480, 0),
        isHoliday: $('shift-holiday').checked,
        note: $('shift-note').value || '',
        hourly: rate.hourly,
        size: rate.size
      });
      if (!clean) return;
      state.shifts[state.selectedDate] = clean;
      saveState();
      renderShiftLog();
      loadSelectedShiftToEditor();
      renderSummaryCard();
      showToast(t('toastShiftSaved'));
    });

    $('btn-delete-shift').addEventListener('click', function () {
      delete state.shifts[state.selectedDate];
      saveState();
      renderShiftLog();
      loadSelectedShiftToEditor();
      renderSummaryCard();
      showToast(t('toastShiftDeleted'));
    });

    $('btn-load-demo').addEventListener('click', loadDemoMonth);
    $('btn-export-csv').addEventListener('click', exportCsv);
    $('btn-export-json').addEventListener('click', exportJsonBackup);
    $('btn-import-json').addEventListener('click', function () {
      $('file-import-json').value = '';
      $('file-import-json').click();
    });
    $('file-import-json').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) importJsonBackup(e.target.files[0]);
    });

    $('btn-clear-month').addEventListener('click', function () {
      if (!global.confirm(t('confirmClearMonth', { month: state.month }))) return;
      var prefix = state.month + '-';
      Object.keys(state.shifts).forEach(function (d) {
        if (d.indexOf(prefix) === 0) delete state.shifts[d];
      });
      saveState();
      renderShiftLog();
      loadSelectedShiftToEditor();
      renderSummaryCard();
      showToast(t('toastMonthCleared'));
    });

    // Severance inputs
    $('sev-start').addEventListener('change', function (e) {
      if (parseDateUTC(e.target.value)) {
        state.sevStart = e.target.value;
        saveState();
        renderSeverance();
        renderSummaryCard();
      }
    });
    $('sev-end').addEventListener('change', function (e) {
      if (parseDateUTC(e.target.value)) {
        state.sevEnd = e.target.value;
        saveState();
        renderSeverance();
        renderSummaryCard();
      }
    });
    var sevBindings = [
      ['sev-3m-pay', 'sev3mPay', 0, 500000000],
      ['sev-weekly-hrs', 'sevWeeklyHrs', 0, 68],
      ['sev-bonus', 'sevBonus', 0, 200000000],
      ['sev-leave', 'sevLeave', 0, 50000000],
      ['sev-ordinary', 'sevOrdinary', 0, 5000000]
    ];
    sevBindings.forEach(function (b) {
      $(b[0]).addEventListener('input', function (e) {
        state[b[1]] = parseNum(e.target.value, b[2], b[3], 0);
        saveState();
        renderSeverance();
        renderSummaryCard();
      });
    });

    // Share Card controls
    $('check-mask-card').addEventListener('change', function (e) {
      state.maskCard = e.target.checked;
      saveState();
      renderSummaryCard();
    });
    $('btn-save-card').addEventListener('click', saveCardPng);
    $('btn-share-card').addEventListener('click', shareCardPng);
    $('btn-share-link').addEventListener('click', shareToolLink);

    // Reset all local data
    $('btn-reset-all').addEventListener('click', function () {
      if (!global.confirm(t('confirmResetAll'))) return;
      safeRemoveStorage(STORAGE_KEY);
      state = buildDefaultState();
      syncInputsFromState();
      renderAll();
      loadSelectedShiftToEditor();
      showToast(t('toastResetDone'));
    });
  }

  /* ---- Bootstrap ---- */
  function init() {
    logoWhiteImg = new Image();
    logoWhiteImg.onload = function () { renderSummaryCard(); };
    logoWhiteImg.src = './assets/nangman_logo_wh_2.png';

    applyTranslations();
    syncInputsFromState();
    bindEvents();
    renderAll();
    loadSelectedShiftToEditor();

    // Expose pure computation helpers for automated regression testing
    global.PayLogCore = {
      computeMonthlyPay: computeMonthlyPay,
      computeSingleShift: computeSingleShift,
      computeMonthSummary: computeMonthSummary,
      computeSeverance: computeSeverance,
      buildDefaultState: buildDefaultState
    };

    trackEvent('app_open', { lang: currentLang, tab: state.tab });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
