'use strict';
// Wortschlange: Wörter über benachbarte Buchstaben wischen, gegen die Uhr. Gleicher Aufbau wie in games.js, das Duell dazu steht in duel.js.
// Feld samt Wischen, für das Solospiel und das Duell. found: gefundene Wörter, neuestes zuerst. on: ready(), start(), word(w) nach einem neuen Wort, info()
function snakeBoard(ui, s, found, on) {
  const n = s.n, nb = Snake.near(n), valid = Snake.solve(s.grid, n, Snake.list(s.lang, 'all'), s.min);
  const now = el('div', 'snow num'), board = el('div', 'board snake num'), list = el('div', 'wlist slist'), svg = el('div', 'strail'); board.style.setProperty('--n', n);
  let line = [], from = null, finger = 0, note = '';
  const cells = s.grid.map(() => { const b = el('span'); board.append(b); return b; });
  board.append(svg); ui.stage.before(now); ui.stage.append(board); ui.tools.before(list);
  ui.fit(() => board.style.setProperty('--s', size(ui.stage, n, n, 0, 0, 84) + 'px'));
  const pos = e => { const r = board.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * n, (e.clientY - r.top) / r.height * n]; };
  const step = (x, y) => { // nur nahe der Feldmitte, damit schräges Wischen die Nachbarn nicht mitnimmt
    const i = Math.floor(x), j = Math.floor(y), c = j * n + i;
    if (i < 0 || j < 0 || i >= n || j >= n || Math.hypot(x - i - .5, y - j - .5) > .42) return;
    if (c === line[line.length - 2]) line.pop(); else if (!line.includes(c) && nb[line[line.length - 1]].includes(c)) line.push(c);
  };
  board.onpointerdown = e => {
    if (!on.ready() || from) return;
    const [x, y] = from = pos(e); line = [Math.max(0, Math.min(n - 1, Math.floor(y))) * n + Math.max(0, Math.min(n - 1, Math.floor(x)))];
    finger = e.pointerId; board.setPointerCapture(finger); on.start(); note = ''; draw();
  };
  board.onpointermove = e => {
    if (!from || e.pointerId !== finger) return;
    const [x, y] = from, [u, v] = pos(e), k = Math.ceil(Math.hypot(u - x, v - y) / .15); // schnelles Wischen: Zwischenpunkte ergänzen
    for (let i = 1; i <= k; i++) step(x + (u - x) * i / k, y + (v - y) * i / k);
    from = [u, v]; draw();
  };
  board.onpointercancel = e => { if (e.pointerId !== finger) return; from = null; line = []; draw(); };
  board.onpointerup = e => {
    if (!from || e.pointerId !== finger) return;
    const w = line.map(c => s.grid[c]).join(''); from = null; line = [];
    if (w.length < 2) return draw();
    const fresh = !found.includes(w), ok = valid.has(w) && fresh;
    if (ok) { found.unshift(w); note = `<b class="ok">${w} +${Snake.points(w)}</b>`; }
    else note = `<b>${w}</b> ${!fresh ? 'hast du schon gefunden' : w.length < s.min ? 'ist zu kurz' : 'kenne ich nicht'}`;
    if (ok) on.word(w);
    draw(); if (ok) { list.scrollTop = 0; ui.commit(); } sfx(ok ? 'good' : 'bad');
  };
  ui.tool('reset', 'Drehen', () => { if (!on.ready() || from) return; s.grid = Snake.turn(s.grid, n); draw(); }); // Nachbarn bleiben Nachbarn, valid gilt also weiter
  function draw() {
    cells.forEach((c, i) => { c.textContent = s.grid[i]; c.className = line.includes(i) ? 'sel' : ''; });
    svg.innerHTML = line.length > 1 ? `<svg viewBox="0 0 ${n} ${n}"><path d="M${line.map(c => `${c % n + .5} ${Math.floor(c / n) + .5}`).join('L')}"/></svg>` : '';
    now.innerHTML = line.length ? `<b>${line.map(c => s.grid[c]).join('')}</b>` : note || 'Wische ein Wort';
    list.innerHTML = found.map(w => `<span>${w}</span>`).join(''); on.info();
  }
  draw();
  return { stop() { from = null; line = []; draw(); } };
}

