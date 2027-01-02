// The map view. Draws whatever deals.json holds: parties are bubbles, links are lines, floor sets the row.
const FL = [['financiers', 'Financiers'], ['companies', 'Mining companies'], ['mines', 'Mines'], ['countries', 'Countries']];
const VIEWS = [['deal', 'Deal'], ['countries', 'Country'], ['mines', 'Mine'], ['companies', 'Company'], ['financiers', 'Financier'], ['all', 'All']];
const $ = i => document.getElementById(i);

export function initMap({D, P, TL, esc, rich, host}) {
  const box = $('mapbox'), svg = $('map'), info = $('info'), kinds = $('kinds'), item = $('item');
  const L = D.links.filter(l => P[l.from] && P[l.to]).map((l, i) => ({...l, i, ds: l.deals.split(',').map(s => s.trim())}));
  const az = (a, b) => a.name.localeCompare(b.name), byId = Object.fromEntries(D.deals.map(d => [d.id, d]));
  const touches = (l, id) => l.from === id || l.to === id, dealsOf = id => new Set(L.filter(l => touches(l, id)).flatMap(l => l.ds));
  let view = 'deal', focus = '', nodes = [], links = [], zoom = 1, W = 0, H = 0, sel = null;

  // Which bubbles and lines belong in the current view.
  function related() {
    if (view === 'all') return [L, new Set(Object.keys(P))];
    if (view === 'deal') { const ls = L.filter(l => l.ds.includes(focus)); return [ls, ends(ls)]; }
    const ds = dealsOf(focus), inDeals = L.filter(l => l.ds.some(d => ds.has(d)));
    if (view === 'countries' || view === 'mines') return [inDeals, ends(inDeals)];
    // A company or financier: everyone it dealt with, plus the mines in those deals and their countries.
    const keep = new Set([focus]);
    for (const l of L) if (touches(l, focus)) keep.add(l.from).add(l.to);
    for (const l of inDeals) for (const id of [l.from, l.to]) if (P[id].floor === 'mines' || P[id].floor === 'countries') keep.add(id);
    return [inDeals.filter(l => keep.has(l.from) && keep.has(l.to)), keep];
  }
  const ends = ls => new Set(ls.flatMap(l => [l.from, l.to]));
  const words = s => { const w = s.split(' '); if (w.length < 3) return w; const m = Math.ceil(w.length / 2); return [w.slice(0, m).join(' '), w.slice(m).join(' ')]; };
  const ctx = document.createElement('canvas').getContext('2d');
  const near = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };

  function layout() {
    const [ls, ids] = related();
    ctx.font = '600 12px Archivo, Arial, sans-serif';
    nodes = [...ids].map(id => { const w = words(P[id].name); return {id, w, name: P[id].name, f: FL.findIndex(f => f[0] === P[id].floor), r: Math.max(26, ...w.map(s => ctx.measureText(s).width / 2 + 4))}; });
    const N = Object.fromEntries(nodes.map(n => [n.id, n]));
    links = ls.map(l => ({...l, a: N[l.from], b: N[l.to]}));
    W = view === 'all' ? Math.max(box.clientWidth, 1000) : box.clientWidth;
    const rows = FL.map((_, f) => {
      const ns = nodes.filter(n => n.f === f), cell = Math.max(60, ...ns.map(n => n.r * 2)) + 8, per = Math.max(1, Math.floor((W - 16) / cell));
      const count = Math.ceil(ns.length / per); return {ns, count, step: Math.max(60, ...ns.map(n => n.r * 2)) + 8};
    });
    const need = rows.reduce((s, r) => s + (r.count ? r.count * r.step + 26 : 0), 0), used = rows.filter(r => r.count).length;
    const extra = Math.max(0, (box.clientHeight - need) / used); let y = 0;
    for (const r of rows) {
      r.y = y; if (!r.count) { r.h = 0; continue; }
      r.h = r.count * r.step + 26 + extra;
      r.ns.forEach((n, i) => {
        const row = i % r.count, inRow = Math.ceil((r.ns.length - row) / r.count), col = Math.floor(i / r.count), w = (W - 16) / inRow;
        // Alternate rows shift a little so lines can pass between bubbles.
        const shift = r.count > 1 && inRow > 1 ? (row % 2 ? 1 : -1) * Math.max(0, w / 2 - n.r - 2) * .5 : 0;
        n.x = 8 + w * (col + .5) + shift; n.y = y + 23 + extra / 2 + r.step * (row + .5) + (r.count === 1 && inRow > 2 ? (col % 2 ? 1 : -1) * Math.min(16, extra / 3) : 0);
      });
      y += r.h;
    }
    H = y;
    // Swap bubbles within a floor while that shortens lines or clears them from other bubbles.
    const cost = () => { let c = 0; for (const l of links) { c += Math.hypot(l.a.x - l.b.x, l.a.y - l.b.y) * .1; for (const n of nodes) if (n !== l.a && n !== l.b && near(n, l.a, l.b) < n.r + 2) c += 40; } return c; };
    let best = cost(), s = 11; const rnd = k => (s = s * 16807 % 2147483647) % k;
    const tries = Math.min(2600, 9e6 / (links.length * nodes.length + 1));
    for (let t = 0; t < tries; t++) {
      const ns = rows[rnd(4)].ns; if (ns.length < 2) continue;
      const a = ns[rnd(ns.length)], b = ns[rnd(ns.length)]; if (a === b) continue;
      const flip = () => { [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y]; };
      flip(); const c = cost(); if (c < best) best = c; else flip();
    }
    svg.innerHTML = rows.map((r, f) => r.h ? `<rect width="${W}" x="0" y="${r.y}" height="${r.h}" class="f${f}"/><text class="floor" x="12" y="${r.y + 14}">${FL[f][1]}</text>` : '').join('')
      + links.map(l => `<g class="ln" data-l="${l.i}"><line x1="${l.a.x}" y1="${l.a.y}" x2="${l.b.x}" y2="${l.b.y}"${l.past ? ' stroke-dasharray="6 5"' : ''}/><line class="hit" x1="${l.a.x}" y1="${l.a.y}" x2="${l.b.x}" y2="${l.b.y}"/></g>`).join('')
      + nodes.map(n => `<g class="bub b${n.f}" data-p="${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.name)}" transform="translate(${n.x} ${n.y})"><circle r="${n.r}"/>${n.w.map((t, j) => `<text y="${(j - (n.w.length - 1) / 2) * 14}">${esc(t)}</text>`).join('')}</g>`).join('');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); size(1);
  }
  function size(z) { zoom = Math.max(view === 'all' ? Math.min(1, box.clientWidth / W) : 1, Math.min(3, z)); svg.style.width = W * zoom + 'px'; svg.style.height = H * zoom + 'px'; }

  const src = l => [].concat(l.source || []).filter(u => /^https:\/\//.test(u)).map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>`).join('');
  const onMap = s => rich(s).replaceAll('href="#', 'href="#map-');
  // Deals with yearly figures in timelines.json also get a Timeline mode button, named like the story button beside it.
  const time = (d, name) => Object.hasOwn(TL, d.id) ? `<a class="go" href="#time-${esc(d.id)}">${name ? esc(d.name) + ' timeline' : 'Timeline mode'}</a>` : '';
  const story = d => `<a class="go" href="#deal-${esc(d.id)}">Read the story</a>` + time(d);
  // A mine opens its deal's cards in the feed; name the deal only if the mine is in several.
  const stories = id => { const ds = [...dealsOf(id)].map(d => byId[d]).filter(Boolean); return ds.map(d => `<a class="go" href="#deal-${esc(d.id)}">${ds.length > 1 ? 'Read ' + esc(d.name) : 'Read the story'}</a>` + time(d, ds.length > 1)).join(''); };
  const dealRow = d => `<li><b>${esc(d.name)}</b><p>${onMap(d.intro)}.</p><div class="lk">${story(d)}${view === 'deal' ? '' : `<a href="#map-deal-${esc(d.id)}">Map of this deal</a>`}</div></li>`;
  const other = (l, id) => P[l.from === id ? l.to : l.from];
  const linkRow = (l, head) => `<li><b>${esc(head)}</b><p>${esc(l.text)}</p><div class="lk">${src(l)}</div></li>`;

  function show(s) {
    sel = s; let on = null, h = '';
    if (s?.p) {
      const p = P[s.p]; on = links.filter(l => touches(l, s.p));
      h = `<h2>${esc(p.name)}</h2>${s.p === focus && p.floor !== 'mines' ? '' : `<div class="lk">${p.floor === 'mines' ? stories(s.p) : `<a class="go" href="#map-${esc(s.p)}">See everyone linked to ${esc(p.name)}</a>`}</div>`}<ul>${on.map(l => linkRow(l, other(l, s.p).name)).join('')}</ul>`;
    } else if (s) {
      const l = L[s.l]; on = [l]; h = `<h2>${esc(P[l.from].name)} and ${esc(P[l.to].name)}</h2><ul>${linkRow(l, l.ds.map(d => byId[d]?.name || d).join(', '))}</ul>`;
    } else if (view === 'all') h = '<h2>Every deal</h2><p>Tap a bubble or line for details. Drag to move, pinch to zoom.</p>';
    else if (view === 'deal') h = `<h2>${esc(byId[focus].name)}</h2><ul class="one">${dealRow(byId[focus])}</ul>`;
    else {
      const ds = [...dealsOf(focus)].map(d => byId[d]).filter(Boolean), direct = links.filter(l => touches(l, focus));
      const who = view === 'countries' || view === 'mines';
      h = `<h2>${esc(P[focus].name)}</h2><p>${ds.length} deal${ds.length > 1 ? 's' : ''}, ${nodes.length - 1} related parties and places.</p>` + (who ? '' : `<ul>${direct.map(l => linkRow(l, other(l, focus).name)).join('')}</ul><h3>Deals</h3>`) + `<ul>${ds.map(dealRow).join('')}</ul>`;
      if (!who) on = direct;
    }
    info.innerHTML = h; info.scrollTop = 0;
    const hot = new Set(on?.map(l => l.i)), near = on && new Set(on.flatMap(l => [l.from, l.to])), soft = !s;
    svg.querySelectorAll('.ln').forEach(g => { const o = hot.has(+g.dataset.l); g.classList.toggle('on', o); g.classList.toggle('dim', !!on && !o && !soft); });
    svg.querySelectorAll('.bub').forEach(g => { const id = g.dataset.p; g.classList.toggle('pick', id === (s ? s.p : focus)); g.classList.toggle('dim', !!on && !soft && !near.has(id)); });
    // The panel may have grown over the tapped bubble: bring it back into view.
    if (s?.p) { const n = nodes.find(n => n.id === s.p), y = n && n.y * zoom, r = n && n.r * zoom + 8; if (n && y + r > box.scrollTop + box.clientHeight) box.scrollTop = y + r - box.clientHeight; }
  }
  const tap = e => { const b = e.target.closest('.bub'), l = e.target.closest('.ln'); show(b ? (sel?.p === b.dataset.p ? null : {p: b.dataset.p}) : l ? {l: +l.dataset.l} : null); };
  svg.addEventListener('click', tap);
  svg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(e); } });
  // Two-finger zoom inside the map only.
  let pinch = 0;
  const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  box.addEventListener('touchstart', e => { if (e.touches.length === 2) pinch = gap(e.touches) / zoom; }, {passive: true});
  box.addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || !pinch) return; e.preventDefault();
    const r = box.getBoundingClientRect(), mx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, my = (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top;
    const x = (box.scrollLeft + mx) / zoom, y = (box.scrollTop + my) / zoom; size(gap(e.touches) / pinch); box.scrollLeft = x * zoom - mx; box.scrollTop = y * zoom - my;
  }, {passive: false});
  box.addEventListener('touchend', () => { pinch = 0; });
  $('zin').onclick = () => size(zoom * 1.3); $('zout').onclick = () => size(zoom / 1.3);

  const items = v => v === 'deal' ? D.deals.map(d => ['deal-' + d.id, d.name]) : v === 'all' ? [] : D.parties.filter(p => p.floor === v).sort(az).map(p => [p.id, p.name]);
  const last = {};
  kinds.innerHTML = VIEWS.map(([v, n]) => `<button type="button" data-v="${v}">${n}</button>`).join('');
  kinds.onclick = e => { const v = e.target.dataset.v; if (v) location.hash = 'map-' + (v === 'all' ? 'all' : last[v] || items(v)[0][0]); };
  item.onchange = () => { location.hash = 'map-' + item.value; };

  let drawn = '';
  function open(id) { // id: '', 'all', 'deal-x' or a party id
    if (id === 'all') { view = 'all'; focus = ''; }
    else if (id.startsWith('deal-') && byId[id.slice(5)]) { view = 'deal'; focus = id.slice(5); }
    else if (Object.hasOwn(P, id)) { view = P[id].floor; focus = id; }
    else { view = 'deal'; focus = D.deals[0].id; id = 'deal-' + focus; }
    last[view] = id;
    for (const b of kinds.children) b.setAttribute('aria-pressed', b.dataset.v === view);
    item.hidden = view === 'all'; $('zoom').hidden = view !== 'all'; item.innerHTML = items(view).map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join(''); item.value = id;
    const key = id + innerWidth + 'x' + innerHeight;
    if (key !== drawn) { layout(); show(null); layout(); show(null); drawn = key; box.scrollTo(0, 0); }
  }
  const ro = new ResizeObserver(() => { if (box.clientWidth && Math.abs(box.clientWidth - W) > 1 && view !== 'all') { layout(); show(sel); } });
  ro.observe(box);
  return open;
}
