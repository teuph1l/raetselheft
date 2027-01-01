'use strict';
// Partybereich: zwei bis sechs Personen an einem Handy. Nutzt das Spielfenster aus duel.js.
// Mitspieler sind Profile (Zahl) oder Gäste mit Namen ('g:Oma').
const awake = on => { if (speicher && speicher.wach) speicher.wach(on); }; // Bildschirm anlassen, solange alle auf Papier schreiben
function group() {
  const p = loadRaw('party', []).filter(id => typeof id === 'string' || profiles.some(q => q.id === id));
  for (const id of [who.id, ...profiles.map(q => q.id), 'g:Gast 1', 'g:Gast 2', 'g:Gast 3']) if (p.length < (loadRaw('party', null) ? 2 : 3) && !p.includes(id)) p.push(id);
  return p;
}
function parties() {
  if (run) { run.persist(); run = null; }
  closeSheet(); page = 'party'; awake(false);
  document.body.removeAttribute('data-g'); document.body.style.removeProperty('--acc');
  const h = el('div', 'home'), bar = el('div', 'bar'), t = el('div', 'tiles'), row = el('div', 'crew'), p = group(), set = q => { storeRaw('party', q); parties(); };
  bar.append(backIcon('Zur Übersicht', home), el('div', '', '<h2>Party</h2><small>Alle spielen an diesem Handy</small>'));
  p.forEach((id, i) => {
    const c = el('button', '', `<i></i>${esc(pname(id))}`); c.style.setProperty('--c', SIDES[i]);
    c.onclick = () => openSheet(esc(pname(id)), p.length > 2 ? '' : 'Mindestens zwei Personen müssen mitspielen.', [['Weiter dabei', () => {}, 'main'],
      ...(i ? [['Eins nach vorn', () => { const q = [...p]; [q[i - 1], q[i]] = [q[i], q[i - 1]]; set(q); }]] : []), ...(p.length > 2 ? [['Spielt nicht mit', () => set(p.filter(q => q !== id)), 'plain']] : [])]);
    row.append(c);
  });
  if (p.length < 6) {
    const add = el('button', 'add', '+ Person');
    add.onclick = () => openSheet('Wer spielt noch mit?', '', [...profiles.filter(q => !p.includes(q.id)).map(q => [esc(q.name), () => set([...p, q.id])]),
      ['Gast mit Namen', () => nameSheet('Name des Gasts', `Gast ${p.length}`, name => { let n = name.replace(/[,|]/g, ' ').trim() || 'Gast'; while (p.some(q => pname(q) === n)) n += ' 2'; set([...p, 'g:' + n]); }, parties), 'main']]);
    row.append(add);
  }
  for (const g of PARTY) {
    const s = loadRaw('duel:save:' + g.id, null), c = el('button', 'tile'); theme(g, c);
    c.innerHTML = `<svg viewBox="0 0 68 68" aria-hidden="true">${g.art}</svg><b>${g.name}</b><span>${s ? 'Weiter: ' + s.players.map(i => esc(pname(i))).join(', ') : g.hint}</span>`;
    c.onclick = () => { theme(g); if (s) playDuel(g, s); else newDuel(g, p); }; t.append(c);
  }
  h.append(bar, row, t); app.replaceChildren(h);
}

