'use strict';
// Bereich "Zu zweit": zwei Personen an einem Handy oder eine gegen den Computer (bot.js).
// Jedes Spiel: create(level) liefert den Zustand mit turn (0/1), mount(ui, s) zeichnet und nimmt Eingaben an.
const GUEST = -1, SIDES = ['#2b62d9', '#d9541e', '#1f8a5b', '#8a4fd0', '#b8860b', '#c2417c'];
const CPU = ['leicht', 'mittel', 'stark'], cpu = id => id < GUEST ? GUEST - 1 - id : -1, cpuId = level => GUEST - 1 - level; // Computer-Stufen haben die Kennungen -2, -3, -4
const pname = id => typeof id === 'string' ? id.slice(2) : cpu(id) >= 0 ? `Computer (${CPU[cpu(id)]})` : id === GUEST ? 'Gast' : (profiles.find(p => p.id === id) || { name: 'Gast' }).name;
const exists = id => id === GUEST || cpu(id) >= 0 || profiles.some(p => p.id === id);
function pair() { // zuletzt gewählte Spieler, sonst aktuelles Profil gegen ein anderes oder den Gast
  const p = loadRaw('duel:pair', null);
  if (p && p.every(exists) && p[0] !== p[1]) return p;
  const other = profiles.find(q => q !== who);
  return [who.id, other ? other.id : GUEST];
}
// Siege je Paarung und Spiel, unabhängig von der Reihenfolge der Spieler
const pairKey = p => p.length === 2 && p.every(Number.isFinite) ? [...p].sort((a, b) => a - b).join(',') : p.map(String).sort().join('|'); // Gruppen und Gäste mit Namen (g:...) mit |
function wins(p, gid) { // [Siege A, Siege B], ohne gid über alle Spiele
  const s = loadRaw('duel:score', {})[pairKey(p)] || {};
  return p.map(id => Object.entries(s).reduce((n, [g, w]) => n + (!gid || g === gid ? w[id] || 0 : 0), 0));
}
function addWin(p, gid, id) {
  const all = loadRaw('duel:score', {}), s = all[pairKey(p)] = all[pairKey(p)] || {}, g = s[gid] = s[gid] || {};
  g[id] = (g[id] || 0) + 1; storeRaw('duel:score', all);
}
function forgetPlayer(id) { // beim Löschen eines Profils
  const all = loadRaw('duel:score', {});
  for (const k of Object.keys(all)) if (k.split(/[,|]/).includes(String(id))) delete all[k];
  storeRaw('duel:score', all); storeRaw('duel:pair', null);
  storeRaw('party', loadRaw('party', []).filter(q => q !== id));
  for (const g of [...DUELS, ...PARTY]) { const s = loadRaw('duel:save:' + g.id, null), p = s && (s.players || s.race.players); if (p && p.includes(id)) storeRaw('duel:save:' + g.id, null); }
}
const scoreText = (p, gid) => { const [a, b] = wins(p, gid); return a || b ? `${a} : ${b}` : ''; };
const backIcon = (label, act) => { const b = el('button', 'icon', '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'); b.setAttribute('aria-label', label); b.onclick = act; return b; };

function duels() {
  if (run) { run.persist(); run = null; }
  closeSheet(); page = 'duel'; awake(false);
  document.body.removeAttribute('data-g'); document.body.style.removeProperty('--acc');
  const h = el('div', 'home'), bar = el('div', 'bar'), t = el('div', 'tiles'), p = pair(), [a, b] = wins(p), vs = el('div', 'versus');
  bar.append(backIcon('Zur Übersicht', home), el('div', '', '<h2>Zu zweit</h2>'));
  p.forEach((id, i) => {
    const c = el('button', '', cpu(id) < 0 ? `<b>${esc(pname(id))}</b><small>ändern</small>` : `<b>Computer</b><small>${CPU[cpu(id)]}, ändern</small>`); c.style.setProperty('--c', SIDES[i]);
    c.onclick = () => choosePlayer(i); vs.append(c);
    if (!i) vs.append(el('span', 'num', `${a} : ${b}`));
  });
  for (const g of pinned(DUELS, 'd:')) {
    const s = loadRaw('duel:save:' + g.id, null), c = el('button', 'tile'), score = scoreText(p, g.id); theme(g, c);
    c.disabled = !s && !g.bot && p.some(id => cpu(id) >= 0);
    const sub = c.disabled ? 'Nur für zwei Personen' : s ? 'Weiter: ' + (s.players || s.race.players).map(i => esc(pname(i))).join(' gegen ') : score ? `Stand ${score}` : g.hint;
    c.innerHTML = `<svg viewBox="0 0 68 68" aria-hidden="true">${g.art}</svg><b>${g.name.replace('kästchen', '&shy;kästchen')}</b><span>${sub}</span>`;
    c.onclick = () => { theme(g); if (!s) g.open ? g.open() : newDuel(g); else if (g.open) g.open(s); else playDuel(g, s); };
    t.append(withStar(c, 'd:' + g.id, duels));
  }
  const at = Math.max(...p.map(cpu)), solo = el('button', 'opt plain solo', at < 0 ? 'Gegen den Computer spielen' : 'Stärke des Computers ändern');
  solo.onclick = () => openSheet('Wie stark soll der Computer sein?', 'Siege werden für jede Stärke getrennt gezählt.', CPU.map((name, l) => [name[0].toUpperCase() + name.slice(1), () => {
    storeRaw('duel:pair', at < 0 ? [p[0] === GUEST ? who.id : p[0], cpuId(l)] : p.map(id => cpu(id) < 0 ? id : cpuId(l))); duels();
  }, '', l === at ? 'spielt gerade' : '']));
  h.append(bar, vs, solo, t); app.replaceChildren(h);
}
function choosePlayer(i) {
  const p = pair(), set = id => { const q = [...p]; if (q[1 - i] === id || (cpu(id) >= 0 && cpu(q[1 - i]) >= 0)) q[1 - i] = p[i]; q[i] = id; storeRaw('duel:pair', q); duels(); };
  openSheet(i ? 'Wer spielt als Zweites?' : 'Wer spielt als Erstes?', 'Siege werden für jede Paarung getrennt gezählt.', [
    ...[...profiles.map(q => q.id), GUEST, ...CPU.map((_, l) => cpuId(l))].map(id => [esc(pname(id)), () => set(id), '', p.includes(id) ? 'spielt mit' : '']),
    ['Neues Profil', () => nameSheet('Neues Profil', `Spieler ${profiles.length + 1}`, name => { const q = { id: Date.now(), name }; profiles.push(q); storeRaw('profiles', profiles); set(q.id); }, duels), 'main']]);
}
function newDuel(g, players = pair()) {
  const go = level => { run = null; playDuel(g, { level, players, state: g.create(level, players.length) }); };
  if (!g.levels) return go(0);
  openSheet(g.name, run && run.active ? 'Eure laufende Partie wird dabei ersetzt.' : g.extra ? 'Wählt eine Stufe.' : 'Wählt eine Größe.', [...(g.extra ? g.extra(() => newDuel(g, players)) : []), ...g.levels.map(([name, desc], l) => [name, () => go(l), '', desc])]);
}

function curtain(root, name, text, act, button = `Ich bin ${name}`, title = `Jetzt ist ${name} dran`) { // verdeckt alles, bis das Handy übergeben ist
  const c = el('div', 'curtain', `<h2>${title}</h2><p>${text}</p>`), b = el('button', 'opt main', button);
  b.onclick = () => { c.remove(); act(); };
  c.append(b); root.append(c);
}

