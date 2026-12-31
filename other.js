// The Other tab. Draws whatever tree other.json holds: doors open onto more doors, or onto something to read.
const FIELDS = ['#6b2d3c', '#22505c', '#5a4a1f', '#403a6b', '#7a3f1d', '#2f4d33'];
export function initOther({esc}) {
  const box = document.getElementById('other'); let tree = null;
  const find = (id, items = tree.items, path = []) => { for (const x of items) { if (x.id === id) return [...path, x]; const p = x.items && find(id, x.items, [...path, x]); if (p) return p; } return null; };
  const pieces = x => x.items ? x.items.reduce((n, y) => n + pieces(y), 0) : 1;
  const label = x => x.items ? (n => n ? `${n} to read` : 'Nothing here yet')(pieces(x)) : [x.by, x.year].filter(Boolean).join(', ');
  // Returns the name of the page, and the link and name of the door behind it.
  return async function open(id) {
    if (!tree) { try { const r = await fetch('other.json'); if (!r.ok) throw 0; tree = await r.json(); } catch { box.innerHTML = '<p class="none">This page didn’t load. Check your connection and try again.</p>'; return {name: 'Other'}; } }
    const path = (id && find(id)) || [], x = path.at(-1), up = path.at(-2);
    if (x?.text) box.innerHTML = `<article class="read ${x.kind === 'poem' ? 'poem' : ''}"><h2>${esc(x.name)}</h2><p class="by">${esc(label(x))}</p>${x.text.map(s => `<p>${x.kind === 'poem' ? s.split('\n').map(l => `<span>${esc(l) || '&nbsp;'}</span>`).join('') : esc(s)}</p>`).join('')}</article>`;
    else { const items = x ? x.items : tree.items; box.innerHTML = items.length ? `<nav class="doors" aria-label="${esc(x?.name || 'Other')}">${items.map((y, i) => `<a href="#other-${esc(y.id)}" style="background:${FIELDS[(i + path.length) % FIELDS.length]}"><b>${esc(y.name)}</b><span>${esc(label(y))}</span></a>`).join('')}</nav>` : '<p class="none">Nothing here yet.</p>'; }
    box.scrollTop = 0;
    return {name: x?.name || 'Other', back: x && (up ? '#other-' + up.id : '#other'), backName: up?.name || 'Other'};
  };
}
