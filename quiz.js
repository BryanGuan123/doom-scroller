// The Quiz tab: endless questions. Missed ones return a few questions later, known ones after 1, 3, 7, 21, then 60 days.
export function initQuiz({D, P, ORE, esc, plain}) {
  const box = document.getElementById('quiz'), DAY = 864e5, GAP = [0, 1, 3, 7, 21, 60];
  let bank, names, st = {}, day = {}, again = [], n = 0, last = '', now, timer, shownAt = 0;
  try { st = JSON.parse(localStorage.getItem('quiz') || '{}'); day = JSON.parse(localStorage.getItem('quizday') || '{}') } catch {}
  const today = () => new Date().toLocaleDateString('en-CA');
  const save = () => { try { localStorage.setItem('quiz', JSON.stringify(st)); localStorage.setItem('quizday', JSON.stringify(day)) } catch {} };
  const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a };
  const fallback = d => d.timeline.flatMap(t => t.events.map(e => {
    let q = plain(e.text);
    for (const x of new Set([d.name, names[d.id], P[d.id]?.name])) if (x) q = q.replaceAll(x, '_____');
    return {deal: d.id, q: t.when + ': ' + q, why: plain(e.text)};
  }));
  function pick() {
    const t = Date.now(), waiting = new Set(again.map(a => a.q.q)), fresh = q => q.deal !== last;
    const i = again.findIndex(a => a.at <= n && fresh(a.q));
    if (i >= 0) { const a = again.splice(i, 1)[0]; return {...a.q, round: a.round} }
    const free = mix(bank.filter(q => !waiting.has(q.q))), first = f => free.find(q => fresh(q) && f(q)) || free.find(f);
    const due = q => st[q.q] && st[q.q].d <= t, isNew = q => !st[q.q];
    // Mostly due questions, with new ones mixed in.
    return (Math.random() < .3 && first(isNew)) || first(due) || first(isNew) ||
      free.sort((a, b) => st[a.q].d - st[b.q].d).find(fresh) || free[0] || again.shift().q;
  }
  const score = () => {
    const known = bank.filter(q => st[q.q]?.b > 0).length;
    return `<p class="score"><span>${day.d === today() && day.n ? `Today: ${day.r} right of ${day.n}` : 'Answer as many as you like'}</span><span>${known} of ${bank.length} known</span></p>`;
  };
  function ask() {
    clearTimeout(timer); now = pick(); last = now.deal; now.done = false;
    const all = D.deals.map(d => d.id).sort((a, b) => names[a].localeCompare(names[b]));
    // Up to 12 deals, every mine is a choice. Beyond that, the right one and 11 others.
    const some = new Set([now.deal, ...mix(all.filter(x => x !== now.deal)).slice(0, 11)]), mines = all.filter(x => some.has(x));
    now.opts = now.a ? mix([now.a, ...now.wrong]) : mines.map(x => names[x]); now.right = now.a || names[now.deal];
    box.style.removeProperty('--o'); box.className = '';
    box.innerHTML = `${score()}<div class="ask" aria-live="polite">${now.a ? '' : '<p class="kind">Which mine?</p>'}<h2>${esc(now.q)}</h2></div>
      <div class="opts${now.a ? ' four' : ''}">${now.opts.map((o, i) => `<button type="button" data-i="${i}">${esc(o)}</button>`).join('')}<button type="button" class="idk" data-i="-1">I don’t know</button></div>`;
    box.scrollTop = 0;
  }
  function answer(i) {
    const ok = now.opts[i] === now.right, key = now.q, s = st[key], t = Date.now(), {round, opts, right, done, ...q} = now;
    now.done = true; n++; shownAt = t;
    if (day.d !== today()) day = {d: today(), n: 0, r: 0};
    day.n++; if (ok) day.r++;
    if (!ok) { st[key] = {b: 0, d: t}; again.push({q, at: n + 5, round: 1}) }
    else if (round === 1) { again.push({q, at: n + 15, round: 2}) }
    else if (!s || s.d <= t) { const b = Math.min((s?.b || 0) + 1, 5); st[key] = {b, d: t + GAP[b] * DAY} }
    save();
    // The page takes the mine's own colour, the same one its cards have.
    box.style.setProperty('--o', ORE[D.deals.findIndex(d => d.id === now.deal) % ORE.length]); box.className = 'lit';
    box.querySelector('.score').outerHTML = score();
    box.querySelectorAll('.opts button').forEach(b => { const j = +b.dataset.i; b.disabled = true; b.classList.add(opts[j] === right ? 'yes' : j === i ? 'no' : 'off') });
    box.querySelector('.ask').insertAdjacentHTML('beforeend', `<p class="why"><b>${ok ? 'Right' : esc(right)}.</b> ${esc(now.why)}</p>` +
      (ok ? '' : `<p class="act"><button type="button" class="go">Next question</button><a href="#deal-${esc(now.deal)}">Read the story</a></p>`));
    if (ok) timer = setTimeout(ask, 2200); else box.querySelector('.why').scrollIntoView({block: 'nearest'});
  }
  box.addEventListener('click', e => {
    if (!now || e.target.closest('a')) return;
    if (now.done) { if (Date.now() - shownAt > 350) ask(); return }
    const b = e.target.closest('.opts button'); if (b) answer(+b.dataset.i);
  });
  return async open => {
    if (!open) { clearTimeout(timer); if (now?.done) now = null; return }
    try {
      if (!bank) {
        const r = await fetch('quiz.json'); if (!r.ok) throw 0; const j = await r.json();
        names = Object.fromEntries(D.deals.map(d => [d.id, j.names[d.id] || d.name]));
        const has = new Set(j.questions.map(q => q.deal));
        bank = [...j.questions.filter(q => names[q.deal]), ...D.deals.filter(d => !has.has(d.id)).flatMap(fallback)];
      }
      if (!now) ask();
    } catch (e) { console.error(e); box.innerHTML = '<p class="none">The quiz didn’t load. Check your connection, then open this tab again.</p>' }
  };
}