function playDuel(g, save) {
  theme(g);
  const root = el('div', 'game duel'), bar = el('div', 'bar'), info = el('div', 'info players'), msg = el('div', 'msg'), stage = el('div', 'stage'), tools = el('div', 'tools');
  const bots = save.players.map(cpu), solo = Math.max(...bots) >= 0, names = save.players.map((id, i) => bots[i] >= 0 ? 'Der Computer' : esc(pname(id))), short = names.map((n, i) => bots[i] >= 0 ? 'Computer' : n);
  const many = names.length > 2, leave = g.party ? parties : duels; awake(!!g.awake);
  const sub = el('small', '', [...(g.levels ? [g.levels[save.level][0]] : []), solo ? `Computer ${CPU[Math.max(...bots)]}` : g.levels ? '' : g.party ? 'Party' : 'Zu zweit'].filter(Boolean).join(' · ')), title = el('div');
  const rules = () => openSheet('So geht’s', g.rules, [['Verstanden', () => {}, 'main']]);
  const icon = (label, path, act) => { const b = el('button', 'icon', `<svg viewBox="0 0 24 24">${path}</svg>`); b.setAttribute('aria-label', label); b.onclick = act; return b; };
  title.append(el('h2', '', g.name), sub);
  bar.append(backIcon('Zur Auswahl', leave), title,
    icon('Regeln', '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.4-1 .9-1 1.700M12 16.800v.1"/>', rules),
    icon('Partie beenden', '<path d="M6 21V4M6 4h12l-3 4.500 3 4.500H6"/>', () => me.active ? openSheet('Partie beenden?', '', [['Weiterspielen', () => {}, 'main'],
      ...names.flatMap((n, i) => g.party || bots[i] >= 0 ? [] : [[`${n} gibt auf`, () => ui.end(1 - i, `${n} hat aufgegeben.`, null, true)]]), ...(solo || g.party ? [] : [['Unentschieden', () => ui.end(-1, 'Ihr habt euch geeinigt.')]]), ['Ohne Wertung abbrechen', () => { me.active = false; storeRaw(slot, null); leave(); }, 'plain']]) : newDuel(g, save.players)));
  root.append(bar, info, msg, stage, tools);
  app.replaceChildren(root);
  const slot = 'duel:save:' + g.id;
  const me = run = { g, save, active: true, refit() {}, tick() {}, leave, persist() { if (me.active) storeRaw(slot, save); } };
  let timer = 0;
  const think = () => { // ist der Computer am Zug, spielt er nach kurzer Pause einen Schritt; offene Fenster halten ihn an
    clearTimeout(timer);
    const level = me.active ? bots[save.state.turn] : -1; root.classList.toggle('wait', level >= 0);
    if (level >= 0) timer = setTimeout(() => { if (run !== me || !me.active) return; if (!sheet.hidden) return think(); ui.step(level); }, 700);
  };
  const ui = {
    solo, bot: p => bots[p] >= 0, n: names.length, next: p => (p + 1) % names.length,
    tick(fn) { me.tick = fn; },
    cover(title, text, button, act) { curtain(root, '', text, act, button, title); },
    best(v) { const m = Math.max(...v); return v.filter(x => x === m).length > 1 ? -1 : v.indexOf(m); }, // Index des Siegers, -1 bei Gleichstand
    result: (v, unit) => many ? names.map((n, i) => [n, v[i]]).sort((a, b) => b[1] - a[1]).map(([n, x]) => `${n} <b>${x}</b>`).join(', ') + ` ${unit}.` : `${Math.max(...v)} zu ${Math.min(...v)} ${unit}.`,
    stage, info, tools, names, root,
    tool(ic, label, act) { const b = el('button', 'tool', ICON[ic] + `<span>${label}</span>`); b.onclick = act; tools.append(b); return b; },
    fit(fn) { me.refit = fn; },
    commit() { me.persist(); stepSound(g); think(); },
    show(turn, score, text = '', note = '') { // Namensleiste mit Punkten, darunter ein Satz zur Lage; note gilt auch, wenn der Computer dran ist
      info.classList.toggle('many', many); info.innerHTML = short.map((n, i) => `<span class="${i === turn ? 'on' : ''}" style="--c:${SIDES[i]}"><i></i><em>${n}</em>${score ? `<b>${score[i]}</b>` : ''}</span>`).join('');
      msg.innerHTML = note || (bots[turn] >= 0 ? 'Der Computer ist dran' : text);
    },
    pass(i, text, act) { if (solo) act(); else curtain(root, names[i], text, act); },
    remount() { me.persist(); playDuel(g, save); },
    end(winner, text, reveal, calm) { // reveal(weiter) zeigt vor dem Ergebnis noch etwas auf dem Brett; calm: ohne Jubel
      me.active = false; clearTimeout(timer); root.classList.remove('wait'); root.classList.add('over'); storeRaw(slot, null);
      if (winner >= 0) addWin(save.players, g.id, save.players[winner]);
      const s = wins(save.players, g.id), show = () => {
      sfx(winner < 0 ? 'end' : solo && bots[winner] >= 0 ? 'lose' : 'win'); if (!solo || (winner >= 0 && bots[winner] < 0)) buzz();
      openSheet(winner < 0 ? 'Unentschieden' : `${names[winner]} gewinnt!`, `${text} ${many ? 'Siege in dieser Gruppe' : 'Stand bei diesem Spiel'}: ${short.map((n, i) => `${n} <b>${s[i]}</b>`).join(', ')}.`, [
        ['Revanche', () => { const players = [...save.players.slice(1), save.players[0]]; run = null; playDuel(g, { level: save.level, players, state: g.create(save.level, players.length) }); }, 'main', ''],
        ...(g.levels ? [[g.party || g.extra ? 'Andere Einstellung' : 'Andere Größe', () => newDuel(g, save.players)]] : []), ['Zur Auswahl', leave, 'plain']]);
      if (!calm && winner >= 0 && bots[winner] < 0) celebrate(stage);
      };
      if (reveal) reveal(() => whenFree(me, show)); else show();
    }
  };
  g.mount(ui, save.state);
  me.refit(); me.persist(); think();
  if (!loadRaw('seen:duel:' + g.id, false)) { storeRaw('seen:duel:' + g.id, true); rules(); }
}

