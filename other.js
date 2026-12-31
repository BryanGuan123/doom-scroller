// The Other tab. Draws whatever tree other.json holds: doors open onto more doors, or onto something to read.
const FIELDS = ['#c2385f', '#1787a3', '#d9a21b', '#5b4fc9', '#d9641e', '#349152'];
export function initOther({esc}) {
  const box = document.getElementById('other'); let tree = null;
  const find = (id, items = tree.items, path = []) => { for (const x of items) { if (x.id === id) return [...path, x]; const p = x.items && find(id, x.items, [...path, x]); if (p) return p; } return null; };
  const pieces = x => x.items ? x.items.reduce((n, y) => n + pieces(y), 0) : 1;
  const label = x => x.items ? (n => n ? `${n} to read` : 'Nothing here yet')(pieces(x)) : [x.by, x.year].filter(Boolean).join(', ');
  const paragraphs = (text, lines) => text.map(s => `<p>${lines ? s.split('\n').map(l => `<span>${esc(l) || '&nbsp;'}</span>`).join('') : esc(s)}</p>`).join('');
  const safeLink = url => { try { const u = new URL(url); return u.protocol === 'https:' ? u.href : null; } catch { return null; } };
  const folded = (title, text, lines = false) => text?.length ? `<details style="margin:24px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)"><summary style="min-height:44px;padding:11px 0;cursor:pointer;font:700 17px/1.4 Archivo,Arial,sans-serif">${esc(title)}</summary>${paragraphs(text, lines)}</details>` : '';
  const linkedText = x => { const u = safeLink(x.sources?.[0]?.url); return u ? `<p><a href="${esc(u)}" target="_blank" rel="noopener noreferrer" style="font-weight:600;display:inline-flex;align-items:center;min-height:44px">Read the original Chinese text</a></p><p style="font-size:15px;color:var(--soft)">The original is linked rather than reproduced here.</p>` : ''; };
  // A poem whose translation matches it line for line is shown side by side; anything else keeps the fold-out translation.
  const lines = s => s.split('\n');
  const paired = x => x.kind === 'poem' && x.text?.length && x.translation?.length === x.text.length && x.text.every((s, i) => lines(s).length === lines(x.translation[i]).length);
  const sideBySide = x => `<div class="pair" tabindex="0" role="region" aria-label="${esc(x.name)}, with English beside each line"><div>${x.text.map((s, i) => { const en = lines(x.translation[i]); return lines(s).map((l, n) => `<p class="${n || !i ? '' : 'gap'}"><span lang="${esc(x.lang || 'en')}">${esc(l)}</span><span lang="en">${esc(en[n])}</span></p>`).join(''); }).join('')}</div></div>`;
  // Prose with a matching translation: the English sits under each paragraph.
  const under = x => x.kind === 'prose' && x.translation?.length === x.text?.length;
  const stacked = x => x.text.map((s, i) => `<p class="orig" lang="${esc(x.lang || 'en')}">${esc(s)}</p><p class="en" lang="en">${esc(x.translation[i])}</p>`).join('');
  const extras = x => {
    const note = x.note ? `<h3 style="font:700 17px/1.4 Archivo,Arial,sans-serif;margin:24px 0 8px">Background</h3><p>${esc(x.note)}</p>` : '';
    const variants = x.variants ? `<h3 style="font:700 17px/1.4 Archivo,Arial,sans-serif;margin:24px 0 8px">Text variants</h3><p>${esc(x.variants)}</p>` : '';
    const translation = (paired(x) || under(x)) && !x.externalText ? '' : folded('English translation', x.translation, x.kind === 'poem');
    const summary = folded('English summary', x.summary);
    const sources = (x.sources || []).map(s => { const u = safeLink(s.url); return u ? `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s.name || u)}</a></li>` : ''; }).filter(Boolean);
    const links = sources.length ? `<h3 style="font:700 17px/1.4 Archivo,Arial,sans-serif;margin:24px 0 8px">Sources</h3><ul style="padding-left:1.3em;overflow-wrap:anywhere">${sources.join('')}</ul>` : '';
    return note + variants + translation + summary + links;
  };
  // Returns the name of the page, and the link and name of the door behind it.
  return async function open(id) {
    if (!tree) { try { const r = await fetch('other.json'); if (!r.ok) throw 0; tree = await r.json(); } catch { box.innerHTML = '<p class="none">This page didn’t load. Check your connection and try again.</p>'; return {name: 'Other'}; } }
    const path = (id && find(id)) || [], x = path.at(-1), up = path.at(-2);
    // A passage kept in its own plain text file: a blank line starts a new paragraph.
    if (x?.textFile && !x.text) {
      const at = location.hash;
      try { const r = await fetch(x.textFile); if (!r.ok) throw 0; x.text = (await r.text()).trim().split(/\r?\n\s*\n/).map(s => s.trim()).filter(Boolean); }
      catch { if (location.hash === at) box.innerHTML = '<p class="none">This passage didn’t load. Check your connection and try again.</p>'; return {name: x.name, back: up ? '#other-' + up.id : '#other', backName: up?.name || 'Other'}; }
      if (location.hash !== at) return open(decodeURIComponent(location.hash.slice(1)).replace(/^other-?/, ''));
    }
    if (x?.text) box.innerHTML = `<article class="read ${x.kind === 'poem' ? 'poem' : ''}"><h2>${esc(x.name)}</h2><p class="by">${esc(label(x))}</p>${x.externalText ? linkedText(x) : paired(x) ? sideBySide(x) : under(x) ? stacked(x) : `<div lang="${esc(x.lang || 'en')}">${paragraphs(x.text, x.kind === 'poem')}</div>`}${extras(x)}</article>`;
    else { const items = x ? x.items : tree.items; box.innerHTML = items.length ? `<nav class="doors" aria-label="${esc(x?.name || 'Other')}">${items.map((y, i) => `<a href="#other-${esc(y.id)}" style="--o:${FIELDS[(i + path.length) % FIELDS.length]}"><b>${esc(y.name)}</b><span>${esc(label(y))}</span></a>`).join('')}</nav>` : '<p class="none">Nothing here yet.</p>'; }
    box.scrollTop = 0;
    return {name: x?.name || 'Other', back: x && (up ? '#other-' + up.id : '#other'), backName: up?.name || 'Other'};
  };
}
