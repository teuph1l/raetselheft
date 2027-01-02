'use strict';
// Sokoban, Kakuro, Kopfrechnen und Galgenmännchen. Muss vor games-new.js geladen werden (dort wird sortiert).
const wrongWord = n => n === 1 ? '1 Fehler' : `${n} Fehler`;

// Galgen in zehn Strichen. Bei weniger erlaubten Fehlern stehen die ersten Striche schon da.
const GALLOWS = ['M6 94h50', 'M16 94V6', 'M16 6h44', 'M16 24L34 6', 'M60 6v12', 'M60 18a8 8 0 1 0 .1 0', 'M60 34v28', 'M60 42L46 52', 'M60 42l14 10', 'M60 62L48 82M60 62l12 20'];
function hangBoard(ui) { // zeichnet Galgen und Wort; liefert draw(Wort, geratene Buchstaben, erlaubte Fehler, alles zeigen)
  const box = el('div', 'hang'), pic = el('div', 'gallows'), word = el('div', 'letters num'); box.append(pic, word); ui.stage.append(box);
  return (w, tried, max, open) => {
    const bad = tried.filter(c => !w.includes(c)).length, n = GALLOWS.length - max + bad;
    pic.innerHTML = `<svg viewBox="0 0 84 100">${GALLOWS.map((d, i) => `<path d="${d}"${i < n ? '' : ' class="off"'}/>`).join('')}</svg>`;
    word.style.setProperty('--n', w.length);
    word.innerHTML = [...w].map(c => { const hit = tried.includes(c); return `<span class="${hit ? '' : open ? 'miss' : ''}">${hit || open ? c : ''}</span>`; }).join('');
    return { bad, won: [...w].every(c => tried.includes(c)), lost: bad >= max };
  };
}
function hangKeys(ui, lang, press) { const map = keyboard(ui, lang, c => { if (c) press(c); }); ui.tools.previousSibling.querySelector('.wide').remove(); return (w, tried) => { for (const c in map) { const t = tried.includes(c); map[c].className = t ? (w.includes(c) ? 'v2' : 'v0') : ''; map[c].disabled = t; } }; }
const HANG = [{ max: 10, clue: true }, { max: 8 }, { max: 6, long: true }];

