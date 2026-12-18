// Small shared helpers. Header and footer HTML are written by build.py.
export const { lang, t } = window.i18n;
export const $ = selector => document.querySelector(selector);
export const root = new URL('../', import.meta.url);               // folder that holds every app
export const canonical = $('link[rel=canonical]').href;            // public address, this language
export const appAddress = lang === window.i18n.fallback ? canonical : canonical.replace(new RegExp(lang + '/$'), '');

export function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="${new URL('kit/icons.svg', root).pathname}#${name}"/></svg>`;
}

let timer;
export function notify(message) {
  let box = $('.notice');
  if (!box) {
    box = document.createElement('div');
    box.className = 'notice';
    box.setAttribute('role', 'status');
    document.body.append(box);
  }
  clearTimeout(timer);
  box.textContent = message;
  timer = setTimeout(() => { box.textContent = ''; }, 4000);
}
