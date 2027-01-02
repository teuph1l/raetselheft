'use strict';
// Wortschlange: Wörter über benachbarte Buchstaben wischen, gegen die Uhr. Gleicher Aufbau wie in games.js, das Duell dazu steht in duel.js.
// Einstellungen für Raster und Zeit, solo je Profil, für das Duell gemeinsam. 0 heißt: wie es die Stufe vorgibt
const SNAKE_SET = { n: [0, 4, 5, 6], time: [0, 1, 2, 3, 4, 5, 10] };
const snakeSet = duel => ({ n: 0, time: 0, ...(duel ? loadRaw('duel:snakeset', {}) : load('snakeset', {})) });
const minutes = m => m === 1 ? '1 Minute' : `${m} Minuten`;
function snakePlan(level, duel) {
  const set = snakeSet(duel), L = Snake.LEVELS[level % 3], usual = duel ? L.duel : L.time, n = set.n || L.n, time = set.time * 60 || usual;
  return { n, time, opt: n === L.n && time === usual ? '' : `:${n}x${time}` };
}
const snakeLevels = duel => BOTH(['leicht', 'mittel', 'schwer'], ['viele Wörter', 'weniger Wörter', 'ab 4 Buchstaben'].map((d, l) => { const { n, time } = snakePlan(l, duel); return `${n}×${n}, ${duel ? 'je ' : ''}${minutes(time / 60)}, ${d}`; }));
function snakeRows(duel, again) { // zwei Zeilen über den Stufen, jede öffnet ihre Auswahl
  const set = snakeSet(duel), name = { n: v => v ? `${v}×${v}` : 'Je nach Stufe', time: v => v ? minutes(v) : 'Je nach Stufe' };
  const save = (k, v) => { const o = { ...set, [k]: v }; if (duel) storeRaw('duel:snakeset', o); else store('snakeset', o); again(); };
  return [['n', 'Raster'], ['time', 'Zeit']].map(([k, label]) => [label, () => openSheet(label, '', SNAKE_SET[k].map(v => [name[k](v), () => save(k, v), v === set[k] ? 'main' : '']), again), 'setrow', name[k](set[k]) + ' ›']);
}
function snakeNew(level, n) { const r = recent('used:snake:' + (level < 3 ? 'de' : 'en'), 200), z = Snake.create(level, r.old, n); r.add([z.word]); return z; }
const snakeTime = s => `<b${s.left <= 10 ? ' class="hurry"' : ''}>${clock(s.left)}</b>`;
const snakeTick = s => { if (s.left > 0 && s.left <= 10) { quiet = false; sfx('tick'); } }; // die letzten zehn Sekunden ticken