/* ---------- Rätsel-Duell: beide lösen nacheinander dasselbe Rätsel, gespielt wird im normalen Spielfenster ---------- */
function raceOpen(old, players = pair()) {
  if (old) return old.race.wait ? raceCurtain(old) : play(GAMES.find(g => g.id === old.race.gid), old);
  const list = GAMES.filter(g => DAILY.includes(g.id)), seen = loadRaw('seen:duel:race', false), g = DUELS.find(d => d.id === 'race');
  const ask = () => openSheet('Welches Rätsel?', '', list.map(o => [o.name, () => openSheet(o.name, 'Wählt eine Stufe.', o.levels.map(([name, desc], l) => [name, () => raceStart(o, l, players), '', desc]))]));
  if (seen) return ask();
  storeRaw('seen:duel:race', true);
  openSheet('So geht’s', g.rules, [['Verstanden', ask, 'main']]);
}
function raceStart(g, level, players) {
  const json = JSON.stringify(g.create(level, true));
  const save = { level, time: 0, state: JSON.parse(json), race: { gid: g.id, json, players, turn: 0, res: [], wait: true } };
  storeRaw('duel:save:race', save); raceCurtain(save);
}
function raceCurtain(save) {
  run = null; page = 'duel'; closeSheet();
  const r = save.race, g = GAMES.find(o => o.id === r.gid), root = el('div', 'game duel'), names = r.players.map(i => esc(pname(i))); theme(g);
  const text = r.turn ? `${names[0]} ${r.res[0].ok ? 'hat das Rätsel gelöst. Die Zeit bleibt bis zum Schluss geheim' : 'hat aufgegeben oder es nicht geschafft'}. Jetzt kommt genau dasselbe Rätsel.` : `${g.name}, ${g.levels[save.level][0]}. Die Uhr läuft, sobald du startest. ${names[1]} schaut nicht zu.`;
  app.replaceChildren(root);
  curtain(root, names[r.turn], text, () => { r.wait = false; storeRaw('duel:save:race', save); play(g, save); }, 'Los geht’s');
  root.querySelector('.curtain').append(Object.assign(el('button', 'opt plain', 'Zur Auswahl'), { onclick: duels }));
}
function raceDone(save, ok) {
  const r = save.race, g = GAMES.find(o => o.id === r.gid);
  r.res.push({ ok, t: save.time });
  if (!r.turn) {
    const next = { level: save.level, time: 0, state: JSON.parse(r.json), race: { ...r, turn: 1, wait: true } };
    storeRaw('duel:save:race', next); return raceCurtain(next);
  }
  const names = r.players.map(i => esc(pname(i))), [a, b] = r.res;
  const w = a.ok !== b.ok ? (a.ok ? 0 : 1) : !a.ok || a.t === b.t ? -1 : a.t < b.t ? 0 : 1;
  if (w >= 0) addWin(r.players, 'race', r.players[w]);
  const s = wins(r.players, 'race');
  openSheet(w < 0 ? 'Unentschieden' : `${names[w]} gewinnt!`, `<span class="rank">${r.res.map((x, i) => `<span${i === w ? ' class="me"' : ''}><b>${names[i]}</b>${x.ok ? clock(x.t) : 'nicht gelöst'}</span>`).join('')}</span>Stand im Rätsel-Duell: ${names[0]} <b>${s[0]}</b>, ${names[1]} <b>${s[1]}</b>.`, [
    ['Revanche mit neuem Rätsel', () => raceStart(g, save.level, [...r.players].reverse()), 'main'], ['Anderes Rätsel', () => raceOpen(null, r.players)], ['Zur Auswahl', duels, 'plain']], duels);
  if (w >= 0) celebrate(app);
}

