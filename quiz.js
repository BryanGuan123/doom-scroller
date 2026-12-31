// The Quiz tab: endless questions, and a list of them all. A missed question stays away for at least 3 hours, so it is no longer fresh.
// Known ones return after 1, 3, 7, 21, then 60 days.
// Saved for each question: b step, d when it is due, l last asked, r times right, w times wrong, m last missed, g the wrong answer given.
export function initQuiz({D, P, ORE, esc, plain}) {
  const box = document.getElementById('quiz'), DAY = 864e5, GAP = [0, 1, 3, 7, 21, 60], REST = 3 * 36e5;
  let mode = '', at = 0, bank, names, st = {}, day = {}, deck = null, show = 'missed', last = '', now, timer, shownAt = 0;
  try { st = JSON.parse(localStorage.getItem('quiz') || '{}'); day = JSON.parse(localStorage.getItem('quizday') || '{}') } catch {}
  // Older saves had no history: give their misses the same rest and a place in the list.
  for (const x of Object.values(st)) if (!x.l) { x.l = x.b ? x.d - GAP[x.b] * DAY : x.d; if (!x.b) { x.w = 1; x.m = x.d; x.d += REST } else x.r = 1 }
  const today = () => new Date().toLocaleDateString('en-CA');
  const save = () => { try { localStorage.setItem('quiz', JSON.stringify(st)); localStorage.setItem('quizday', JSON.stringify(day)) } catch {} };
  const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a };
  const fallback = d => d.timeline.flatMap(t => t.events.map(e => {
    let q = plain(e.text);
    for (const x of new Set([d.name, names[d.id], P[d.id]?.name])) if (x) q = q.replaceAll(x, '_____');
    return {deal: d.id, q: t.when + ': ' + q, why: plain(e.text)};
  }));
  function pick() {
    if (deck?.length) return {...deck.shift()};
    deck = null;
    const t = Date.now(), fresh = q => q.deal !== last, free = mix(bank);
    const first = f => free.find(q => fresh(q) && f(q)) || free.find(f);
    const due = q => st[q.q] && st[q.q].d <= t, isNew = q => !st[q.q];
    // Mostly due questions, with new ones mixed in. With neither left, whatever was asked longest ago.
    return {...((Math.random() < .3 && first(isNew)) || first(due) || first(isNew) || free.sort((a, b) => st[a.q].l - st[b.q].l).find(fresh) || free[0])};
  }
  const score = () => {
    const known = bank.filter(q => st[q.q]?.b > 0).length;
    return `<p class="score"><span>${day.d === today() && day.n ? `Today: ${day.r} right of ${day.n}` : 'Answer as many as you like'}</span><span>${known} of ${bank.length} known</span></p>`;
  };
  function ask() {
    now = pick(); last = now.deal; now.done = false;
    const all = D.deals.map(d => d.id).sort((a, b) => names[a].localeCompare(names[b]));
    // Up to 12 deals, every mine is a choice. Beyond that, the right one and 11 others.
    const some = new Set([now.deal, ...mix(all.filter(x => x !== now.deal)).slice(0, 11)]), mines = all.filter(x => some.has(x));
    now.opts = now.a ? mix([now.a, ...now.wrong]) : mines.map(x => names[x]); now.right = now.a || names[now.deal];
    draw();
  }
  function draw() {
    clearTimeout(timer);
    box.style.removeProperty('--o'); box.className = '';
    box.innerHTML = `${score()}<div class="ask" aria-live="polite">${now.a ? '' : '<p class="kind">Which mine?</p>'}<h2>${esc(now.q)}</h2></div>
      <div class="opts${now.a ? ' four' : ''}">${now.opts.map((o, i) => `<button type="button" data-i="${i}">${esc(o)}</button>`).join('')}<button type="button" class="idk" data-i="-1">I don’t know</button></div>`;
    box.scrollTop = 0;
  }
  function answer(i) {
    const ok = now.opts[i] === now.right, t = Date.now(), {opts, right} = now, s = st[now.q] || {b: 0, d: 0};
    now.done = true; shownAt = t;
    if (day.d !== today()) day = {d: today(), n: 0, r: 0};
    day.n++; if (ok) day.r++;
    if (!ok) { s.b = 0; s.d = t + REST; s.w = (s.w || 0) + 1; s.m = t; s.g = opts[i] || '' }
    else { s.r = (s.r || 0) + 1; if (s.d <= t) { s.b = Math.min(s.b + 1, 5); s.d = t + GAP[s.b] * DAY } }
    s.l = t; st[now.q] = s;
    save();
    // The page takes the mine's own colour, the same one its cards have.
    box.style.setProperty('--o', ORE[D.deals.findIndex(d => d.id === now.deal) % ORE.length]); box.className = 'lit';
    box.querySelector('.score').outerHTML = score();
    box.querySelectorAll('.opts button').forEach(b => { const j = +b.dataset.i; b.disabled = true; b.classList.add(opts[j] === right ? 'yes' : j === i ? 'no' : 'off') });
    box.querySelector('.ask').insertAdjacentHTML('beforeend', `<p class="why"><b>${ok ? 'Right' : esc(right)}.</b> ${esc(now.why)}</p>` +
      (ok ? '' : `<p class="act"><button type="button" class="go">Next question</button><a href="#deal-${esc(now.deal)}">Read the story</a></p>`));
    if (ok) timer = setTimeout(ask, 2200); else box.querySelector('.why').scrollIntoView({block: 'nearest'});
  }
  const missed = () => bank.filter(q => st[q.q]?.w).sort((a, b) => st[b.q].m - st[a.q].m);
  function menu() {
    clearTimeout(timer);
    const sets = {missed: ['Missed', missed()], known: ['Known', bank.filter(q => st[q.q]?.b > 0)], fresh: ['Not asked', bank.filter(q => !st[q.q])], all: ['All', bank]};
    const list = sets[show][1], open = missed().filter(q => !st[q.q].b), none = {missed: 'No misses yet. Questions you get wrong will be listed here.', known: 'Nothing here yet. Questions you get right will be listed here.', fresh: 'You’ve been asked every question.'};
    const note = q => { const s = st[q.q]; if (!s) return 'Not asked yet'; const w = s.w ? `Missed ${s.w === 1 ? 'once' : s.w + ' times'}` : ''; return s.b ? (w ? w + ', right since' : 'Known') : w };
    box.className = 'menu'; box.style.removeProperty('--o');
    box.innerHTML = `<div class="sets" role="group" aria-label="Which questions">${Object.entries(sets).map(([k, [l, a]]) => `<button type="button" data-set="${k}" aria-pressed="${k === show}">${l} ${a.length}</button>`).join('')}</div>` +
      (show === 'missed' && open.length ? `<button type="button" class="go" data-drill>Practise ${open.length === 1 ? 'this miss' : open.length + ' misses'} now</button>` : '') +
      (list.length ? list.map(q => `<details style="--o:${ORE[D.deals.findIndex(d => d.id === q.deal) % ORE.length]}"><summary><b>${esc(q.q)}</b><span>${note(q)}</span></summary><div><p><b>${esc(q.a || names[q.deal])}.</b> ${esc(q.why)}</p>${st[q.q]?.w && st[q.q].g ? `<p>You said: ${esc(st[q.q].g)}</p>` : ''}<p><a href="#deal-${esc(q.deal)}">Read the story</a></p></div></details>`).join('') : `<p class="empty">${none[show]}</p>`);
  }
  box.addEventListener('click', e => {
    if (mode === 'list') {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.set) { show = b.dataset.set; menu(); box.scrollTop = 0 }
      else { deck = mix(missed().filter(q => !st[q.q].b)); now = null; location.hash = 'quiz' }
      return;
    }
    if (!now || e.target.closest('a')) return;
    if (now.done) { if (Date.now() - shownAt > 350) ask(); return }
    const b = e.target.closest('.opts button'); if (b) answer(+b.dataset.i);
  });
  return async to => {
    if (mode === 'list') at = box.scrollTop;
    const was = mode; mode = to; clearTimeout(timer); if (now?.done) now = null;
    if (!to) return;
    try {
      if (!bank) {
        const r = await fetch('quiz.json'); if (!r.ok) throw 0; const j = await r.json();
        names = Object.fromEntries(D.deals.map(d => [d.id, j.names[d.id] || d.name]));
        const has = new Set(j.questions.map(q => q.deal));
        bank = [...j.questions.filter(q => names[q.deal]), ...D.deals.filter(d => !has.has(d.id)).flatMap(fallback)];
      }
      if (mode === 'list') { menu(); box.scrollTop = at }
      else if (mode && (!now || was === 'list')) now ? draw() : ask();
    } catch (e) { console.error(e); box.innerHTML = '<p class="none">The quiz didn’t load. Check your connection, then open this tab again.</p>' }
  };
}