GAMES.push({
  id: 'snake', name: 'Wort&shy;schlange', color: '#2f7d4f', score: true,
  art: '<g fill="#fff" opacity=".35"><rect x="4" y="4" width="18" height="18" rx="5"/><rect x="46" y="25" width="18" height="18" rx="5"/><rect x="4" y="46" width="18" height="18" rx="5"/><rect x="46" y="4" width="18" height="18" rx="5"/></g><path d="M34 13L13 34L34 34L55 55" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><g fill="#fff"><circle cx="34" cy="13" r="9"/><circle cx="13" cy="34" r="9"/><circle cx="34" cy="34" r="9"/><circle cx="55" cy="55" r="9"/></g>',
  levels: BOTH(['leicht', 'mittel', 'schwer'], ['4×4, 4 Minuten, viele Wörter', '4×4, 3 Minuten', '5×5, 3 Minuten, ab 4 Buchstaben']),
  rules: 'Finde so viele Wörter wie möglich, bevor die Zeit um ist. <b>Wische</b> von Buchstabe zu Buchstabe, auch schräg. Die Felder müssen sich berühren, und jedes Feld zählt pro Wort nur einmal. Wischst du ein Feld zurück, wird der letzte Buchstabe wieder frei. Wörter brauchen mindestens <b>3 Buchstaben</b>, auf der schweren Stufe 4. Lange Wörter bringen mehr: 3 Buchstaben 1 Punkt, dann 2, 4, 6, 9 und ab 8 Buchstaben 12 Punkte. Auch gebeugte Formen wie GEHT oder HÄUSER zählen, ß steht als SS. Die Uhr läuft mit dem ersten Wischen los und hält an, solange ein Fenster offen ist.',
  create(level) {
    const r = recent('used:snake:' + (level < 3 ? 'de' : 'en'), 200), z = Snake.create(level, r.old); r.add([z.word]);
    return { lang: z.lang, n: z.n, min: z.min, grid: z.grid, left: Snake.LEVELS[level % 3].time, on: false, found: [], score: 0 };
  },
  mount(ui, s) {
    const before = s.before ??= ui.best() || 0; // in den Stand, damit Weiterspielen den alten Rekord noch kennt
    let over = false;
    const board = snakeBoard(ui, s, s.found, { ready: () => !over, start() { s.on = true; }, word(w) { s.score += Snake.points(w); }, info });
    ui.tool('check', 'Fertig', () => { if (!over) openSheet('Runde beenden?', `Es sind noch ${clock(s.left)} übrig.`, [['Weiterspielen', () => {}, 'main'], ['Beenden', () => end('Fertig!'), 'plain']]); });
    ui.tick(() => { if (over || !s.on) return; s.left--; info(); if (s.left <= 0) { quiet = false; end('Zeit um!'); } });
    function end(head) {
      over = true; board.stop(); ui.commit();
      const miss = [...Snake.solve(s.grid, s.n, Snake.list(s.lang, 'common'), s.min)].filter(w => !s.found.includes(w)).sort((a, b) => b.length - a.length).slice(0, 10);
      ui.over(head, `<b>${s.score}</b> ${s.score === 1 ? 'Punkt' : 'Punkte'} mit ${s.found.length} ${s.found.length === 1 ? 'Wort' : 'Wörtern'}.${s.score > before ? ' Neuer Rekord!' : before ? ` Dein Rekord ist ${before}.` : ''}${miss.length ? `<br>Das steckte auch noch drin: ${miss.join(', ')}.` : ''}`);
    }
    function info() { ui.info.innerHTML = `<span>Noch <b>${clock(s.left)}</b></span><span>Punkte <b>${s.score}</b></span><span>Rekord <b>${Math.max(before, s.score)}</b></span>`; }
  }
});
