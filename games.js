'use strict';
// Jedes Spiel: create(level) liefert den speicherbaren Zustand, mount(ui, s) zeichnet ihn und nimmt Eingaben an.
// ui: stage, info, tools, tool(), commit() speichern, win(), lose(), fit(fn) bei Größenänderung
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const ICON = {
  undo: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg>',
  erase: '<svg viewBox="0 0 24 24"><path d="M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6"/></svg>',
  tip: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0L15 16H9z"/></svg>',
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M6 21V4"/><path d="M6 4l12 4.5L6 13z" fill="currentColor"/></svg>',
  mine: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="5.5"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></svg>',
  dig: '<svg viewBox="0 0 24 24"><path d="M5 4l6 15 2-6 6-2z"/></svg>',
  fill: '<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/></svg>',
  cross: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  reset: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/></svg>',
  list: '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1"/></svg>',
  view: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 5"/><circle cx="16" cy="9" r="1.200"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>'
};
const size = (stage, cols, rows, gap = 0, pad = 0, max = 64) => Math.max(14, Math.min(max, Math.floor(Math.min(
  (stage.clientWidth - pad - gap * (cols - 1)) / cols, (stage.clientHeight - pad - gap * (rows - 1)) / rows))));

const PEGS = [['#d43a34', '#fff'], ['#f2c21a', '#16232e'], ['#2b62d9', '#fff'], ['#1f8a5b', '#fff'], ['#8a4fd0', '#fff'], ['#f08a24', '#16232e'], ['#6fd0e6', '#16232e'], ['#4a3a30', '#fff']]; // Mastermind-Farben
const GAMES = [
{
  id: 'sudoku', name: 'Sudoku', color: '#2b62d9',
  art: '<g fill="none" stroke="#fff" stroke-width="3"><rect x="4" y="4" width="60" height="60" rx="6"/><path d="M24 4v60M44 4v60M4 24h60M4 44h60" stroke-width="2"/></g><g fill="#fff" font-size="16" font-weight="700" text-anchor="middle"><text x="14" y="20">7</text><text x="34" y="40">3</text><text x="54" y="60">9</text><text x="54" y="20">1</text></g>',
  levels: [['Leicht', '42 Vorgaben'], ['Mittel', '32 Vorgaben'], ['Schwer', 'Paare und Schnittmengen'], ['Experte', 'Fortgeschrittene Techniken']],
  rules: 'Fülle das Feld so aus, dass jede Zeile, jede Spalte und jeder 3×3-Block die Ziffern 1 bis 9 genau einmal enthält. Tippe auf ein Feld und dann auf eine Ziffer. Mit <b>Notiz</b> trägst du kleine Merkziffern ein. Doppelte Ziffern werden rot. <b>Tipp</b> füllt das gewählte Feld richtig aus.',
  create(level) { const p = Logic.sudokuCreate(level); return { p: p.puzzle, sol: p.solution, v: p.puzzle.slice(), n: Array(81).fill(0), undo: [], sel: -1, note: false, tips: 0 }; },
  mount(ui, s) {
    const board = el('div', 'board sudoku num'), cells = Logic.range(81).map(i => {
      const b = el('button'); b.dataset.i = i;
      if (i % 9 === 2 || i % 9 === 5) b.classList.add('r');
      if ([2, 5].includes(Math.floor(i / 9))) b.classList.add('d');
      b.onclick = () => { s.sel = i; draw(); };
      board.append(b); return b;
    });
    board.style.setProperty('--n', 9);
    ui.stage.append(board);
    ui.fit(() => board.style.setProperty('--s', size(ui.stage, 9, 9, 0, 4) + 'px'));
    const push = () => { s.undo.push([s.v.slice(), s.n.slice()]); if (s.undo.length > 50) s.undo.shift(); };
    const locked = i => i < 0 || s.p[i];
    const put = (i, d) => { s.v[i] = d; s.n[i] = 0; if (d) for (const p of Logic.PEERS[i]) s.n[p] &= ~(1 << (d - 1)); };
    const enter = d => {
      if (locked(s.sel)) return;
      push();
      if (s.note && !s.v[s.sel]) s.n[s.sel] ^= 1 << (d - 1); else put(s.sel, s.v[s.sel] === d ? 0 : d);
      done();
    };
    const pad = el('div', 'pad num'), keys = Logic.range(9).map(k => { const b = el('button'); b.onclick = () => enter(k + 1); pad.append(b); return b; });
    ui.tools.before(pad);
    const undo = ui.tool('undo', 'Zurück', () => { const u = s.undo.pop(); if (u) { [s.v, s.n] = u; done(); } });
    ui.tool('erase', 'Leeren', () => { if (!locked(s.sel) && (s.v[s.sel] || s.n[s.sel])) { push(); s.v[s.sel] = 0; s.n[s.sel] = 0; done(); } });
    const note = ui.tool('pen', 'Notiz', () => { s.note = !s.note; draw(); });
    ui.tool('tip', 'Tipp', () => {
      let i = s.sel;
      if (locked(i) || s.v[i] === s.sol[i]) i = s.v.findIndex((v, k) => v !== s.sol[k]);
      if (i < 0) return;
      push(); s.sel = i; put(i, s.sol[i]); s.tips++; done();
    });
    function draw() {
      const val = s.sel >= 0 ? s.v[s.sel] : 0;
      cells.forEach((b, i) => {
        const v = s.v[i], c = b.classList;
        b.innerHTML = v || (s.n[i] ? '<i>' + Logic.range(9).map(d => `<span>${s.n[i] >> d & 1 ? d + 1 : '&nbsp;'}</span>`).join('') + '</i>' : '');
        c.toggle('given', !!s.p[i]); c.toggle('sel', i === s.sel);
        c.toggle('peer', s.sel >= 0 && Logic.PEERS[s.sel].includes(i));
        c.toggle('same', !!val && v === val);
        c.toggle('bad', !!v && Logic.PEERS[i].some(p => s.v[p] === v));
      });
      keys.forEach((b, k) => { const left = 9 - s.v.filter(v => v === k + 1).length; b.innerHTML = `${k + 1}<small>${Math.max(0, left)}</small>`; b.disabled = left <= 0 && val !== k + 1; });
      note.classList.toggle('on', s.note); undo.disabled = !s.undo.length;
      ui.info.innerHTML = `<span>Noch <b>${s.v.filter(v => !v).length}</b> Felder</span><span>Tipps <b>${s.tips}</b></span>`;
    }
    function done() { draw(); ui.commit(); if (s.v.every((v, i) => v === s.sol[i])) ui.win(s.tips ? `Mit ${s.tips} ${s.tips === 1 ? 'Tipp' : 'Tipps'} gelöst.` : 'Ohne Tipps gelöst.', !s.tips); }
    draw();
  }
},
{
  id: 'mines', name: 'Minesweeper', color: '#c93a32',
  art: '<g fill="#fff"><rect x="4" y="4" width="18" height="18" rx="4" opacity=".45"/><rect x="25" y="4" width="18" height="18" rx="4" opacity=".45"/><rect x="46" y="4" width="18" height="18" rx="4"/><rect x="4" y="25" width="18" height="18" rx="4"/><rect x="25" y="25" width="18" height="18" rx="4"/><rect x="46" y="25" width="18" height="18" rx="4" opacity=".45"/><rect x="4" y="46" width="18" height="18" rx="4"/><rect x="25" y="46" width="18" height="18" rx="4" opacity=".45"/><rect x="46" y="46" width="18" height="18" rx="4"/></g><g fill="#c93a32"><circle cx="34" cy="34" r="6"/><path d="M52 7v12M52 7l8 3-8 3z" stroke="#c93a32" stroke-width="2"/></g>',
  levels: Logic.MINES.map((m, i) => [['Leicht', 'Mittel', 'Schwer'][i], `${m.w}×${m.h}, ${m.m} Minen`]),
  rules: 'Decke alle Felder ohne Mine auf. Eine Zahl sagt, wie viele Minen direkt daneben liegen. <b>Lange drücken</b> setzt eine Fahne, oder du schaltest unten auf <b>Fahne</b> um. Tippst du auf eine Zahl, deren Fahnen schon alle stehen, öffnen sich die übrigen Nachbarn. Jedes Spielfeld ist ohne Raten lösbar.',
  create(level) { const { w, h } = Logic.MINES[level]; return { level, mines: null, open: Array(w * h).fill(0), flag: Array(w * h).fill(0), mode: false, boom: -1 }; },
  mount(ui, s) {
    const { w, h, m } = Logic.MINES[s.level], nb = Logic.neighbours(w, h);
    let counts = s.mines && Logic.mineCounts(s.mines, nb), over = false;
    const board = el('div', 'board mines'); board.style.setProperty('--n', w);
    const cells = Logic.range(w * h).map(i => { const b = el('button'); b.dataset.i = i; board.append(b); return b; });
    ui.stage.append(board);
    ui.fit(() => board.style.setProperty('--s', size(ui.stage, w, h, 2) + 'px'));
    const flag = i => { if (!s.open[i]) { s.flag[i] ^= 1; done(); } };
    const open = i => {
      if (s.flag[i]) return;
      if (!s.mines) { s.mines = Logic.minesCreate(s.level, i); counts = Logic.mineCounts(s.mines, nb); }
      let todo = [i];
      if (s.open[i]) {
        if (!counts[i] || nb[i].reduce((a, j) => a + s.flag[j], 0) !== counts[i]) return;
        todo = nb[i].filter(j => !s.flag[j] && !s.open[j]);
      }
      const hit = todo.find(j => s.mines[j]);
      if (hit !== undefined) s.boom = hit; else todo.forEach(j => Logic.minesReveal(s.open, s.mines, counts, nb, j, s.flag));
      done();
    };
    let timer = 0, down = -1, x = 0, y = 0;
    const cancel = () => { clearTimeout(timer); down = -1; };
    board.onpointerdown = e => {
      const b = e.target.closest('button'); if (!b || over) return;
      down = +b.dataset.i; x = e.clientX; y = e.clientY;
      clearTimeout(timer);
      timer = setTimeout(() => { const i = down; down = -1; if (i >= 0 && !over) flag(i); }, 350);
    };
    board.onpointermove = e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 14) cancel(); };
    board.onpointercancel = cancel;
    board.onpointerup = () => { const i = down; cancel(); if (i >= 0 && !over) { if (s.mode && !s.open[i]) flag(i); else open(i); } };
    const dig = ui.tool('dig', 'Aufdecken', () => { s.mode = false; draw(); }), fl = ui.tool('flag', 'Fahne', () => { s.mode = true; draw(); });
    function draw() {
      const lost = s.boom >= 0;
      cells.forEach((b, i) => {
        const mine = lost && s.mines[i];
        b.className = i === s.boom ? 'boom' : s.open[i] ? 'm' + counts[i] : 'c' + (lost && s.flag[i] && !s.mines[i] ? ' wrong' : '');
        b.innerHTML = s.open[i] ? counts[i] || '' : s.flag[i] ? ICON.flag : mine ? ICON.mine : '';
      });
      dig.classList.toggle('on', !s.mode); fl.classList.toggle('on', s.mode);
      ui.info.innerHTML = `<span>Minen übrig <b>${m - s.flag.reduce((a, b) => a + b, 0)}</b></span>`;
    }
    function done() {
      draw();
      if (s.boom >= 0) { over = true; ui.lose('Das war eine Mine.', 'Das rot markierte Feld hat dich erwischt.'); }
      else if (s.open.filter(Boolean).length === w * h - m) { over = true; ui.win('Alle Minen gefunden.'); }
      else ui.commit();
    }
    draw();
  }
},
{
  id: 'nono', name: 'Nonogramm', color: '#6a4bc4',
  art: (() => { const p = ['01010', '11111', '11111', '01110', '00100']; return p.map((r, y) => [...r].map((c, x) => `<rect x="${4 + x * 12.2}" y="${4 + y * 12.2}" width="11" height="11" rx="2" fill="#fff" opacity="${c === '1' ? 1 : .25}"/>`).join('')).join(''); })(),
  levels: Logic.NONO.map((n, i) => [['Leicht', 'Mittel', 'Schwer', 'Experte'][i], `${n}×${n} Felder`]),
  rules: 'Die Zahlen am Rand sagen, wie viele Felder in dieser Zeile oder Spalte hintereinander gefüllt sind. Zwischen zwei Gruppen liegt mindestens ein leeres Feld. Fülle die richtigen Felder und markiere sichere Lücken mit <b>Kreuz</b>. Du kannst auch über mehrere Felder wischen. Zahlen verblassen, sobald die Reihe passt.',
  create(level) { const p = Logic.nonoCreate(level); return { n: p.n, clues: p.clues, g: Array(p.n * p.n).fill(0), x: false }; },
  mount(ui, s) {
    const n = s.n, wrap = el('div', 'nono'), cc = el('div', 'cc'), rc = el('div', 'rc'), board = el('div', 'board');
    const label = c => { const e = el('span', 'num', c.map(v => `<b>${v}</b>`).join('')); return e; };
    const rows = s.clues.rows.map(c => { const e = label(c); rc.append(e); return e; }), cols = s.clues.cols.map(c => { const e = label(c); cc.append(e); return e; });
    const cells = s.g.map((_, i) => {
      const b = el('button'); b.dataset.i = i;
      if (i % n % 5 === 4 && i % n < n - 1) b.classList.add('r');
      if (Math.floor(i / n) % 5 === 4 && i < n * (n - 1)) b.classList.add('d');
      board.append(b); return b;
    });
    wrap.append(cc, rc, board); wrap.style.setProperty('--n', n); ui.stage.append(wrap);
    const deepR = Math.max(...s.clues.rows.map(c => c.length)), deepC = Math.max(...s.clues.cols.map(c => c.length));
    ui.fit(() => {
      const f = n > 8 ? 13 : 17;
      wrap.style.setProperty('--f', f + 'px');
      wrap.style.setProperty('--s', Math.max(14, Math.min(60, Math.floor(Math.min(
        (ui.stage.clientWidth - 12 - deepR * f * (n > 8 ? 1.05 : .98)) / n, (ui.stage.clientHeight - 8 - deepC * f * 1.12) / n)))) + 'px');
    });
    let from = null, to = null, over = false;
    const paint = i => { if (s.g[i] === from) { s.g[i] = to; draw(); } };
    board.onpointerdown = e => {
      const b = e.target.closest('button'); if (!b || over) return;
      const i = +b.dataset.i, want = s.x ? 2 : 1;
      from = s.g[i]; to = from === want ? 0 : want; paint(i);
    };
    board.onpointermove = e => {
      if (from === null) return;
      const b = document.elementFromPoint(e.clientX, e.clientY);
      if (b && b.parentNode === board) paint(+b.dataset.i);
    };
    const end = () => {
      if (from === null) return;
      from = null; ui.commit();
      if (rows.concat(cols).every(e => e.classList.contains('ok'))) { over = true; ui.win('Das Bild ist fertig.'); }
    };
    board.onpointerup = board.onpointercancel = end;
    const f = ui.tool('fill', 'Füllen', () => { s.x = false; draw(); }), x = ui.tool('cross', 'Kreuz', () => { s.x = true; draw(); });
    ui.tool('reset', 'Leeren', () => { s.g.fill(0); draw(); ui.commit(); });
    const same = (a, b) => a.join() === b.join();
    function draw() {
      cells.forEach((b, i) => { b.classList.toggle('f', s.g[i] === 1); b.classList.toggle('x', s.g[i] === 2); });
      rows.forEach((e, y) => e.classList.toggle('ok', same(Logic.clue(Logic.row(s.g, n, y)), s.clues.rows[y])));
      cols.forEach((e, k) => e.classList.toggle('ok', same(Logic.clue(Logic.col(s.g, n, k)), s.clues.cols[k])));
      f.classList.toggle('on', !s.x); x.classList.toggle('on', s.x);
      const ok = rows.concat(cols).filter(e => e.classList.contains('ok')).length;
      ui.info.innerHTML = `<span>Reihen passend <b>${ok}</b> von ${2 * n}</span>`;
    }
    draw();
  }
},
{
  id: 't2048', name: '2048', color: '#b8560b', score: true,
  art: '<g fill="#fff"><rect x="4" y="4" width="29" height="29" rx="6" opacity=".35"/><rect x="36" y="4" width="29" height="29" rx="6"/><rect x="4" y="36" width="29" height="29" rx="6"/><rect x="36" y="36" width="29" height="29" rx="6" opacity=".6"/></g><g fill="#b8560b" font-size="17" font-weight="800" text-anchor="middle"><text x="50.500" y="25">2</text><text x="18.500" y="57">8</text></g>',
  levels: Logic.T2048.map((t, i) => [['Leicht', 'Mittel', 'Schwer'][i], `${t.n}×${t.n}, Ziel ${t.target}`]),
  rules: 'Wische in eine Richtung, dann rutschen alle Steine dorthin. Zwei gleiche Zahlen verschmelzen zu ihrer Summe. Nach jedem Zug kommt ein neuer Stein dazu. Erreiche die Zielzahl, bevor kein Zug mehr möglich ist. Danach kannst du weiter Punkte sammeln.',
  create(level) { const { n, target } = Logic.T2048[level], g = Array(n * n).fill(0); Logic.t2048Spawn(g); Logic.t2048Spawn(g); return { n, target, g, score: 0, undo: null, reached: false }; },
  mount(ui, s) {
    const n = s.n, board = el('div', 'board t2048 num'); board.style.setProperty('--n', n);
    const cells = s.g.map(() => { const c = el('div'); board.append(c); return c; });
    let px = 60, fresh = -1, merged = [], path = [];
    ui.stage.append(board); ui.stage.style.touchAction = 'none';
    ui.fit(() => { px = size(ui.stage, n, n, 8, 16, 110); board.style.setProperty('--s', px + 'px'); draw(); });
    const move = dir => {
      const r = Logic.t2048Move(s.g, n, dir);
      if (!r.moved) return;
      const was = s.g; path = r.path.map(([a, b]) => [a, b, was[a]]);
      s.undo = [s.g, s.score]; s.g = r.grid; s.score += r.gain; merged = r.merged; fresh = Logic.t2048Spawn(s.g);
      draw(); ui.commit();
      const top = Math.max(...s.g);
      if (Logic.t2048Stuck(s.g, n)) ui.lose('Kein Zug mehr möglich.', `Dein größter Stein ist ${top}.`, back);
      else if (!s.reached && top >= s.target) { s.reached = true; ui.commit(); ui.reached(`Ziel ${s.target} erreicht!`); }
    };
    const back = () => { if (s.undo) { [s.g, s.score] = s.undo; s.undo = null; fresh = -1; merged = []; draw(); ui.commit(); } };
    let start = null;
    ui.stage.onpointerdown = e => { start = [e.clientX, e.clientY]; };
    ui.stage.onpointermove = e => {
      if (!start) return;
      const dx = e.clientX - start[0], dy = e.clientY - start[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
      start = null;
      move(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 2) : (dy < 0 ? 1 : 3));
    };
    ui.stage.onpointerup = ui.stage.onpointercancel = () => { start = null; };
    const undo = ui.tool('undo', 'Zug zurück', back);
    const tile = v => {
      const k = Math.min(11, Math.log2(v)), t = el('i', '', v);
      t.style.cssText = `background:hsl(${48 - k * 3.6} ${70 + k * 2}% ${88 - k * 5}%);color:${k > 7 ? '#fff' : '#2a1a08'};font-size:${px * (v > 999 ? .34 : v > 99 ? .42 : .52)}px`; return t;
    };
    function draw() {
      cells.forEach((c, i) => {
        c.replaceChildren(); if (!s.g[i]) return;
        const t = tile(s.g[i]), here = path.filter(p => p[1] === i), off = p => [(p[0] % n - i % n) * (px + 8), (Math.floor(p[0] / n) - Math.floor(i / n)) * (px + 8)]; c.append(t);
        if (i === fresh) t.className = 'new';
        else if (!merged.includes(i)) { if (here.length) glide(t, ...off(here[0]), 110); }
        else if (!still.matches) { // die zwei alten Steine gleiten zusammen, dann erscheint der neue
          t.className = 'merge';
          here.forEach(p => { const o = tile(p[2]); o.setAttribute('aria-hidden', 'true'); c.append(o); const d = off(p), a = moving(o, [{ transform: `translate(${d[0]}px,${d[1]}px)`, zIndex: 20 }, { transform: 'none', zIndex: 20 }], 110); a.onfinish = () => o.remove(); });
        }
      });
      fresh = -1; merged = []; path = [];
      undo.disabled = !s.undo;
      ui.info.innerHTML = `<span>Punkte <b>${s.score}</b></span><span>Rekord <b>${Math.max(s.score, ui.best() || 0)}</b></span>`;
    }
  }
},
{
  id: 'lights', name: 'Lichter aus', color: '#f0b400',
  art: (() => [0, 1, 0, 1, 1, 1, 0, 1, 0].map((v, i) => `<rect x="${4 + i % 3 * 21}" y="${4 + Math.floor(i / 3) * 21}" width="18" height="18" rx="5" fill="${v ? '#fff' : '#16232e'}" opacity="${v ? 1 : .55}"/>`).join(''))(),
  levels: Logic.LIGHTS.map((l, i) => [['Leicht', 'Mittel', 'Schwer'][i], `${l.n}×${l.n}, ${l.min} bis ${l.max} Züge`]),
  rules: 'Schalte alle Lichter aus. Jeder Tipp schaltet das Feld selbst und seine direkten Nachbarn oben, unten, links und rechts um. Die Reihenfolge ist egal, und zweimal dasselbe Feld hebt sich auf. <b>Tipp</b> zeigt dir ein Feld, das zur kürzesten Lösung gehört.',
  create(level) { const p = Logic.lightsCreate(level); return { n: p.n, start: p.grid.slice(), g: p.grid, best: p.best, moves: 0, tips: 0 }; },
  mount(ui, s) {
    const n = s.n, board = el('div', 'board lights'); board.style.setProperty('--n', n);
    let over = false;
    const cells = s.g.map((_, i) => { const b = el('button'); board.append(b); b.onclick = () => { if (over) return; Logic.lightsPress(s.g, n, i); s.moves++; done(); }; return b; });
    ui.stage.append(board);
    ui.fit(() => board.style.setProperty('--s', size(ui.stage, n, n, 8, 8, 84) + 'px'));
    ui.tool('reset', 'Von vorn', () => { s.g = s.start.slice(); s.moves = 0; done(); });
    ui.tool('tip', 'Tipp', () => { if (over) return; s.tips++; draw(); cells[Logic.lightsSolve(s.g, n)[0]].classList.add('tip'); ui.commit(); });
    function draw() {
      cells.forEach((b, i) => { b.className = s.g[i] ? 'on' : ''; });
      ui.info.innerHTML = `<span>Züge <b>${s.moves}</b></span><span>Kürzeste Lösung <b>${s.best}</b></span>`;
    }
    function done() { draw(); ui.commit(); if (!s.g.includes(1)) { over = true; ui.win(`${s.moves} Züge, die kürzeste Lösung hat ${s.best}.`, !s.tips); } }
    draw();
  }
},
{
  id: 'code', name: 'Mastermind', color: '#a3376f',
  art: '<g fill="#fff"><circle cx="13" cy="16" r="9"/><circle cx="35" cy="16" r="9" opacity=".5"/><circle cx="57" cy="16" r="9"/><circle cx="13" cy="42" r="9" opacity=".5"/><circle cx="35" cy="42" r="9"/><circle cx="57" cy="42" r="9" opacity=".5"/><rect x="4" y="59" width="62" height="5" rx="2.500" opacity=".8"/></g>',
  levels: Logic.CODE.map((c, i) => [['Leicht', 'Mittel', 'Schwer'][i], `${c.len} Stellen, ${c.colors} Farben, ${c.repeat ? 'doppelte möglich' : 'keine doppelt'}`]),
  rules: 'Finde den geheimen Farbcode. Wähle für jede Stelle eine Farbe und tippe auf <b>Prüfen</b>. Der <b>volle Punkt</b> zählt Farben an der richtigen Stelle, der <b>leere Punkt</b> zählt richtige Farben an der falschen Stelle. Tippe auf eine Stelle in deiner Reihe, um sie zu ändern.',
  create(level) { return { level, secret: Logic.codeCreate(level), rows: [], cur: Array(Logic.CODE[level].len).fill(-1), at: 0 }; },
  mount(ui, s) {
    const c = Logic.CODE[s.level], P = PEGS;
    const wrap = el('div', 'code'), pal = el('div', 'colors num'); let over = false;
    const peg = (v, tag = 'span') => { const e = el(tag, 'peg num', v < 0 ? '' : v + 1); if (v >= 0) { e.style.setProperty('--c', P[v][0]); e.style.setProperty('--t', P[v][1]); } return e; };
    ui.stage.append(wrap);
    ui.fit(() => {
      const h = Math.min(48, Math.floor((ui.stage.clientHeight - 6 * (c.tries - 1)) / c.tries));
      wrap.style.setProperty('--h', h + 'px'); wrap.style.setProperty('--p', Math.min(h - 6, 40) + 'px');
    });
    ui.tools.before(el('div', 'legend', '<div class="res"><span class="hit">richtige Stelle</span><span>falsche Stelle</span></div>'), pal);
    Logic.range(c.colors).forEach(v => { const b = peg(v, 'button'); if (c.colors > 6) b.style.setProperty('--p', '37px'); b.onclick = () => {
      if (over) return;
      s.cur[s.at] = v; const next = s.cur.indexOf(-1); if (next >= 0) s.at = next; draw(); ui.commit();
    }; pal.append(b); });
    ui.tool('erase', 'Leeren', () => { s.cur.fill(-1); s.at = 0; draw(); ui.commit(); });
    const go = ui.tool('check', 'Prüfen', () => {
      if (over) return;
      const r = Logic.codeScore(s.secret, s.cur);
      s.rows.push({ g: s.cur, ...r }); s.cur = Array(c.len).fill(-1); s.at = 0;
      over = r.hit === c.len || s.rows.length === c.tries;
      draw();
      if (r.hit === c.len) ui.win(`Geknackt im ${s.rows.length}. Versuch.`);
      else if (over) ui.lose('Keine Versuche mehr.', 'Der Code war <b>' + s.secret.map(v => v + 1).join(' ') + '</b>.');
      else ui.commit();
    });
    function draw() {
      wrap.replaceChildren(...Logic.range(c.tries).map(k => {
        const r = s.rows[k], now = !over && k === s.rows.length, line = el('div', 'guess' + (now ? ' now' : '')), pegs = el('div', 'pegs');
        line.append(el('span', 'nr', k + 1));
        (r ? r.g : now ? s.cur : s.cur.map(() => -1)).forEach((v, i) => {
          const e = peg(v, now ? 'button' : 'span');
          if (now) { e.classList.toggle('cur', i === s.at); e.onclick = () => { s.at = i; draw(); }; }
          pegs.append(e);
        });
        line.append(pegs, el('div', 'res', r ? `<span class="hit">${r.hit}</span><span>${r.near}</span>` : ''));
        return line;
      }));
      go.disabled = over || s.cur.includes(-1); go.classList.toggle('on', !go.disabled);
      ui.info.innerHTML = `<span>Versuch <b>${Math.min(s.rows.length + 1, c.tries)}</b> von ${c.tries}</span>`;
    }
    draw();
  }
}];
