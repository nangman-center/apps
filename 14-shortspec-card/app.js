'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  // Anonymous counting. Only fixed words are sent, never what the user types.
  const SRC = (() => { try { const s = new URLSearchParams(location.search).get('src'); return s === 'creator' || s === 'channel' ? s : 'direct'; } catch (_) { return 'direct'; } })();
  const queue = [];
  const count = (name, data) => {
    const d = Object.assign({ src: SRC }, data || {});
    try { if (window.umami && window.umami.track) window.umami.track(name, d); else if (queue.length < 20) queue.push([name, d]); } catch (_) { /* counting is never needed */ }
  };
  let tries = 0;
  const flush = setInterval(() => {
    tries += 1;
    if (window.umami && window.umami.track) { clearInterval(flush); while (queue.length) { const [n, d] = queue.shift(); try { window.umami.track(n, d); } catch (_) {} } }
    else if (tries > 30) clearInterval(flush);
  }, 500);
  const once = new Set();
  const countOnce = (name, data) => { if (once.has(name)) return; once.add(name); count(name, data); };
  window.__ss = { events: [], src: SRC, exports: 0, lastBytes: 0 };
  const log = (n) => window.__ss.events.push(n);

  const PRESETS = {
    vs: { title: 'WHICH ONE WOULD YOU BUY?', ln: 'SEDAN A', rn: 'SEDAN B',
      rows: [['POWER (HP)', '469', '445', false], ['0-60 MPH (S)', '4.1', '4.4', true], ['PRICE ($)', '58,000', '54,500', true]] },
    cost: { title: 'GUESS THE REPAIR BILL', item: 'ONE LED HEADLIGHT', price: '$2,600', vsline: 'A basic halogen unit: about $150' },
    hook: { title: 'WATCH TILL THE END', hook1: 'DON\u2019T DO THIS', hook2: 'Most owners get this wrong on cold mornings' }
  };
  let lastBlob = null;
  const S = { mode: 'vs', pos: 'low', color: '#ffb03a', guide: true, road: true, exported: false, interest: 'none' };
  const cv = $('cv'), guide = $('guide');
  const rowsBox = $('rows');

  // build the 3 stat rows
  for (let i = 0; i < 3; i++) {
    const r = document.createElement('div');
    r.className = 'row';
    r.innerHTML = '<input aria-label="Stat name ' + (i + 1) + '" maxlength="18" autocomplete="off">' +
      '<input aria-label="Left value ' + (i + 1) + '" maxlength="12" inputmode="decimal" autocomplete="off">' +
      '<input aria-label="Right value ' + (i + 1) + '" maxlength="12" inputmode="decimal" autocomplete="off">' +
      '<label class="low"><input type="checkbox"> lower wins</label>';
    rowsBox.appendChild(r);
  }
  const rowEls = [...rowsBox.querySelectorAll('.row')];

  function fill(mode) {
    const p = PRESETS[mode];
    $('title').value = p.title;
    if (mode === 'vs') {
      $('ln').value = p.ln; $('rn').value = p.rn;
      rowEls.forEach((r, i) => { const ins = r.querySelectorAll('input'); ins[0].value = p.rows[i][0]; ins[1].value = p.rows[i][1]; ins[2].value = p.rows[i][2]; ins[3].checked = p.rows[i][3]; });
    } else if (mode === 'cost') { $('item').value = p.item; $('price').value = p.price; $('vsline').value = p.vsline; }
    else { $('hook1').value = p.hook1; $('hook2').value = p.hook2; }
  }
  ['cost', 'hook', 'vs'].forEach(fill);

  const FONT = 'system-ui,-apple-system,"Segoe UI","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  function fit(ctx, text, x, y, maxW, px, minPx, weight, align) {
    text = String(text || '').trim();
    if (!text) return;
    ctx.textAlign = align || 'center';
    let size = px;
    ctx.font = weight + ' ' + size + 'px ' + FONT;
    while (size > minPx && ctx.measureText(text).width > maxW) { size -= 1; ctx.font = weight + ' ' + size + 'px ' + FONT; }
    if (ctx.measureText(text).width > maxW) {
      while (text.length > 1 && ctx.measureText(text + '\u2026').width > maxW) text = text.slice(0, -1);
      text += '\u2026';
    }
    ctx.fillText(text, x, y);
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  const num = (s) => { const m = String(s || '').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : NaN; };
  const PANEL = 'rgba(10,13,19,0.86)';

  // All drawing is in a 540x960 space, scaled up 2x for the 1080x1920 file.
  // Cards stay inside x 30..450 (right side is kept free for app buttons).
  function render(canvas, scale) {
    const ctx = canvas.getContext('2d');
    canvas.width = 540 * scale; canvas.height = 960 * scale;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save(); ctx.scale(scale, scale);
    const acc = S.color, X = 30, W = 420, cx = X + W / 2;
    const title = $('title').value;
    let h = S.mode === 'vs' ? 68 + 62 + 3 * 74 + 6 : S.mode === 'cost' ? 236 : 210;
    const top = S.pos === 'top' ? 130 : S.pos === 'mid' ? Math.round(480 - h / 2) : 740 - h;
    let y = top;
    // title pill
    rr(ctx, X, y, W, 58, 16); ctx.fillStyle = acc; ctx.fill();
    ctx.fillStyle = acc === '#ffffff' ? '#11151b' : '#13100a';
    fit(ctx, title, cx, y + 39, W - 28, 30, 14, '900');
    y += 68;
    rr(ctx, X, y, W, h - 68, 18); ctx.fillStyle = PANEL; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.stroke();
    if (S.mode === 'vs') {
      const L = $('ln').value, R = $('rn').value;
      ctx.fillStyle = '#ffffff';
      fit(ctx, L, X + 100, y + 38, 180, 22, 12, '800');
      fit(ctx, R, X + W - 100, y + 38, 180, 22, 12, '800');
      ctx.fillStyle = acc; fit(ctx, 'VS', cx, y + 38, 40, 18, 12, '900');
      let ry = y + 62;
      rowEls.forEach((r) => {
        const ins = r.querySelectorAll('input');
        const name = ins[0].value, lv = ins[1].value, rv = ins[2].value, low = ins[3].checked;
        if (!name && !lv && !rv) return;
        const a = num(lv), b = num(rv);
        ctx.fillStyle = '#aab4c3'; fit(ctx, name, cx, ry + 14, 200, 14, 10, '700');
        const bw = 190, gap = 10, by = ry + 24;
        let fa = 1, fb = 1, winA = false, winB = false;
        if (isFinite(a) && isFinite(b) && a > 0 && b > 0 && a !== b) {
          const mx = Math.max(a, b), mn = Math.min(a, b);
          if (low) { fa = mn / a; fb = mn / b; } else { fa = a / mx; fb = b / mx; }
          winA = low ? a < b : a > b; winB = !winA;
        }
        // left bar grows to the left from center, right bar to the right
        rr(ctx, cx - gap / 2 - bw, by, bw, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
        rr(ctx, cx + gap / 2, by, bw, 12, 6); ctx.fill();
        const wa = Math.max(12, bw * fa), wb = Math.max(12, bw * fb);
        rr(ctx, cx - gap / 2 - wa, by, wa, 12, 6); ctx.fillStyle = winA ? acc : '#7d8796'; ctx.fill();
        rr(ctx, cx + gap / 2, by, wb, 12, 6); ctx.fillStyle = winB ? acc : '#7d8796'; ctx.fill();
        ctx.fillStyle = winA ? acc : '#ffffff'; fit(ctx, lv, cx - gap / 2 - 4, by + 40, bw - 8, 24, 12, '900', 'right');
        ctx.fillStyle = winB ? acc : '#ffffff'; fit(ctx, rv, cx + gap / 2 + 4, by + 40, bw - 8, 24, 12, '900', 'left');
        ry += 74;
      });
    } else if (S.mode === 'cost') {
      ctx.fillStyle = '#aab4c3'; fit(ctx, $('item').value, cx, y + 40, W - 40, 22, 12, '800');
      ctx.fillStyle = acc; fit(ctx, $('price').value, cx, y + 104, W - 40, 64, 20, '900');
      ctx.fillStyle = '#e3e8ef'; fit(ctx, $('vsline').value, cx, y + 146, W - 40, 18, 11, '600');
    } else {
      ctx.fillStyle = acc; fit(ctx, $('hook1').value, cx, y + 64, W - 36, 48, 18, '900');
      ctx.fillStyle = '#ffffff'; fit(ctx, $('hook2').value, cx, y + 108, W - 36, 18, 11, '600');
    }
    ctx.restore();
  }

  // Rough guide of where vertical-video apps put their buttons and captions (preview only).
  function drawGuide() {
    const g = guide.getContext('2d');
    g.clearRect(0, 0, 540, 960);
    if (!S.guide) return;
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.fillRect(0, 0, 540, 100);       // top bar
    g.fillRect(0, 770, 540, 190);     // caption and music line
    g.fillRect(460, 100, 80, 670);    // like / comment / share column
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = '600 15px ' + FONT; g.textAlign = 'center';
    g.fillText('app buttons (rough guide)', 270, 870);
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(500, 470 + i * 70, 18, 0, Math.PI * 2); g.fill(); }
  }
  const draw = () => { lastBlob = null; render(cv, 1); };

  const titles = {}; // each layout keeps its own Top line, so switching tabs never wipes what was typed
  function setMode(m) {
    titles[S.mode] = $('title').value;
    S.mode = m;
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === m)));
    $('vsFields').hidden = m !== 'vs'; $('costFields').hidden = m !== 'cost'; $('hookFields').hidden = m !== 'hook';
    $('title').value = m in titles ? titles[m] : PRESETS[m].title;
    draw(); log('mode'); count('shortspec-mode', { mode: m });
  }
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { if (b.dataset.mode !== S.mode) setMode(b.dataset.mode); }));
  document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
    S.pos = b.dataset.pos; document.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw();
  }));
  document.querySelectorAll('.colors button').forEach((b) => {
    b.style.setProperty('--c', b.dataset.c);
    b.addEventListener('click', () => { S.color = b.dataset.c; document.querySelectorAll('.colors button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw(); });
  });
  $('showGuide').addEventListener('change', (e) => { S.guide = e.target.checked; drawGuide(); });
  $('showBg').addEventListener('change', (e) => { S.road = e.target.checked; document.querySelector('.frame').classList.toggle('road', S.road); });
  $('form').addEventListener('input', draw);

  function makeBlob() {
    return new Promise((res) => { const off = document.createElement('canvas'); render(off, 2); off.toBlob((b) => res({ b, w: off.width, h: off.height }), 'image/png'); });
  }
  function exported(kind, r) {
    S.exported = true; window.__ss.exports += 1; window.__ss.lastBytes = r.b.size; window.__ss.lastSize = r.w + 'x' + r.h;
    log('export-ok'); count('shortspec-export-ok', { mode: S.mode, via: kind });
    $('st').textContent = 'Done: ' + r.w + '×' + r.h + ' transparent PNG (' + Math.round(r.b.size / 1024) + ' KB). Check your downloads.';
    if (S.interest === 'pre') {
      const w = $('want'); w.disabled = false; w.textContent = 'Yes, I would pay for Pro';
      $('wantSt').textContent = 'You tried the free card. Still interested? Tap again to confirm.';
    }
  }
  $('dl').addEventListener('click', async () => {
    const r = await makeBlob();
    if (!r.b) { $('st').textContent = 'Sorry, this browser could not make the PNG.'; return; }
    lastBlob = r;
    const url = URL.createObjectURL(r.b);
    const a = document.createElement('a'); a.href = url; a.download = 'shortspec-' + S.mode + '-1080x1920.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    exported('download', r);
  });
  // Phones: share the file straight into CapCut / Photos when the browser allows it.
  try {
    const probe = new File([new Blob(['x'], { type: 'image/png' })], 'a.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [probe] })) $('share').hidden = false;
  } catch (_) {}
  $('share').addEventListener('click', async () => {
    const r = lastBlob || await makeBlob();
    const f = new File([r.b], 'shortspec-' + S.mode + '-1080x1920.png', { type: 'image/png' });
    try { await navigator.share({ files: [f] }); exported('share', r); }
    catch (e) { if (e && e.name !== 'AbortError') $('st').textContent = 'Sharing did not work here. Use Download instead.'; }
  });

  $('want').addEventListener('click', () => {
    const w = $('want');
    if (S.interest === 'none') countOnce('shortspec-interest', { after: S.exported ? 'yes' : 'no' });
    if (!S.exported) {
      S.interest = 'pre'; log('interest'); w.disabled = true; w.textContent = 'Noted. Try a free card first';
      $('wantSt').textContent = 'Nothing is for sale yet. Download one free card above, then confirm here.';
      return;
    }
    S.interest = 'qualified'; log('qualified'); countOnce('shortspec-qualified');
    w.disabled = true; w.textContent = 'Thanks, your tap was counted';
    $('wantSt').textContent = 'Pro is not on sale yet, so nothing was charged and we have no way to contact you.';
  });

  document.querySelector('.frame').classList.toggle('road', S.road);
  drawGuide(); draw(); countOnce('shortspec-open');
})();