GAMES.push({
  id: 'soko', name: 'Sokoban', color: '#8a5a1c', slow: true,
  art: '<g fill="#fff"><rect x="28" y="8" width="32" height="32" rx="4"/><circle cx="14" cy="50" r="9"/></g><path d="M33 13l22 22M55 13L33 35" stroke="#8a5a1c" stroke-width="4"/><circle cx="44" cy="54" r="7" fill="none" stroke="#fff" stroke-width="4"/>',
  levels: Extra.SOKO.map((o, i) => [['Leicht', 'Mittel', 'Schwer'][i], `${o.boxes} Kisten`]),
  rules: 'Schiebe alle Kisten auf die markierten Felder. Du kannst Kisten nur <b>schieben</b>, nicht ziehen, und immer nur eine auf einmal. <b>Wische</b> in eine Richtung, um einen Schritt zu gehen. Oder <b>tippe</b> auf ein freies Feld, um dorthin zu laufen, und auf eine Kiste direkt neben dir, um sie zu schieben. Eine Kiste in der Ecke kommt nicht mehr heraus, dann hilft <b>Zurück</b>. Jedes Rätsel ist lösbar.',
  create(level) { const s = Extra.sokoCreate(level); return { ...s, start: { boxes: s.boxes.slice(), at: s.at }, undo: [], done: 0, tips: 0 }; },
  mount(ui, s) {
    const w = s.w, on = Logic.range(w * w).filter(c => s.floor[c]), xs = on.map(c => c % w), ys = on.map(c => Math.floor(c / w));
    const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1, cols = x1 - x0 + 1, rows = y1 - y0 + 1;
    const board = el('div', 'board soko'), cell = {}; board.style.setProperty('--n', cols); let hint = null, over = false, note = '', walk = null;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = y * w + x, e = cell[c] = el('div'); e.cell = c; board.append(e); }
    ui.stage.append(board); ui.stage.style.touchAction = 'none';
    ui.fit(() => board.style.setProperty('--s', size(ui.stage, cols, rows, 0, 4, 64) + 'px'));
    const act = fn => {
      if (over) return;
      const old = { boxes: s.boxes.slice(), at: s.at, done: s.done }, r = fn(); if (!r) return;
      s.undo.push(old); if (s.undo.length > 300) s.undo.shift();
      if (r === 2) s.done++;
      draw(); ui.commit();
      const slide = (at, way) => moving(cell[at], way.map(c => ({ transform: `translate(${(c % w - at % w) * cell[at].offsetWidth}px,${(Math.floor(c / w) - Math.floor(at / w)) * cell[at].offsetWidth}px)`, zIndex: 9 })), Math.min(320, 60 + 45 * (way.length - 1)), { pseudoElement: '::after', easing: 'ease-out' });
      slide(s.at, [old.at, ...(walk || [s.at])]); walk = null;
      s.boxes.forEach(b => { if (!old.boxes.includes(b)) slide(b, [old.boxes.find(o => !s.boxes.includes(o)), b]); });
      if (Extra.sokoDone(s)) { over = true; ui.win(`${s.done} Schübe, die kürzeste Lösung hat ${s.pushes}.`, !s.tips); }
    };
    const step = d => act(() => Extra.sokoStep(s, d));
    let start = null;
    ui.stage.onpointerdown = e => { start = { x: e.clientX, y: e.clientY, far: false, c: e.target.cell }; };
    ui.stage.onpointermove = e => {
      if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
      start.x = e.clientX; start.y = e.clientY; start.far = true; step(Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * w); // weiterwischen = weitergehen
    };
    ui.stage.onpointerup = () => {
      const t = start; start = null; if (!t || t.far || t.c === undefined || !s.floor[t.c]) return;
      if (s.boxes.includes(t.c)) { if ([1, -1, w, -w].includes(t.c - s.at)) step(t.c - s.at); return; }
      act(() => { const p = Extra.sokoPath(s, t.c); if (!p || !p.length) return 0; walk = p; s.at = t.c; return 1; });
    };
    ui.stage.onpointercancel = () => { start = null; };
    const undo = ui.tool('undo', 'Zurück', () => { if (!over && s.undo.length) { Object.assign(s, s.undo.pop()); draw(); ui.commit(); } });
    ui.tool('reset', 'Von vorn', () => { if (over || !s.undo.length) return; s.undo.push({ boxes: s.boxes.slice(), at: s.at, done: s.done }); s.boxes = s.start.boxes.slice(); s.at = s.start.at; s.done = 0; draw(); ui.commit(); });
    ui.tool('tip', 'Tipp', () => { if (over) return; hint = Extra.sokoSolve(s); s.tips++; note = hint ? 'Schiebe die markierte Kiste zum Punkt' : 'Von hier geht es nicht mehr auf, geh zurück'; draw(); ui.commit(); });
    function draw() {
      for (const c in cell) {
        const i = +c, f = s.floor[i], box = s.boxes.includes(i), goal = s.goals.includes(i);
        const wall = !f && [1, -1, w, -w, w + 1, w - 1, 1 - w, -w - 1].some(d => s.floor[i + d]);
        cell[c].className = (f ? 'floor' : wall ? 'wall' : '') + (goal ? ' goal' : '') + (box ? ' box' : '') + (i === s.at ? ' man' : '') + (hint && i === hint.box ? ' tip' : '') + (hint && i === hint.box + hint.d ? ' to' : '');
      }
      hint = null; undo.disabled = !s.undo.length;
      ui.info.innerHTML = note ? `<b>${note}</b>` : `<span>Am Ziel <b>${s.boxes.filter(b => s.goals.includes(b)).length}</b> von ${s.boxes.length}</span><span>Schübe <b>${s.done}</b></span>`; note = '';
    }
    draw();
  }
}, {
  id: 'kaku', name: 'Kakuro', color: '#2f6f73',
  art: '<path d="M4 4h60v60H4z" fill="#fff" opacity=".3"/><path d="M4 4h20v60H4zM24 4h40v20H24z" fill="#fff" opacity=".45"/><path d="M24 24h40v40H24z" fill="#fff"/><path d="M44 24v40M24 44h40M4 24l20 20M24 4l20 20" stroke="#2f6f73" stroke-width="2.5"/><g fill="#2f6f73" font-size="15" font-weight="800" text-anchor="middle"><text x="34" y="40">9</text><text x="54" y="60">7</text></g>',
  levels: Extra.KAKU.map((n, i) => [['Leicht', 'Mittel', 'Schwer'][i], `${n}×${n} Felder`]),
  rules: 'Ein Kreuzworträtsel mit Zahlen: Trage Ziffern von 1 bis 9 so ein, dass jede Reihe ihre <b>Summe</b> ergibt. Die Zahl oben rechts in einem dunklen Feld gilt für die Reihe nach rechts, die Zahl unten links für die Reihe nach unten. In einer Reihe darf <b>keine Ziffer doppelt</b> sein. Beispiel: 4 in zwei Feldern geht nur mit 1 und 3. Unter dem Feld steht, welche Summen für das gewählte Feld gelten. Jedes Rätsel hat genau eine Lösung und geht ohne Raten auf.',
  create(level) { const p = Extra.kakuCreate(level); return { ...p, v: p.sol.map(() => 0), m: p.sol.map(() => 0), undo: [], sel: -1, note: false, tips: 0 }; },
  mount(ui, s) {
    const n = s.n, N = n + 1, board = el('div', 'board kaku num'), at = s.sol.map((_, i) => s.runs.filter(r => r.cells.includes(i))), clues = {}, cells = []; board.style.setProperty('--n', N);
    s.runs.forEach(r => { const c = r.cells[0], x = c % n + (r.down ? 1 : 0), y = Math.floor(c / n) + (r.down ? 0 : 1); (clues[y * N + x] = clues[y * N + x] || {})[r.down ? 'down' : 'right'] = r; }); // Summenfeld liegt vor dem ersten Feld
    const heads = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y - 1) * n + x - 1;
      if (x && y && s.sol[i]) { const b = el('button'); b.onclick = () => { s.sel = i; draw(); }; cells[i] = b; board.append(b); continue; }
      const c = clues[y * N + x], e = el('span', c ? 'clued' : ''); if (c) for (const k of ['down', 'right']) if (c[k]) { const t = el('b', k, c[k].sum); heads.push([t, c[k]]); e.append(t); } board.append(e);
    }
    ui.stage.append(board); ui.fit(() => board.style.setProperty('--s', size(ui.stage, N, N, 0, 4, 58) + 'px'));
    const push = () => { s.undo.push([s.v.slice(), s.m.slice()]); if (s.undo.length > 80) s.undo.shift(); };
    const put = (i, d) => { s.v[i] = d; s.m[i] = 0; if (d) at[i].forEach(r => r.cells.forEach(c => { s.m[c] &= ~(1 << d - 1); })); };
    const pad = el('div', 'pad num'); Logic.range(9).forEach(k => { const b = el('button', '', k + 1); b.onclick = () => { const i = s.sel; if (i < 0) return; push(); if (s.note && !s.v[i]) s.m[i] ^= 1 << k; else put(i, s.v[i] === k + 1 ? 0 : k + 1); done(); }; pad.append(b); });
    const now = el('div', 'msg'); ui.tools.before(now, pad);
    const undo = ui.tool('undo', 'Zurück', () => { const u = s.undo.pop(); if (u) { [s.v, s.m] = u; done(); } });
    ui.tool('erase', 'Leeren', () => { const i = s.sel; if (i >= 0 && (s.v[i] || s.m[i])) { push(); s.v[i] = s.m[i] = 0; done(); } });
    const note = ui.tool('pen', 'Notiz', () => { s.note = !s.note; draw(); });
    ui.tool('tip', 'Tipp', () => { let i = s.sel; if (i < 0 || s.v[i] === s.sol[i]) i = s.sol.findIndex((d, k) => d !== s.v[k]); if (i < 0) return; push(); s.sel = i; put(i, s.sol[i]); s.tips++; done(); });
    const state = r => { const v = r.cells.map(c => s.v[c]).filter(Boolean), sum = v.reduce((a, b) => a + b, 0), full = v.length === r.cells.length; return full && sum === r.sum && new Set(v).size === v.length ? 'ok' : sum > r.sum || (full && sum !== r.sum) ? 'bad' : ''; };
    function draw() {
      const near = s.sel < 0 ? [] : at[s.sel].flatMap(r => r.cells);
      cells.forEach((b, i) => {
        const v = s.v[i]; b.innerHTML = v || (s.m[i] ? '<i>' + Logic.range(9).map(d => `<span>${s.m[i] >> d & 1 ? d + 1 : '&nbsp;'}</span>`).join('') + '</i>' : '');
        b.className = (i === s.sel ? 'sel' : near.includes(i) ? 'peer' : '') + (v && at[i].some(r => r.cells.some(c => c !== i && s.v[c] === v)) ? ' bad' : '');
      });
      heads.forEach(([t, r]) => { t.className = (r.down ? 'down ' : 'right ') + state(r); });
      note.classList.toggle('on', s.note); undo.disabled = !s.undo.length;
      now.innerHTML = s.sel < 0 ? 'Tippe auf ein Feld' : at[s.sel].map(r => `${r.down ? '↓' : '→'} <b>${r.sum}</b> in ${r.cells.length} Feldern`).join(' &nbsp; ');
      ui.info.innerHTML = `<span>Noch <b>${s.sol.filter((d, i) => d && !s.v[i]).length}</b> Felder</span><span>Tipps <b>${s.tips}</b></span>`;
    }
    function done() { draw(); ui.commit(); if (s.v.every((v, i) => v === s.sol[i])) ui.win(s.tips ? `Mit ${s.tips} ${s.tips === 1 ? 'Tipp' : 'Tipps'} gelöst.` : 'Ohne Tipps gelöst.', !s.tips); }
    draw();
  }
}, {
  id: 'calc', name: 'Kopfrechnen', color: '#a8433a', score: true,
  art: '<g stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M8 20h20M18 10v20M40 20h20M11 43l14 14M25 43L11 57M40 50h20"/></g><g fill="#fff"><circle cx="50" cy="42" r="3.500"/><circle cx="50" cy="58" r="3.500"/></g>',
  levels: [['Leicht', 'Plus und Minus bis 50'], ['Mittel', 'Bis 100, mit Einmaleins'], ['Schwer', 'Bis 500, mit Geteilt']],
  rules: 'Löse in <b>60 Sekunden</b> so viele Aufgaben wie möglich. Tippe das Ergebnis ein, eine richtige Antwort wird sofort erkannt. Bei einer falschen Antwort bleibt die Aufgabe stehen, und du versuchst es noch einmal. Die Uhr läuft mit der ersten Ziffer los und hält an, solange ein Fenster offen ist.',
  create: level => ({ level, left: 60, score: 0, wrong: 0, on: false, task: Extra.calcTask(level), cur: '' }),
  mount(ui, s) {
    const box = el('div', 'calc num'), q = el('div', 'q'), a = el('div', 'a'), before = ui.best() || 0; let over = false;
    box.append(q, a); ui.stage.append(box);
    const pad = el('div', 'dial num'); [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0].forEach(d => { const b = el(d === '' ? 'span' : 'button', '', d); if (d !== '') b.onclick = () => type(String(d)); pad.append(b); });
    const del = el('button', '', ICON.erase); del.setAttribute('aria-label', 'Löschen'); del.onclick = () => { s.cur = s.cur.slice(0, -1); draw(); }; pad.append(del); ui.tools.before(pad);
    function type(d) {
      if (over) return; s.on = true; s.cur += d; const want = String(s.task.a);
      if (s.cur === want) { s.score++; s.cur = ''; let t; do t = Extra.calcTask(s.level); while (t.q === s.task.q); s.task = t; flash('good'); ui.commit(); }
      else if (s.cur.length >= want.length) { s.wrong++; s.cur = ''; flash('fail'); }
      draw();
    }
    const flash = cls => { a.className = 'a'; void a.offsetWidth; a.className = 'a ' + cls; sfx(cls === 'good' ? 'good' : 'bad'); };
    ui.tick(() => {
      if (over || !s.on) return; s.left--; draw();
      if (s.left <= 0) { over = true; ui.commit(); quiet = false; ui.over('Zeit um!', `<b>${s.score}</b> ${s.score === 1 ? 'Aufgabe' : 'Aufgaben'} gelöst, ${wrongWord(s.wrong)}.${s.score > before ? ' Neuer Rekord!' : before ? ` Dein Rekord ist ${before}.` : ''}`, null, s.score > before); }
    });
    function draw() { q.textContent = s.task.q; a.textContent = s.cur || '?'; ui.info.innerHTML = `<span>Noch <b>${s.left}</b> s</span><span>Gelöst <b>${s.score}</b></span><span>Rekord <b>${Math.max(before, s.score)}</b></span>`; }
    draw();
  }
}, {
  id: 'hang', name: 'Galgen&shy;männchen', color: '#54606b',
  art: '<path d="M8 62h34M16 62V6h30v8M16 18L28 6" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="46" cy="21" r="7" fill="#fff"/><path d="M46 28v16M46 32l-9 7M46 32l9 7M46 44l-7 11M46 44l7 11" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  levels: BOTH(['leicht', 'mittel', 'schwer'], ['10 Fehler erlaubt, mit Hinweis', '8 Fehler erlaubt', '6 Fehler erlaubt, längere Wörter']),
  rules: 'Errate das Wort, indem du Buchstaben antippst. Kommt der Buchstabe vor, erscheint er an allen passenden Stellen. Sonst wächst das Bild um einen Strich. Ist es fertig, hast du verloren. <b>Hinweis</b> zeigt eine Umschreibung, <b>Buchstabe</b> deckt einen auf. Beides zählt als Tipp. Umlaute bleiben Umlaute, ß steht als SS.',
  create(level) {
    const lang = level < 3 ? 'de' : 'en', cfg = HANG[level % 3], r = recent('used:hang:' + lang, 400), pool = WORDS[lang].clues.filter(([w]) => w.length >= (cfg.long ? 6 : 4) && !r.old.includes(w)), [w, clue] = pool[Math.floor(Math.random() * pool.length)];
    r.add([w]); return { level, lang, w, clue, tried: [], open: !!cfg.clue, tips: 0 };
  },
  mount(ui, s) {
    const cfg = HANG[s.level % 3], show = hangBoard(ui), text = el('div', 'msg'); let over = false; ui.stage.after(text);
    const keys = hangKeys(ui, s.lang, c => { if (over || s.tried.includes(c)) return; s.tried.push(c); sfx(s.w.includes(c) ? 'good' : 'bad'); done(); });
    const clue = ui.tool('list', 'Hinweis', () => { if (over || s.open) return; s.open = true; s.tips++; draw(); ui.commit(); });
    ui.tool('tip', 'Buchstabe', () => { if (over) return; const c = Logic.shuffle([...new Set(s.w)].filter(c => !s.tried.includes(c)))[0]; if (c) { s.tried.push(c); s.tips++; done(); } });
    function draw() {
      const r = show(s.w, s.tried, cfg.max, over); keys(s.w, s.tried); clue.disabled = s.open; text.innerHTML = s.open ? `<b>${s.clue}</b>` : '';
      ui.info.innerHTML = `<span>Noch <b>${cfg.max - r.bad}</b> Fehler erlaubt</span><span>${s.w.length} Buchstaben</span>`; return r;
    }
    function done() { const r = draw(); if (r.won) { over = true; ui.win(`Das Wort war <b>${s.w}</b>, ${wrongWord(r.bad)}.`, !s.tips); } else if (r.lost) { over = true; draw(); ui.lose('Leider verloren.', `Gesucht war <b>${s.w}</b>: ${s.clue}.`); } else ui.commit(); }
    draw();
  }
});
