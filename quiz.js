// The Quiz tab: endless questions, and a list of them all. A missed question stays away for at least 3 hours, so it is no longer fresh.
// Known ones return after 1, 3, 7, 21, then 60 days.
// Mines can be chosen: with several, only those are asked and offered. With one, its clues become yes-or-no questions mixed with clues from other mines.
// Saved for each question: b step, d when it is due, l last asked, r times right, w times wrong, m last missed, g the wrong answer given.
export function initQuiz({D, P, ORE, esc, plain}) {
  const box = document.getElementById('quiz'), DAY = 864e5, GAP = [0, 1, 3, 7, 21, 60], REST = 3 * 36e5;
  let mode = '', at = 0, bank, names, st = {}, day = {}, deck = null, show = 'missed', last = '', now, shownAt = 0, sel = new Set(), drawn = '';
  try { st = JSON.parse(localStorage.getItem('quiz') || '{}'); day = JSON.parse(localStorage.getItem('quizday') || '{}'); sel = new Set(JSON.parse(localStorage.getItem('quizmines') || '[]')) } catch {}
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
  const byName = () => D.deals.map(d => d.id).sort((a, b) => names[a].localeCompare(names[b]));
  const chosen = () => sel.size ? bank.filter(q => sel.has(q.deal)) : bank;
  // A yes-or-no question is saved apart, so an easy yes does not count as knowing the clue.
  const key = q => q.yn ? '=' + q.q : q.q;
  const pool = () => sel.size === 1 ? chosen().map(q => q.a ? q : {...q, yn: true}) : chosen();
  const picked = () => !sel.size ? `All ${D.deals.length} mines` : sel.size <= 2 ? byName().filter(x => sel.has(x)).map(x => names[x]).join(' and ') : sel.size + ' mines';
  const chooser = () => `<a class="mines" href="#quiz-mines"><span>${esc(picked())}</span><b>Change</b></a>`;
  // Companies that own two or more mines today, as a quick way to choose them together.
  const groups = () => {
    const own = {};
    for (const l of D.links) {
      if (l.past) continue;
      const m = [l.from, l.to].find(x => P[x]?.floor === 'mines'), c = [l.from, l.to].find(x => P[x]?.floor === 'companies');
      if (m && c) for (const d of l.deals.split(',').map(x => x.trim())) if (names[d]) (own[c] ||= new Set()).add(d);
    }
    return Object.entries(own).filter(([, s]) => s.size > 1).map(([c, s]) => [P[c].name, [...s]]).sort((a, b) => a[0].localeCompare(b[0]));
  };
  function pick() {
    if (deck?.length) return {...deck.shift()};
    deck = null;
    const t = Date.now(), fresh = q => q.deal !== last, free = mix(pool());
    const first = f => free.find(q => fresh(q) && f(q)) || free.find(f);
    const due = q => st[key(q)] && st[key(q)].d <= t, isNew = q => !st[key(q)];
    // Mostly due questions, with new ones mixed in. With neither left, whatever was asked longest ago.
    return {...((Math.random() < .3 && first(isNew)) || first(due) || first(isNew) || free.sort((a, b) => st[key(a)].l - st[key(b)].l).find(fresh) || free[0])};
  }
  const score = () => {
    const all = pool(), known = all.filter(q => st[key(q)]?.b > 0).length;
    return `<p class="score"><span>${day.d === today() && day.n ? `Today: ${day.r} right of ${day.n}` : 'Answer as many as you like'}</span><span>${known} of ${all.length} known</span></p>`;
  };
  function ask() {
    now = pick(); last = now.deal; now.done = false;
    if (now.yn) {
      now.name = names[now.deal];
      // Half the time the clue is from another mine. Those are not saved.
      if (Math.random() < .5) now = {...mix(bank.filter(q => !q.a && q.deal !== now.deal))[0], yn: true, decoy: true, name: now.name, done: false};
      now.opts = ['Yes', 'No']; now.right = now.decoy ? 'No' : 'Yes';
      return draw();
    }
    const all = byName().filter(x => sel.size < 2 || sel.has(x));
    // Up to 12 deals, every mine is a choice. Beyond that, the right one and 11 others.
    const some = new Set([now.deal, ...mix(all.filter(x => x !== now.deal)).slice(0, 11)]), mines = all.filter(x => some.has(x));
    now.opts = now.a ? mix([now.a, ...now.wrong]) : mines.map(x => names[x]); now.right = now.a || names[now.deal];
    draw();
  }
  function draw() {
    box.style.removeProperty('--o'); box.className = ''; drawn = 'ask';
    box.innerHTML = `${chooser()}${score()}<div class="ask" aria-live="polite">${now.a ? '' : `<p class="kind">${now.yn ? `Is this ${esc(now.name)}?` : 'Which mine?'}</p>`}<h2>${esc(now.q)}</h2></div>
      <div class="opts${now.a ? ' four' : ''}">${now.opts.map((o, i) => `<button type="button" data-i="${i}">${esc(o)}</button>`).join('')}<button type="button" class="idk" data-i="-1">I don’t know</button></div>`;
    box.scrollTop = 0;
  }
  function answer(i) {
    const ok = now.opts[i] === now.right, t = Date.now(), {opts, right} = now;
    now.done = true; shownAt = t;
    if (day.d !== today()) day = {d: today(), n: 0, r: 0};
    day.n++; if (ok) day.r++;
    const mark = (k, given) => {
      const s = st[k] || {b: 0, d: 0};
      if (!ok) { s.b = 0; s.d = t + REST; s.w = (s.w || 0) + 1; s.m = t; s.g = given }
      else { s.r = (s.r || 0) + 1; if (s.d <= t) { s.b = Math.min(s.b + 1, 5); s.d = t + GAP[s.b] * DAY } }
      s.l = t; st[k] = s;
    };
    if (!now.decoy) {
      mark(key(now), opts[i] || '');
      // A missed clue also belongs in the list of misses.
      if (now.yn && !ok) mark(now.q, i < 0 ? '' : 'Not ' + now.name);
    }
    save();
    // The page takes the mine's own colour, the same one its cards have.
    box.style.setProperty('--o', ORE[D.deals.findIndex(d => d.id === now.deal) % ORE.length]); box.className = 'lit';
    box.querySelector('.score').outerHTML = score();
    box.querySelectorAll('.opts button').forEach(b => { const j = +b.dataset.i; b.disabled = true; b.classList.add(opts[j] === right ? 'yes' : j === i ? 'no' : 'off') });
    box.querySelector('.ask').insertAdjacentHTML('beforeend', `<p class="why"><b>${ok ? 'Right' : now.yn ? right : esc(right)}.</b> ${now.decoy ? `This is ${esc(names[now.deal])}. ` : ''}${esc(now.why)}</p>` +
      `<p class="act"><button type="button" class="go">Next question</button><a href="#deal-${esc(now.deal)}">Read the story</a></p>`);
    // The answer stays until the reader taps.
    box.querySelector('.why').scrollIntoView({block: 'nearest'});
  }
  const missed = () => chosen().filter(q => st[q.q]?.w).sort((a, b) => st[b.q].m - st[a.q].m);
  function menu() {
    const sets = {missed: ['Missed', missed()], known: ['Known', chosen().filter(q => st[q.q]?.b > 0)], fresh: ['Not asked', chosen().filter(q => !st[q.q])], all: ['All', chosen()]};
    const list = sets[show][1], open = missed().filter(q => !st[q.q].b), none = {missed: 'No misses yet. Questions you get wrong will be listed here.', known: 'Nothing here yet. Questions you get right will be listed here.', fresh: 'You’ve been asked every question.'};
    const note = q => { const s = st[q.q]; if (!s) return 'Not asked yet'; const w = s.w ? `Missed ${s.w === 1 ? 'once' : s.w + ' times'}` : ''; return s.b ? (w ? w + ', right since' : 'Known') : w };
    box.className = 'menu'; box.style.removeProperty('--o'); drawn = 'list';
    box.innerHTML = chooser() + `<div class="sets" role="group" aria-label="Which questions">${Object.entries(sets).map(([k, [l, a]]) => `<button type="button" data-set="${k}" aria-pressed="${k === show}">${l} ${a.length}</button>`).join('')}</div>` +
      (show === 'missed' && open.length ? `<button type="button" class="go" data-drill>Practise ${open.length === 1 ? 'this miss' : open.length + ' misses'} now</button>` : '') +
      (list.length ? list.map(q => `<details style="--o:${ORE[D.deals.findIndex(d => d.id === q.deal) % ORE.length]}"><summary><b>${esc(q.q)}</b><span>${note(q)}</span></summary><div><p><b>${esc(q.a || names[q.deal])}.</b> ${esc(q.why)}</p>${st[q.q]?.w && st[q.q].g ? `<p>You said: ${esc(st[q.q].g)}</p>` : ''}<p><a href="#deal-${esc(q.deal)}">Read the story</a></p></div></details>`).join('') : `<p class="empty">${none[show]}</p>`);
  }
  function choose() {
    const on = ids => ids.every(x => sel.has(x)), btn = (label, ids, attr) => `<button type="button" ${attr} aria-pressed="${on(ids)}">${esc(label)}</button>`;
    const gs = groups(), n = sel.size;
    box.className = 'menu pickm'; box.style.removeProperty('--o'); drawn = 'mines';
    box.innerHTML = `<h3>By company</h3><div class="chips">${gs.map(([c, ids], i) => btn(`${c} (${ids.length})`, ids, `data-g="${i}"`)).join('')}</div>` +
      `<h3>By mine</h3><div class="chips">${byName().map(x => btn(names[x], [x], `data-m="${esc(x)}"`)).join('')}</div>` +
      `<div class="bar"><button type="button" data-clear${n ? '' : ' disabled'}>Clear</button><button type="button" class="go" data-start>${n ? `Quiz ${n === 1 ? esc(names[[...sel][0]]) : n + ' mines'}` : 'Quiz all mines'}</button></div>`;
  }
  function toggle(b) {
    if (b.dataset.m) sel.has(b.dataset.m) ? sel.delete(b.dataset.m) : sel.add(b.dataset.m);
    else if (b.dataset.g) { const ids = groups()[+b.dataset.g][1], off = ids.every(x => sel.has(x)); ids.forEach(x => off ? sel.delete(x) : sel.add(x)) }
    else sel.clear();
    try { localStorage.setItem('quizmines', JSON.stringify([...sel])) } catch {}
    now = deck = null;
    const top = box.scrollTop, k = b.dataset.m ? `[data-m="${b.dataset.m}"]` : b.dataset.g ? `[data-g="${b.dataset.g}"]` : '[data-start]';
    choose(); box.scrollTop = top; box.querySelector(k)?.focus({preventScroll: true});
  }
  box.addEventListener('click', e => {
    if (mode === 'mines') { const b = e.target.closest('button'); if (b) 'start' in b.dataset ? location.hash = 'quiz' : toggle(b); return }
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
    mode = to; if (now?.done) now = null;
    if (!to) return;
    try {
      if (!bank) {
        const r = await fetch('quiz.json'); if (!r.ok) throw 0; const j = await r.json();
        names = Object.fromEntries(D.deals.map(d => [d.id, j.names[d.id] || d.name]));
        sel = new Set([...sel].filter(x => names[x]));
        const has = new Set(j.questions.map(q => q.deal));
        bank = [...j.questions.filter(q => names[q.deal]), ...D.deals.filter(d => !has.has(d.id)).flatMap(fallback)];
      }
      if (mode === 'list') { menu(); box.scrollTop = at }
      else if (mode === 'mines') { choose(); box.scrollTop = 0 }
      else if (mode && (!now || drawn !== 'ask')) now ? draw() : ask();
    } catch (e) { console.error(e); box.innerHTML = '<p class="none">The quiz didn’t load. Check your connection, then open this tab again.</p>' }
  };
}