// Feld samt Wischen, für das Solospiel und das Duell. found: gefundene Wörter, neuestes zuerst. on: ready(), word(w) nach einem neuen Wort, info()
function snakeBoard(ui, s, found, on) {
  const n = s.n, nb = Snake.near(n), valid = Snake.solve(s.grid, n, Snake.list(s.lang, 'all'), s.min);
  const now = el('div', 'snow num'), board = el('div', 'board snake num'), list = el('div', 'wlist slist'), svg = el('div', 'strail'); board.style.setProperty('--n', n);
  let line = [], from = null, finger = 0, note = '', kind = '', fade = 0, drawn = ''; // kind: Farbe der Schlange nach dem Loslassen
  const cells = s.grid.map(() => { const b = el('span'); board.append(b); return b; });
  board.append(svg); ui.stage.before(now); ui.stage.append(board); ui.tools.before(list);
  ui.fit(() => board.style.setProperty('--s', size(ui.stage, n, n, 0, 0, 84) + 'px'));
  const word = () => line.map(c => s.grid[c]).join(''), letter = () => sfx('letter' + Math.min(9, line.length - 1));
  const hop = (c, o) => moving(cells[c], [{ transform: 'scale(.88)' }, { transform: 'scale(1.09)', offset: .55 }, { transform: 'none' }], 190, o);
  const clear = () => { clearTimeout(fade); kind = ''; line = []; };
  const pos = e => { const r = board.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * n, (e.clientY - r.top) / r.height * n]; };
  const step = (x, y) => { // nur nahe der Feldmitte, damit schräges Wischen die Nachbarn nicht mitnimmt
    const i = Math.floor(x), j = Math.floor(y), c = j * n + i;
    if (i < 0 || j < 0 || i >= n || j >= n || Math.hypot(x - i - .5, y - j - .5) > .42) return;
    if (c === line[line.length - 2]) { line.pop(); letter(); } else if (!line.includes(c) && nb[line[line.length - 1]].includes(c)) { line.push(c); hop(c); letter(); }
  };
  board.onpointerdown = e => {
    if (!on.ready() || from) return;
    clear(); const [x, y] = from = pos(e), c = Math.max(0, Math.min(n - 1, Math.floor(y))) * n + Math.max(0, Math.min(n - 1, Math.floor(x)));
    line = [c]; finger = e.pointerId; board.setPointerCapture(finger); note = ''; hop(c); letter(); draw();
  };
  board.onpointermove = e => {
    if (!from || e.pointerId !== finger) return;
    const [x, y] = from, [u, v] = pos(e), k = Math.ceil(Math.hypot(u - x, v - y) / .15); // schnelles Wischen: Zwischenpunkte ergänzen
    for (let i = 1; i <= k; i++) step(x + (u - x) * i / k, y + (v - y) * i / k);
    from = [u, v]; draw();
  };
  board.onpointercancel = e => { if (e.pointerId !== finger) return; from = null; clear(); draw(); };
  board.onpointerup = e => {
    if (!from || e.pointerId !== finger) return;
    const w = word(); from = null;
    if (w.length < 2) { clear(); return draw(); }
    const fresh = !found.includes(w), ok = valid.has(w) && fresh;
    if (ok) { found.unshift(w); note = `<b class="ok">${w} +${Snake.points(w)}</b>`; on.word(w); }
    else note = `<b>${w}</b> ${!fresh ? 'schon gefunden' : w.length < s.min ? 'ist zu kurz' : 'kenne ich nicht'}`;
    kind = ok ? 'good' : fresh ? 'bad' : 'dup'; fade = setTimeout(() => { clear(); draw(); }, 450); draw(); // die Schlange bleibt kurz liegen, wischen geht sofort weiter
    if (ok) { list.scrollTop = 0; pop(list.firstChild, .5, 220); plus(line[line.length - 1], Snake.points(w)); line.forEach((c, i) => hop(c, { delay: i * 30 })); ui.commit(); }
    else line.forEach(c => moving(cells[c], [0, -5, 5, -4, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), 260, { easing: 'linear' }));
    sfx(!ok ? 'bad' : w.length > 5 ? 'great' : 'good');
  };
  function plus(c, points) { // die Punkte steigen vom letzten Buchstaben auf
    const b = el('b', 'splus', '+' + points); b.style.left = (c % n + .5) / n * 100 + '%'; b.style.top = Math.floor(c / n) / n * 100 + '%'; board.append(b);
    const a = moving(b, [{ transform: 'translate(-50%,0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-30%) scale(1.15)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,-110%)', opacity: 0 }], 800);
    if (a) a.onfinish = () => b.remove(); else b.remove();
  }
  ui.tool('reset', 'Drehen', () => {
    if (!on.ready() || from) return;
    clear(); s.grid = Snake.turn(s.grid, n); draw(); const q = board.clientWidth / n; // Nachbarn bleiben Nachbarn, valid gilt also weiter
    cells.forEach((b, i) => { const x = i % n, y = Math.floor(i / n); glide(b, (y - x) * q, (n - 1 - x - y) * q, 260); });
  });
  function draw() {
    cells.forEach((c, i) => { c.textContent = s.grid[i]; c.className = line.includes(i) ? 'sel ' + kind : ''; });
    const key = line.join() + kind;
    if (key !== drawn) { // nur bei Änderung neu, sonst bräche das letzte Stück mitten in der Bewegung ab
      const at = c => `${c % n + .5} ${Math.floor(c / n) + .5}`, grown = !kind && line.length > drawn.split(',').length, last = line.slice(-2);
      svg.className = 'strail ' + kind; drawn = key;
      svg.innerHTML = line.length > 1 ? `<svg viewBox="0 0 ${n} ${n}"><path d="M${line.slice(0, grown ? -1 : undefined).map(at).join('L')}"/>${grown ? `<path class="new" pathLength="1" d="M${last.map(at).join('L')}"/>` : ''}</svg>` : '';
      if (grown) moving(svg.querySelector('.new'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 120);
    }
    now.innerHTML = kind === 'show' ? `Längstes Wort: <b>${word()}</b>` : from ? `<b>${word()}</b>` : note || 'Wische ein Wort';
    list.innerHTML = found.map(w => `<span>${w}</span>`).join(''); on.info();
  }
  draw();
  return {
    stop() { from = null; clear(); note = ''; draw(); },
    deal() { cells.forEach((c, i) => moving(c, [{ transform: 'rotate(-25deg) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260, { delay: (i % n + Math.floor(i / n)) * 35, fill: 'backwards' })); sfx('dice'); },
    reveal(w, done) { // legt das Wort nach dem Ende Feld für Feld; Tippen überspringt
      const way = Snake.path(s.grid, n, w); let k = 0, timer = 0;
      const finish = () => { clearTimeout(timer); removeEventListener('pointerdown', skip, true); line = way; draw(); done(); };
      const skip = e => { if (!board.isConnected) return removeEventListener('pointerdown', skip, true); if (sheet.hidden && !e.target.closest('.bar')) finish(); };
      const next = () => {
        if (!board.isConnected) return removeEventListener('pointerdown', skip, true);
        line = way.slice(0, still.matches ? way.length : ++k); draw(); hop(line[line.length - 1]);
        if (line.length < way.length) { letter(); timer = setTimeout(next, 190); } else { way.forEach((c, i) => hop(c, { delay: 150 + i * 40 })); sfx('great'); timer = setTimeout(finish, 2000); }
      };
      kind = 'show'; draw(); addEventListener('pointerdown', skip, true); timer = setTimeout(next, 900);
    }
  };
}

GAMES.push({
  id: 'snake', name: 'Wort&shy;schlange', color: '#2f7d4f', score: true,
  art: '<g fill="#fff" opacity=".35"><rect x="4" y="4" width="18" height="18" rx="5"/><rect x="46" y="25" width="18" height="18" rx="5"/><rect x="4" y="46" width="18" height="18" rx="5"/><rect x="46" y="4" width="18" height="18" rx="5"/></g><path d="M34 13L13 34L34 34L55 55" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><g fill="#fff"><circle cx="34" cy="13" r="9"/><circle cx="13" cy="34" r="9"/><circle cx="34" cy="34" r="9"/><circle cx="55" cy="55" r="9"/></g>',
  get levels() { return snakeLevels(); }, extra: again => snakeRows(false, again), opt: l => snakePlan(l).opt, opts: SNAKE_SET.n.slice(1).flatMap(n => SNAKE_SET.time.slice(1).map(m => `:${n}x${m * 60}`)),
  rules: 'Finde so viele Wörter wie möglich, bevor die Zeit um ist. <b>Wische</b> von Buchstabe zu Buchstabe, auch schräg. Die Felder müssen sich berühren, und jedes Feld zählt pro Wort nur einmal. Wischst du ein Feld zurück, wird der letzte Buchstabe wieder frei. Wörter brauchen mindestens <b>3 Buchstaben</b>, auf der schweren Stufe 4. Lange Wörter bringen mehr: 3 Buchstaben 1 Punkt, dann 2, 4, 6, 9 und ab 8 Buchstaben 12 Punkte. Auch gebeugte Formen wie GEHT oder HÄUSER zählen, Namen von Personen und Orten nicht. ß steht als SS. Die Uhr läuft sofort los und hält an, solange ein Fenster offen ist. Am Ende zeigt das Raster das längste mögliche Wort. Raster und Zeit stellst du vor dem Start ein, jede Kombination hat ihren eigenen Rekord.',
  create(level) {
    const { n, time, opt } = snakePlan(level), z = snakeNew(level, n);
    return { lang: z.lang, n, min: z.min, grid: z.grid, opt, time, left: time, found: [], score: 0 };
  },
  mount(ui, s) {
    const before = s.before ??= ui.best() || 0; // in den Stand, damit Weiterspielen den alten Rekord noch kennt
    let over = false;
    const board = snakeBoard(ui, s, s.found, { ready: () => !over, word(w) { s.score += Snake.points(w); }, info });
    ui.tool('check', 'Fertig', () => { if (!over) openSheet('Runde beenden?', `Es sind noch ${clock(s.left)} übrig.`, [['Weiterspielen', () => {}, 'main'], ['Beenden', () => end('Fertig!'), 'plain']]); });
    ui.tick(() => { if (over) return; s.left--; info(); snakeTick(s); if (s.left <= 0) { quiet = false; end('Zeit um!'); } });
    function end(head) {
      over = true; board.stop(); ui.commit();
      const best = Snake.longest(s.grid, s.n, s.lang, s.min, s.found), miss = [...Snake.solve(s.grid, s.n, Snake.list(s.lang, 'common'), s.min)].filter(w => w !== best && !s.found.includes(w)).sort((a, b) => b.length - a.length).slice(0, 10);
      ui.over(head, `<b>${s.score}</b> ${s.score === 1 ? 'Punkt' : 'Punkte'} mit ${s.found.length} ${s.found.length === 1 ? 'Wort' : 'Wörtern'}.${s.score > before ? ' Neuer Rekord!' : before ? ` Dein Rekord ist ${before}.` : ''}<br>Das längste mögliche Wort war <b>${best}</b>${s.found.includes(best) ? ', und du hast es gefunden!' : '.'}${miss.length ? `<br>Das steckte auch noch drin: ${miss.join(', ')}.` : ''}`, next => board.reveal(best, next), s.score > before);
    }
    function info() { ui.info.innerHTML = `<span>Noch ${snakeTime(s)}</span><span>Punkte <b>${s.score}</b></span><span>Rekord <b>${Math.max(before, s.score)}</b></span>`; }
    if (s.left === s.time) board.deal();
  }
});
