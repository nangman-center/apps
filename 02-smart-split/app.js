(function () {
  'use strict';

  const STORAGE_KEY = 'ttokttok_nbbang_v1';
  const HUB_LANG_KEY = 'nangman-lang';
  const MAX_PEOPLE = 12;
  const MAX_EXPENSES = 50;
  const MAX_AMOUNT_KRW = 100000000;
  const MAX_AMOUNT_USD = 1000000;

  const I18N = {
    ko: {
      docTitle: '똑똑N빵 (SplitFair) — 술값 제외·늦참·1·2차 N빵 정산기',
      appTitle: '똑똑N빵',
      appSubtitle: '술·늦참·다차수 깔끔 정산기',
      btnLang: 'EN',
      btnDemo: '금요일 회식 예시',
      btnReset: '초기화',
      secPeople: '참여자',
      peopleCount: (n) => `${n}명`,
      personPlaceholder: '이름 입력 (예: 민수)',
      btnAddPerson: '추가',
      secExpense: '지출 추가',
      editBadge: '수정 중',
      lblExpTitle: '항목명',
      expTitlePlaceholder: '예: 1차 고깃집, 술값',
      lblExpAmount: '금액',
      lblPayer: '결제한 사람',
      lblSplitAmong: '함께 나눌 사람 (술 안 마신 사람·늦참은 탭해서 빼기)',
      btnSelectAll: '전체 선택',
      btnDeselectAll: '전체 해제',
      btnSaveExpense: '지출 추가하기',
      btnUpdateExpense: '지출 수정 저장',
      btnCancelEdit: '취소',
      secList: '지출 내역',
      expenseCount: (n) => `${n}건`,
      secResult: '송금 정리',
      transferCount: (n) => `${n}건`,
      lblTotalSpent: '총 지출',
      lblAvgSpent: '1인 평균',
      lblRounding: '끝자리 정리',
      breakdownSummary: '개인별 부담액 상세',
      lblSharePreview: '단톡방 공유 문구',
      btnCopy: '정산서 복사',
      privacy: '로그인 없음 · 입력한 이름과 금액은 이 기기에만 저장되며, 익명 방문 통계와 버튼 클릭이 집계됩니다.',
      adSlot: 'AD · 앱 버전 배너 예약 영역 (320×50)',
      presets: ['1차 식사', '1차 술값', '2차 호프', '카페·디저트', '택시·교통'],
      emptyPeople: '참여자를 2명 이상 추가하면 정산을 시작할 수 있습니다.',
      emptyExpenses: '아직 지출이 없습니다. 위에서 항목을 추가하거나 "금요일 회식 예시"를 눌러 보세요.',
      emptyTransfers: '정산할 송금이 없습니다. 모두 균등하게 냈거나 지출이 아직 없습니다.',
      paidBy: (name) => `결제: ${name}`,
      perPerson: (amt) => `1인 ${amt}`,
      perPersonRange: (low, high) => `1인 ${low}~${high}`,
      excludedLabel: (names) => `제외: ${names}`,
      btnEdit: '수정',
      btnDelete: '삭제',
      paidShort: '낸 돈',
      owedShort: '부담액',
      netReceive: (amt) => `+${amt} 받기`,
      netSend: (amt) => `-${amt} 보내기`,
      netEven: (zero) => `${zero} 정산 완료`,
      roundingOptions: {
        KRW: [
          { value: 1, label: '1원 정확히' },
          { value: 100, label: '100원 올림' },
          { value: 1000, label: '1,000원 올림' }
        ],
        USD: [
          { value: 1, label: '$0.01' },
          { value: 100, label: '$1 올림' },
          { value: 500, label: '$5 올림' }
        ]
      },
      roundingNote: (diff) => `끝자리 올림으로 발생한 차액은 총 ${diff}입니다 (결제자 손해 방지 기준).`,
      shareHeader: '[똑똑N빵 정산서]',
      shareTotal: (amt, n) => `총 지출: ${amt} (${n}명)`,
      shareItemsHead: '■ 지출 내역',
      shareItemLine: (title, amt, payer, count, excludedText) =>
        `- ${title}: ${amt} (결제: ${payer}, ${count}명 분담${excludedText ? `, ${excludedText}` : ''})`,
      shareTransfersHead: '■ 송금 안내',
      shareTransferLine: (from, to, amt, done) => `${done ? '✅ ' : '👉 '}${from} → ${to}: ${amt}`,
      shareNoTransfer: '- 추가 송금이 필요 없습니다.',
      shareRoundingFooter: (diff) => `※ 끝자리 올림 차액: ${diff}`,
      errEmptyName: '이름을 입력해 주세요.',
      errDupName: '이미 같은 이름의 참여자가 있습니다.',
      errMaxPeople: `참여자는 최대 ${MAX_PEOPLE}명까지 추가할 수 있습니다.`,
      errPayerInUse: (name) => `${name}님이 결제한 지출 내역이 있습니다. 해당 항목을 먼저 수정하거나 삭제해 주세요.`,
      errSoleParticipant: (name) => `${name}님만 포함된 지출 항목이 있어 삭제할 수 없습니다.`,
      errNeedPeople: '지출을 추가하려면 참여자가 최소 1명 필요합니다.',
      errEmptyTitle: '지출 항목명을 입력해 주세요.',
      errInvalidAmount: '0보다 큰 올바른 금액을 입력해 주세요.',
      errMaxAmount: (max) => `금액은 ${max} 이하로 입력해 주세요.`,
      errNoParticipants: '함께 나눌 사람을 1명 이상 선택해 주세요.',
      errMaxExpenses: `지출 항목은 최대 ${MAX_EXPENSES}건까지 등록할 수 있습니다.`,
      toastDemoLoaded: '금요일 회식 예시를 불러왔습니다.',
      toastCopied: '정산서를 복사했습니다. 단톡방에 바로 붙여 넣으세요!',
      toastCopyFail: '복사에 실패했습니다. 미리보기 영역을 길게 눌러 복사해 주세요.',
      toastReset: '모든 내역을 초기화했습니다.',
      toastUpdated: '지출 항목을 수정했습니다.',
      toastCurrencyLocked: '지출 내역이 있으면 통화를 바꿀 수 없습니다. 초기화한 뒤 바꿔 주세요.',
      confirmReset: '입력한 참여자와 지출 내역을 모두 초기화할까요?',
      confirmDemoTitle: '회식 예시로 바꿀까요?',
      confirmDemoMessage: '현재 입력한 참여자, 지출 내역, 송금 완료 표시가 사라지고 금요일 회식 예시로 바뀝니다.',
      confirmDemoOk: '예시 불러오기',
      confirmResetTitle: '모든 내역을 초기화할까요?',
      confirmResetMessage: '입력한 참여자, 지출 내역, 송금 완료 표시가 모두 초기화됩니다.',
      confirmResetOk: '초기화',
      btnModalCancel: '취소',
      guideTitle: '사용 방법',
      guideSteps: [
        '1단계에서 모임 참여자 이름을 추가합니다.',
        '2단계에서 지출 항목·금액·결제자를 넣고, 술을 안 마셨거나 늦참한 사람은 이름 칩을 탭해 제외합니다.',
        '4단계에서 최소 송금 안내와 끝자리 올림(1원/100원/1,000원·$0.01/$1/$5) 결과를 확인합니다.',
        '정산서 복사 버튼을 눌러 단톡방에 바로 붙여 넣으세요.'
      ],
      faqTitle: '자주 묻는 질문',
      faq1Q: '술 안 마신 사람이나 늦게 온 사람은 어떻게 빼나요?',
      faq1A: "지출 추가 화면의 '함께 나눌 사람'에서 해당 이름 칩을 한 번 탭해 해제하면 그 항목 금액 분담에서 제외됩니다.",
      faq2Q: '끝자리 올림은 어떻게 계산되나요?',
      faq2A: '먼저 정확한 최소 단위(1원·$0.01)로 순정산 송금을 계산한 뒤 각 송금액을 선택한 단위로 올림해 결제자가 손해 보지 않게 정리합니다. 올림 차액 합계도 함께 표시됩니다.',
      faq3Q: '입력한 이름과 금액은 서버에 저장되나요?',
      faq3A: '아니요. 입력한 내역은 이 기기의 브라우저 저장소(localStorage)에만 남으며 상단 초기화 버튼으로 언제든 지울 수 있습니다. 익명 방문 통계와 버튼 클릭이 집계됩니다.',
      linkAbout: '소개',
      linkPrivacy: '개인정보',
      linkContact: '문의'
    },
    en: {
      docTitle: 'SplitFair — Free Bill Splitter for Drinks, Latecomers & Rounds',
      appTitle: 'SplitFair',
      appSubtitle: 'Smart splitter for drinks, latecomers & rounds',
      btnLang: '한국어',
      btnDemo: 'Load Friday Demo',
      btnReset: 'Reset',
      secPeople: 'People',
      peopleCount: (n) => `${n} ${n === 1 ? 'person' : 'people'}`,
      personPlaceholder: 'Enter name (e.g. Alex)',
      btnAddPerson: 'Add',
      secExpense: 'Add Expense',
      editBadge: 'Editing',
      lblExpTitle: 'Item',
      expTitlePlaceholder: 'e.g. Dinner, Drinks, Taxi',
      lblExpAmount: 'Amount',
      lblPayer: 'Paid by',
      lblSplitAmong: 'Split among (tap to exclude non-drinkers / latecomers)',
      btnSelectAll: 'Select all',
      btnDeselectAll: 'Clear',
      btnSaveExpense: 'Add Expense',
      btnUpdateExpense: 'Save Changes',
      btnCancelEdit: 'Cancel',
      secList: 'Expenses',
      expenseCount: (n) => `${n} ${n === 1 ? 'item' : 'items'}`,
      secResult: 'Who Pays Whom',
      transferCount: (n) => `${n} ${n === 1 ? 'transfer' : 'transfers'}`,
      lblTotalSpent: 'Total Spent',
      lblAvgSpent: 'Average / Person',
      lblRounding: 'Rounding',
      breakdownSummary: 'Per-Person Breakdown',
      lblSharePreview: 'Shareable Summary',
      btnCopy: 'Copy Summary',
      privacy: 'No sign-up · Names and amounts stay only on this device; anonymous visit statistics and button clicks are collected.',
      adSlot: 'AD · Mobile App Banner Reserved Slot (320×50)',
      presets: ['Dinner', 'Drinks', 'Round 2', 'Cafe', 'Taxi'],
      emptyPeople: 'Add at least 2 people to start splitting.',
      emptyExpenses: 'No expenses yet. Add an item above or tap "Load Friday Demo".',
      emptyTransfers: 'All settled! No transfers needed yet.',
      paidBy: (name) => `Paid by ${name}`,
      perPerson: (amt) => `${amt} / person`,
      perPersonRange: (low, high) => `${low}–${high} / person`,
      excludedLabel: (names) => `Excluded: ${names}`,
      btnEdit: 'Edit',
      btnDelete: 'Delete',
      paidShort: 'Paid',
      owedShort: 'Share',
      netReceive: (amt) => `+${amt} receive`,
      netSend: (amt) => `-${amt} owe`,
      netEven: () => 'Settled',
      roundingOptions: {
        KRW: [
          { value: 1, label: 'Exact' },
          { value: 100, label: '100₩ up' },
          { value: 1000, label: '1,000₩ up' }
        ],
        USD: [
          { value: 1, label: 'Exact' },
          { value: 100, label: '$1 up' },
          { value: 500, label: '$5 up' }
        ]
      },
      roundingNote: (diff) => `Total rounding-up buffer: ${diff} (prevents payer shortfall).`,
      shareHeader: '[SplitFair Summary]',
      shareTotal: (amt, n) => `Total: ${amt} (${n} people)`,
      shareItemsHead: '■ Expenses',
      shareItemLine: (title, amt, payer, count, excludedText) =>
        `- ${title}: ${amt} (Paid: ${payer}, split by ${count}${excludedText ? `, ${excludedText}` : ''})`,
      shareTransfersHead: '■ Transfers',
      shareTransferLine: (from, to, amt, done) => `${done ? '[Done] ' : '-> '}${from} -> ${to}: ${amt}`,
      shareNoTransfer: '- No transfers needed.',
      shareRoundingFooter: (diff) => `* Rounding-up buffer: ${diff}`,
      errEmptyName: 'Please enter a name.',
      errDupName: 'That name is already in the list.',
      errMaxPeople: `You can add up to ${MAX_PEOPLE} people.`,
      errPayerInUse: (name) => `${name} paid for an existing expense. Edit or delete that expense first.`,
      errSoleParticipant: (name) => `${name} is the only participant in an expense.`,
      errNeedPeople: 'Add at least 1 person before adding expenses.',
      errEmptyTitle: 'Please enter an item title.',
      errInvalidAmount: 'Please enter an amount greater than 0.',
      errMaxAmount: (max) => `Amount must be ${max} or less.`,
      errNoParticipants: 'Select at least 1 person to split with.',
      errMaxExpenses: `You can add up to ${MAX_EXPENSES} expenses.`,
      toastDemoLoaded: 'Loaded Friday night demo.',
      toastCopied: 'Summary copied! Paste it into your group chat.',
      toastCopyFail: 'Copy failed. Please select and copy from the preview box.',
      toastReset: 'Cleared all data.',
      toastUpdated: 'Expense updated.',
      toastCurrencyLocked: 'Currency can\'t be changed while expenses exist. Reset first.',
      confirmReset: 'Clear all people and expenses?',
      confirmDemoTitle: 'Load Friday demo?',
      confirmDemoMessage: 'Your current people, expenses, and completed transfer marks will be replaced by the Friday demo.',
      confirmDemoOk: 'Load Demo',
      confirmResetTitle: 'Reset all data?',
      confirmResetMessage: 'All people, expenses, and completed transfer marks will be cleared.',
      confirmResetOk: 'Reset',
      btnModalCancel: 'Cancel',
      guideTitle: 'How to Use',
      guideSteps: [
        'Add everyone in your group in Step 1.',
        'In Step 2, enter each expense and payer, then tap any name chip to exclude non-drinkers or latecomers.',
        'Review simplified transfers and rounding options (Exact, 100₩/1,000₩, or $1/$5 up) in Step 4.',
        'Tap Copy Summary to paste the breakdown directly into your group chat.'
      ],
      faqTitle: 'FAQ',
      faq1Q: 'How do I exclude non-drinkers or latecomers?',
      faq1A: 'Under "Split among" in Step 2, tap a person\'s name chip to toggle them off for that specific item.',
      faq2Q: 'How does rounding up work?',
      faq2A: 'Net transfers are calculated to the exact minor unit (1₩ or $0.01) first, then each transfer is rounded up to your chosen unit so payers are not shortchanged. The total rounding buffer is shown below.',
      faq3Q: 'Are names and amounts sent to a server?',
      faq3A: 'No. Your people and expenses stay only in your browser\'s localStorage and can be cleared anytime with Reset. Anonymous visit statistics and button clicks are collected.',
      linkAbout: 'About',
      linkPrivacy: 'Privacy',
      linkContact: 'Contact'
    }
  };

  function makeId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function readHubLang() {
    try {
      const saved = window.localStorage.getItem(HUB_LANG_KEY);
      return saved === 'en' || saved === 'ko' ? saved : null;
    } catch (_err) {
      return null;
    }
  }

  function detectBrowserLang() {
    try {
      const rawLangs =
        navigator.languages && navigator.languages.length > 0
          ? Array.from(navigator.languages)
          : navigator.language
            ? [navigator.language]
            : [];
      for (const entry of rawLangs) {
        if (typeof entry !== 'string') continue;
        const base = entry.trim().toLowerCase().split(/[-_]/)[0];
        if (base === 'en' || base === 'ko') {
          return base;
        }
      }
    } catch (_err) {
      // Fall through to English default
    }
    return 'en';
  }

  function detectInitialLang() {
    return readHubLang() || detectBrowserLang();
  }

  function createDefaultPeople(lang) {
    if (lang === 'en') {
      return [
        { id: 'p_1', name: 'Alex' },
        { id: 'p_2', name: 'Mia' },
        { id: 'p_3', name: 'Jay' }
      ];
    }
    return [
      { id: 'p_1', name: '민수' },
      { id: 'p_2', name: '지훈' },
      { id: 'p_3', name: '수지' }
    ];
  }

  function createDefaultState(langOverride) {
    const lang =
      langOverride === 'en' || langOverride === 'ko' ? langOverride : detectInitialLang();
    const people = createDefaultPeople(lang);
    return {
      lang,
      currency: 'KRW',
      roundUnit: 100,
      isDemo: false,
      people,
      selectedParticipants: people.map((p) => p.id),
      expenses: [],
      doneTransfers: {}
    };
  }

  function createDemoData(lang) {
    if (lang === 'en') {
      return {
        currency: 'USD',
        roundUnit: 100,
        isDemo: true,
        people: [
          { id: 'd1', name: 'Alex' },
          { id: 'd2', name: 'Mia' },
          { id: 'd3', name: 'Jay' },
          { id: 'd4', name: 'Sam' }
        ],
        selectedParticipants: ['d1', 'd2', 'd3', 'd4'],
        expenses: [
          {
            id: 'e1',
            title: 'BBQ Dinner',
            amountMinor: 12000,
            payerId: 'd1',
            participantIds: ['d1', 'd2', 'd3', 'd4']
          },
          {
            id: 'e2',
            title: 'Drinks (Non-driver only)',
            amountMinor: 5400,
            payerId: 'd1',
            participantIds: ['d1', 'd2', 'd3']
          },
          {
            id: 'e3',
            title: 'Round 2 Pub (Mia left early)',
            amountMinor: 4800,
            payerId: 'd3',
            participantIds: ['d1', 'd3', 'd4']
          }
        ],
        doneTransfers: {}
      };
    }

    return {
      currency: 'KRW',
      roundUnit: 100,
      isDemo: true,
      people: [
        { id: 'd1', name: '민수' },
        { id: 'd2', name: '지훈' },
        { id: 'd3', name: '수지' },
        { id: 'd4', name: '태호' }
      ],
      selectedParticipants: ['d1', 'd2', 'd3', 'd4'],
      expenses: [
        {
          id: 'e1',
          title: '1차 고깃집 식사',
          amountMinor: 128000,
          payerId: 'd1',
          participantIds: ['d1', 'd2', 'd3', 'd4']
        },
        {
          id: 'e2',
          title: '1차 술값 (태호 운전 제외)',
          amountMinor: 45000,
          payerId: 'd1',
          participantIds: ['d1', 'd2', 'd3']
        },
        {
          id: 'e3',
          title: '2차 호프 (수지 귀가)',
          amountMinor: 54000,
          payerId: 'd2',
          participantIds: ['d1', 'd2', 'd4']
        }
      ],
      doneTransfers: {}
    };
  }

  let state = loadState();
  let selectedParticipants = [...state.selectedParticipants];
  let editingExpenseId = null;
  let toastTimer = null;
  let pendingConfirmAction = null;
  let lastFocusedBeforeModal = null;

  // Cookie-free Umami event helper (async-safe queue + allowlisted keys; never passes names, titles, or amounts)
  const TRACK_ALLOWED_KEYS = new Set(['action', 'currency', 'from', 'to', 'type']);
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
      } catch (_err) {
        // Measurement must never break the app
      }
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
      const payload = { app: '02-smart-split', lang: state.lang };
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
    } catch (_err) {
      // Measurement must never break the app
    }
  }

  const dom = {
    appTitle: document.getElementById('app-title'),
    appSubtitle: document.getElementById('app-subtitle'),
    btnLang: document.getElementById('btn-lang'),
    btnCurrency: document.getElementById('btn-currency'),
    btnDemo: document.getElementById('btn-demo'),
    txtDemo: document.getElementById('txt-demo'),
    btnReset: document.getElementById('btn-reset'),
    txtReset: document.getElementById('txt-reset'),

    secPeopleTitle: document.getElementById('sec-people-title'),
    peopleCount: document.getElementById('people-count'),
    formPerson: document.getElementById('form-person'),
    inputPerson: document.getElementById('input-person'),
    btnAddPerson: document.getElementById('btn-add-person'),
    errPerson: document.getElementById('err-person'),
    peopleList: document.getElementById('people-list'),

    secExpenseTitle: document.getElementById('sec-expense-title'),
    editBadge: document.getElementById('edit-badge'),
    presetTags: document.getElementById('preset-tags'),
    formExpense: document.getElementById('form-expense'),
    lblExpTitle: document.getElementById('lbl-exp-title'),
    inputExpTitle: document.getElementById('input-exp-title'),
    lblExpAmount: document.getElementById('lbl-exp-amount'),
    inputExpAmount: document.getElementById('input-exp-amount'),
    amountUnit: document.getElementById('amount-unit'),
    lblPayer: document.getElementById('lbl-payer'),
    selectPayer: document.getElementById('select-payer'),
    lblSplitAmong: document.getElementById('lbl-split-among'),
    btnToggleAll: document.getElementById('btn-toggle-all'),
    splitSelector: document.getElementById('split-selector'),
    errExpense: document.getElementById('err-expense'),
    btnSaveExpense: document.getElementById('btn-save-expense'),
    btnCancelEdit: document.getElementById('btn-cancel-edit'),

    secListTitle: document.getElementById('sec-list-title'),
    expenseCount: document.getElementById('expense-count'),
    expenseList: document.getElementById('expense-list'),

    secResultTitle: document.getElementById('sec-result-title'),
    transferCount: document.getElementById('transfer-count'),
    lblTotalSpent: document.getElementById('lbl-total-spent'),
    valTotalSpent: document.getElementById('val-total-spent'),
    lblAvgSpent: document.getElementById('lbl-avg-spent'),
    valAvgSpent: document.getElementById('val-avg-spent'),
    lblRounding: document.getElementById('lbl-rounding'),
    roundingGroup: document.getElementById('rounding-group'),
    transfersContainer: document.getElementById('transfers-container'),
    roundingNote: document.getElementById('rounding-note'),
    txtBreakdownSummary: document.getElementById('txt-breakdown-summary'),
    breakdownList: document.getElementById('breakdown-list'),
    lblSharePreview: document.getElementById('lbl-share-preview'),
    btnCopy: document.getElementById('btn-copy'),
    txtCopy: document.getElementById('txt-copy'),
    sharePreview: document.getElementById('share-preview'),

    txtPrivacy: document.getElementById('txt-privacy'),
    txtAdSlot: document.getElementById('txt-ad-slot'),
    secGuideTitle: document.getElementById('sec-guide-title'),
    guideSteps: [
      document.getElementById('guide-step-1'),
      document.getElementById('guide-step-2'),
      document.getElementById('guide-step-3'),
      document.getElementById('guide-step-4')
    ],
    secFaqTitle: document.getElementById('sec-faq-title'),
    faq1Q: document.getElementById('faq-1-q'),
    faq1A: document.getElementById('faq-1-a'),
    faq2Q: document.getElementById('faq-2-q'),
    faq2A: document.getElementById('faq-2-a'),
    faq3Q: document.getElementById('faq-3-q'),
    faq3A: document.getElementById('faq-3-a'),
    linkAbout: document.getElementById('link-about'),
    linkPrivacy: document.getElementById('link-privacy'),
    linkContact: document.getElementById('link-contact'),
    confirmModal: document.getElementById('confirm-modal'),
    confirmTitle: document.getElementById('confirm-title'),
    confirmMessage: document.getElementById('confirm-message'),
    btnConfirmCancel: document.getElementById('btn-confirm-cancel'),
    btnConfirmOk: document.getElementById('btn-confirm-ok'),
    toast: document.getElementById('toast')
  };

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return createDefaultState();
      const lang =
        parsed.lang === 'en' || parsed.lang === 'ko' ? parsed.lang : detectInitialLang();
      const currency = parsed.currency === 'USD' ? 'USD' : 'KRW';
      const validUnits = I18N[lang].roundingOptions[currency].map((o) => o.value);
      const roundUnit = validUnits.includes(parsed.roundUnit) ? parsed.roundUnit : validUnits[0];
      const people = Array.isArray(parsed.people)
        ? parsed.people
            .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim())
            .slice(0, MAX_PEOPLE)
            .map((p) => ({ id: p.id, name: p.name.trim().slice(0, 20) }))
        : [];
      const personIds = new Set(people.map((p) => p.id));
      const expenses = Array.isArray(parsed.expenses)
        ? parsed.expenses
            .filter(
              (e) =>
                e &&
                typeof e.id === 'string' &&
                typeof e.title === 'string' &&
                Number.isFinite(e.amountMinor) &&
                e.amountMinor > 0 &&
                personIds.has(e.payerId) &&
                Array.isArray(e.participantIds)
            )
            .map((e) => ({
              id: e.id,
              title: e.title.trim().slice(0, 40) || '-',
              amountMinor: Math.round(e.amountMinor),
              payerId: e.payerId,
              participantIds: Array.from(new Set(e.participantIds.filter((id) => personIds.has(id))))
            }))
            .filter((e) => e.participantIds.length > 0)
            .slice(0, MAX_EXPENSES)
        : [];

      const selectedParticipants = Array.isArray(parsed.selectedParticipants)
        ? Array.from(new Set(parsed.selectedParticipants.filter((id) => personIds.has(id))))
        : people.map((p) => p.id);

      const doneTransfers =
        parsed.doneTransfers && typeof parsed.doneTransfers === 'object' ? parsed.doneTransfers : {};

      return {
        lang,
        currency,
        roundUnit,
        isDemo: Boolean(parsed.isDemo),
        people,
        selectedParticipants,
        expenses,
        doneTransfers
      };
    } catch (_err) {
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_err) {
      // Ignore storage quota or private browsing errors gracefully
    }
  }

  function t() {
    return I18N[state.lang];
  }

  function formatMoney(amountMinor, currencyOverride) {
    const cur = currencyOverride || state.currency;
    const absMinor = Math.round(Math.abs(amountMinor));
    if (cur === 'USD') {
      const dollars = absMinor / 100;
      const formatted = dollars.toLocaleString('en-US', {
        minimumFractionDigits: absMinor % 100 === 0 ? 0 : 2,
        maximumFractionDigits: 2
      });
      return `$${formatted}`;
    }
    const formatted = absMinor.toLocaleString('ko-KR');
    return state.lang === 'ko' ? `${formatted}원` : `₩${formatted}`;
  }

  function parseAmountToMinor(rawStr) {
    const cleaned = String(rawStr || '').replace(/[,\s₩$원]/g, '').trim();
    if (!cleaned) return NaN;
    if (state.currency === 'KRW') {
      if (!/^\d+$/.test(cleaned)) return NaN;
      const val = Number(cleaned);
      if (!Number.isSafeInteger(val) || val <= 0) return NaN;
      return val;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return NaN;
    const val = Number(cleaned);
    if (!Number.isFinite(val) || val <= 0) return NaN;
    return Math.round(val * 100);
  }

  function formatInputNumber(amountMinor) {
    if (state.currency === 'USD') {
      return (amountMinor / 100).toFixed(amountMinor % 100 === 0 ? 0 : 2);
    }
    return Math.round(amountMinor).toLocaleString('ko-KR');
  }

  function getMaxAmountMinor() {
    return state.currency === 'USD' ? MAX_AMOUNT_USD * 100 : MAX_AMOUNT_KRW;
  }

  function showError(el, message) {
    if (!message) {
      el.hidden = true;
      el.textContent = '';
      return;
    }
    el.hidden = false;
    el.textContent = message;
  }

  function showToast(message) {
    if (toastTimer) clearTimeout(toastTimer);
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    toastTimer = setTimeout(() => {
      dom.toast.hidden = true;
    }, 2400);
  }

  function openConfirmModal(options) {
    if (!dom.confirmModal) {
      if (typeof window.confirm === 'function' && window.confirm(options.message)) {
        options.onConfirm();
      }
      return;
    }
    lastFocusedBeforeModal = document.activeElement || null;
    pendingConfirmAction = options.onConfirm;
    dom.confirmTitle.textContent = options.title;
    dom.confirmMessage.textContent = options.message;
    dom.btnConfirmCancel.textContent = options.cancelLabel;
    dom.btnConfirmOk.textContent = options.confirmLabel;
    dom.btnConfirmOk.className = options.danger ? 'btn-danger-sm' : 'btn-primary-sm';
    dom.confirmModal.hidden = false;
    if (typeof dom.btnConfirmCancel.focus === 'function') {
      dom.btnConfirmCancel.focus();
    }
  }

  function closeConfirmModal() {
    pendingConfirmAction = null;
    if (dom.confirmModal) {
      dom.confirmModal.hidden = true;
    }
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
      lastFocusedBeforeModal.focus();
    }
    lastFocusedBeforeModal = null;
  }

  function hasCustomPeople() {
    const defaultsKo = ['민수', '지훈', '수지'];
    const defaultsEn = ['Alex', 'Mia', 'Jay'];
    if (state.people.length !== 3) return true;
    const sameIds =
      state.people[0].id === 'p_1' &&
      state.people[1].id === 'p_2' &&
      state.people[2].id === 'p_3';
    if (!sameIds) return true;
    const names = state.people.map((p) => p.name);
    const isKoDefault = names.every((n, idx) => n === defaultsKo[idx]);
    const isEnDefault = names.every((n, idx) => n === defaultsEn[idx]);
    return !isKoDefault && !isEnDefault;
  }

  function needsDemoConfirm() {
    if (Object.keys(state.doneTransfers).length > 0) return true;
    if (!state.isDemo) {
      return state.expenses.length > 0 || hasCustomPeople();
    }
    return false;
  }

  function needsResetConfirm() {
    return (
      state.expenses.length > 0 ||
      Object.keys(state.doneTransfers).length > 0 ||
      (!state.isDemo && hasCustomPeople())
    );
  }

  function calculateSettlement() {
    const personMap = new Map();
    const personOrder = new Map();
    state.people.forEach((p, idx) => {
      personOrder.set(p.id, idx);
      personMap.set(p.id, {
        id: p.id,
        name: p.name,
        paidMinor: 0,
        owedMinor: 0
      });
    });

    let totalSpentMinor = 0;
    state.expenses.forEach((exp) => {
      const payer = personMap.get(exp.payerId);
      const seen = new Set();
      const validMembers = [];
      exp.participantIds.forEach((id) => {
        if (personMap.has(id) && !seen.has(id)) {
          seen.add(id);
          validMembers.push(id);
        }
      });
      if (!payer || validMembers.length === 0) return;

      // Distribute quotient and 1-unit remainders in deterministic participant order
      validMembers.sort((a, b) => personOrder.get(a) - personOrder.get(b));

      const amountMinor = Math.round(exp.amountMinor);
      totalSpentMinor += amountMinor;
      payer.paidMinor += amountMinor;

      const count = validMembers.length;
      const baseShare = Math.floor(amountMinor / count);
      const remainder = amountMinor % count;
      validMembers.forEach((id, idx) => {
        personMap.get(id).owedMinor += baseShare + (idx < remainder ? 1 : 0);
      });
    });

    const summary = Array.from(personMap.values()).map((entry) => {
      const netMinor = entry.paidMinor - entry.owedMinor;
      return {
        id: entry.id,
        name: entry.name,
        paidMinor: entry.paidMinor,
        owedMinor: entry.owedMinor,
        netMinor
      };
    });

    // Greedy transfer matching on exact integer net balances
    const debtors = [];
    const creditors = [];
    summary.forEach((item) => {
      if (item.netMinor < 0) {
        debtors.push({ id: item.id, name: item.name, remaining: -item.netMinor });
      } else if (item.netMinor > 0) {
        creditors.push({ id: item.id, name: item.name, remaining: item.netMinor });
      }
    });

    debtors.sort((a, b) => b.remaining - a.remaining || personOrder.get(a.id) - personOrder.get(b.id));
    creditors.sort((a, b) => b.remaining - a.remaining || personOrder.get(a.id) - personOrder.get(b.id));

    const transfers = [];
    let totalRoundingDiffMinor = 0;
    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {
      const d = debtors[i];
      const c = creditors[j];
      const exactMinor = Math.min(d.remaining, c.remaining);

      if (exactMinor > 0) {
        const unit = state.roundUnit;
        const appliedMinor =
          unit > 1 ? Math.ceil(exactMinor / unit) * unit : exactMinor;
        const diffMinor = appliedMinor - exactMinor;
        totalRoundingDiffMinor += diffMinor;

        transfers.push({
          key: `${d.id}__${c.id}__${appliedMinor}`,
          fromId: d.id,
          fromName: d.name,
          toId: c.id,
          toName: c.name,
          exactMinor,
          amountMinor: appliedMinor
        });
      }

      d.remaining -= exactMinor;
      c.remaining -= exactMinor;

      if (d.remaining === 0) i += 1;
      if (c.remaining === 0) j += 1;
    }

    const avgMinor = state.people.length > 0 ? Math.round(totalSpentMinor / state.people.length) : 0;

    return {
      totalSpentMinor,
      avgMinor,
      summary,
      transfers,
      totalRoundingDiffMinor
    };
  }

  function buildShareText(settlement) {
    const dict = t();
    const lines = [
      dict.shareHeader,
      dict.shareTotal(formatMoney(settlement.totalSpentMinor), state.people.length)
    ];

    if (state.expenses.length > 0) {
      lines.push('');
      lines.push(dict.shareItemsHead);
      const nameById = new Map(state.people.map((p) => [p.id, p.name]));
      state.expenses.forEach((exp) => {
        const payerName = nameById.get(exp.payerId) || '-';
        const excludedNames = state.people
          .filter((p) => !exp.participantIds.includes(p.id))
          .map((p) => p.name);
        const excludedText =
          excludedNames.length > 0 ? dict.excludedLabel(excludedNames.join(', ')) : '';
        lines.push(
          dict.shareItemLine(
            exp.title,
            formatMoney(exp.amountMinor),
            payerName,
            exp.participantIds.length,
            excludedText
          )
        );
      });
    }

    lines.push('');
    lines.push(dict.shareTransfersHead);
    if (settlement.transfers.length === 0) {
      lines.push(dict.shareNoTransfer);
    } else {
      settlement.transfers.forEach((tr) => {
        const done = Boolean(state.doneTransfers[tr.key]);
        lines.push(dict.shareTransferLine(tr.fromName, tr.toName, formatMoney(tr.amountMinor), done));
      });
    }

    if (settlement.totalRoundingDiffMinor > 0) {
      lines.push('');
      lines.push(dict.shareRoundingFooter(formatMoney(settlement.totalRoundingDiffMinor)));
    }

    return lines.join('\n');
  }

  function syncSelectedParticipants() {
    const validIds = new Set(state.people.map((p) => p.id));
    selectedParticipants = Array.from(
      new Set(selectedParticipants.filter((id) => validIds.has(id)))
    );
    if (!editingExpenseId) {
      state.selectedParticipants = [...selectedParticipants];
    }
  }

  function renderStaticTexts() {
    const dict = t();
    document.documentElement.lang = state.lang;
    document.title = dict.docTitle;
    dom.appTitle.textContent = dict.appTitle;
    dom.appSubtitle.textContent = dict.appSubtitle;
    dom.btnLang.textContent = dict.btnLang;
    dom.btnCurrency.textContent = state.currency === 'KRW' ? '₩' : '$';
    dom.txtDemo.textContent = dict.btnDemo;
    dom.txtReset.textContent = dict.btnReset;

    dom.secPeopleTitle.textContent = dict.secPeople;
    dom.inputPerson.placeholder = dict.personPlaceholder;
    dom.btnAddPerson.textContent = dict.btnAddPerson;

    dom.secExpenseTitle.textContent = dict.secExpense;
    dom.editBadge.textContent = dict.editBadge;
    dom.editBadge.hidden = !editingExpenseId;
    dom.lblExpTitle.textContent = dict.lblExpTitle;
    dom.inputExpTitle.placeholder = dict.expTitlePlaceholder;
    dom.lblExpAmount.textContent = dict.lblExpAmount;
    dom.amountUnit.textContent = state.currency === 'KRW' ? (state.lang === 'ko' ? '원' : '₩') : '$';
    dom.lblPayer.textContent = dict.lblPayer;
    dom.lblSplitAmong.textContent = dict.lblSplitAmong;
    dom.btnSaveExpense.textContent = editingExpenseId ? dict.btnUpdateExpense : dict.btnSaveExpense;
    dom.btnCancelEdit.textContent = dict.btnCancelEdit;
    dom.btnCancelEdit.hidden = !editingExpenseId;

    dom.secListTitle.textContent = dict.secList;
    dom.secResultTitle.textContent = dict.secResult;
    dom.lblTotalSpent.textContent = dict.lblTotalSpent;
    dom.lblAvgSpent.textContent = dict.lblAvgSpent;
    dom.lblRounding.textContent = dict.lblRounding;
    dom.txtBreakdownSummary.textContent = dict.breakdownSummary;
    dom.lblSharePreview.textContent = dict.lblSharePreview;
    dom.txtCopy.textContent = dict.btnCopy;
    dom.txtPrivacy.textContent = dict.privacy;
    dom.txtAdSlot.textContent = dict.adSlot;
    if (dom.secGuideTitle) dom.secGuideTitle.textContent = dict.guideTitle;
    if (dom.guideSteps) {
      dom.guideSteps.forEach((el, idx) => {
        if (el && dict.guideSteps[idx]) el.textContent = dict.guideSteps[idx];
      });
    }
    if (dom.secFaqTitle) dom.secFaqTitle.textContent = dict.faqTitle;
    if (dom.faq1Q) dom.faq1Q.textContent = dict.faq1Q;
    if (dom.faq1A) dom.faq1A.textContent = dict.faq1A;
    if (dom.faq2Q) dom.faq2Q.textContent = dict.faq2Q;
    if (dom.faq2A) dom.faq2A.textContent = dict.faq2A;
    if (dom.faq3Q) dom.faq3Q.textContent = dict.faq3Q;
    if (dom.faq3A) dom.faq3A.textContent = dict.faq3A;
    const trustSuffix = state.lang === 'ko' ? 'ko/' : '';
    if (dom.linkAbout) {
      dom.linkAbout.textContent = dict.linkAbout;
      dom.linkAbout.href = `../about/${trustSuffix}`;
    }
    if (dom.linkPrivacy) {
      dom.linkPrivacy.textContent = dict.linkPrivacy;
      dom.linkPrivacy.href = `../privacy/${trustSuffix}`;
    }
    if (dom.linkContact) {
      dom.linkContact.textContent = dict.linkContact;
      dom.linkContact.href = `../contact/${trustSuffix}`;
    }

    // Presets
    dom.presetTags.innerHTML = '';
    dict.presets.forEach((label) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn';
      btn.textContent = `+ ${label}`;
      btn.addEventListener('click', () => {
        dom.inputExpTitle.value = label;
        dom.inputExpAmount.focus();
      });
      dom.presetTags.appendChild(btn);
    });
  }

  function renderPeople() {
    const dict = t();
    dom.peopleCount.textContent = dict.peopleCount(state.people.length);
    dom.peopleList.innerHTML = '';

    if (state.people.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = dict.emptyPeople;
      dom.peopleList.appendChild(empty);
    } else {
      state.people.forEach((person) => {
        const chip = document.createElement('div');
        chip.className = 'person-chip';

        const span = document.createElement('span');
        span.className = 'person-chip-name';
        span.textContent = person.name;
        span.title = person.name;

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'person-chip-del';
        delBtn.setAttribute('aria-label', `${person.name} ${dict.btnDelete}`);
        delBtn.textContent = '×';
        delBtn.addEventListener('click', () => handleRemovePerson(person.id));

        chip.appendChild(span);
        chip.appendChild(delBtn);
        dom.peopleList.appendChild(chip);
      });
    }

    // Payer select
    const prevPayer = dom.selectPayer.value;
    dom.selectPayer.innerHTML = '';
    state.people.forEach((person) => {
      const opt = document.createElement('option');
      opt.value = person.id;
      opt.textContent = person.name;
      dom.selectPayer.appendChild(opt);
    });
    if (state.people.some((p) => p.id === prevPayer)) {
      dom.selectPayer.value = prevPayer;
    } else if (state.people.length > 0) {
      dom.selectPayer.value = state.people[0].id;
    }

    // Split toggle chips
    syncSelectedParticipants();
    const allSelected =
      state.people.length > 0 && selectedParticipants.length === state.people.length;
    dom.btnToggleAll.textContent = allSelected ? dict.btnDeselectAll : dict.btnSelectAll;

    dom.splitSelector.innerHTML = '';
    state.people.forEach((person) => {
      const active = selectedParticipants.includes(person.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `toggle-chip${active ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(active));

      const mark = document.createElement('span');
      mark.textContent = active ? '✓' : '+';
      const label = document.createElement('span');
      label.className = 'toggle-chip-label';
      label.textContent = person.name;

      btn.appendChild(mark);
      btn.appendChild(label);
      btn.addEventListener('click', () => {
        if (selectedParticipants.includes(person.id)) {
          selectedParticipants = selectedParticipants.filter((id) => id !== person.id);
        } else {
          selectedParticipants = [...selectedParticipants, person.id];
        }
        if (!editingExpenseId) {
          state.selectedParticipants = [...selectedParticipants];
          saveState();
        }
        renderPeople();
      });
      dom.splitSelector.appendChild(btn);
    });
  }

  function renderExpenses() {
    const dict = t();
    dom.expenseCount.textContent = dict.expenseCount(state.expenses.length);
    dom.expenseList.innerHTML = '';

    if (state.expenses.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = dict.emptyExpenses;
      dom.expenseList.appendChild(empty);
      return;
    }

    const nameById = new Map(state.people.map((p) => [p.id, p.name]));

    state.expenses.forEach((exp) => {
      const item = document.createElement('article');
      item.className = 'expense-item';

      const top = document.createElement('div');
      top.className = 'expense-top';

      const title = document.createElement('div');
      title.className = 'expense-title';
      title.textContent = exp.title;

      const amt = document.createElement('div');
      amt.className = 'expense-amount';
      amt.textContent = formatMoney(exp.amountMinor);

      top.appendChild(title);
      top.appendChild(amt);

      const meta = document.createElement('div');
      meta.className = 'expense-meta';
      const payerSpan = document.createElement('span');
      payerSpan.textContent = dict.paidBy(nameById.get(exp.payerId) || '-');
      const validIds = Array.from(new Set(exp.participantIds.filter((id) => nameById.has(id))));
      const memberCount = Math.max(1, validIds.length);
      const baseEachMinor = Math.floor(exp.amountMinor / memberCount);
      const hasRemainder = exp.amountMinor % memberCount !== 0;
      const eachSpan = document.createElement('span');
      eachSpan.textContent = hasRemainder
        ? dict.perPersonRange(formatMoney(baseEachMinor), formatMoney(baseEachMinor + 1))
        : dict.perPerson(formatMoney(baseEachMinor));
      meta.appendChild(payerSpan);
      meta.appendChild(eachSpan);

      const members = document.createElement('div');
      members.className = 'expense-members';
      exp.participantIds.forEach((id) => {
        const tag = document.createElement('span');
        tag.className = 'mini-tag';
        tag.textContent = nameById.get(id) || '-';
        members.appendChild(tag);
      });

      const excluded = state.people
        .filter((p) => !exp.participantIds.includes(p.id))
        .map((p) => p.name);
      if (excluded.length > 0) {
        const exTag = document.createElement('span');
        exTag.className = 'mini-tag mini-tag-excluded';
        exTag.textContent = dict.excludedLabel(excluded.join(', '));
        members.appendChild(exTag);
      }

      const actions = document.createElement('div');
      actions.className = 'expense-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn-mini';
      editBtn.textContent = dict.btnEdit;
      editBtn.addEventListener('click', () => startEditExpense(exp.id));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-mini btn-mini-danger';
      delBtn.textContent = dict.btnDelete;
      delBtn.addEventListener('click', () => handleDeleteExpense(exp.id));

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);

      item.appendChild(top);
      item.appendChild(meta);
      item.appendChild(members);
      item.appendChild(actions);
      dom.expenseList.appendChild(item);
    });
  }

  function renderResult() {
    const dict = t();
    const settlement = calculateSettlement();

    dom.valTotalSpent.textContent = formatMoney(settlement.totalSpentMinor);
    dom.valAvgSpent.textContent = formatMoney(settlement.avgMinor);
    dom.transferCount.textContent = dict.transferCount(settlement.transfers.length);

    // Rounding options
    const opts = dict.roundingOptions[state.currency];
    if (!opts.some((o) => o.value === state.roundUnit)) {
      state.roundUnit = opts[0].value;
    }
    dom.roundingGroup.innerHTML = '';
    opts.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `segment-btn${state.roundUnit === opt.value ? ' is-selected' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(state.roundUnit === opt.value));
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        state.roundUnit = opt.value;
        saveState();
        renderResult();
      });
      dom.roundingGroup.appendChild(btn);
    });

    // Transfers list
    dom.transfersContainer.innerHTML = '';
    if (settlement.transfers.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = dict.emptyTransfers;
      dom.transfersContainer.appendChild(empty);
    } else {
      settlement.transfers.forEach((tr) => {
        const done = Boolean(state.doneTransfers[tr.key]);
        const row = document.createElement('div');
        row.className = `transfer-row${done ? ' is-done' : ''}`;

        const label = document.createElement('label');
        label.className = 'transfer-check-wrap';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'transfer-check';
        checkbox.checked = done;
        checkbox.addEventListener('change', () => {
          if (checkbox.checked) {
            state.doneTransfers[tr.key] = true;
          } else {
            delete state.doneTransfers[tr.key];
          }
          saveState();
          renderResult();
        });

        const route = document.createElement('span');
        route.className = 'transfer-route';
        const fromSpan = document.createElement('span');
        fromSpan.textContent = tr.fromName;
        const arrowSpan = document.createElement('span');
        arrowSpan.className = 'transfer-arrow';
        arrowSpan.textContent = '→';
        const toSpan = document.createElement('span');
        toSpan.textContent = tr.toName;

        route.appendChild(fromSpan);
        route.appendChild(arrowSpan);
        route.appendChild(toSpan);

        label.appendChild(checkbox);
        label.appendChild(route);

        const amt = document.createElement('strong');
        amt.className = 'transfer-amount';
        amt.textContent = formatMoney(tr.amountMinor);

        row.appendChild(label);
        row.appendChild(amt);
        dom.transfersContainer.appendChild(row);
      });
    }

    if (settlement.totalRoundingDiffMinor > 0) {
      dom.roundingNote.hidden = false;
      dom.roundingNote.textContent = dict.roundingNote(formatMoney(settlement.totalRoundingDiffMinor));
    } else {
      dom.roundingNote.hidden = true;
      dom.roundingNote.textContent = '';
    }

    // Per-person breakdown
    dom.breakdownList.innerHTML = '';
    settlement.summary.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'breakdown-row';

      const name = document.createElement('span');
      name.className = 'breakdown-name';
      name.textContent = item.name;
      name.title = item.name;

      const nums = document.createElement('div');
      nums.className = 'breakdown-nums';

      const sub = document.createElement('span');
      sub.className = 'breakdown-sub';
      sub.textContent = `${dict.paidShort} ${formatMoney(item.paidMinor)} · ${dict.owedShort} ${formatMoney(item.owedMinor)}`;

      const net = document.createElement('span');
      if (item.netMinor > 0) {
        net.className = 'net-plus';
        net.textContent = dict.netReceive(formatMoney(item.netMinor));
      } else if (item.netMinor < 0) {
        net.className = 'net-minus';
        net.textContent = dict.netSend(formatMoney(item.netMinor));
      } else {
        net.className = 'net-zero';
        net.textContent = dict.netEven(formatMoney(0));
      }

      nums.appendChild(sub);
      nums.appendChild(net);
      row.appendChild(name);
      row.appendChild(nums);
      dom.breakdownList.appendChild(row);
    });

    // Shareable preview
    dom.sharePreview.textContent = buildShareText(settlement);
  }

  function renderAll() {
    renderStaticTexts();
    renderPeople();
    renderExpenses();
    renderResult();
  }

  function handleAddPerson(evt) {
    evt.preventDefault();
    const dict = t();
    showError(dom.errPerson, '');
    const name = dom.inputPerson.value.trim();

    if (!name) {
      showError(dom.errPerson, dict.errEmptyName);
      dom.inputPerson.focus();
      return;
    }
    if (state.people.length >= MAX_PEOPLE) {
      showError(dom.errPerson, dict.errMaxPeople);
      return;
    }
    if (state.people.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      showError(dom.errPerson, dict.errDupName);
      dom.inputPerson.focus();
      return;
    }

    const newPerson = { id: makeId('p'), name: name.slice(0, 20) };
    state.people.push(newPerson);
    state.isDemo = false;
    selectedParticipants.push(newPerson.id);
    if (!editingExpenseId) {
      state.selectedParticipants = [...selectedParticipants];
    } else {
      state.selectedParticipants = Array.from(
        new Set([...(state.selectedParticipants || []), newPerson.id])
      );
    }
    dom.inputPerson.value = '';
    saveState();
    renderAll();
  }

  function handleRemovePerson(personId) {
    const dict = t();
    showError(dom.errPerson, '');
    const target = state.people.find((p) => p.id === personId);
    if (!target) return;

    const isPayer = state.expenses.some((e) => e.payerId === personId);
    if (isPayer) {
      showError(dom.errPerson, dict.errPayerInUse(target.name));
      return;
    }

    const isSole = state.expenses.some(
      (e) => e.participantIds.length === 1 && e.participantIds[0] === personId
    );
    if (isSole) {
      showError(dom.errPerson, dict.errSoleParticipant(target.name));
      return;
    }

    state.people = state.people.filter((p) => p.id !== personId);
    state.expenses = state.expenses.map((e) => ({
      ...e,
      participantIds: e.participantIds.filter((id) => id !== personId)
    }));
    selectedParticipants = selectedParticipants.filter((id) => id !== personId);
    if (!editingExpenseId) {
      state.selectedParticipants = [...selectedParticipants];
    } else {
      state.selectedParticipants = (state.selectedParticipants || []).filter(
        (id) => id !== personId
      );
    }
    state.isDemo = false;
    saveState();
    renderAll();
  }

  function resetExpenseForm() {
    editingExpenseId = null;
    dom.inputExpTitle.value = '';
    dom.inputExpAmount.value = '';
    selectedParticipants = state.people.map((p) => p.id);
    state.selectedParticipants = [...selectedParticipants];
    showError(dom.errExpense, '');
  }

  function handleSaveExpense(evt) {
    evt.preventDefault();
    const dict = t();
    showError(dom.errExpense, '');

    if (state.people.length === 0) {
      showError(dom.errExpense, dict.errNeedPeople);
      return;
    }

    const title = dom.inputExpTitle.value.trim();
    if (!title) {
      showError(dom.errExpense, dict.errEmptyTitle);
      dom.inputExpTitle.focus();
      return;
    }

    const amountMinor = parseAmountToMinor(dom.inputExpAmount.value);
    if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
      showError(dom.errExpense, dict.errInvalidAmount);
      dom.inputExpAmount.focus();
      return;
    }

    const maxMinor = getMaxAmountMinor();
    if (amountMinor > maxMinor) {
      showError(dom.errExpense, dict.errMaxAmount(formatMoney(maxMinor)));
      dom.inputExpAmount.focus();
      return;
    }

    const payerId = dom.selectPayer.value;
    const validParticipantIds = selectedParticipants.filter((id) =>
      state.people.some((p) => p.id === id)
    );
    if (validParticipantIds.length === 0) {
      showError(dom.errExpense, dict.errNoParticipants);
      return;
    }

    const wasEditing = Boolean(editingExpenseId);
    if (editingExpenseId) {
      state.expenses = state.expenses.map((exp) =>
        exp.id === editingExpenseId
          ? {
              ...exp,
              title: title.slice(0, 40),
              amountMinor,
              payerId,
              participantIds: validParticipantIds
            }
          : exp
      );
      showToast(dict.toastUpdated);
    } else {
      if (state.expenses.length >= MAX_EXPENSES) {
        showError(dom.errExpense, dict.errMaxExpenses);
        return;
      }
      state.expenses.push({
        id: makeId('e'),
        title: title.slice(0, 40),
        amountMinor,
        payerId,
        participantIds: validParticipantIds
      });
    }

    state.isDemo = false;
    state.doneTransfers = {};
    resetExpenseForm();
    saveState();
    renderAll();
    track('result', { action: wasEditing ? 'edit' : 'add', currency: state.currency });
  }

  function startEditExpense(expenseId) {
    const target = state.expenses.find((e) => e.id === expenseId);
    if (!target) return;

    editingExpenseId = target.id;
    dom.inputExpTitle.value = target.title;
    dom.inputExpAmount.value = formatInputNumber(target.amountMinor);
    dom.selectPayer.value = target.payerId;
    selectedParticipants = [...target.participantIds];
    showError(dom.errExpense, '');
    renderStaticTexts();
    renderPeople();
    dom.inputExpTitle.focus();
    dom.formExpense.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function handleDeleteExpense(expenseId) {
    if (editingExpenseId === expenseId) {
      resetExpenseForm();
    }
    state.expenses = state.expenses.filter((e) => e.id !== expenseId);
    state.doneTransfers = {};
    state.isDemo = false;
    saveState();
    renderAll();
  }

  function handleToggleAllParticipants() {
    if (selectedParticipants.length === state.people.length) {
      selectedParticipants = [];
    } else {
      selectedParticipants = state.people.map((p) => p.id);
    }
    if (!editingExpenseId) {
      state.selectedParticipants = [...selectedParticipants];
      saveState();
    }
    renderPeople();
  }

  function applyDemoData() {
    const demo = createDemoData(state.lang);
    state.currency = demo.currency;
    state.roundUnit = demo.roundUnit;
    state.isDemo = true;
    state.people = demo.people;
    state.expenses = demo.expenses;
    state.doneTransfers = {};
    resetExpenseForm();
    showError(dom.errPerson, '');
    saveState();
    renderAll();
    showToast(t().toastDemoLoaded);
    track('result', { action: 'demo', currency: state.currency });
  }

  function handleLoadDemo() {
    if (needsDemoConfirm()) {
      const dict = t();
      openConfirmModal({
        title: dict.confirmDemoTitle,
        message: dict.confirmDemoMessage,
        cancelLabel: dict.btnModalCancel,
        confirmLabel: dict.confirmDemoOk,
        danger: false,
        onConfirm: applyDemoData
      });
      return;
    }
    applyDemoData();
  }

  function applyReset() {
    const lang = state.lang;
    const currency = state.currency;
    state = createDefaultState(lang);
    state.currency = currency;
    state.roundUnit = I18N[lang].roundingOptions[currency][0].value;
    resetExpenseForm();
    showError(dom.errPerson, '');
    saveState();
    renderAll();
    showToast(t().toastReset);
  }

  function handleReset() {
    if (needsResetConfirm()) {
      const dict = t();
      openConfirmModal({
        title: dict.confirmResetTitle,
        message: dict.confirmResetMessage,
        cancelLabel: dict.btnModalCancel,
        confirmLabel: dict.confirmResetOk,
        danger: true,
        onConfirm: applyReset
      });
      return;
    }
    applyReset();
  }

  function handleToggleLang() {
    const prevLang = state.lang;
    const nextLang = state.lang === 'ko' ? 'en' : 'ko';
    state.lang = nextLang;

    // If user is currently viewing unmodified demo data, switch demo content too
    if (state.isDemo && Object.keys(state.doneTransfers).length === 0) {
      const demo = createDemoData(nextLang);
      state.currency = demo.currency;
      state.roundUnit = demo.roundUnit;
      state.people = demo.people;
      state.expenses = demo.expenses;
      state.doneTransfers = {};
      resetExpenseForm();
    } else if (state.expenses.length === 0 && !hasCustomPeople()) {
      state.people = createDefaultPeople(nextLang);
    }

    saveState();
    renderAll();
    track('lang_change', { from: prevLang, to: nextLang });
  }

  function handleToggleCurrency() {
    // Amounts are stored as minor units of the current currency; switching with
    // existing expenses would silently reinterpret them (e.g. 128,000원 -> $1,280).
    if (state.expenses.length > 0) {
      showToast(t().toastCurrencyLocked);
      return;
    }
    state.currency = state.currency === 'KRW' ? 'USD' : 'KRW';
    const opts = I18N[state.lang].roundingOptions[state.currency];
    state.roundUnit = opts[0].value;
    saveState();
    renderAll();
  }

  async function handleCopySummary() {
    const text = dom.sharePreview.textContent || '';
    const dict = t();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        track('link_copy', { type: 'summary', currency: state.currency });
        showToast(dict.toastCopied);
        return;
      }
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) track('link_copy', { type: 'summary', currency: state.currency });
      showToast(ok ? dict.toastCopied : dict.toastCopyFail);
    } catch (_err) {
      showToast(dict.toastCopyFail);
    }
  }

  // Auto-format KRW amount input lightly on blur
  dom.inputExpAmount.addEventListener('blur', () => {
    const parsed = parseAmountToMinor(dom.inputExpAmount.value);
    if (Number.isFinite(parsed) && parsed > 0) {
      dom.inputExpAmount.value = formatInputNumber(parsed);
    }
  });

  dom.formPerson.addEventListener('submit', handleAddPerson);
  dom.formExpense.addEventListener('submit', handleSaveExpense);
  dom.btnCancelEdit.addEventListener('click', () => {
    resetExpenseForm();
    saveState();
    renderAll();
  });
  dom.btnToggleAll.addEventListener('click', handleToggleAllParticipants);
  dom.btnDemo.addEventListener('click', handleLoadDemo);
  dom.btnReset.addEventListener('click', handleReset);
  dom.btnLang.addEventListener('click', handleToggleLang);
  dom.btnCurrency.addEventListener('click', handleToggleCurrency);
  dom.btnCopy.addEventListener('click', handleCopySummary);

  if (dom.btnConfirmCancel) {
    dom.btnConfirmCancel.addEventListener('click', closeConfirmModal);
  }
  if (dom.btnConfirmOk) {
    dom.btnConfirmOk.addEventListener('click', () => {
      const action = pendingConfirmAction;
      closeConfirmModal();
      if (typeof action === 'function') {
        action();
      }
    });
  }
  if (dom.confirmModal) {
    dom.confirmModal.addEventListener('click', (evt) => {
      if (evt.target === dom.confirmModal) {
        closeConfirmModal();
      }
    });
  }
  document.addEventListener('keydown', (evt) => {
    if (evt.key === 'Escape' && dom.confirmModal && !dom.confirmModal.hidden) {
      closeConfirmModal();
    }
  });

  renderAll();
})();
