'use strict';
// Spider und FreeCell: gemeinsame Oberfläche, Regeln in cards-logic.js. Muss vor games-new.js geladen werden (dort wird sortiert).
// o: { cols, rules, layout(g, put) zeichnet die obere Reihe, piles(g) liefert Spalten { d, u }, targets(g, f) Ziele für Antippen, drop(col, card) Ziel oben, plan(g), info(g), end(g) }
function cardTable(ui, s, o) {
  const RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K'], SUIT = ['♠', '♥', '♦', '♣'], R = o.rules, gap = o.cols > 8 ? 2 : 4;
  const board = el('div', 'soli num'); ui.stage.append(board);
  let cw = 40, ch = 56, drag = null, over = false, hint = null, plan = null, note = '';
  const X = i => i * (cw + gap), tip = p => hint && p && [hint.f, hint.to].some(h => h && h[0] === p[0] && h[1] === p[1] && (p.length < 3 || h.length < 3 || p[2] >= h[2]));
  ui.fit(() => { cw = Math.min(72, Math.floor((ui.stage.clientWidth - gap * (o.cols - 1)) / o.cols)); ch = Math.round(cw * 1.38); board.style.width = X(o.cols) - gap + 'px'; draw(); });
  const spot = (x, y, cls, html) => { const e = el('div', cls, html || ''); e.style.cssText = `left:${x}px;top:${y}px;width:${cw}px;height:${ch}px;--w:${cw}px`; board.append(e); return e; };
  const card = (c, x, y, from) => { const e = spot(x, y, 'card' + (Logic.red(c) ? ' red' : '') + (Logic.rank(c) === 9 ? ' ten' : ''), `<b>${RANK[Logic.rank(c)]}</b><i>${SUIT[Logic.suit(c)]}&#xFE0E;</i>`); e.card = c; if (from) { e.from = from; if (tip(from)) e.classList.add('tip'); } return e; };
  const slot = (x, y, html, to) => { const e = spot(x, y, 'slot', html); if (tip(to)) e.classList.add('tip'); return e; };
  function draw() {
    const spots = cardSpots(board); board.replaceChildren(); o.layout(s.g, { X, card, slot, spot, tip, SUIT });
    const top = ch + 14, room = ui.stage.clientHeight - top - ch - 4;
    o.piles(s.g).forEach((t, i) => {
      slot(X(i), top, '', t.u.length ? null : ['t', i]);
      const need = t.d.length * .2 * ch + Math.max(0, t.u.length - 1) * .46 * ch, f = Math.min(1, room / (need || 1)); let y = top;
      t.d.forEach(() => { spot(X(i), y, 'card back'); y += .2 * ch * f; });
      t.u.forEach((c, k) => { const e = card(c, X(i), y, ['t', i, k]); if (hint && hint.to && hint.to[0] === 't' && hint.to[1] === i && k < t.u.length - 1) e.classList.remove('tip'); y += .46 * ch * f; });
    });
    cardGlide(board, spots); hint = null; undo.disabled = !s.undo.length;
    ui.info.innerHTML = note || o.info(s.g) + `<span>Züge <b>${s.moves}</b></span>`; note = '';
  }
  function move(f, to) {
    if (!R.can(s.g, f, to)) return false;
    const next = plan && plan.shift(); if (!next || JSON.stringify([next.f, next.to]) !== JSON.stringify([f, to])) plan = null; // Tipps folgen einem Plan, solange man ihm folgt
    s.undo.push(JSON.stringify(s.g)); if (s.undo.length > 200) s.undo.shift();
    R.move(s.g, f, to); s.moves++; draw(); ui.commit();
    if (R.done(s.g)) { const text = o.end(s.g); draw(); over = true; ui.win(`${text} ${s.moves} Züge.`, !s.tips); }
    return true;
  }
  board.onpointerdown = e => {
    if (over || drag) return;
    const c = e.target.closest('.card,.slot'); if (!c) return;
    if (c.stock) { move(['s'], null); return; }
    if (!c.from || !R.run(R.cards(s.g, c.from))) return;
    const f = c.from, els = [...board.children].filter(x => x.from && x.from[0] === f[0] && x.from[1] === f[1] && (f[0] !== 't' || x.from[2] >= f[2]));
    els.forEach(x => x.getAnimations().forEach(a => a.finish())); // sofort greifbar
    drag = { id: e.pointerId, f, els, x: e.clientX, y: e.clientY, far: false }; board.setPointerCapture(e.pointerId);
  };
  board.onpointermove = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 8) drag.far = true;
    if (drag.far) drag.els.forEach((x, k) => { x.style.transform = `translate(${dx}px,${dy}px)`; x.style.zIndex = 10 + k; });
  };
  board.onpointerup = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { f, far, x } = drag; drag = null;
    if (!far) { if (!o.targets(s.g, f).some(to => move(f, to))) { note = '<b>Dafür ist gerade kein Platz</b>'; draw(); } return; }
    const col = Math.max(0, Math.min(o.cols - 1, Math.round((X(f[1]) + e.clientX - x) / (cw + gap)))), up = e.clientY - board.getBoundingClientRect().top < ch + 10;
    const to = up ? o.drop(col, R.cards(s.g, f)[0]) : ['t', col];
    if (!to || !move(f, to)) draw();
  };
  board.onpointercancel = () => { drag = null; draw(); };
  const undo = ui.tool('undo', 'Zurück', () => { if (!over && s.undo.length) { s.g = JSON.parse(s.undo.pop()); s.moves++; plan = null; draw(); ui.commit(); } });
  ui.tool('tip', 'Tipp', () => {
    if (over) return;
    if (!plan || !plan.length) plan = o.plan(s.g);
    s.tips++; hint = plan ? plan[0] : R.moves(s.g)[0] || null;
    if (!plan) note = hint && !o.strict ? '' : '<b>Von hier finde ich keine Lösung. Geh mit Zurück ein paar Züge zurück.</b>';
    if (!plan && o.strict) hint = null;
    draw(); ui.commit();
  });
}
const cardState = (level, g) => ({ level, g, undo: [], moves: 0, tips: 0 });

