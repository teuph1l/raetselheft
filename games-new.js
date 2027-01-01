'use strict';
// Farben sortieren, Wortsuche und Brücken bauen. Gleicher Aufbau wie in games.js.
GAMES.push(
{
  id: 'search', name: 'Wortsuche', color: '#8c4a2f',
  art: '<g fill="#fff" font-size="16" font-weight="700" text-anchor="middle"><text x="14" y="21">K</text><text x="34" y="21">A</text><text x="54" y="21">T</text><text x="14" y="61">O</text><text x="34" y="61">R</text><text x="54" y="61">E</text></g><rect x="3" y="26" width="62" height="19" rx="9.500" fill="#fff"/><g fill="#8c4a2f" font-size="16" font-weight="800" text-anchor="middle"><text x="14" y="41">S</text><text x="34" y="41">U</text><text x="54" y="41">P</text></g>',
  levels: BOTH(['leicht', 'mittel', 'schwer'], ['6 Wörter, gerade', '9 Wörter, auch schräg', '12 Wörter, auch rückwärts']),
  rules: 'Im Buchstabenfeld sind alle Wörter aus der Liste versteckt. <b>Wische</b> vom ersten bis zum letzten Buchstaben, dann wird das Wort markiert. Auf der leichten Stufe stehen Wörter nur waagerecht und senkrecht, auf der mittleren auch schräg, auf der schweren zusätzlich rückwärts. <b>Tipp</b> zeigt den Anfang eines Wortes.',
  create(level, daily) {
    const lang = level < 3 ? 'de' : 'en', r = daily ? null : recent('used:search:' + lang, 200), s = Logic.searchCreate(level, r ? r.old : []);
    if (r) r.add(s.words);
    return { ...s, found: [], marks: [], tips: 0 };
  },
  mount(ui, s) {
    const n = s.n, board = el('div', 'board search num'), list = el('div', 'wlist'); board.style.setProperty('--n', n);
    let from = -1, line = [], over = false, tip = -1;
    const cells = s.grid.map((c, i) => { const b = el('span', '', c); b.dataset.i = i; board.append(b); return b; });
    ui.stage.append(board); ui.tools.before(list);
    ui.fit(() => board.style.setProperty('--s', size(ui.stage, n, n, 0, 0, 48) + 'px'));
    const at = e => { // auch neben dem Feld weiterwischen
      const r = board.getBoundingClientRect(), k = v => Math.max(0, Math.min(n - 1, Math.floor(v * n / r.width)));
      return k(e.clientY - r.top) * n + k(e.clientX - r.left);
    };
    board.onpointerdown = e => { if (over || from >= 0) return; from = at(e); line = [from]; board.setPointerCapture(e.pointerId); draw(); };
    board.onpointermove = e => { if (from < 0) return; line = Logic.searchLine(n, from, at(e)); draw(); };
    board.onpointercancel = () => { from = -1; line = []; draw(); };
    board.onpointerup = () => {
      if (from < 0) return;
      const t = line.map(i => s.grid[i]).join(''), back = [...t].reverse().join(''), w = s.words.find(o => !s.found.includes(o) && (o === t || o === back));
      if (w) { s.found.push(w); s.marks.push(...line); tip = -1; }
      from = -1; line = []; draw();
      if (!w) return;
      ui.commit();
      if (s.found.length === s.words.length) { over = true; ui.win('Alle Wörter gefunden.', !s.tips); }
    };
    ui.tool('tip', 'Tipp', () => {
      if (over) return;
      const w = s.words.find(o => !s.found.includes(o));
      for (let a = 0; a < n * n; a++) for (let b = 0; b < n * n; b++) {
        if (s.grid[a] !== w[0]) break;
        const l = Logic.searchLine(n, a, b);
        if (l.length === w.length && l.map(i => s.grid[i]).join('') === w) { tip = a; s.tips++; draw(); ui.commit(); ui.info.innerHTML = `<b>${w}</b> beginnt beim markierten Buchstaben`; return; }
      }
    });
    function draw() {
      cells.forEach((c, i) => { c.className = (line.includes(i) ? 'sel' : s.marks.includes(i) ? 'hit' : '') + (i === tip ? ' tip' : ''); });
      list.innerHTML = s.words.map(w => `<span${s.found.includes(w) ? ' class="done"' : ''}>${w}</span>`).join('');
      ui.info.innerHTML = `<span>Gefunden <b>${s.found.length}</b> von ${s.words.length}</span><span>Tipps <b>${s.tips}</b></span>`;
    }
    draw();
  }
},
{
  id: 'sort', name: 'Farben sortieren', color: '#0b76a3',
  art: '<g fill="none" stroke="#fff" stroke-width="3"><path d="M6 6v48a7 7 0 0 0 14 0V6M27 6v48a7 7 0 0 0 14 0V6M48 6v48a7 7 0 0 0 14 0V6"/></g><g fill="#fff"><rect x="9" y="38" width="8" height="18" rx="3"/><rect x="30" y="22" width="8" height="14" rx="2" opacity=".5"/><rect x="30" y="38" width="8" height="18" rx="3"/><rect x="51" y="46" width="8" height="10" rx="3" opacity=".5"/></g>',
  levels: Logic.SORT.map((c, i) => [['Leicht', 'Mittel', 'Schwer'][i], `${c.colors} Farben`]),
  rules: 'Sortiere die Farben, bis in jedem Glas nur noch eine Farbe ist. Tippe erst auf das Glas, aus dem du gießen willst, dann auf das Ziel. Gießen geht nur <b>auf die gleiche Farbe</b> oder in ein <b>leeres Glas</b>, und nur solange Platz ist. Jedes Rätsel ist lösbar. <b>Tipp</b> zeigt den nächsten Zug.',
  create(level) { const g = Logic.sortCreate(level); return { g, start: JSON.stringify(g), undo: [], moves: 0, tips: 0 }; },
  mount(ui, s) {
    const P = [['#d43a34', '#fff'], ['#f2c21a', '#16232e'], ['#2b62d9', '#fff'], ['#1f8a5b', '#fff'], ['#8a4fd0', '#fff'], ['#f08a24', '#16232e'], ['#6fd0e6', '#16232e'], ['#5c4033', '#fff'], ['#f29ac0', '#16232e'], ['#a8d65c', '#16232e'], ['#8794a0', '#16232e']];
    const board = el('div', 'tubes num'); let pick = -1, hint = null, over = false;
    const glasses = s.g.map((_, i) => { const b = el('button', 'tube'); b.onclick = () => tap(i); board.append(b); return b; });
    ui.stage.append(board);
    const cols = s.g.length > 10 ? 5 : s.g.length > 7 ? 5 : 4, lines = Math.ceil(s.g.length / cols);
    board.style.setProperty('--n', cols);
    ui.fit(() => board.style.setProperty('--u', Math.max(16, Math.min(46, Math.floor((ui.stage.clientWidth - 10 * cols) / cols - 8), Math.floor((ui.stage.clientHeight - 30 * lines) / lines / Logic.CAP))) + 'px'));
    function tap(i) {
      if (over) return;
      hint = null;
      if (pick < 0) { if (s.g[i].length && !Logic.sortFull(s.g[i])) pick = i; } else if (pick === i) pick = -1;
      else if (Logic.sortCan(s.g, pick, i)) {
        s.undo.push(JSON.stringify(s.g)); if (s.undo.length > 200) s.undo.shift();
        const had = s.g[i].length; Logic.sortPour(s.g, pick, i); pick = -1; s.moves++; draw(); ui.commit();
        [...glasses[i].children].slice(had).forEach((e, k) => moving(e, [{ transform: 'translateY(-90%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 170, { delay: k * 45, fill: 'backwards' }));
        if (Logic.sortDone(s.g)) { over = true; ui.win(`Sortiert in ${s.moves} Zügen.`, !s.tips); } else if (!Logic.sortMoves(s.g).length) ui.info.innerHTML = '<b>Kein Zug mehr frei. Geh ein paar Züge zurück.</b>';
        return;
      } else pick = s.g[i].length && !Logic.sortFull(s.g[i]) ? i : -1;
      draw();
    }
    const undo = ui.tool('undo', 'Zurück', () => { if (s.undo.length && !over) { s.g = JSON.parse(s.undo.pop()); pick = -1; hint = null; draw(); ui.commit(); } });
    ui.tool('reset', 'Von vorn', () => { if (over) return; s.g = JSON.parse(s.start); s.undo = []; s.moves = 0; pick = -1; hint = null; draw(); ui.commit(); });
    ui.tool('tip', 'Tipp', () => {
      if (over) return;
      const m = Logic.sortSolve(s.g); pick = -1; hint = m && m[0];
      if (m) s.tips++;
      draw(); ui.commit();
      if (!m) ui.info.innerHTML = '<b>Von hier finde ich keine Lösung. Geh ein paar Züge zurück.</b>';
    });
    function draw() {
      glasses.forEach((b, i) => {
        const t = s.g[i];
        b.className = 'tube' + (i === pick ? ' pick' : '') + (Logic.sortFull(t) ? ' full' : '') + (hint && hint.includes(i) ? (hint[0] === i ? ' tip' : ' tip to') : '');
        b.innerHTML = t.map(c => `<i style="background:${P[c][0]};color:${P[c][1]}">${c + 1}</i>`).join('');
        b.setAttribute('aria-label', `Glas ${i + 1}: ${t.map(c => c + 1).join(', ') || 'leer'}`);
      });
      undo.disabled = !s.undo.length;
      ui.info.innerHTML = `<span>Züge <b>${s.moves}</b></span><span>Tipps <b>${s.tips}</b></span>`;
    }
    draw();
  }
},
{
  id: 'hashi', name: 'Brücken bauen', color: '#3d4a9e',
  art: '<g stroke="#fff" stroke-width="3"><path d="M14 12h40M14 17h40M14 14v40M54 14v40"/></g><g fill="#fff"><circle cx="14" cy="14" r="11"/><circle cx="54" cy="14" r="11"/><circle cx="14" cy="54" r="11"/><circle cx="54" cy="54" r="11"/></g><g fill="#3d4a9e" font-size="15" font-weight="800" text-anchor="middle"><text x="14" y="19.500">3</text><text x="54" y="19.500">3</text><text x="14" y="59.500">1</text><text x="54" y="59.500">1</text></g>',
  levels: Logic.HASHI.map((h, i) => [['Leicht', 'Mittel', 'Schwer', 'Experte'][i], `${h.n}×${h.n}, ${h.isles} Inseln`]),
  rules: 'Verbinde alle Inseln mit Brücken. Die Zahl sagt, <b>wie viele Brücken</b> an der Insel enden. Brücken laufen nur waagerecht oder senkrecht, kreuzen sich nie, und zwischen zwei Inseln passen <b>höchstens zwei</b>. Am Ende müssen <b>alle Inseln zusammenhängen</b>. Wische von einer Insel zur nächsten oder tippe auf die Lücke dazwischen: erst eine Brücke, dann zwei, dann wieder keine.',
  create(level) { const p = Logic.hashiCreate(level); return { ...p, b: p.sol.map(() => 0), undo: [], tips: 0 }; },
  mount(ui, s) {
    const n = s.n, edges = Logic.hashiEdges(s.isles, n), board = el('div', 'hashi num'); let over = false, start = null, tip = -1;
    ui.stage.append(board);
    ui.fit(() => { const px = size(ui.stage, n, n, 0, 0, 64) * n; board.style.width = board.style.height = px + 'px'; });
    const X = c => c % n * 10 + 5, Y = c => Math.floor(c / n) * 10 + 5;
    const sum = i => edges.reduce((t, e, k) => t + (e.a === i || e.b === i ? s.b[k] : 0), 0);
    const set = (k, v) => { s.undo.push([k, s.b[k]]); if (s.undo.length > 200) s.undo.shift(); s.b[k] = v; };
    const cycle = k => {
      if (k < 0) return;
      tip = -1;
      if (!s.b[k] && edges[k].cross.some(j => s.b[j])) { draw(); ui.info.innerHTML = '<b>Brücken dürfen sich nicht kreuzen</b>'; return; }
      set(k, (s.b[k] + 1) % 3); done();
    };
    const pos = e => { const r = board.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * n, (e.clientY - r.top) / r.height * n]; };
    board.onpointerdown = e => { if (over || start) return; start = pos(e); board.setPointerCapture(e.pointerId); };
    board.onpointercancel = () => { start = null; };
    board.onpointerup = e => {
      if (!start) return;
      const [x, y] = start, [u, v] = pos(e), dx = u - x, dy = v - y; start = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 0.5) { // wischen: von der nächstgelegenen Insel in Wischrichtung
        let i = -1, best = 0.9;
        s.isles.forEach((c, k) => { const d = Math.hypot(c % n + 0.5 - x, Math.floor(c / n) + 0.5 - y); if (d < best) { best = d; i = k; } });
        const down = Math.abs(dy) > Math.abs(dx), fwd = (down ? dy : dx) > 0;
        return cycle(i < 0 ? -1 : edges.findIndex(q => q.down === down && (fwd ? q.a : q.b) === i));
      }
      const cell = Math.floor(y) * n + Math.floor(x), hit = edges.flatMap((q, k) => q.cells.includes(cell) ? [k] : []);
      const built = hit.find(k => s.b[k]), flat = Math.abs(y % 1 - 0.5) < Math.abs(x % 1 - 0.5);
      cycle(built ?? hit.find(k => edges[k].down !== flat) ?? hit[0] ?? -1);
    };
    const undo = ui.tool('undo', 'Zurück', () => { const u = s.undo.pop(); if (u && !over) { s.b[u[0]] = u[1]; tip = -1; done(); } });
    ui.tool('tip', 'Tipp', () => {
      if (over) return;
      let k = s.b.findIndex((v, i) => v > s.sol[i]); if (k < 0) k = s.b.findIndex((v, i) => v !== s.sol[i]);
      if (k < 0) return;
      set(k, s.sol[k]); s.tips++; tip = k; done();
    });
    ui.tool('reset', 'Leeren', () => { if (!over) { s.b.fill(0); s.undo = []; tip = -1; done(); } });
    function draw() {
      const lines = edges.map((e, k) => {
        if (!s.b[k]) return '';
        const a = s.isles[e.a], b = s.isles[e.b];
        return (s.b[k] === 2 ? [-1.1, 1.1] : [0]).map(o => `<path d="M${X(a) + (e.down ? o : 0)} ${Y(a) + (e.down ? 0 : o)}L${X(b) + (e.down ? o : 0)} ${Y(b) + (e.down ? 0 : o)}"${k === tip ? ' class="tip"' : ''}/>`).join('');
      }).join('');
      board.innerHTML = `<svg viewBox="0 0 ${n * 10} ${n * 10}">${lines}${s.isles.map((c, i) => { const d = sum(i) - s.need[i]; return `<g class="${d > 0 ? 'bad' : d ? '' : 'ok'}"><circle cx="${X(c)}" cy="${Y(c)}" r="4.200"/><text x="${X(c)}" y="${Y(c) + 1.8}">${s.need[i]}</text></g>`; }).join('')}</svg>`;
      undo.disabled = !s.undo.length;
      ui.info.innerHTML = `<span>Fertige Inseln <b>${s.need.filter((v, i) => sum(i) === v).length}</b> von ${s.isles.length}</span><span>Tipps <b>${s.tips}</b></span>`;
    }
    function done() {
      draw(); ui.commit();
      if (!s.need.every((v, i) => sum(i) === v)) return;
      if (Logic.hashiJoined(s.isles.length, edges, k => s.b[k] > 0)) { over = true; ui.win('Alle Inseln sind verbunden.', !s.tips); } else ui.info.innerHTML = '<b>Alle Zahlen stimmen, aber die Inseln hängen noch nicht zusammen</b>';
    }
    draw();
  }
});
const ORDER = ['sudoku', 'cross', 'wordle', 'soli', 'freecell', 'spider', 'crime', 'alibi', 'crown', 'line', 'snake', 'search', 'sort', 'mines', 'nono', 'binairo', 'kaku', 'hashi', 'soko', 'hang', 'calc', 'code', 't2048', 'lights'];
GAMES.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
