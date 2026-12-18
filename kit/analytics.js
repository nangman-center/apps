// Cookie-free Umami analytics wrapper for Mini Apps by NANGMAN.
// Pageviews are recorded automatically by Umami script.js (loaded async with data-exclude-search & data-exclude-hash).
// Never pass names, amounts, free-text inputs, ?query, or #hash values.
const MAX_QUEUE = 20;
const pendingQueue = [];
let umamiSettled = false;

function flushQueue() {
  umamiSettled = true;
  const items = pendingQueue.splice(0, pendingQueue.length);
  if (typeof window.umami?.track !== 'function') return;
  for (const [ev, payload] of items) {
    try {
      window.umami.track(ev, payload);
    } catch { /* measurement must never break an app */ }
  }
}

function discardQueue() {
  umamiSettled = true;
  pendingQueue.length = 0;
}

(function bindUmamiScript() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (typeof window.umami?.track === 'function') {
    umamiSettled = true;
    return;
  }
  const script = document.querySelector('script[src*="cloud.umami.is/script.js"]');
  if (!script) {
    umamiSettled = true;
    return;
  }
  script.addEventListener('load', flushQueue, { once: true });
  script.addEventListener('error', discardQueue, { once: true });
  if (document.readyState === 'complete') {
    discardQueue();
  } else {
    window.addEventListener('load', () => {
      if (typeof window.umami?.track === 'function') flushQueue();
      else discardQueue();
    }, { once: true });
  }
})();

const send = (event, data) => {
  if (typeof window.umami?.track === 'function') {
    if (pendingQueue.length) flushQueue();
    window.umami.track(event, data);
    return;
  }
  if (!umamiSettled && pendingQueue.length < MAX_QUEUE) {
    pendingQueue.push([event, data]);
  }
};

const EVENTS = [
  'visit',
  'lang_change',
  'result',
  'card_save',
  'card_share',
  'link_share',
  'link_copy',
  'challenge_click',
  'challenge_open',
  'app_open'
];

const BLOCKED_KEYS = new Set([
  'name', 'names', 'amount', 'amounts', 'price', 'total',
  'email', 'phone', 'url', 'href', 'query', 'search', 'hash',
  'text', 'input', 'memo', 'note', 'payer', 'person', 'people',
  'title', 'expense', 'item'
]);

function sanitize(data) {
  const clean = {};
  if (!data || typeof data !== 'object') return clean;
  for (const [key, value] of Object.entries(data)) {
    if (!/^[a-z0-9_]{1,24}$/i.test(key) || BLOCKED_KEYS.has(key.toLowerCase())) continue;
    if (typeof value === 'boolean') {
      clean[key] = value;
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      clean[key] = Math.round(value * 10000) / 10000;
    } else if (typeof value === 'string') {
      const safe = value.split(/[?#]/)[0].trim().slice(0, 40);
      if (safe) clean[key] = safe;
    }
  }
  return clean;
}

export function track(event, data = {}) {
  if (!EVENTS.includes(event)) throw Error('Unknown event: ' + event);
  if (!send || window.i18n?.leaving) return;
  try {
    const lang = window.i18n?.lang || document.documentElement.lang || 'en';
    send(event, { ...sanitize(data), lang });
  } catch { /* measurement must never break an app */ }
}
