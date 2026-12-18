// Hub page: reads kit/apps.json and draws the cards.
import { $, t, lang, root, icon } from './ui.js';
import { shareLink } from './share.js';
import { track } from './analytics.js';

$('#share').onclick = () => shareLink(t('share_hub'));

const list = $('#apps');
try {
  const response = await fetch(new URL('kit/apps.json', root));
  if (!response.ok) throw Error(response.status);
  for (const app of await response.json()) {
    const copy = app[lang] || app.en;
    const link = document.createElement('a');
    link.className = 'feature ' + app.theme;
    const translated = app.langs?.includes(lang) && lang !== window.i18n.fallback;
    link.href = new URL(app.path + (translated ? lang + '/' : ''), root);
    link.innerHTML = `<div><span class="tag">${icon(app.icon || 'spark')}</span><h2></h2><p></p>` +
      `<span class="btn">${t('open_app')}${icon('arrow')}</span></div><img alt="">`;
    link.querySelector('img').src = new URL(app.art, root);
    link.querySelector('.tag').append(copy.tag);
    link.querySelector('h2').textContent = copy.title;
    link.querySelector('p').textContent = copy.description;
    if (copy.note) {
      const note = document.createElement('p');
      note.className = 'note';
      note.textContent = copy.note;
      link.querySelector('p').after(note);
    }
    link.onclick = () => track('app_open', { app: app.path });
    list.append(link);
  }
  if (!list.querySelector('.feature')) list.textContent = t('empty');
} catch {
  list.innerHTML = `<div><p>${t('load_failed')}</p><button class="btn">${t('retry')}</button></div>`;
  list.querySelector('button').onclick = () => location.reload();
}
