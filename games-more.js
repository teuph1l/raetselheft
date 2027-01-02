'use strict';
// Kreuzworträtsel, Wordle, Solitär und Binairo. Gleicher Aufbau wie in games.js.
const KEYS = { de: ['QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', 'YXCVBNM'], en: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'] };
function keyboard(ui, lang, press) { // press(Buchstabe) oder press('') für Löschen
  const box = el('div', 'keys num'), map = {};
  KEYS[lang].forEach((line, r) => {
    const row = el('div');
    for (const c of line) { const b = map[c] = el('button', '', c); b.onclick = () => press(c); row.append(b); }
    if (r === 2) { const b = el('button', 'wide', ICON.erase); b.setAttribute('aria-label', 'Löschen'); b.onclick = () => press(''); row.append(b); }
    box.append(row);
  });
  ui.tools.before(box);
  return map;
}
function recent(key, keep) { // zuletzt verwendete Wörter meiden, damit sich Rätsel nicht so schnell wiederholen
  const old = load(key, []);
  return { old, add(words) { store(key, [...words, ...old].slice(0, keep)); } };
}
const BOTH = (names, desc) => ['Deutsch', 'Englisch'].flatMap(l => names.map((n, i) => [`${l}, ${n}`, desc[i]]));

GAMES.push(
{
  id: 'cross', name: 'Kreuzwort&shy;rätsel', color: '#0f7285',
  art: '<g fill="#fff"><rect x="4" y="25" width="60" height="19" rx="3"/><rect x="25" y="4" width="18" height="60" rx="3"/></g><g stroke="#0f7285" stroke-width="2"><path d="M24 24v21M44 24v21M24 24h20M24 45h20"/></g><g fill="#0f7285" font-size="15" font-weight="700" text-anchor="middle"><text x="14" y="40">R</text><text x="34" y="40">A</text><text x="54" y="40">T</text></g>',
  levels: BOTH(['leicht', 'mittel', 'schwer'], Logic.CROSS.map(c => `${c.words} Wörter` + (c.first ? ', mit Anfangsbuchstaben' : ''))),
  rules: 'Trage zu jedem Hinweis das gesuchte Wort ein. Tippe auf ein Feld, um das Wort zu wählen. Ein zweiter Tipp auf dasselbe Feld wechselt zwischen waagerecht und senkrecht. Mit den Pfeilen neben dem Hinweis springst du zum nächsten Wort. Umlaute bleiben Umlaute, Ä wird also nicht zu AE. Nur ß schreibst du als SS. <b>Tipp</b> verrät einen Buchstaben, <b>Prüfen</b> markiert falsche.',
  create(level, daily) { // beim täglichen Rätsel zählt die Merkliste nicht, sonst wäre es je Profil verschieden
    const lang = level < 3 ? 'de' : 'en', r = daily ? null : recent('used:cross:' + lang, 700), s = Logic.crossCreate(level, r ? r.old : []);
    if (r) r.add(s.words.map(w => w.cells.map(i => s.sol[i]).join('')));
    s.v = s.sol.map((c, i) => s.given[i] ? c : ''); s.cur = 0; s.pos = s.given[s.words[0].cells[0]] ? 1 : 0; s.tips = 0;
    return s;
  },
  mount(ui, s) {
    let bad = new Set(), over = false;
    const board = el('div', 'board cross num'); board.style.setProperty('--n', s.w);
    const start = {}; s.words.forEach(w => { start[w.cells[0]] = w.nr; });
    const cells = s.sol.map((c, i) => {
      const b = el(c ? 'button' : 'span'); board.append(b);
      if (c) b.onclick = () => {
        const here = s.words.flatMap((w, k) => w.cells.includes(i) ? [k] : []), same = word().cells[s.pos] === i;
        s.cur = here.includes(s.cur) && !(same && here.length > 1) ? s.cur : here.find(k => k !== s.cur);
        s.pos = word().cells.indexOf(i); draw();
      };
      return b;
    });
    ui.stage.append(board);
    ui.fit(() => board.style.setProperty('--s', size(ui.stage, s.w, s.h, 0, 4, 46) + 'px'));
    const word = () => s.words[s.cur];
    const go = k => { s.cur = (k + s.words.length) % s.words.length; const e = word().cells.findIndex(i => !s.v[i]); s.pos = e < 0 ? 0 : e; draw(); };
    const clue = el('div', 'clue'), text = el('button', 'ctext');
    const arrow = (label, d, step) => { const b = el('button', 'icon', `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`); b.setAttribute('aria-label', label); b.onclick = () => go(s.cur + step); return b; };
    clue.append(arrow('Voriges Wort', 'M15 5l-7 7 7 7', -1), text, arrow('Nächstes Wort', 'M9 5l7 7-7 7', 1));
    ui.tools.before(clue);
    const name = w => `${w.nr} ${w.down ? 'senkrecht' : 'waagerecht'}`;
    const list = () => openSheet('Alle Hinweise', '', s.words.map((w, k) => [`${w.clue} (${w.cells.length})`, () => go(k), w.cells.every(i => s.v[i]) ? 'plain left' : '', name(w)]));
    text.onclick = list;
    keyboard(ui, s.lang, c => {
      if (over) return;
      const w = word(), i = w.cells[s.pos], locked = s.given[i];
      if (c) {
        if (!locked) { s.v[i] = c; bad.delete(i); }
        if (s.pos < w.cells.length - 1) s.pos++;
        if (s.given[w.cells[s.pos]] && s.pos < w.cells.length - 1) s.pos++;
      } else if (s.v[i] && !locked) { s.v[i] = ''; bad.delete(i); } else if (s.pos) { s.pos--; const j = w.cells[s.pos]; if (!s.given[j]) { s.v[j] = ''; bad.delete(j); } }
      done();
    });
    ui.tool('tip', 'Tipp', () => {
      if (over) return;
      const w = word(); let p = s.v[w.cells[s.pos]] === s.sol[w.cells[s.pos]] ? w.cells.findIndex(i => s.v[i] !== s.sol[i]) : s.pos;
      if (p < 0) return;
      const i = w.cells[p]; s.pos = p; s.v[i] = s.sol[i]; bad.delete(i); s.tips++; done();
    });
    ui.tool('check', 'Prüfen', () => { bad = new Set(s.v.flatMap((v, i) => v && v !== s.sol[i] ? [i] : [])); draw(); if (!bad.size) ui.info.firstChild.textContent = 'Bisher alles richtig'; });
    ui.tool('list', 'Hinweise', list);
    function draw() {
      const w = word();
      cells.forEach((b, i) => {
        if (!s.sol[i]) return;
        b.className = (s.given[i] ? 'given ' : '') + (i === w.cells[s.pos] ? 'sel ' : w.cells.includes(i) ? 'peer ' : '') + (bad.has(i) ? 'bad' : '');
        b.innerHTML = (start[i] ? `<sup>${start[i]}</sup>` : '') + s.v[i];
      });
      text.innerHTML = `<small>${name(w)}, ${w.cells.length} Buchstaben</small>${w.clue}`;
      const open = s.sol.filter((c, i) => c && !s.v[i]).length;
      ui.info.innerHTML = `<span>${open ? `Noch <b>${open}</b> Felder` : 'Da ist noch ein Fehler drin'}</span><span>Tipps <b>${s.tips}</b></span>`;
    }
    function done() { draw(); ui.commit(); if (s.v.every((v, i) => v === s.sol[i])) { over = true; ui.win('Alle Wörter gefunden.', !s.tips); } }
    draw();
  }
},
{
  id: 'wordle', name: 'Wordle', color: '#56751a',
  art: '<g fill="#fff"><rect x="4" y="14" width="18" height="18" rx="4"/><rect x="25" y="14" width="18" height="18" rx="4" opacity=".4"/><rect x="46" y="14" width="18" height="18" rx="4" opacity=".4"/><rect x="4" y="36" width="18" height="18" rx="4"/><rect x="25" y="36" width="18" height="18" rx="4"/><rect x="46" y="36" width="18" height="18" rx="4"/></g><g fill="#56751a" font-size="14" font-weight="800" text-anchor="middle"><text x="13" y="28">W</text><text x="13" y="50">W</text><text x="34" y="50">O</text><text x="55" y="50">W</text></g>',
  levels: BOTH(['leicht', 'mittel', 'schwer'], ['8 Versuche', '6 Versuche', '6 Versuche, grüne und gelbe Buchstaben musst du weiter benutzen']),
  rules: 'Errate das Wort mit fünf Buchstaben. Nach jedem Versuch zeigen die Farben, wie nah du dran bist: <b>Grün</b> steht richtig, <b>Gelb</b> kommt vor, aber an anderer Stelle, <b>Grau</b> kommt nicht (oder nicht noch einmal) vor. Auf der <b>schweren Stufe</b> gilt zusätzlich für jeden neuen Versuch: Grüne Buchstaben müssen an ihrer Stelle stehen bleiben, und gelbe müssen wieder im Wort vorkommen.',
  create(level, daily) {
    const r = daily ? null : recent('used:wordle:' + (level < 3 ? 'de' : 'en'), 400), s = Logic.wordleCreate(level, r ? r.old : []);
    if (r) r.add([s.secret]);
    return { level, lang: s.lang, secret: s.secret, rows: [], cur: '' };
  },
  mount(ui, s) {
    const cfg = Logic.WORDLE[s.level % 3], board = el('div', 'board wordle num'); let over = false;
    board.style.setProperty('--n', 5);
    const cells = Logic.range(cfg.tries * 5).map(() => { const c = el('span'); board.append(c); return c; });
    ui.stage.append(board);
    ui.fit(() => board.style.setProperty('--s', size(ui.stage, 5, cfg.tries, 5, 4, 60) + 'px'));
    const map = keyboard(ui, s.lang, c => {
      if (over) return;
      if (!c) s.cur = s.cur.slice(0, -1); else if (s.cur.length < 5) s.cur += c;
      draw(); ui.commit();
    });
    const go = ui.tool('check', 'Prüfen', () => {
      if (over || s.cur.length < 5) return;
      const why = !Logic.wordleKnown(s.lang, s.cur) ? 'Dieses Wort kenne ich nicht' : cfg.strict ? Logic.wordleViolation(s.rows, s.secret, s.cur) : '';
      if (why) { ui.info.innerHTML = `<b>${why}</b>`; return; }
      s.rows.push(s.cur); s.cur = '';
      const won = s.rows[s.rows.length - 1] === s.secret;
      over = won || s.rows.length === cfg.tries;
      draw();
      if (won) ui.win(`Erraten im ${s.rows.length}. Versuch.`); else if (over) ui.lose('Keine Versuche mehr.', `Gesucht war <b>${s.secret}</b>.`); else ui.commit();
    });
    function draw() {
      const best = {};
      s.rows.forEach(r => Logic.wordleScore(s.secret, r).forEach((v, i) => { best[r[i]] = Math.max(best[r[i]] ?? 0, v); }));
      cells.forEach((c, k) => {
        const y = Math.floor(k / 5), x = k % 5, r = s.rows[y];
        c.textContent = r ? r[x] : y === s.rows.length ? s.cur[x] || '' : '';
        c.className = r ? 'v' + Logic.wordleScore(s.secret, r)[x] : y === s.rows.length && !over ? 'now' : '';
      });
      for (const c in map) map[c].className = c in best ? 'v' + best[c] : '';
      go.disabled = over || s.cur.length < 5; go.classList.toggle('on', !go.disabled);
      ui.info.innerHTML = `<span>Versuch <b>${Math.min(s.rows.length + 1, cfg.tries)}</b> von ${cfg.tries}</span>`;
    }
    draw();
  }
},
{
  id: 'soli', name: 'Solitär', color: '#0b5f3c',
  art: '<rect x="8" y="10" width="34" height="48" rx="5" fill="#fff" opacity=".45"/><rect x="26" y="6" width="34" height="48" rx="5" fill="#fff"/><path d="M43 18c-3 6-10 8-10 14a5 5 0 0 0 8.500 3.500L40 42h6l-1.500-6.500A5 5 0 0 0 53 32c0-6-7-8-10-14z" fill="#0b5f3c"/>',
  levels: [['Leicht', '1 Karte ziehen'], ['Mittel', '3 Karten ziehen'], ['Schwer', '3 Karten, Stapel nur 3-mal durch']],
  rules: 'Lege alle Karten nach Farben sortiert vom Ass bis zum König auf die vier Felder oben links. In den Spalten legst du absteigend und abwechselnd Rot und Schwarz an. Auf eine leere Spalte darf nur ein König. <b>Antippen</b> legt eine Karte automatisch an die beste Stelle, du kannst sie auch <b>ziehen</b>. Oben rechts ziehst du neue Karten. Jede Partie ist lösbar.',
  create(level) { return { level, g: Logic.soliCreate(level), undo: [], moves: 0, tips: 0 }; },
  mount(ui, s) {
    const cfg = Logic.SOLI[s.level], RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K'], SUIT = ['♠', '♥', '♦', '♣'];
    const board = el('div', 'soli num'); ui.stage.append(board);
    let cw = 46, ch = 64, drag = null, over = false, hint = null;
    const X = i => i * (cw + 4);
    ui.fit(() => { cw = Math.min(72, Math.floor((ui.stage.clientWidth - 24) / 7)); ch = Math.round(cw * 1.38); board.style.width = X(7) - 4 + 'px'; draw(); });
    const spot = (x, y, cls, html) => { const e = el('div', cls, html || ''); e.style.cssText = `left:${x}px;top:${y}px;width:${cw}px;height:${ch}px;--w:${cw}px`; board.append(e); return e; };
    const card = (c, x, y, from) => {
      const e = spot(x, y, 'card' + (Logic.red(c) ? ' red' : ''), `<b>${RANK[Logic.rank(c)]}</b><i>${SUIT[Logic.suit(c)]}&#xFE0E;</i>`); e.card = c;
      if (from) e.from = from;
      if (hint && from && from.join() === hint.join()) e.classList.add('tip');
      return e;
    };
    function draw() {
      const g = s.g, spots = cardSpots(board); board.replaceChildren();
      SUIT.forEach((z, i) => { spot(X(i), 0, 'slot', z + '&#xFE0E;'); if (g.found[i]) card(i * 13 + g.found[i] - 1, X(i), 0, ['f', i]); });
      const show = g.waste.slice(-(cfg.draw === 3 ? 3 : 1));
      show.forEach((c, k) => card(c, X(5) - (show.length - 1 - k) * cw * .36, 0, k === show.length - 1 ? ['w'] : null));
      const more = g.stock.length || (g.waste.length && g.pass < cfg.passes);
      const st = spot(X(6), 0, g.stock.length ? 'card back' : 'slot', g.stock.length ? `<b>${g.stock.length}</b>` : more ? '↻' : '✕');
      st.stock = true; if (hint && hint[0] === 's') st.classList.add('tip');
      const top = ch + 14, room = ui.stage.clientHeight - top - ch - 4;
      g.tab.forEach((t, i) => {
        spot(X(i), top, 'slot');
        const need = t.d.length * .2 * ch + Math.max(0, t.u.length - 1) * .42 * ch, f = Math.min(1, room / (need || 1)); let y = top;
        t.d.forEach(() => { spot(X(i), y, 'card back'); y += .2 * ch * f; });
        t.u.forEach((c, k) => { card(c, X(i), y, ['t', i, k]); y += .42 * ch * f; });
      });
      hint = null; cardGlide(board, spots);
      undo.disabled = !s.undo.length;
      const p = cfg.passes < 99 ? `<span>Durchgang <b>${g.pass}</b> von ${cfg.passes}</span>` : '';
      ui.info.innerHTML = `<span>Abgelegt <b>${g.found.reduce((a, b) => a + b)}</b> von 52</span>${p}<span>Züge <b>${s.moves}</b></span>`;
    }
    const act = fn => { // Zug mit Rückgängig-Schritt
      const before = JSON.stringify(s.g);
      if (fn() === false) return;
      s.undo.push(before); if (s.undo.length > 200) s.undo.shift();
      s.moves++; draw(); ui.commit();
      if (Logic.soliDone(s.g)) { // alles offen: Rest geht zwingend auf, also automatisch ablegen
        for (let m; (m = Logic.soliMoves(s.g).find(o => o.to[0] === 'f'));) Logic.soliMove(s.g, m.f, m.to);
        draw(); over = true; ui.win(`Alle Karten sind frei, der Rest wurde automatisch abgelegt. ${s.moves} Züge.`, !s.tips); 
      }
    };
    const move = (f, to) => { if (Logic.soliCan(s.g, f, to)) { act(() => Logic.soliMove(s.g, f, to)); return true; } return false; };
    const auto = f => {
      const c = Logic.soliCards(s.g, f)[0], cols = Logic.range(7), whole = f[0] === 't' && !f[2] && !s.g.tab[f[1]].d.length;
      if (f[0] !== 'f' && move(f, ['f', Logic.suit(c)])) return;
      cols.filter(i => s.g.tab[i].u.length).some(i => move(f, ['t', i])) || (!whole && f[0] !== 'f' && cols.filter(i => !s.g.tab[i].u.length).some(i => move(f, ['t', i])));
    };
    board.onpointerdown = e => {
      if (over || drag) return;
      const c = e.target.closest('.card,.slot'); if (!c) return;
      if (c.stock) { act(() => Logic.soliDraw(s.g, cfg)); return; }
      if (!c.from) return;
      const f = c.from, els = [...board.children].filter(x => x.from && x.from[0] === f[0] && x.from[1] === f[1] && (f[0] !== 't' || x.from[2] >= f[2]));
      els.forEach(x => x.getAnimations().forEach(a => a.finish())); // sofort greifbar
      drag = { id: e.pointerId, f, els, x: e.clientX, y: e.clientY, far: false };
      board.setPointerCapture(e.pointerId);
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
      if (!far) return auto(f);
      const r = board.getBoundingClientRect(), src = f[0] === 't' ? X(f[1]) : f[0] === 'f' ? X(f[1]) : X(5);
      const col = Math.max(0, Math.min(6, Math.round((src + e.clientX - x) / (cw + 4)))), c = Logic.soliCards(s.g, f)[0];
      if (!(e.clientY - r.top < ch + 10 ? col < 5 && move(f, ['f', Logic.suit(c)]) : move(f, ['t', col]))) draw();
    };
    board.onpointercancel = () => { drag = null; draw(); };
    const undo = ui.tool('undo', 'Zurück', () => { if (!over && s.undo.length) { s.g = JSON.parse(s.undo.pop()); s.moves++; draw(); ui.commit(); } });
    ui.tool('tip', 'Tipp', () => {
      if (over) return;
      const m = Logic.soliMoves(s.g)[0]; s.tips++;
      hint = m ? m.f : s.g.stock.length || (s.g.waste.length && s.g.pass < cfg.passes) ? ['s'] : null;
      const none = !hint; draw(); ui.commit();
      if (none) ui.info.innerHTML = '<b>Kein Zug mehr frei. Geh mit Zurück ein paar Züge zurück.</b>';
    });
  }
},
{
  id: 'binairo', name: 'Binairo', color: '#4b5b6b',
  art: (() => ['0110', '1001', '0101', '1010'].map((r, y) => [...r].map((c, x) => c === '1' ? `<circle cx="${11 + x * 15.300}" cy="${11 + y * 15.300}" r="6" fill="#fff"/>` : `<circle cx="${11 + x * 15.300}" cy="${11 + y * 15.300}" r="5" fill="none" stroke="#fff" stroke-width="2"/>`).join('')).join(''))(),
  levels: Logic.BINAIRO.map((b, i) => [['Leicht', 'Mittel', 'Schwer', 'Experte'][i], `${b.n}×${b.n} Felder`]),
  rules: 'Fülle jedes Feld mit 0 oder 1. Es dürfen <b>nie drei gleiche</b> Ziffern direkt neben- oder untereinander stehen. Jede Zeile und jede Spalte enthält <b>gleich viele Nullen und Einsen</b>. Keine zwei Zeilen und keine zwei Spalten sind gleich. Tippe mehrmals, um zwischen leer, 0 und 1 zu wechseln. Regelverstöße werden rot.',
  create(level) { const p = Logic.binCreate(level); return { n: p.n, p: p.puzzle, sol: p.solution, v: p.puzzle.slice(), undo: [], tips: 0 }; },
  mount(ui, s) {
    const n = s.n, board = el('div', 'board binairo num'); board.style.setProperty('--n', n);
    let over = false;
    const set = (i, v) => { s.undo.push([i, s.v[i]]); if (s.undo.length > 200) s.undo.shift(); s.v[i] = v; done(); };
    const cells = s.p.map((g, i) => { const b = el('button', g >= 0 ? 'given' : ''); b.onclick = () => { if (!over && g < 0) set(i, s.v[i] === 1 ? -1 : s.v[i] + 1); }; board.append(b); return b; });
    ui.stage.append(board);
    ui.fit(() => board.style.setProperty('--s', size(ui.stage, n, n, 3, 0, 58) + 'px'));
    const undo = ui.tool('undo', 'Zurück', () => { const u = s.undo.pop(); if (u && !over) { s.v[u[0]] = u[1]; done(); } });
    ui.tool('tip', 'Tipp', () => {
      if (over) return;
      let i = s.v.findIndex((v, k) => v >= 0 && v !== s.sol[k]);
      if (i < 0) { const now = Logic.binSolve(s.v, n); i = s.v.findIndex((v, k) => v < 0 && now[k] >= 0); }
      if (i >= 0) { s.tips++; set(i, s.sol[i]); }
    });
    ui.tool('reset', 'Leeren', () => { if (!over) { s.v = s.p.slice(); s.undo = []; done(); } });
    function draw() {
      const bad = Logic.binErrors(s.v, n);
      cells.forEach((b, i) => { const v = s.v[i]; b.textContent = v < 0 ? '' : v; b.className = (s.p[i] >= 0 ? 'given ' : '') + (v < 0 ? '' : 'b' + v) + (bad.has(i) ? ' bad' : ''); });
      undo.disabled = !s.undo.length;
      ui.info.innerHTML = `<span>Noch <b>${s.v.filter(v => v < 0).length}</b> Felder</span><span>Tipps <b>${s.tips}</b></span>`;
    }
    function done() { draw(); ui.commit(); if (s.v.every((v, i) => v === s.sol[i])) { over = true; ui.win(s.tips ? `Tipps: ${s.tips}.` : 'Ohne Tipps gelöst.', !s.tips); } }
    draw();
  }
});
