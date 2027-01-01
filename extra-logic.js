'use strict';
// Regeln und Erzeugung für Sokoban, Kakuro und Kopfrechnen, ohne Oberfläche.
const Extra = (() => {
  const L = typeof Logic !== 'undefined' ? Logic : require('./logic.js');
  const { range, shuffle } = L, rnd = n => Math.floor(Math.random() * n);

  /* Sokoban: Zustand { w, floor: [0/1], goals, boxes, at }. Rand ist immer Wand. */
  const SOKO = [{ w: 7, cells: 19, boxes: 2, min: 7, max: 14, cap: 9000 }, { w: 8, cells: 24, boxes: 3, min: 15, max: 28, cap: 12000 }, { w: 9, cells: 24, boxes: 4, min: 22, max: 60, cap: 20000 }];
  const reach = (s, boxes, at) => { // Felder, die der Spieler ohne Schieben erreicht, mit Rückweg
    const from = new Map([[at, -1]]), q = [at], D = [1, -1, s.w, -s.w];
    for (const c of q) for (const d of D) { const n = c + d; if (s.floor[n] && !from.has(n) && !boxes.includes(n)) { from.set(n, c); q.push(n); } }
    return from;
  };
  function region(s, boxes, at) { // wie reach, aber ohne Rückweg und dafür schnell; low = kleinstes Feld als Kennung
    const vis = new Uint8Array(s.w * s.w), q = [at]; let low = at; for (const b of boxes) vis[b] = 2; vis[at] = 1;
    while (q.length) { const c = q.pop(); if (c < low) low = c; for (let k = 0; k < 4; k++) { const n = c + (k === 0 ? 1 : k === 1 ? -1 : k === 2 ? s.w : -s.w); if (s.floor[n] && !vis[n]) { vis[n] = 1; q.push(n); } } }
    return { vis, key: String.fromCharCode(...boxes.slice().sort((a, b) => a - b), low) };
  }
  function sokoRoom({ w, cells }) { // zufällig gegrabener, zusammenhängender Raum
    const floor = Array(w * w).fill(0), inside = c => c % w > 0 && c % w < w - 1 && c >= w && c < w * (w - 1);
    let c = Math.floor(w / 2) * (w + 1), n = 0;
    while (n < cells) {
      const block = rnd(3) ? [0] : [0, 1, w, w + 1]; // ab und zu ein Viererblock, damit Platz zum Umlaufen bleibt
      for (const b of block) if (inside(c + b) && !floor[c + b]) { floor[c + b] = 1; n++; }
      const d = [1, -1, w, -w][rnd(4)]; if (inside(c + d)) c += d;
    }
    return floor;
  }
  function sokoCreate(level) { // rückwärts vom fertigen Bild ziehen: die weiteste Stellung ist lösbar, und ihre kürzeste Lösung ist bekannt
    const cfg = SOKO[level], { w } = cfg, D = [1, -1, w, -w]; let best = null;
    for (let t = 0; t < 60; t++) {
      const s = { w, floor: sokoRoom(cfg) }, free = range(w * w).filter(c => s.floor[c]);
      s.goals = shuffle(free.slice()).slice(0, cfg.boxes);
      const seen = new Set(), layer0 = []; for (const c of free) if (!s.goals.includes(c)) { const g = region(s, s.goals, c); if (!seen.has(g.key)) { seen.add(g.key); layer0.push({ boxes: s.goals, vis: g.vis, at: c }); } }
      let layer = layer0, depth = 0, good = null;
      while (layer.length && depth < cfg.max && seen.size < cfg.cap) {
        const next = [];
        for (const { boxes, vis } of layer) {
          boxes.forEach((b, i) => { for (const d of D) if (vis[b + d] === 1 && s.floor[b + 2 * d] && vis[b + 2 * d] !== 2) { const q = boxes.slice(); q[i] = b + d; const g = region(s, q, b + 2 * d); if (!seen.has(g.key)) { seen.add(g.key); next.push({ boxes: q, vis: g.vis, at: b + 2 * d }); } } });
        }
        if (!next.length) break;
        depth++; layer = next;
        const open = next.filter(o => !o.boxes.some(b => s.goals.includes(b))); if (open.length && depth >= cfg.min) good = { ...open[rnd(open.length)], depth };
      }
      if (good && (!best || good.depth > best.pushes)) best = { ...s, boxes: good.boxes, at: good.at, pushes: good.depth };
      if (best && (t >= 5 || best.pushes === cfg.max)) return best;
    }
    return best || sokoCreate(level);
  }
  const sokoDone = s => s.boxes.every(b => s.goals.includes(b));
  function sokoStep(s, d) { // 0 = geht nicht, 1 = gelaufen, 2 = geschoben
    const n = s.at + d; if (!s.floor[n]) return 0;
    const i = s.boxes.indexOf(n); if (i < 0) { s.at = n; return 1; }
    if (!s.floor[n + d] || s.boxes.includes(n + d)) return 0;
    s.boxes[i] = n + d; s.at = n; return 2;
  }
  const sokoPath = (s, to) => { const f = reach(s, s.boxes, s.at); if (!f.has(to)) return null; const out = []; for (let c = to; c !== s.at; c = f.get(c)) out.unshift(c); return out; };
  function sokoSolve(s, max = 60000) { // nächster nötiger Schub { box, d } auf einem kürzesten Weg, null = von hier unlösbar
    const D = [1, -1, s.w, -s.w], g0 = region(s, s.boxes, s.at), seen = new Set([g0.key]), q = [{ boxes: s.boxes, vis: g0.vis, first: null }];
    for (const o of q) {
      if (o.boxes.every(b => s.goals.includes(b))) return o.first;
      for (let i = 0; i < o.boxes.length; i++) for (const d of D) {
        const b = o.boxes[i], n = b + d; if (o.vis[b - d] !== 1 || !s.floor[n] || o.vis[n] === 2) continue;
        if (!s.goals.includes(n) && [1, -1].some(x => !s.floor[n + x]) && [s.w, -s.w].some(y => !s.floor[n + y])) continue; // Ecke
        const boxes = o.boxes.slice(); boxes[i] = n; const g = region(s, boxes, b); if (seen.has(g.key)) continue;
        if (seen.size > max) return null;
        seen.add(g.key); q.push({ boxes, vis: g.vis, first: o.first || { box: b, d } });
      }
    }
    return null;
  }

  /* Kakuro: n × n Felder, solve[i] = 0 ist schwarz. Eine Reihe = { cells, sum, down, at } */
  const KAKU = [5, 7, 8];
  function kakuRuns(n, white) {
    const runs = [];
    for (const down of [false, true]) for (let a = 0; a < n; a++) { let cur = []; for (let b = 0; b <= n; b++) { const i = down ? b * n + a : a * n + b; if (b < n && white[i]) cur.push(i); else { if (cur.length) runs.push({ cells: cur, down }); cur = []; } } }
    return runs;
  }
  function kakuShape(n) { // punktsymmetrisch, jede Reihe 2 bis 5 Felder, alles zusammenhängend
    for (;;) {
      const white = Array(n * n).fill(1);
      for (let t = 0; t < n * n; t++) {
        const bad = kakuRuns(n, white).filter(r => r.cells.length > (n > 5 ? 5 : 4)); if (!bad.length) break;
        const r = bad[rnd(bad.length)], c = r.cells[1 + rnd(r.cells.length - 1)]; white[c] = white[n * n - 1 - c] = 0;
      }
      for (let one; (one = kakuRuns(n, white).find(r => r.cells.length === 1));) white[one.cells[0]] = 0;
      const all = range(n * n).filter(i => white[i]); if (all.length < n * n * .55) continue;
      const seen = new Set([all[0]]), q = [all[0]];
      for (const c of q) for (const d of [1, -1, n, -n]) { const k = c + d; if (white[k] && !seen.has(k) && (Math.abs(d) > 1 || Math.floor(k / n) === Math.floor(c / n))) { seen.add(k); q.push(k); } }
      if (seen.size === all.length) return white;
    }
  }
  function kakuFill(n, runs, white) { // zufällige gültige Füllung
    const at = range(n * n).map(i => runs.filter(r => r.cells.includes(i))), v = Array(n * n).fill(0), list = range(n * n).filter(i => white[i]);
    const go = k => { if (k === list.length) return true; const i = list[k]; for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) if (!at[i].some(r => r.cells.some(c => v[c] === d))) { v[i] = d; if (go(k + 1)) return true; v[i] = 0; } return false; };
    go(0); return v;
  }
  const SETS = {}; // Länge,Summe -> mögliche Ziffernmengen als Bitmasken
  for (let m = 2; m < 1024; m += 2) { let n = 0, sum = 0; for (let d = 1; d < 10; d++) if (m >> d & 1) { n++; sum += d; } (SETS[n + ',' + sum] = SETS[n + ',' + sum] || []).push(m); }
  function kakuLogic(runs, mask) { // schließt je Reihe alles aus, was in keiner Kombination vorkommt; false = Widerspruch
    const of = mask.map(() => []); runs.forEach(r => r.cells.forEach(c => of[c].push(r)));
    for (const r of runs) { const all = (SETS[r.cells.length + ',' + r.sum] || []).reduce((a, b) => a | b, 0); for (const c of r.cells) mask[c] &= all; }
    const todo = new Set(runs);
    for (const r of todo) {
      todo.delete(r);
      const { cells } = r, m = cells.length, ok = Array(m).fill(0);
      const go = (k, left) => { // left = noch zu verteilende Ziffern
        if (k === m) return true;
        let any = false, may = mask[cells[k]] & left;
        while (may) { const b = may & -may; may ^= b; if (go(k + 1, left ^ b)) { ok[k] |= b; any = true; } }
        return any;
      };
      for (const set of SETS[m + ',' + r.sum] || []) if (cells.every(c => mask[c] & set)) go(0, set);
      for (let k = 0; k < m; k++) { if (!ok[k]) return false; if (ok[k] !== mask[cells[k]]) { mask[cells[k]] = ok[k]; of[cells[k]].forEach(q => { if (q !== r) todo.add(q); }); } }
    }
    return true;
  }
  const single = m => m && !(m & (m - 1));
  function kakuOpen(n, runs, v) { // Felder, die sich rein logisch nicht ergeben
    const mask = v.map(x => x ? 1022 : 0); runs.forEach(r => { r.sum = r.cells.reduce((a, c) => a + v[c], 0); }); kakuLogic(runs, mask);
    return range(n * n).filter(i => v[i] && !single(mask[i]));
  }
  function kakuCreate(level) { // nur Rätsel, die ohne Raten aufgehen und damit genau eine Lösung haben
    const n = KAKU[level];
    for (;;) {
      const white = kakuShape(n), runs = kakuRuns(n, white), at = range(n * n).map(i => runs.filter(r => r.cells.includes(i)));
      let v = kakuFill(n, runs, white), open = kakuOpen(n, runs, v);
      for (let t = 0; t < 250 && open.length; t++) { // unklare Stellen so lange ändern, bis alles eindeutig ist
        const q = v.slice(), i = open[rnd(open.length)], d = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).find(x => x !== v[i] && !at[i].some(r => r.cells.some(c => v[c] === x))); if (!d) continue;
        q[i] = d; const o = kakuOpen(n, runs, q); if (o.length <= open.length) { v = q; open = o; }
      }
      if (!open.length) { kakuOpen(n, runs, v); return { n, sol: v, runs }; }
    }
  }

  /* Kopfrechnen */
  const CALC = [['+', '-'], ['+', '-', '×'], ['+', '-', '×', ':']];
  function calcTask(level) {
    const op = CALC[level][rnd(CALC[level].length)], top = [50, 100, 500][level], between = (a, b) => a + rnd(b - a + 1);
    if (op === '+') { const sum = between(top / 5, top), a = between(2, sum - 2); return { q: `${a} + ${sum - a}`, a: sum }; }
    if (op === '-') { const a = between(top / 5, top), b = between(2, a - 1); return { q: `${a} − ${b}`, a: a - b }; }
    const x = between(2, level > 1 ? 19 : 10), y = between(3, level > 1 ? 9 : 10);
    return op === '×' ? { q: `${x} × ${y}`, a: x * y } : { q: `${x * y} : ${y}`, a: x };
  }
  return { SOKO, sokoCreate, sokoDone, sokoStep, sokoPath, sokoSolve, KAKU, kakuRuns, kakuCreate, kakuOpen, kakuLogic, calcTask };
})();
if (typeof module !== 'undefined') module.exports = Extra;
