/* Language detection and switching. Classic script, loaded in <head> so a redirect happens before paint.
   Page strings come from <script id="strings" type="application/json"> written by build.py.
   Language pages: English at ./ and others at ./ko/, ./ja/ ... Preference stays in localStorage; anonymous language switch events may be counted via Umami. */
(() => {
  const COMMON = {
    en: {
      copy_link: 'Copy link', copy_selected: 'Copy the selected link', link_copied: 'Link copied', close: 'Close', share: 'Share',
      card_hint: 'Result card · PNG · 1080 × 1350', card_failed: 'Could not create the card.',
      no_file_share: 'File sharing unavailable. Save the card and attach it in your chat.'
    },
    ko: {
      copy_link: '링크 복사', copy_selected: '선택한 주소를 복사하세요.', link_copied: '링크를 복사했어요.', close: '닫기', share: '공유하기',
      card_hint: '결과 카드 · PNG · 1080 × 1350', card_failed: '카드를 만들지 못했어요.',
      no_file_share: '파일 공유를 사용할 수 없어요. 카드를 저장한 뒤 대화방에 첨부하세요.'
    }
  };
  const KEY = 'nangman-lang';
  const html = document.documentElement;
  const lang = html.lang;
  const langs = html.dataset.langs.split(' ');
  const fallback = langs[0];
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const write = value => { try { localStorage.setItem(KEY, value); } catch { /* storage blocked: ?lang= still works */ } };

  let page;
  const t = (key, vars = {}) => {
    page ??= JSON.parse(document.getElementById('strings')?.textContent || '{}');
    const text = page[key] ?? COMMON[lang]?.[key] ?? COMMON.en[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (whole, name) => vars[name] ?? whole);
  };

  // Address of this page in another language. Keeps utm-style parameters and the #result.
  const address = target => {
    const url = new URL(lang === fallback ? './' : '../', location.href);
    if (target !== fallback) url.pathname += target + '/';
    url.search = location.search;
    url.searchParams.delete('lang');
    url.hash = location.hash;
    return url;
  };

  // Order: ?lang= , saved choice, browser languages, English. A /ko/ address is already an explicit choice.
  const query = new URLSearchParams(location.search).get('lang');
  let wanted = lang;
  if (langs.includes(query)) {
    wanted = query;
    write(query);
  } else if (lang === fallback) {
    const saved = read();
    wanted = langs.includes(saved) ? saved
      : navigator.languages.map(l => l.toLowerCase().split('-')[0]).find(l => langs.includes(l)) ?? fallback;
  }
  const leaving = wanted !== lang;
  if (leaving) location.replace(address(wanted));
  else if (query !== null) history.replaceState(history.state, '', address(lang));

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[data-lang]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const target = link.dataset.lang;
    if (target === lang) return;
    write(target);
    try {
      if (typeof window.umami?.track === 'function') {
        window.umami.track('lang_change', { from: lang, to: target, lang: target });
      }
    } catch { /* measurement must never break navigation */ }
    const url = address(target);
    if (target === fallback) url.searchParams.set('lang', target); // works even when storage is blocked
    location.assign(url);
  });

  window.i18n = { lang, langs, fallback, t, leaving };
})();
