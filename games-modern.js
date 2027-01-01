'use strict';
// Kronen, Linie und Alibi. Regeln und Rätsel in modern-logic.js, Gesichter aus crime-art.js. Muss vor games-new.js geladen werden (dort wird sortiert).
const CROWN_ART = 'M3.500 19V7.500l5 4.500L12 5l3.500 7 5-4.500V19z', FIELD = ['#f6b8b0', '#f7dc8b', '#a9cdf5', '#a5dcb4', '#cdb8f0', '#f7c08a', '#d3dae0', '#e6a3cd'];
const threeLevels = f => ['Leicht', 'Mittel', 'Schwer'].map((t, i) => [t, f(i)]);
GAMES.push({
  id: 'crown', name: 'Kronen', color: '#a8620a',
  art: `<path d="M4 4h60v60H4z" fill="#fff" opacity=".2"/><path d="M4 4h60v60H4zM34 4v30h30M4 34h30v30" fill="none" stroke="#fff" stroke-width="3"/><path d="${CROWN_ART}" transform="translate(6 6) scale(1.080)" fill="#fff"/><path d="${CROWN_ART}" transform="translate(36 36) scale(1.080)" fill="#fff"/>`,
  levels: threeLevels(i => `${Modern.CROWN[i].n}×${Modern.CROWN[i].n} Felder`),
  rules: 'Setze Kronen, bis in jeder <b>Reihe</b>, jeder <b>Spalte</b> und jeder <b>Farbe</b> genau eine steht. Zwei Kronen dürfen sich <b>nicht berühren</b>, auch nicht über Eck. Einmal tippen setzt einen Punkt für „hier nicht“, noch einmal tippen setzt die Krone. Wischst du über mehrere Felder, bekommen alle einen Punkt. Verstöße werden rot. Jedes Rätsel hat genau eine Lösung und geht ohne Raten auf. <b>Tipp</b> zeigt einen Fehler oder setzt die nächste Krone.',
  create(level) { const z = Modern.crownCreate(level); return { ...z, at: Array(z.n * z.n).fill(0), undo: [], tips: 0 }; },
  mount(ui, s) {
    const n = s.n, all = Logic.range(n * n), board = el('div', 'board crowns'); let over = false, wrong = -1, from = -1, swept = false; board.style.setProperty('--n', n);
    const cells = all.map(c => {
      const b = el('button'); b.style.setProperty('--h', FIELD[s.reg[c]]); if (c % n < n - 1 && s.reg[c + 1] !== s.reg[c]) b.classList.add('wr'); if (c + n < n * n && s.reg[c + n] !== s.reg[c]) b.classList.add('wd');
      b.onclick = () => { if (swept) { swept = false; return; } if (over) return; push(); s.at[c] = (s.at[c] + 1) % 3; if (s.at[c] === 2) sprout = c; done(); }; board.append(b); return b;
    });
    let sprout = -1; ui.stage.append(board); ui.fit(() => board.style.setProperty('--s', size(ui.stage, n, n, 0, 6, 62) + 'px'));
    const push = () => { s.undo.push(s.at.slice()); if (s.undo.length > 100) s.undo.shift(); };
    const under = e => { const r = board.getBoundingClientRect(), w = cells[0].offsetWidth, x = Math.floor((e.clientX - r.left - 3) / w), y = Math.floor((e.clientY - r.top - 3) / w); return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1; };
    board.onpointerdown = e => { from = over ? -1 : under(e); swept = false; };
    board.onpointermove = e => { // Wischen setzt Punkte
      if (from < 0 || over) return; const c = under(e); if (c < 0 || (!swept && c === from)) return; if (!swept) { swept = true; push(); if (!s.at[from]) s.at[from] = 1; } if (!s.at[c]) s.at[c] = 1; draw();
    };
    board.onpointerup = board.onpointercancel = board.onpointerleave = () => { if (swept && from >= 0) { wrong = -1; done(); setTimeout(() => { swept = false; }, 60); } from = -1; };
    const undo = ui.tool('undo', 'Zurück', () => { if (!over && s.undo.length) { s.at = s.undo.pop(); done(); } });
    ui.tool('tip', 'Tipp', () => {
      if (over) return; s.tips++; wrong = all.findIndex(c => s.at[c] === 2 ? !s.sol.includes(c) : s.at[c] === 1 && s.sol.includes(c)); if (wrong >= 0) { draw('Das <b>rote Feld</b> stimmt nicht'); return ui.commit(); }
      const given = all.filter(c => s.at[c] === 2), c = Modern.crownSolve(n, s.reg, 3, given).order.find(d => !given.includes(d)) ?? s.sol.find(d => !given.includes(d)); push(); s.at[c] = 2; sprout = c; done();
    });
    function draw(text) {
      const on = all.filter(c => s.at[c] === 2), clash = c => on.some(d => d !== c && (Modern.strikes(n, c).includes(d) || s.reg[c] === s.reg[d]));
      cells.forEach((b, c) => { const v = s.at[c]; b.classList.toggle('x', v === 1); b.classList.toggle('bad', c === wrong || (v === 2 && clash(c))); if ((v === 2) !== !!b.firstChild) b.innerHTML = v === 2 ? `<svg viewBox="0 0 24 24"><path d="${CROWN_ART}"/></svg>` : ''; b.setAttribute('aria-label', `Reihe ${Math.floor(c / n) + 1}, Spalte ${c % n + 1}, ${['leer', 'Punkt', 'Krone'][v]}`); });
      if (sprout >= 0) { pop(cells[sprout].firstChild, .4); sprout = -1; } undo.disabled = !s.undo.length; ui.info.innerHTML = `<span>${text || 'Eine Krone je Farbe'}</span><span><b>${on.length}</b> von ${n}</span>`;
    }
    function done() { wrong = -1; draw(); ui.commit(); if (all.filter(c => s.at[c] === 2).length === n && s.sol.every(c => s.at[c] === 2)) { over = true; ui.win(`Alle ${n} Kronen stehen richtig.${s.tips ? ` Tipps: ${s.tips}.` : ''}`, !s.tips); } }
    draw();
  }
}, {
  id: 'line', name: 'Linie', color: '#0b7d86',
  art: '<path d="M14 54V14h20v40h20V14" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/><circle cx="14" cy="54" r="9" fill="#fff"/><circle cx="34" cy="34" r="9" fill="#fff"/><circle cx="54" cy="14" r="9" fill="#fff"/><g font-size="13" font-weight="800" text-anchor="middle" fill="#0b7d86"><text x="14" y="58.500">1</text><text x="34" y="38.500">2</text><text x="54" y="18.500">3</text></g>',
  levels: threeLevels(i => `${Modern.LINE[i].n}×${Modern.LINE[i].n} Felder`),
  rules: 'Ziehe <b>eine einzige Linie</b> durch <b>alle Felder</b>. Sie beginnt bei der 1, trifft die Zahlen der Reihe nach und endet bei der höchsten. Sie geht nur waagerecht und senkrecht, kein Feld kommt zweimal dran, und durch dicke Wände kommt sie nicht. Ziehe mit dem Finger oder tippe auf ein Feld in gerader Richtung. Um etwas zurückzunehmen, fahre zurück oder tippe auf eine frühere Stelle der Linie. Es gibt genau eine Lösung. <b>Tipp</b> nimmt falsche Stücke weg und führt die Linie ein Stück weiter.',
  create(level) { const z = Modern.lineCreate(level); return { ...z, path: [z.dots[0]], undo: [], tips: 0 }; },
  mount(ui, s) {
    const n = s.n, all = Logic.range(n * n), last = s.dots[s.dots.length - 1], walls = new Set(s.walls), wrap = el('div', 'zip'), X = c => c % n * 10 + 5, Y = c => Math.floor(c / n) * 10 + 5; let over = false, drag = null; wrap.style.setProperty('--n', n);
    const bars = s.walls.map(w => { const [a, b] = w.split('-').map(Number); return b - a === 1 ? `M${X(a) + 5} ${Y(a) - 5}v10` : `M${X(a) - 5} ${Y(a) + 5}h10`; }).join('');
    wrap.innerHTML = `<svg viewBox="0 0 ${n * 10} ${n * 10}" role="img" aria-label="Spielfeld mit Zahlen von 1 bis ${s.dots.length}">${all.map(c => `<path class="cell" d="M${X(c) - 5} ${Y(c) - 5}h10v10h-10z"/>`).join('')}<polyline class="way"/><path class="wall" d="${bars}"/><path class="rim" d="M0 0h${n * 10}v${n * 10}H0z"/>${s.dots.map((c, i) => `<circle cx="${X(c)}" cy="${Y(c)}" r="3.100"/><text x="${X(c)}" y="${Y(c) + 1.350}">${i + 1}</text>`).join('')}<circle class="head" r="3.700"/></svg>`;
    const cells = [...wrap.querySelectorAll('.cell')], way = wrap.querySelector('.way'), head = wrap.querySelector('.head'); ui.stage.append(wrap); ui.fit(() => wrap.style.setProperty('--s', size(ui.stage, n, n, 0, 6, 70) + 'px'));
    const tip = () => s.path[s.path.length - 1], near = (a, b) => (Math.abs(a - b) === n || (Math.abs(a - b) === 1 && Math.floor(a / n) === Math.floor(b / n))) && !walls.has(Modern.wallKey(a, b));
    const may = d => { const k = s.dots.indexOf(d); return tip() !== last && near(tip(), d) && !s.path.includes(d) && (k < 0 || k === s.dots.filter(c => s.path.includes(c)).length); };
    function walk(c) { // zum Feld c: zurück auf der Linie oder in gerader Richtung weiter
      const i = s.path.indexOf(c); if (i >= 0) { s.path.length = i + 1; return; }
      for (let left = 2 * n; left-- && tip() !== c;) {
        const h = tip(), dx = Math.sign(c % n - h % n), dy = Math.sign(Math.floor(c / n) - Math.floor(h / n)), corner = Math.abs(c % n - h % n) === 1 && Math.abs(Math.floor(c / n) - Math.floor(h / n)) === 1;
        const go = dx && dy ? (corner && drag && drag.moved ? [h + dx, h + dy * n].filter(d => may(d) && near(d, c)) : []) : [h + dx + dy * n].filter(may); if (!go.length) return; s.path.push(go[0]);
      }
    }
    const under = e => { const r = wrap.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * n), y = Math.floor((e.clientY - r.top) / r.height * n); return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1; };
    const push = path => { s.undo.push(path); if (s.undo.length > 100) s.undo.shift(); };
    wrap.onpointerdown = e => { const c = under(e); if (over || drag || c < 0) return; drag = { was: s.path.slice(), at: c, id: e.pointerId }; try { wrap.setPointerCapture(e.pointerId); } catch { /* künstliche Ereignisse */ } if (c !== tip()) { walk(c); draw(); } };
    wrap.onpointermove = e => { if (!drag || e.pointerId !== drag.id) return; for (const m of e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]) { const c = under(m); if (c >= 0 && c !== drag.at) { drag.at = c; drag.moved = true; walk(c); } } draw(); };
    wrap.onpointerup = wrap.onpointercancel = e => { if (!drag || e.pointerId !== drag.id) return; const was = drag.was; drag = null; if (was.join() !== s.path.join()) { push(was); done(); } };
    const undo = ui.tool('undo', 'Zurück', () => { if (!over && !drag && s.undo.length) { s.path = s.undo.pop(); done(); } });
    ui.tool('reset', 'Neu', () => { if (!over && !drag && s.path.length > 1) { push(s.path.slice()); s.path.length = 1; done(); } });
    ui.tool('tip', 'Tipp', () => { if (over || drag) return; s.tips++; push(s.path.slice()); let k = 0; while (k < s.path.length && s.path[k] === s.sol[k]) k++; s.path = s.sol.slice(0, Math.min(n * n, k + 3)); done(); });
    function draw() {
      cells.forEach((b, c) => b.classList.toggle('in', s.path.includes(c))); way.setAttribute('points', [...s.path, ...(s.path.length === 1 ? s.path : [])].map(c => `${X(c)},${Y(c)}`).join(' ')); head.setAttribute('cx', X(tip())); head.setAttribute('cy', Y(tip())); undo.disabled = !s.undo.length;
      const free = n * n - s.path.length, next = s.dots.filter(c => s.path.includes(c)).length + 1; ui.info.innerHTML = `<span>${next <= s.dots.length ? `Nächste Zahl: <b>${next}</b>` : free ? '<b>Es sind noch Felder frei</b>' : '<b>Geschafft</b>'}</span><span>Noch <b>${free}</b> ${free === 1 ? 'Feld' : 'Felder'}</span>`;
    }
    function done() { draw(); ui.commit(); if (s.path.length === n * n) { over = true; ui.win(`Eine Linie durch alle ${n * n} Felder.${s.tips ? ` Tipps: ${s.tips}.` : ''}`, !s.tips); } }
    draw();
  }
}, {
  id: 'alibi', name: 'Alibi', color: '#4b3f8f',
  art: '<rect x="4" y="6" width="27" height="27" rx="6" fill="#fff"/><rect x="37" y="6" width="27" height="27" rx="6" fill="#fff" opacity=".4"/><rect x="4" y="38" width="27" height="27" rx="6" fill="#fff" opacity=".4"/><rect x="37" y="38" width="27" height="27" rx="6" fill="#fff"/><path d="M11 20l5 5 9-10M44 45l13 13M57 45L44 58" fill="none" stroke="#4b3f8f" stroke-width="4" stroke-linecap="round"/>',
  levels: threeLevels(i => `${Modern.ALIBI[i].cols * Modern.ALIBI[i].rows} Verdächtige`),
  rules: 'Finde heraus, wer <b>schuldig</b> und wer <b>unschuldig</b> ist. Zu Beginn ist eine Person geklärt und sagt etwas aus. <b>Alle Aussagen sind wahr</b>, auch die von Schuldigen. Tippe auf eine Person und entscheide dann. Das geht nur, wenn es aus den Aussagen <b>sicher folgt</b>. Wer geklärt ist, macht meist eine neue Aussage.<br><b>Nachbarn</b> sind alle rundherum, auch über Eck. <b>Links, rechts, über, unter</b> meint alle in derselben Reihe oder Spalte. Berufe zählen Frauen und Männer zusammen.<br>Tippst du auf eine Aussage, siehst du, um wen es geht. Blasse Aussagen sind verbraucht. Mit <b>Merken</b> hältst du eine Vermutung fest, <b>Tipp</b> zeigt dir, wo es weitergeht.',
  create(level) { const z = Modern.alibiCreate(level); return { ...z, open: 1 << z.first, order: [z.first], pick: -1, look: z.first, mark: Array(z.cols * z.rows).fill(0), wrong: 0, tips: 0 }; },
  mount(ui, s) {
    const N = s.cols * s.rows, all = Logic.range(N), wrap = el('div', 'alibi'), grid = el('div', 'people'), verdict = el('div', 'verdict'), list = el('div', 'clues'), isOpen = c => s.open >> c & 1; let over = false, hot = 0; grid.style.setProperty('--n', s.cols);
    const face = c => CrimeArt.face(s.names[c], PEGS[c % 5 === 1 ? 6 : c % 5][0]); grid.append(el('small'), ...Logic.range(s.cols).map(i => el('small', '', 'ABCD'[i])));
    const cards = all.map(c => { if (c % s.cols === 0) grid.append(el('small', '', c / s.cols + 1)); const b = el('button', '', `<u>${face(c)}</u><b>${s.names[c]}</b><i>${Modern.JOBS[s.jobs[c]][s.male[c] ? 0 : 1]}</i>`); b.onclick = () => tap(c); grid.append(b); return b; });
    const judge = ['Unschuldig', 'Schuldig'].map((t, g) => { const b = el('button', '', t); b.onclick = () => decide(g); verdict.append(b); return b; }); wrap.append(grid, verdict, list); ui.stage.append(wrap);
    ui.fit(() => grid.style.setProperty('--s', Math.max(50, Math.min(84, Math.floor((ui.stage.clientHeight - 192) / s.rows) - 3)) + 'px'));
    const about = c => { const h = s.say[c]; return h ? Modern.group(s, h.s) | (h.b ? Modern.group(s, h.b) : 0) : 0; };
    function tap(c) { if (over) return; if (isOpen(c)) { s.look = s.look === c && hot ? -1 : c; hot = s.look < 0 ? 0 : about(c); s.pick = -1; } else s.pick = s.pick === c ? -1 : c; draw(); }
    function decide(g) {
      const p = s.pick; if (over || p < 0) return; const name = s.names[p];
      if (!Modern.certain(s, s.open, p)) { draw(`<b>${name}:</b> Das ist noch nicht sicher`); return sfx('bad'); }
      if ((s.guilty >> p & 1) !== g) { s.wrong++; draw(`<b>${name}:</b> Das widerspricht einer Aussage`); ui.commit(); return sfx('bad'); }
      s.open |= 1 << p; s.order.push(p); s.mark[p] = 0; s.pick = -1; s.look = p; hot = 0; draw(); pop(cards[p].firstChild, .6); ui.commit();
      if (s.order.length === N) { over = true; const k = Modern.bits(s.guilty); ui.win(`${k} Schuldige überführt, ${N - k} Unschuldige entlastet.${s.wrong ? ` Irrtümer: ${s.wrong}.` : ''}${s.tips ? ` Tipps: ${s.tips}.` : ''}`, !s.tips); }
    }
    const mark = ui.tool('flag', 'Merken', () => { if (over || s.pick < 0) return; s.mark[s.pick] = (s.mark[s.pick] + 1) % 3; draw(); ui.commit(); });
    ui.tool('tip', 'Tipp', () => { // erst die nötigen Aussagen zeigen, dann die Person
      if (over) return; const t = Modern.alibiTip(s, s.open); if (!t) return; s.tips++; s.pick = t.p; s.look = t.from[0]; hot = t.from.reduce((m, c) => m | about(c), 0); draw(`<b>${s.names[t.p]}</b> folgt aus ${t.from.map(c => s.names[c]).join(' und ')}`, t.from); ui.commit();
    });
    function draw(text, from = []) {
      cards.forEach((b, c) => { b.className = [isOpen(c) ? 'g' + (s.guilty >> c & 1) : s.mark[c] ? 'maybe' + s.mark[c] : '', hot >> c & 1 ? 'hot' : '', c === s.pick ? 'sel' : ''].join(' ').trim(); b.setAttribute('aria-label', `${s.names[c]}, ${isOpen(c) ? (s.guilty >> c & 1 ? 'schuldig' : 'unschuldig') : 'offen'}`); });
      const tell = s.order.filter(c => s.say[c]).reverse(), used = c => !(Modern.compile(s, s.say[c]).vars & ~s.open); list.replaceChildren(...tell.filter(c => !used(c)).concat(tell.filter(used)).map(c => {
        const b = el('button', 'clue1' + (c === s.look || from.includes(c) ? ' sel' : '') + (used(c) ? ' set' : ''), `<u>${face(c)}</u><span><b>${s.names[c]}:</b> ${Modern.sayText(s, s.say[c], c)}</span>`); b.onclick = () => { if (over) return; hot = s.look === c && hot ? 0 : about(c); s.look = c; draw(); }; return b;
      }));
      const r = list.querySelector('.sel'); if (r) { const top = r.offsetTop - list.offsetTop; list.scrollTop = Math.max(0, top - list.clientHeight + r.offsetHeight); }
      judge.forEach(b => { b.disabled = s.pick < 0; }); mark.disabled = s.pick < 0; ui.info.innerHTML = `<span>${text || (s.pick >= 0 ? `Was ist mit <b>${s.names[s.pick]}</b>?` : 'Tippe auf eine Person')}</span><span><b>${N - s.order.length}</b> offen</span>`;
    }
    draw();
  }
});