const disc = (c, r = 4) => `<circle r="${r}" fill="${c}"/><circle r="${r * .62}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".5"/>`;
const EMOJI = ['🐶', '🐱', '🦊', '🐸', '🐵', '🦁', '🐷', '🐙', '🦋', '🐢', '🍓', '🍋', '🍇', '🍕', '🎈', '🚀', '⚽', '🌻'];
const DUELS = [
{
  bot: true, id: 'sea', name: 'Schiffe versenken', color: '#0f6b8a', hint: 'Mit Übergabe',
  art: '<g fill="#fff"><path d="M6 42h56l-8 14H14z"/><path d="M20 26h28v12H20z" opacity=".6"/><rect x="31" y="10" width="6" height="14"/></g>',
  levels: [['Kurz', '8×8, 5 Schiffe'], ['Klassisch', '10×10, 6 Schiffe']],
  rules: 'Jeder stellt heimlich seine Flotte auf: Schiffe <b>ziehen</b> zum Verschieben, <b>antippen</b> zum Drehen. Sie dürfen sich nicht berühren. Dann schießt ihr abwechselnd auf das Feld des anderen. Wer trifft, <b>schießt noch einmal</b>, bei Wasser wird das Handy weitergegeben. Wer zuerst alle Schiffe versenkt, gewinnt.',
  create(level) { return { level, ships: [Duel.shipsRandom(level), Duel.shipsRandom(level)], shots: [[], []], turn: 0, phase: 'place', locked: false }; },
  mount(ui, s) {
    const n = Duel.SEA[s.level].n, me = () => ui.bot(s.turn) ? 1 - s.turn : s.turn, foe = () => 1 - me(); // gegen den Computer immer die Sicht des Menschen
    const placed = () => { if (!s.turn) s.turn = 1; else { s.turn = 0; s.phase = 'shoot'; } };
    while (s.phase === 'place' && ui.bot(s.turn)) placed(); // seine Flotte ist schon gemischt
    const grid = cls => { const g = el('div', 'board sea ' + cls); g.style.setProperty('--n', n); const c = Logic.range(n * n).map(i => { const b = el('span'); b.dataset.i = i; g.append(b); return b; }); return { g, c }; };
    if (s.phase === 'place') {
      const { g, c } = grid('own'); ui.stage.append(g);
      ui.fit(() => g.style.setProperty('--s', size(ui.stage, n, n, 1, 4, 52) + 'px'));
      let drag = null, note = '';
      const list = () => s.ships[me()];
      const cell = e => { const r = g.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * n), Math.floor((e.clientY - r.top) / r.height * n)]; };
      g.onpointerdown = e => { const [x, y] = cell(e), k = list().findIndex(o => Duel.shipCells(o, n).includes(y * n + x)); if (k < 0 || drag) return; const o = list()[k]; drag = { k, x, y, dx: x - o.c % n, dy: y - Math.floor(o.c / n), old: { ...o }, moved: false }; g.setPointerCapture(e.pointerId); };
      g.onpointermove = e => {
        if (!drag) return;
        const [x, y] = cell(e); if (x === drag.x && y === drag.y && !drag.moved) return;
        const o = list()[drag.k], w = o.down ? 1 : o.len, h = o.down ? o.len : 1; drag.moved = true;
        o.c = Math.max(0, Math.min(n - h, y - drag.dy)) * n + Math.max(0, Math.min(n - w, x - drag.dx)); draw();
      };
      const stop = (e, cancel) => {
        if (!drag) return;
        const d = drag, o = list()[d.k]; drag = null; note = '';
        if (cancel) Object.assign(o, d.old); else {
          if (!d.moved) { // drehen, am Rand so weit wie nötig hineinschieben
            o.down = !o.down; const x = Math.min(o.c % n, o.down ? n - 1 : n - o.len), y = Math.min(Math.floor(o.c / n), o.down ? n - o.len : n - 1); o.c = y * n + x;
          }
          if (!Duel.shipsOk(list(), n)) { Object.assign(o, d.old); note = '<b>Dort berührt es ein anderes Schiff</b>'; }
        }
        draw(); ui.commit();
      };
      g.onpointerup = e => stop(e); g.onpointercancel = e => stop(e, true);
      ui.tool('reset', 'Mischen', () => { s.ships[me()] = Duel.shipsRandom(s.level); note = ''; draw(); ui.commit(); });
      ui.tool('check', 'Fertig', () => { placed(); ui.remount(); }).classList.add('on');
      function draw() {
        const near = list().map(o => Duel.shipCells(o, n)), bad = drag && !Duel.shipsOk(list(), n) ? near[drag.k] : [];
        c.forEach((b, i) => { b.className = bad.includes(i) ? 'clash' : near.some(l => l.includes(i)) ? 'ship' : ''; });
        ui.show(s.turn, null, note || 'Stell deine Schiffe auf');
      }
      ui.show(s.turn, null); ui.pass(s.turn, `Stell deine Schiffe auf. ${ui.names[foe()]} schaut weg.`, draw);
      return;
    }
    const big = grid('foe'), small = grid('mini'), col = el('div', 'seas'); col.append(big.g, el('small', '', 'Deine Flotte'), small.g); ui.stage.append(col);
    ui.fit(() => {
      const w = ui.stage.clientWidth, h = ui.stage.clientHeight - 30, b = Math.floor(Math.min(w - n, h * .68 - n) / n);
      big.g.style.setProperty('--s', Math.min(52, b) + 'px'); small.g.style.setProperty('--s', Math.floor(Math.min(b * n, h * .32 - n) / n) + 'px');
    });
    let note = '', last = null;
    big.g.onclick = e => {
      const i = e.target.dataset.i; if (i === undefined || s.locked || ui.bot(s.turn) || s.shots[s.turn].includes(+i)) return;
      fire(+i);
    };
    ui.step = level => fire(Bot.sea(s.ships[1 - s.turn], s.shots[s.turn], n, level));
    function fire(i) {
      const p = s.turn, shots = s.shots[p], r = Duel.shoot(s.ships[1 - p], shots, n, i); last = (ui.bot(p) ? small : big).c[i];
      if (r === 'miss' && ui.solo) s.turn = 1 - p; else s.locked = r === 'miss';
      sfx({ miss: 'miss', hit: 'good', sunk: 'sunk' }[r]);
      note = ui.bot(p) ? { miss: 'Der Computer trifft Wasser. Du bist dran.', hit: '<b>Der Computer trifft</b> und schießt noch einmal.', sunk: '<b>Der Computer versenkt ein Schiff</b> und schießt noch einmal.' }[r]
        : r === 'miss' ? (ui.solo ? 'Wasser. Der Computer ist dran.' : 'Wasser. Gib das Handy weiter.') : `<b>${r === 'hit' ? 'Treffer' : 'Versenkt'}!</b> Du darfst noch einmal.`;
      draw();
      if (s.ships[1 - p].every(o => Duel.sunk(o, shots, n))) return ui.end(p, 'Die ganze Flotte ist versenkt.');
      ui.commit();
    }
    const next = ui.tool('check', 'Weitergeben', () => { if (!s.locked) return; s.locked = false; s.turn = foe(); ui.remount(); }); if (ui.solo) next.remove();
    const paint = (cells, ships, shots, own) => {
      const all = ships.map(o => ({ l: Duel.shipCells(o, n), dead: Duel.sunk(o, shots, n) }));
      cells.forEach((b, i) => { const o = all.find(q => q.l.includes(i)), shot = shots.includes(i); b.className = o ? (shot ? (o.dead ? 'sunk' : 'hit') : own ? 'ship' : '') : shot ? 'miss' : ''; });
    };
    function draw() {
      paint(big.c, s.ships[foe()], s.shots[me()], false); paint(small.c, s.ships[me()], s.shots[foe()], true); if (last) last.classList.add('last');
      const left = p => s.ships[1 - p].filter(o => Duel.sunk(o, s.shots[p], n)).length + '/' + s.ships[0].length;
      next.disabled = !s.locked; next.classList.toggle('on', s.locked);
      ui.show(s.turn, [left(0), left(1)], note || (s.locked ? 'Wasser. Gib das Handy weiter.' : ui.solo ? 'Tippe auf das große Feld' : `Tippe auf das Feld von ${ui.names[foe()]}`), note);
    }
    ui.show(s.turn, null); ui.pass(s.turn, `Gib das Handy weiter, ${ui.names[foe()]} schaut weg.`, draw);
  }
},
{
  bot: true, id: 'four', name: 'Vier gewinnt', color: '#2b62d9', hint: 'Vier in einer Reihe',
  art: (() => ['0110', '1201', '2112'].map((r, y) => [...r].map((c, x) => `<circle cx="${10 + x * 16}" cy="${18 + y * 16}" r="6.500" fill="#fff" opacity="${[.25, 1, .6][c]}"/>`).join('')).join(''))(),
  rules: 'Tippt abwechselnd auf eine Spalte, dein Stein fällt ganz nach unten. Wer zuerst <b>vier eigene Steine</b> in einer Reihe hat, waagerecht, senkrecht oder schräg, gewinnt.',
  create() { return { b: Array(42).fill(-1), turn: 0, last: -1 }; },
  mount(ui, s) {
    const g = el('div', 'board four'); g.style.setProperty('--n', 7); let line = null;
    const c = s.b.map((_, i) => { const b = el('button'); b.setAttribute('aria-label', `Spalte ${i % 7 + 1}`); b.style.setProperty('--r', Math.floor(i / 7) + 1); b.onclick = () => drop(i % 7); g.append(b); return b; });
    ui.stage.append(g); ui.fit(() => g.style.setProperty('--s', size(ui.stage, 7, 6, 4, 16, 70) + 'px'));
    ui.step = level => drop(Bot.board('four', s, level));
    function drop(x) {
      const i = Duel.fourDrop(s.b, x); if (i < 0 || line) return;
      s.b[i] = s.turn; s.last = i; line = Duel.fourLine(s.b); const won = s.turn; s.turn = 1 - s.turn; draw();
      if (line) ui.end(won, 'Vier in einer Reihe.'); else if (!s.b.includes(-1)) ui.end(-1, 'Das Feld ist voll.'); else ui.commit();
    }
    function draw() { c.forEach((b, i) => { b.className = (s.b[i] < 0 ? '' : 'p' + s.b[i]) + (i === s.last ? ' last' : '') + (line && line.includes(i) ? ' win' : ''); }); ui.show(line ? 1 - s.turn : s.turn, null); }
    draw();
  }
},
{
  bot: true, id: 'boxes', name: 'Käsekästchen', color: '#a8620a', hint: 'Kästchen schließen',
  art: '<g fill="#fff"><rect x="10" y="10" width="22" height="22" opacity=".45"/><rect x="34" y="34" width="22" height="22" opacity=".8"/></g><path d="M9 9h24v24h24v24H33V33H9z" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>',
  levels: [['Klein', '4×4'], ['Mittel', '5×5'], ['Groß', '7×7']],
  rules: 'Zieht abwechselnd eine Linie zwischen zwei Punkten. Wer die <b>vierte Seite</b> eines Kästchens zieht, bekommt es und ist <b>noch einmal dran</b>. Am Ende gewinnt, wer mehr Kästchen hat.',
  create(level) { const n = [4, 5, 7][level]; return { n, edges: Array(2 * n * (n + 1)).fill(-1), box: Array(n * n).fill(-1), turn: 0, last: -1 }; },
  mount(ui, s) {
    const n = s.n, g = el('div', 'boxes'), W = n * 10 + 4; ui.stage.append(g);
    ui.fit(() => { const px = size(ui.stage, 1, 1, 0, 0, 440); g.style.width = g.style.height = px + 'px'; });
    const count = () => [0, 1].map(p => s.box.filter(v => v === p).length), ends = e => { const h = (n + 1) * n; if (e < h) { const x = e % n, y = Math.floor(e / n); return [x, y, x + 1, y]; } const k = e - h, x = k % (n + 1), y = Math.floor(k / (n + 1)); return [x, y, x, y + 1]; };
    g.onclick = ev => { // nächstgelegene Kante
      const r = g.getBoundingClientRect(), x = ((ev.clientX - r.left) / r.width * W - 2) / 10, y = ((ev.clientY - r.top) / r.height * W - 2) / 10;
      let e = -1, best = 0.36;
      s.edges.forEach((_, k) => { const [a, b, c, d] = ends(k), dist = Math.hypot((a + c) / 2 - x, (b + d) / 2 - y); if (dist < best) { best = dist; e = k; } });
      if (e >= 0 && s.edges[e] < 0) line(e);
    };
    ui.step = level => line(Bot.board('boxes', s, level));
    function line(e) {
      const got = Duel.boxPlay(s, e); s.last = e; draw(got);
      if (s.box.includes(-1)) return ui.commit();
      const [a, b] = count(); ui.end(a === b ? -1 : a > b ? 0 : 1, `${Math.max(a, b)} zu ${Math.min(a, b)} Kästchen.`);
    }
    function draw(got) {
      const p = (x, y) => `${x * 10 + 2} ${y * 10 + 2}`;
      g.innerHTML = `<svg viewBox="0 0 ${W} ${W}">${s.box.map((v, i) => v < 0 ? '' : `<rect x="${i % n * 10 + 2}" y="${Math.floor(i / n) * 10 + 2}" width="10" height="10" fill="${SIDES[v]}" opacity=".5"/>`).join('')}${s.edges.map((v, e) => { const [a, b, c, d] = ends(e); return `<path d="M${p(a, b)}L${p(c, d)}" ${v < 0 ? 'class="free"' : `stroke="${SIDES[v]}"${e === s.last ? ' class="last"' : ''}`}/>`; }).join('')}${Logic.range((n + 1) * (n + 1)).map(i => `<circle cx="${i % (n + 1) * 10 + 2}" cy="${Math.floor(i / (n + 1)) * 10 + 2}" r="1.100"/>`).join('')}</svg>`;
      ui.show(s.turn, count(), '', got ? `${ui.names[s.turn]} darf noch einmal` : '');
    }
    draw();
  }
},
{
  id: 'race', name: 'Rätsel-Duell', color: '#6a4bc4', hint: 'Wer ist schneller?', open: raceOpen,
  art: '<circle cx="34" cy="38" r="23" fill="none" stroke="#fff" stroke-width="5"/><path d="M34 38V24M34 38l9 6M27 6h14M34 6v9" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>',
  rules: 'Ihr löst nacheinander <b>genau dasselbe Rätsel</b>, jeder für sich. Die bessere Zeit gewinnt. Tipps gibt es im Duell nicht. Wer nicht weiterkommt, kann über die Fahne oben rechts aufgeben. Bestzeiten und Statistik bleiben davon unberührt.'
},
{
  id: 'snake2', name: 'Wort&shy;schlange', color: '#2f7d4f', hint: 'Wer findet mehr Wörter?', art: GAMES.find(g => g.id === 'snake').art,
  get levels() { return snakeLevels(true); }, extra: again => snakeRows(true, again),
  rules: 'Ihr sucht <b>nacheinander</b> Wörter im <b>selben Feld</b>. Die andere Person schaut so lange weg. Wische von Buchstabe zu Buchstabe, auch schräg. Jedes Feld zählt pro Wort nur einmal. Die Uhr läuft los, sobald du <b>auf deinen Namen tippst</b>, und hält an, solange ein Fenster offen ist. Am Ende wird verglichen: Wörter, die <b>beide</b> gefunden haben, zählen nicht. Für die übrigen gibt es Punkte: 3 Buchstaben 1 Punkt, dann 2, 4, 6, 9 und ab 8 Buchstaben 12. Auf der schweren Stufe brauchen Wörter mindestens 4 Buchstaben. Namen von Personen und Orten zählen nicht. Raster und Zeit stellt ihr vor dem Start ein.',
  create(level) {
    const { n, time } = snakePlan(level, true), z = snakeNew(level, n);
    return { lang: z.lang, n: z.n, min: z.min, grid: z.grid, time, left: time, found: [[], []], turn: 0, wait: true };
  },
  mount(ui, s) {
    const p = s.turn, mine = s.found[p], sum = ws => ws.reduce((t, w) => t + Snake.points(w), 0); let over = false;
    const info = () => ui.show(p, null, `Noch ${snakeTime(s)}, ${mine.length} ${mine.length === 1 ? 'Wort' : 'Wörter'}`);
    const board = snakeBoard(ui, s, mine, { ready: () => !over && !s.wait, word() {}, info });
    ui.tool('check', 'Fertig', () => { if (!over) openSheet('Schon fertig?', `${ui.names[p]} hat noch ${clock(s.left)} übrig.`, [['Weitersuchen', () => {}, 'main'], ['Fertig', done, 'plain']]); });
    ui.tick(() => { if (over || s.wait) return; s.left--; info(); snakeTick(s); if (s.left <= 0) { quiet = false; buzz(); sfx('end'); done(); } else if (s.left % 5 === 0) run.persist(); });
    function done() {
      over = true; board.stop();
      if (!p) { s.turn = 1; s.left = s.time; s.wait = true; return ui.remount(); }
      const best = Snake.longest(s.grid, s.n, s.lang, s.min, s.found.flat()), own = s.found.map((ws, i) => ws.filter(w => !s.found[1 - i].includes(w))), both = s.found[0].filter(w => s.found[1].includes(w)), pts = own.map(sum);
      const some = ws => { const l = [...ws].sort((a, b) => b.length - a.length); return l.slice(0, 10).join(', ') + (l.length > 10 ? ` und ${l.length - 10} weitere` : ''); };
      const line = (who, ws) => ws.length ? `<br><b>${who}:</b> ${some(ws)}.` : '';
      ui.end(ui.best(pts), `${ui.result(pts, 'Punkte')}${line('Nur ' + ui.names[0], own[0])}${line('Nur ' + ui.names[1], own[1])}${line('Beide, zählt nicht', both)}<br>Das längste mögliche Wort war <b>${best}</b>.<br>`, next => board.reveal(best, next));
    }
    if (s.wait) ui.pass(p, p ? `${ui.names[0]} ist fertig. Die Punkte bleiben bis zum Schluss geheim. Jetzt kommt genau dasselbe Feld, und die Uhr läuft, sobald du unten tippst.` : `Die Uhr läuft, sobald du unten tippst. ${ui.names[1]} schaut nicht zu.`, () => { s.wait = false; run.persist(); board.deal(); });
  }
},
{
  bot: true, id: 'reversi', name: 'Reversi', color: '#1a7a50', hint: 'Steine umdrehen',
  art: '<g fill="#fff"><circle cx="22" cy="22" r="13"/><circle cx="48" cy="48" r="13"/></g><g fill="none" stroke="#fff" stroke-width="3"><circle cx="48" cy="22" r="11.500"/><circle cx="22" cy="48" r="11.500"/></g>',
  rules: 'Setze einen Stein so, dass du gegnerische Steine <b>zwischen zwei eigenen einschließt</b>, waagerecht, senkrecht oder schräg. Alle eingeschlossenen werden zu deinen. Mögliche Felder sind mit einem Punkt markiert. Wer nicht setzen kann, setzt aus. Kann keiner mehr, gewinnt, wer mehr Steine hat.',
  create() { return { b: Duel.revStart(), turn: 0, last: -1 }; },
  mount(ui, s) {
    const g = el('div', 'board reversi'); g.style.setProperty('--n', 8); let note = '';
    const c = s.b.map((_, i) => { const b = el('button'); b.setAttribute('aria-label', `Feld ${'ABCDEFGH'[i % 8]}${Math.floor(i / 8) + 1}`); b.onclick = () => put(i); g.append(b); return b; });
    ui.stage.append(g); ui.fit(() => g.style.setProperty('--s', size(ui.stage, 8, 8, 2, 4, 60) + 'px'));
    const count = () => [0, 1].map(p => s.b.filter(v => v === p).length);
    ui.step = level => put(Bot.board('reversi', s, level));
    function put(i) {
      const f = Duel.revFlips(s.b, i, s.turn); if (!f.length) return;
      f.forEach(k => { s.b[k] = s.turn; }); s.b[i] = s.turn; s.last = i; note = '';
      if (Duel.revMoves(s.b, 1 - s.turn).length) s.turn = 1 - s.turn; else if (Duel.revMoves(s.b, s.turn).length) note = `${ui.names[1 - s.turn]} kann nicht setzen und setzt aus`;
      else { draw(); const [a, b] = count(); return ui.end(a === b ? -1 : a > b ? 0 : 1, `${Math.max(a, b)} zu ${Math.min(a, b)} Steine.`); }
      draw(); ui.commit();
    }
    function draw() { const m = Duel.revMoves(s.b, s.turn); c.forEach((b, i) => { b.className = (s.b[i] < 0 ? (m.includes(i) && !ui.bot(s.turn) ? 'can' : '') : 'p' + s.b[i]) + (i === s.last ? ' last' : ''); }); ui.show(s.turn, count(), '', note); }
    draw();
  }
},
{
  bot: true, id: 'mill', name: 'Mühle', color: '#7a5230', hint: 'Drei in einer Reihe',
  art: '<g fill="none" stroke="#fff" stroke-width="3"><rect x="6" y="6" width="56" height="56"/><rect x="16" y="16" width="36" height="36"/><rect x="26" y="26" width="16" height="16"/><path d="M34 6v20M34 42v20M6 34h20M42 34h20"/></g><g fill="#fff"><circle cx="6" cy="6" r="5"/><circle cx="34" cy="6" r="5"/><circle cx="62" cy="6" r="5"/></g>',
  rules: 'Setzt erst abwechselnd eure <b>9 Steine</b>. Danach zieht ihr einen Stein auf einen freien Nachbarpunkt: Stein antippen, dann das Ziel. Drei in einer Linie sind eine <b>Mühle</b>, dafür nimmst du einen gegnerischen Stein weg, aber keinen aus einer geschlossenen Mühle, solange es andere gibt. Mit nur noch drei Steinen darfst du <b>springen</b>. Wer weniger als drei Steine hat oder nicht mehr ziehen kann, verliert. Nach je 50 Zügen ohne Schlagen und Setzen ist es unentschieden.',
  create() { return Duel.milStart(); },
  mount(ui, s) {
    const g = el('div', 'mill'); ui.stage.append(g); let pick = -1;
    ui.fit(() => { const px = size(ui.stage, 1, 1, 0, 0, 440); g.style.width = g.style.height = px + 'px'; });
    const P = Logic.range(24).map(i => { const r = Math.floor(i / 8) * 10 + 6, k = i % 8, m = 36, f = 72 - r; return [[r, r], [m, r], [f, r], [f, m], [f, f], [m, f], [r, f], [r, m]][k]; });
    const lines = Duel.MILLS.map(([a, , c]) => `<path d="M${P[a]}L${P[c]}"/>`).join('');
    g.onclick = e => {
      const r = g.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 72, y = (e.clientY - r.top) / r.height * 72;
      const i = P.findIndex(([a, b]) => Math.hypot(a - x, b - y) < 5.5); if (i < 0) return;
      if (s.take) { if (!Duel.milTakes(s).includes(i)) return; return take(i); }
      const m = Duel.milMoves(s);
      if (s.hand[s.turn]) { if (s.b[i] < 0) move(-1, i); return; }
      if (s.b[i] === s.turn) { pick = pick === i ? -1 : i; return draw(); }
      if (m.some(([a, b]) => a === pick && b === i)) move(pick, i);
    };
    ui.step = level => { const m = Bot.board('mill', s, level); if (s.take) take(m); else move(...m); };
    function take(i) { Duel.milTake(s, i); s.last = [...(s.last || []), i]; done(); }
    function move(a, b) {
      Duel.milPlay(s, a, b); s.last = [a, b]; pick = -1; done();
      const e = g.querySelectorAll('svg>g')[b], at = i => `translate(${P[i][0]}px,${P[i][1]}px)`; moving(e, a < 0 ? [{ transform: at(b) + ' scale(.5)' }, { transform: at(b) }] : [{ transform: at(a) }, { transform: at(b) }], 180);
    }
    function done() { draw(); const w = Duel.milEnd(s); if (w === null) return ui.commit(); ui.end(w, w < 0 ? '50 Züge ohne Schlagen.' : Duel.milCount(s, 1 - w) < 3 ? `${ui.names[1 - w]} hat nur noch zwei Steine.` : `${ui.names[1 - w]} kann nicht mehr ziehen.`); }
    function draw() {
      const can = ui.bot(s.turn) ? [] : s.take ? Duel.milTakes(s) : pick >= 0 ? Duel.milMoves(s).filter(m => m[0] === pick).map(m => m[1]) : [];
      g.innerHTML = `<svg viewBox="0 0 72 72">${lines}${P.map(([x, y], i) => `<g transform="translate(${x} ${y})">${s.b[i] < 0 ? `<circle r="${can.includes(i) ? 2.2 : 1.2}" class="${can.includes(i) ? 'can' : 'dot'}"/>` : disc(SIDES[s.b[i]])}${s.b[i] >= 0 && (i === pick || can.includes(i)) ? '<circle r="4.600" class="ring"/>' : (s.last || []).includes(i) ? `<circle r="${s.b[i] < 0 ? 2.4 : 4.6}" class="last"/>` : ''}</g>`).join('')}</svg>`;
      const n = p => Duel.milCount(s, p) + s.hand[p], me = ui.names[s.turn];
      ui.show(s.turn, [n(0), n(1)], s.take ? `<b>Mühle!</b> ${me} nimmt einen markierten Stein` : s.hand[s.turn] ? `Setzen, noch ${s.hand[s.turn]} in der Hand` : Duel.milCount(s, s.turn) === 3 ? `${me} darf springen` : 'Ziehen: Stein antippen, dann das Ziel', s.take && ui.bot(s.turn) ? '<b>Mühle!</b> Der Computer nimmt einen Stein' : '');
    }
    draw();
  }
},
{
  bot: true, id: 'dame', name: 'Dame', color: '#9c2f3f', hint: 'Mit Schlagzwang',
  art: '<g fill="#fff"><path d="M4 4h20v20H4zM44 4h20v20H44zM24 24h20v20H24zM4 44h20v20H4zM44 44h20v20H44z" opacity=".3"/><circle cx="34" cy="34" r="8"/><circle cx="14" cy="54" r="8"/><circle cx="54" cy="14" r="8"/></g>',
  rules: 'Steine ziehen schräg <b>vorwärts</b> auf ein freies Feld und schlagen vorwärts, indem sie über einen gegnerischen Stein springen. <b>Schlagen ist Pflicht</b>, und wer weiterschlagen kann, muss das tun. Welchen Weg du nimmst, darfst du wählen. Auf der letzten Reihe wird ein Stein zur <b>Dame</b>: Sie zieht und schlägt schräg in alle Richtungen beliebig weit. Wer keinen Zug mehr hat, verliert. Nach je 25 Zügen nur mit Damen ohne Schlagen ist es unentschieden.',
  create() { return Duel.dameStart(); },
  mount(ui, s) {
    const g = el('div', 'board dame'); g.style.setProperty('--n', 8); let pick = -1;
    const c = s.b.map((_, i) => { const b = el('button', (i + Math.floor(i / 8)) % 2 ? 'dark' : ''); b.setAttribute('aria-label', `Feld ${'ABCDEFGH'[i % 8]}${8 - Math.floor(i / 8)}`); b.onclick = () => tap(i); g.append(b); return b; });
    ui.stage.append(g); ui.fit(() => g.style.setProperty('--s', size(ui.stage, 8, 8, 0, 4, 60) + 'px'));
    ui.step = level => move(Bot.board('dame', s, level));
    function move(m) {
      s.last = [...(s.chain ? s.last || [] : []), m.from, m.to]; Duel.damePlay(s, m); pick = s.chain ? s.chain.at : -1; draw(); glide(c[m.to].firstElementChild, c[m.from].offsetLeft - c[m.to].offsetLeft, c[m.from].offsetTop - c[m.to].offsetTop);
      const w = Duel.dameEnd(s); if (w === null) return ui.commit();
      ui.end(w, w < 0 ? '25 Züge ohne Schlagen.' : `${ui.names[1 - w]} hat keinen Zug mehr.`);
    }
    function tap(i) {
      const m = Duel.dameMoves(s), go = m.find(o => o.from === pick && o.to === i);
      if (go) return move(go);
      if (s.chain) return;
      pick = i !== pick && m.some(o => o.from === i) ? i : -1; draw();
    }
    function draw() {
      if (s.chain) pick = s.chain.at;
      const m = ui.bot(s.turn) ? [] : Duel.dameMoves(s), must = m.length && m[0].hit >= 0;
      c.forEach((b, i) => {
        const v = s.b[i], dead = s.chain && s.chain.taken.includes(i);
        b.innerHTML = v ? `<svg viewBox="-5 -5 10 10"${dead ? ' opacity=".35"' : ''}>${disc(SIDES[Duel.side(v)])}${Math.abs(v) === 2 ? '<path d="M-2.400 1.600V-1.400l1.300 1.200L0-2l1.100 1.800 1.300-1.200v3z" fill="#fff"/>' : ''}</svg>` : '';
        b.className = ((i + Math.floor(i / 8)) % 2 ? 'dark' : '') + ((s.last || []).includes(i) ? ' last' : '') + (i === pick ? ' sel' : '') + (pick < 0 && m.some(o => o.from === i) ? ' move' : '') + (m.some(o => o.from === pick && o.to === i) ? ' can' : '');
      });
      ui.show(s.turn, [0, 1].map(p => s.b.filter(v => Duel.side(v) === p).length), s.chain ? 'Du musst weiterschlagen' : must ? 'Du musst schlagen' : '');
    }
    draw();
  }
},
{
  id: 'master2', name: 'Mastermind zu zweit', color: '#a3376f', hint: 'Code ausdenken',
  art: '<g fill="#fff"><circle cx="13" cy="20" r="8"/><circle cx="34" cy="20" r="8"/><circle cx="55" cy="20" r="8"/></g><path d="M18 62V48a16 12 0 0 1 32 0v14z" fill="#fff" opacity=".55"/><text x="34" y="59" font-size="17" font-weight="800" text-anchor="middle" fill="#a3376f">?</text>',
  levels: Logic.CODE.map((c, i) => [['Leicht', 'Mittel', 'Schwer'][i], `${c.len} Stellen, ${c.colors} Farben`]),
  rules: 'Einer denkt sich heimlich einen Farbcode aus, der andere knackt ihn. Danach wird <b>getauscht</b>. Wer weniger Versuche braucht, gewinnt. Der volle Punkt zählt Farben an der richtigen Stelle, der leere Punkt richtige Farben an der falschen Stelle.',
  create(level) { return { level, turn: 0, phase: 'set', code: Array(Logic.CODE[level].len).fill(-1), tries: [null, null], game: null }; }, // turn = wer gerade das Handy hat
  mount(ui, s) {
    const c = Logic.CODE[s.level], code = GAMES.find(g => g.id === 'code'), other = ui.names[1 - s.turn], me = s.turn;
    if (s.phase === 'crack') {
      const done = n => {
        s.tries[me] = n;
        if (s.tries.includes(null)) { s.phase = 'set'; s.code.fill(-1); s.game = null; return ui.remount(); } // wer geknackt hat, denkt sich jetzt den Code aus
        const [a, b] = s.tries, say = (n, i) => `${ui.names[i]}: ${n > c.tries ? 'nicht geknackt' : n + (n === 1 ? ' Versuch' : ' Versuche')}`;
        ui.end(a === b ? -1 : a < b ? 0 : 1, `${say(a, 0)}, ${say(b, 1)}.`);
      };
      const line = el('div', 'info'); // eigene Zeile, damit die Namensleiste stehen bleibt
      ui.stage.before(line);
      code.mount({ ...ui, info: line, win: () => done(s.game.rows.length), lose: () => done(c.tries + 1) }, s.game);
      ui.show(me, null); return ui.pass(me, `${other} hat sich einen Code ausgedacht. Knack ihn!`, () => {});
    }
    const wrap = el('div', 'code'), row = el('div', 'guess now'), pegs = el('div', 'pegs'), pal = el('div', 'colors num'); let at = 0;
    row.append(pegs); wrap.append(row); wrap.style.cssText = '--h:64px;--p:46px'; ui.stage.append(wrap); ui.tools.before(pal);
    const peg = (v, act) => { const e = el('button', 'peg num', v < 0 ? '' : v + 1); if (v >= 0) { e.style.setProperty('--c', PEGS[v][0]); e.style.setProperty('--t', PEGS[v][1]); } e.onclick = act; return e; };
    Logic.range(c.colors).forEach(v => { const b = peg(v, () => { s.code[at] = v; const n = s.code.indexOf(-1); if (n >= 0) at = n; draw(); }); if (c.colors > 6) b.style.setProperty('--p', '37px'); pal.append(b); });
    ui.tool('erase', 'Leeren', () => { s.code.fill(-1); at = 0; draw(); });
    const ok = ui.tool('check', 'Fertig', () => { s.game = { level: s.level, secret: s.code.slice(), rows: [], cur: Array(c.len).fill(-1), at: 0 }; s.code.fill(-1); s.phase = 'crack'; s.turn = 1 - s.turn; ui.remount(); });
    function draw() {
      pegs.replaceChildren(...s.code.map((v, i) => { const e = peg(v, () => { at = i; draw(); }); e.classList.toggle('cur', i === at); return e; }));
      const twice = !c.repeat && s.code.some((v, i) => v >= 0 && s.code.indexOf(v) !== i);
      ok.disabled = twice || s.code.includes(-1); ok.classList.toggle('on', !ok.disabled);
      ui.show(me, null, twice ? '<b>Auf dieser Stufe darf keine Farbe doppelt sein</b>' : `Denk dir einen Code für ${other} aus`);
    }
    const last = s.tries[me];
    draw(); ui.pass(me, `${last === null ? '' : last > c.tries ? 'Der Code blieb ungeknackt. ' : `Geknackt mit ${last} ${last === 1 ? 'Versuch' : 'Versuchen'}. `}Denk dir einen Code aus, ${other} schaut weg.`, () => {});
  }
},
{
  bot: true, id: 'memory', name: 'Memory', color: '#56751a', hint: 'Paare finden',
  art: '<g fill="#fff"><rect x="6" y="6" width="24" height="24" rx="5"/><rect x="38" y="6" width="24" height="24" rx="5" opacity=".45"/><rect x="6" y="38" width="24" height="24" rx="5" opacity=".45"/><rect x="38" y="38" width="24" height="24" rx="5"/></g><g fill="#56751a"><circle cx="18" cy="18" r="6"/><circle cx="50" cy="50" r="6"/></g>',
  levels: [['Klein', '8 Paare'], ['Mittel', '12 Paare'], ['Groß', '18 Paare']],
  rules: 'Deckt abwechselnd zwei Karten auf. Passen sie zusammen, gehört dir das Paar und du bist <b>noch einmal dran</b>. Sonst werden sie wieder umgedreht, und der andere ist an der Reihe. Wer am Ende mehr Paare hat, gewinnt.',
  create(level) { const n = [8, 12, 18][level], pick = Logic.shuffle(Logic.range(EMOJI.length)).slice(0, n); return { cols: [4, 4, 6][level], cards: Logic.shuffle([...pick, ...pick]), owner: Array(2 * n).fill(-1), open: [], turn: 0 }; },
  mount(ui, s) {
    const g = el('div', 'board memory'), rows = s.cards.length / s.cols; g.style.setProperty('--n', s.cols); let timer = 0, shown = false;
    const c = s.cards.map((_, i) => { const b = el('button'); b.setAttribute('aria-label', `Karte ${i + 1}`); b.onclick = () => flip(i); g.append(b); return b; });
    ui.stage.append(g); ui.fit(() => g.style.setProperty('--s', size(ui.stage, s.cols, rows, 6, 0, 84) + 'px'));
    const count = () => Logic.range(ui.n).map(p => s.owner.filter(v => v === p).length / 2);
    const close = () => { clearTimeout(timer); timer = 0; s.open = []; s.turn = ui.next(s.turn); draw(); };
    const human = [0, 1].findIndex(p => !ui.bot(p)), level = ui.solo ? cpu(run.save.players[1 - human]) : 0;
    ui.step = () => { if (s.open.length < 2) flip(Bot.memory(s)); };
    function flip(i) {
      if (s.open.length === 2) { close(); ui.commit(); return; } // schneller weiter per Tipp
      if (s.owner[i] >= 0 || s.open.includes(i)) return;
      s.open.push(i);
      if (ui.solo && Math.random() < Bot.KEEP[level]) s.mem = [...new Set([...(s.mem || []), i])];
      if (s.open.length === 2 && s.cards[s.open[0]] === s.cards[i]) { s.open.forEach(k => { s.owner[k] = s.turn; }); s.open = []; sfx('good'); }
      draw(); if (!s.owner.includes(-1)) return ui.end(ui.best(count()), ui.result(count(), 'Paare'));
      ui.commit();
      if (s.open.length === 2) timer = setTimeout(() => { if (run && run.save.state === s && run.active) { close(); ui.commit(); } }, 1400);
    }
    function draw() { c.forEach((b, i) => { const up = s.owner[i] >= 0 || s.open.includes(i); b.textContent = up ? EMOJI[s.cards[i]] : ''; const was = !!b.className; b.className = s.owner[i] >= 0 ? 'got p' + s.owner[i] : up ? 'up' : ''; if (was !== up && shown) moving(b, [{ transform: 'scaleX(.05)' }, { transform: 'none' }], 170); }); shown = true; ui.show(s.turn, count(), '', s.open.length === 2 ? 'Kein Paar' : ''); }
    if (s.open.length === 2) { s.open = []; s.turn = ui.next(s.turn); }
    draw();
  }
},
{
  bot: true, id: 'kniffel', name: 'Kniffel', color: '#3d4a9e', hint: 'Fünf Würfel',
  art: '<rect x="6" y="14" width="34" height="34" rx="8" fill="#fff"/><rect x="34" y="30" width="28" height="28" rx="7" fill="#fff" opacity=".55"/><g fill="#3d4a9e"><circle cx="15" cy="23" r="3.500"/><circle cx="31" cy="23" r="3.500"/><circle cx="23" cy="31" r="3.500"/><circle cx="15" cy="39" r="3.500"/><circle cx="31" cy="39" r="3.500"/></g>',
  rules: 'Du hast bis zu <b>drei Würfe</b>. Tippe Würfel an, die liegen bleiben sollen. Danach trägst du das Ergebnis in ein freies Feld deiner Spalte ein, notfalls mit 0. Oben zählen nur die passenden Zahlen, ab <b>63 Punkten</b> gibt es 35 extra. Full House 25, Kleine Straße 30, Große Straße 40, Kniffel 50, bei Pasch und Chance zählen alle Augen. Jeder weitere Kniffel bringt <b>50 Extrapunkte</b> und zählt in jedem freien Feld den Höchstwert. Nach 13 Runden gewinnt, wer mehr Punkte hat.',
  create(level, n = 2) { return { dice: [1, 2, 3, 4, 5], hold: Array(5).fill(false), rolls: 0, sheet: Logic.range(n).map(() => Array(13).fill(null)), extra: Array(n).fill(0), turn: 0 }; },
  mount(ui, s) {
    const PIP = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]], table = el('div', 'kniffel' + (ui.n > 2 ? ' single' : '')), shown = () => ui.n > 2 ? [s.turn] : [0, 1], dice = el('div', 'dice'); ui.stage.append(table); ui.tools.before(dice);
    const rows = Duel.KN.map((n, f) => { const b = el('button', 'kr'); b.onclick = () => enter(f); return b; }), sums = [el('div', 'kr sum'), el('div', 'kr sum')];
    const left = el('div'), right = el('div'); left.append(...rows.slice(0, 6), sums[0]); right.append(...rows.slice(6)); table.append(left, right);
    const cubes = s.dice.map((_, i) => { const b = el('button', 'die'); b.onclick = () => { if (s.rolls && s.rolls < 3) { s.hold[i] = !s.hold[i]; draw(); ui.commit(); } }; dice.append(b); return b; });
    const roll = ui.tool('reset', 'Würfeln', throwDice);
    let note = '', kept = [];
    ui.step = level => { // erst zeigen, was liegen bleibt, dann würfeln
      if (!s.rolls || s.ready) { s.ready = false; return throwDice(); }
      const m = Bot.kniffel(s, level); if (m.field !== undefined) return enter(m.field);
      s.hold = m.hold; s.ready = true; draw(); ui.commit();
    };
    function throwDice() {
      if (s.rolls > 2 || (s.rolls && s.hold.every(Boolean))) return;
      kept = s.hold.slice(); s.dice = s.dice.map((d, i) => s.hold[i] ? d : 1 + Math.floor(Math.random() * 6)); s.rolls++; if (s.rolls === 3) s.hold.fill(false);
      note = ''; draw(true); sfx('dice'); ui.commit();
    }
    const joker = () => Duel.knJoker(s.dice, s.sheet[s.turn]);
    function enter(f) {
      const t = s.sheet[s.turn]; if (!s.rolls || t[f] !== null) return;
      const j = joker(); t[f] = Duel.knScore(s.dice, f, j); if (j) s.extra[s.turn]++;
      note = ui.bot(s.turn) ? `Der Computer trägt ${t[f]} bei ${Duel.KN[f]} ein. Du bist dran.` : ui.n > 2 ? `${ui.names[s.turn]}: ${t[f]} bei ${Duel.KN[f]}. <b>${ui.names[ui.next(s.turn)]}</b> würfelt.` : '';
      s.turn = ui.next(s.turn); s.rolls = 0; s.hold.fill(false); draw();
      if (!s.sheet.flat().includes(null)) return ui.end(ui.best(total()), ui.result(total(), 'Punkte'));
      ui.commit();
    }
    const total = () => Logic.range(ui.n).map(p => Duel.knTotal(s.sheet[p], s.extra[p]).all);
    function draw(fresh) {
      const j = s.rolls && joker();
      rows.forEach((b, f) => { b.innerHTML = `<span>${Duel.KN[f]}</span>` + shown().map(p => { const v = s.sheet[p][f], may = p === s.turn && v === null && s.rolls; return `<b class="${may ? 'may' : ''}" style="--c:${SIDES[p]}">${v !== null ? v : may ? Duel.knScore(s.dice, f, j) : ''}</b>`; }).join(''); b.disabled = !s.rolls || s.sheet[s.turn][f] !== null; });
      sums[0].innerHTML = '<span>Bonus ab 63</span>' + shown().map(p => { const t = Duel.knTotal(s.sheet[p], s.extra[p]); return `<b style="--c:${SIDES[p]}">${t.bonus ? '+35' : t.up}</b>`; }).join('');
      cubes.forEach((b, i) => { b.className = 'die' + (s.hold[i] ? ' hold' : '') + (s.rolls ? '' : ' idle') + ''; b.setAttribute('aria-label', `Würfel ${s.dice[i]}${s.hold[i] ? ', bleibt liegen' : ''}`); b.innerHTML = `<svg viewBox="0 0 30 30">${PIP[s.dice[i]].map(k => `<circle cx="${7 + k % 3 * 8}" cy="${7 + Math.floor(k / 3) * 8}" r="2.800"/>`).join('')}</svg>`; });
      if (fresh) cubes.forEach((b, i) => { if (!kept[i]) moving(b, [{ transform: `rotate(${i % 2 ? 50 : -50}deg) scale(.75)` }, { transform: 'none' }], 200 + 35 * i); });
      roll.disabled = s.rolls > 2; roll.classList.toggle('on', !roll.disabled);
      roll.lastChild.textContent = s.rolls ? `Noch ${3 - s.rolls}-mal würfeln` : 'Würfeln';
      ui.show(s.turn, total(), j ? '<b>Weiterer Kniffel: 50 extra</b>, freies Feld wählen' : !s.rolls ? `${ui.names[s.turn]} würfelt` : s.rolls < 3 ? 'Würfel antippen zum Halten oder eintragen' : 'Tippe auf ein freies Feld zum Eintragen', note);
    }
    draw();
  }
}];