const TOPICS = ['Stadt', 'Land', 'Fluss oder See', 'Tier', 'Beruf', 'Vorname', 'Pflanze', 'Essen', 'Getränk', 'Hobby', 'Film oder Serie', 'Promi', 'Automarke', 'Sportart', 'Im Kühlschrank', 'Im Badezimmer', 'Kleidung', 'Musikinstrument', 'Schimpfwort', 'Ausrede fürs Zuspätkommen', 'Grund zum Feiern', 'Geschenk', 'Im Wald', 'Am Strand', 'Farbe oder Muster', 'Werkzeug', 'Song', 'Märchenfigur', 'Das riecht komisch', 'Spielzeug'];
const topics = () => ['Stadt', 'Land', 'Fluss oder See', ...Logic.shuffle(TOPICS.slice(3)).slice(0, 3)];
const partyOf = (id, over) => ({ ...DUELS.find(g => g.id === id), bot: false, party: true, ...over });
const PARTY = [
partyOf('kniffel', { id: 'pkniffel', hint: 'Alle würfeln reihum' }),
partyOf('memory', { id: 'pmemory', hint: 'Alle suchen Paare' }),
{
  id: 'phang', party: true, name: 'Galgen&shy;männchen', color: '#54606b', hint: 'Eigene Wörter erfinden', art: GAMES.find(g => g.id === 'hang').art,
  levels: [['Kurz', 'Jeder erfindet 1 Wort'], ['Lang', 'Jeder erfindet 2 Wörter']],
  rules: 'Reihum denkt sich eine Person heimlich ein <b>Wort</b> aus und tippt es ein. Dann geht das Handy in die Runde, und alle anderen raten gemeinsam Buchstaben. Für <b>jeden falschen Buchstaben</b> bekommt die Person mit dem Wort einen Punkt. Nach acht Fehlern ist das Bild fertig. Wer am Ende die meisten Punkte hat, gewinnt.',
  create: (level, n) => ({ turn: 0, left: n * (level + 1), phase: 'set', word: '', tried: [], pts: Array(n).fill(0) }),
  mount(ui, s) {
    const MAX = 8, me = s.turn, say = text => ui.show(me, s.pts, text);
    if (s.phase === 'set') {
      const line = el('div', 'letters num'); ui.stage.append(line);
      keyboard(ui, 'de', c => { s.word = c ? (s.word + c).slice(0, 12) : s.word.slice(0, -1); draw(); });
      const ok = ui.tool('check', 'Fertig', () => { s.phase = 'guess'; s.tried = []; ui.remount(); });
      const draw = () => { const w = s.word.padEnd(4); line.style.setProperty('--n', w.length); line.innerHTML = [...w].map(c => `<span>${c.trim()}</span>`).join(''); ok.disabled = s.word.length < 3; ok.classList.toggle('on', !ok.disabled); say('Tippe dein Wort ein, 3 bis 12 Buchstaben'); };
      draw(); return ui.pass(me, 'Denk dir ein Wort aus. Alle anderen schauen weg.', () => {});
    }
    const show = hangBoard(ui); let over = false;
    const next = r => { over = true; const pts = Math.min(MAX, r.bad), word = s.word; s.pts[me] += pts; s.left--; draw();
      if (!s.left) return ui.end(ui.best(s.pts), `Das letzte Wort war <b>${word}</b>. ${ui.result(s.pts, 'Punkte')}`);
      s.turn = ui.next(me); s.phase = 'set'; s.word = ''; s.tried = []; sfx(r.won ? 'win' : 'lose'); ui.commit();
      ui.cover(r.won ? 'Erraten!' : 'Nicht erraten', `Das Wort war <b>${word}</b>. ${ui.names[me]} bekommt ${pts} ${pts === 1 ? 'Punkt' : 'Punkte'}.`, 'Weiter', () => ui.remount()); };
    const keys = hangKeys(ui, 'de', c => { if (over || s.tried.includes(c)) return; s.tried.push(c); sfx(s.word.includes(c) ? 'good' : 'bad'); const r = draw(); if (r.won || r.lost) next(r); else ui.commit(); });
    function draw() { const r = show(s.word, s.tried, MAX, over); keys(s.word, s.tried); say(`Das Wort kommt von <b>${ui.names[me]}</b>, noch ${MAX - r.bad} Fehler`); return r; }
    draw(); if (!s.tried.length) ui.cover('Gib das Handy in die Runde', `Alle außer ${ui.names[me]} raten jetzt gemeinsam.`, 'Los geht’s', () => {});
  }
},
{
  id: 'slf', party: true, awake: true, name: 'Stadt Land Fluss', color: '#1a7a50', hint: 'Mit Zettel und Stift',
  art: '<path d="M8 60V26l12-8 12 8v34z" fill="#fff"/><path d="M36 60c0-16 6-22 13-32 7 10 13 16 13 32z" fill="#fff" opacity=".55"/><path d="M13 32h5v6h-5zM22 32h5v6h-5zM13 44h5v6h-5zM22 44h5v6h-5z" fill="#1a7a50"/>',
  levels: [['Kurz', '3 Runden'], ['Normal', '5 Runden'], ['Lang', '8 Runden']],
  rules: 'Ihr braucht <b>Zettel und Stift</b>. Die App zieht einen Buchstaben, und alle schreiben zu jeder Kategorie ein Wort damit auf. Wer zuerst alles hat, ruft Stopp und tippt auf den Knopf. Sonst endet die Runde nach <b>90 Sekunden</b>. Dann vergleicht ihr: <b>20 Punkte</b>, wenn nur du etwas hast, <b>10</b> für ein eigenes Wort, <b>5</b>, wenn andere dasselbe haben. Tragt die Punkte ein, die App zählt zusammen.',
  create: (level, n) => ({ turn: 0, rounds: [3, 5, 8][level], round: 1, used: [], letter: '', left: 90, phase: 'ready', topics: topics(), pts: Array(n).fill(0), add: Array(n).fill(0) }),
  mount(ui, s) {
    const box = el('div', 'slf'); ui.stage.append(box);
    const list = `<ul>${s.topics.map(t => `<li>${t}</li>`).join('')}</ul>`, bar = text => ui.show(-1, s.pts, text);
    if (s.phase === 'ready') {
      box.innerHTML = `<p>Schreibt diese Kategorien auf euren Zettel:</p>${list}`; bar(`Runde ${s.round} von ${s.rounds}`);
      if (s.round === 1) ui.tool('reset', 'Andere Kategorien', () => { s.topics = topics(); ui.remount(); });
      ui.tool('check', 'Buchstabe ziehen', () => { const all = [...'ABCDEFGHIJKLMNOPRSTUVWZ'].filter(c => !s.used.includes(c)); s.letter = all[Math.floor(Math.random() * all.length)]; s.used.push(s.letter); s.left = 90; s.phase = 'run'; ui.remount(); }).classList.add('on');
      return;
    }
    if (s.phase === 'run') {
      const stop = () => { s.phase = 'score'; s.add.fill(0); ui.remount(); }, big = el('div', 'letter num', s.letter), time = el('div', 'count num'); box.append(big, time, el('div', '', list));
      const draw = () => { time.textContent = clock(s.left); time.classList.toggle('late', s.left <= 10); }; draw(); bar(`Runde ${s.round} von ${s.rounds}`);
      ui.tick(() => { s.left--; draw(); if (s.left <= 0) { buzz(); quiet = false; sfx('end'); stop(); } else if (s.left % 5 === 0) ui.commit(); });
      ui.tool('check', 'Stopp!', stop).classList.add('on'); return;
    }
    box.innerHTML = `<p>Buchstabe <b>${s.letter}</b>: Tragt eure Punkte ein</p>`;
    const max = s.topics.length * 20;
    ui.names.forEach((n, i) => {
      const row = el('div', 'points'), v = el('b', 'num'), b = (d, label) => { const e = el('button', '', d < 0 ? '−' : '+'); e.setAttribute('aria-label', label); e.onclick = () => { s.add[i] = Math.max(0, Math.min(max, s.add[i] + d)); v.textContent = s.add[i]; ui.commit(); }; return e; };
      row.style.setProperty('--c', SIDES[i]); v.textContent = s.add[i]; row.append(el('span', '', n), b(-5, `${n} 5 Punkte weniger`), v, b(5, `${n} 5 Punkte mehr`)); box.append(row);
    });
    bar(`Runde ${s.round} von ${s.rounds}`);
    ui.tool('check', s.round < s.rounds ? 'Nächste Runde' : 'Auswerten', () => {
      s.add.forEach((a, i) => { s.pts[i] += a; }); s.add.fill(0);
      if (s.round >= s.rounds) { bar(''); return ui.end(ui.best(s.pts), ui.result(s.pts, 'Punkte')); }
      s.round++; s.phase = 'ready'; ui.remount();
    }).classList.add('on');
  }
}];