GAMES.push({
  id: 'freecell', name: 'FreeCell', color: '#1c5a8c', slow: true,
  art: '<g fill="none" stroke="#fff" stroke-width="3"><rect x="5" y="6" width="17" height="24" rx="4"/><rect x="26" y="6" width="17" height="24" rx="4"/></g><rect x="47" y="6" width="17" height="24" rx="4" fill="#fff"/><g fill="#fff"><rect x="5" y="36" width="17" height="26" rx="4" opacity=".45"/><rect x="26" y="36" width="17" height="26" rx="4" opacity=".7"/><rect x="47" y="36" width="17" height="26" rx="4" opacity=".45"/></g>',
  levels: [['Leicht', '4 freie Zellen, niedrige Karten liegen günstig'], ['Mittel', '4 freie Zellen'], ['Schwer', 'Nur 3 freie Zellen']],
  rules: 'Alle Karten liegen offen. Lege sie nach Farben vom Ass bis zum König auf die vier Felder oben rechts. In den Spalten legst du absteigend und abwechselnd Rot und Schwarz an. Die <b>freien Zellen</b> oben links sind Parkplätze für je eine Karte. Je mehr Zellen und Spalten leer sind, desto mehr Karten kannst du auf einmal bewegen. <b>Antippen</b> legt eine Karte an die beste Stelle, du kannst sie auch <b>ziehen</b>. Jede Partie ist lösbar.',
  create: level => cardState(level, Cards.free.create(level)),
  mount(ui, s) {
    const all = Logic.range(8);
    cardTable(ui, s, {
      cols: 8, rules: Cards.free, strict: true,
      layout(g, { X, card, slot, SUIT }) {
        g.cells.forEach((c, i) => { slot(X(i), 0, '', c < 0 ? ['c', i] : null); if (c >= 0) card(c, X(i), 0, ['c', i]); });
        SUIT.forEach((z, i) => { slot(X(4 + i), 0, z + '&#xFE0E;', ['f', i]); if (g.found[i]) card(i * 13 + g.found[i] - 1, X(4 + i), 0).classList.toggle('tip', false); });
      },
      piles: g => g.tab.map(u => ({ d: [], u })),
      targets: (g, f) => [['f', Logic.suit(Cards.free.cards(g, f)[0])], ...all.filter(i => g.tab[i].length).map(i => ['t', i]), ...(f[0] === 't' && !f[2] ? [] : all.filter(i => !g.tab[i].length).map(i => ['t', i])), ...g.cells.map((_, i) => ['c', i])],
      drop: (col, c) => col > 3 ? ['f', Logic.suit(c)] : ['c', col],
      plan: g => Cards.free.solve(g, 5000),
      info: g => `<span>Abgelegt <b>${g.found.reduce((a, b) => a + b)}</b> von 52</span>`,
      end(g) { Cards.free.finish(g); return 'Nichts liegt mehr im Weg, der Rest wurde automatisch abgelegt.'; }
    });
  }
}, {
  id: 'spider', name: 'Spider', color: '#5b3a8c', slow: true,
  art: '<g fill="#fff"><circle cx="34" cy="40" r="13"/><circle cx="34" cy="22" r="8"/></g><path d="M23 34L8 24V12M22 41H6M24 48L10 58M45 34l15-10V12M46 41h16M44 48l14 10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
  levels: [['Leicht', '1 Farbe'], ['Mittel', '2 Farben'], ['Schwer', '4 Farben']],
  rules: 'Baue in den Spalten acht volle Reihen <b>einer Farbe</b> vom König bis zum Ass. Eine volle Reihe verschwindet von selbst. Anlegen darfst du auf jede Karte, die um eins höher ist, auch in einer anderen Farbe. Mehrere Karten zusammen bewegst du aber nur, wenn sie <b>dieselbe Farbe</b> haben. Auf eine leere Spalte darf alles. Der Stapel oben rechts gibt jeder Spalte eine neue Karte. <b>Antippen</b> legt eine Karte an die beste Stelle, du kannst sie auch <b>ziehen</b>. Jede Partie ist lösbar.',
  create: level => cardState(level, Cards.spider.create(level)),
  mount(ui, s) {
    const all = Logic.range(10);
    cardTable(ui, s, {
      cols: 10, rules: Cards.spider,
      layout(g, { X, card, slot, spot, tip }) {
        g.out.forEach((z, i) => card(z * 13 + 12, X(i * .8), 0));
        const n = g.stock.length / 10, st = n ? spot(X(9), 0, 'card back', `<b>${n}</b>`) : slot(X(9), 0, '✕'); if (n) { st.stock = true; if (tip(['s'])) st.classList.add('tip'); }
      },
      piles: g => g.tab,
      targets(g, f) {
        const c = Cards.spider.cards(g, f)[0], end = i => g.tab[i].u[g.tab[i].u.length - 1], used = all.filter(i => g.tab[i].u.length), whole = !f[2] && !g.tab[f[1]].d.length;
        return [...used.filter(i => end(i) === c + 1), ...used.filter(i => end(i) !== c + 1), ...(whole ? [] : all.filter(i => !g.tab[i].u.length))].map(i => ['t', i]);
      },
      drop: () => null,
      plan: g => Cards.spider.solve(g, 40),
      info: g => `<span>Reihen <b>${g.out.length}</b> von 8</span>`,
      end: () => 'Alle acht Reihen sind fertig.'
    });
  }
});
