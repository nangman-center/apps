// Measurement placeholder. No tool is chosen yet, so nothing is sent or stored.
// After the tool is approved, set `send` here once and every app starts reporting.
// Keep it cookie-free and never pass names, amounts or anything a person typed.
const send = null; // (event, data) => void

const EVENTS = ['visit', 'result', 'card_save', 'card_share', 'link_share', 'link_copy', 'app_open'];

export function track(event, data = {}) {
  if (!EVENTS.includes(event)) throw Error('Unknown event: ' + event);
  if (!send || window.i18n.leaving) return;
  try { send(event, { ...data, lang: window.i18n.lang }); } catch { /* measurement must never break an app */ }
}

track('visit');
