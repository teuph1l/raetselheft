'use strict';
// Reine Spiellogik ohne Oberfläche, damit sie sich in Node testen lässt.
const Logic = (() => {
  let random = Math.random;
  function seeded(text, fn) { // gleicher Text, gleiches Rätsel (für das tägliche Rätsel)
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    random = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    try { return fn(); } finally { random = Math.random; }
  }
  const rnd = n => Math.floor(random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const range = n => Array.from({ length: n }, (_, i) => i);
  const bits = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };

  /* ---------- Sudoku ---------- */
  const UNITS = [];
  for (let i = 0; i < 9; i++) {
    UNITS.push(range(9).map(k => i * 9 + k));
    UNITS.push(range(9).map(k => k * 9 + i));
    const r = Math.floor(i / 3) * 3, c = (i % 3) * 3;
    UNITS.push(range(9).map(k => (r + Math.floor(k / 3)) * 9 + c + k % 3));
  }
  const PEERS = range(81).map(i => [...new Set(UNITS.filter(u => u.includes(i)).flat())].filter(j => j !== i));
  const ALL = 0x1ff;
  const digit = m => 32 - Math.clz32(m);

  function sudokuSolve(grid, limit) { // zählt Lösungen bis limit, liefert die letzte
    const g = grid.slice(), R = Array(9).fill(0), C = Array(9).fill(0), B = Array(9).fill(0);
    const box = i => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
    for (let i = 0; i < 81; i++) if (g[i]) {
      const b = 1 << (g[i] - 1);
      if ((R[Math.floor(i / 9)] | C[i % 9] | B[box(i)]) & b) return { count: 0, sol: null };
      R[Math.floor(i / 9)] |= b; C[i % 9] |= b; B[box(i)] |= b;
    }
    let count = 0, sol = null;
    (function rec() {
      let best = -1, bm = 0, bc = 10;
      for (let i = 0; i < 81; i++) if (!g[i]) {
        const m = ALL & ~(R[Math.floor(i / 9)] | C[i % 9] | B[box(i)]), c = bits(m);
        if (c < bc) { best = i; bm = m; bc = c; if (c < 2) break; }
      }
      if (best < 0) { count++; sol = g.slice(); return; }
      const opts = shuffle(range(9).filter(d => bm & (1 << d)));
      const r = Math.floor(best / 9), c = best % 9, x = box(best);
      for (const d of opts) {
        const b = 1 << d;
        g[best] = d + 1; R[r] |= b; C[c] |= b; B[x] |= b;
        rec();
        g[best] = 0; R[r] &= ~b; C[c] &= ~b; B[x] &= ~b;
        if (count >= limit) return;
      }
    })();
    return { count, sol };
  }

  // 1 = nur Einer, 2 = zusätzlich Paare und Schnittmengen, 3 = schwerere Techniken nötig
  function sudokuRate(puzzle) {
    const g = puzzle.slice(), cand = g.map(v => v ? 0 : ALL);
    const place = (i, d) => { g[i] = d; cand[i] = 0; for (const p of PEERS[i]) cand[p] &= ~(1 << (d - 1)); };
    g.forEach((v, i) => { if (v) place(i, v); });
    let level = 1;
    for (;;) {
      let moved = false;
      for (let i = 0; i < 81; i++) if (!g[i] && bits(cand[i]) === 1) { place(i, digit(cand[i])); moved = true; }
      for (const u of UNITS) for (let d = 0; d < 9; d++) {
        const at = u.filter(i => cand[i] & (1 << d));
        if (at.length === 1) { place(at[0], d + 1); moved = true; }
      }
      if (moved) continue;
      if (g.every(Boolean)) return level;
      const drop = (cells, mask) => { for (const i of cells) if (cand[i] & mask) { cand[i] &= ~mask; moved = true; } };
      for (const u of UNITS) {
        const where = range(9).map(d => u.filter(i => cand[i] & (1 << d)));
        for (let d = 0; d < 9; d++) if (where[d].length === 2 || where[d].length === 3)
          for (const v of UNITS) if (v !== u && where[d].every(i => v.includes(i))) drop(v.filter(i => !where[d].includes(i)), 1 << d);
        for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) {
          if (bits(cand[u[a]]) === 2 && cand[u[a]] === cand[u[b]]) drop(u.filter((_, k) => k !== a && k !== b), cand[u[a]]);
          if (where[a].length === 2 && where[b].length === 2 && where[a][0] === where[b][0] && where[a][1] === where[b][1]) drop(where[a], ALL & ~(1 << a) & ~(1 << b));
        }
      }
      if (!moved) return 3;
      level = 2;
    }
  }

  const SUDOKU = [{ clues: 42, rate: 1 }, { clues: 32, rate: 1 }, { clues: 0, rate: 2 }, { clues: 0, rate: 3 }];
  function sudokuCreate(level) {
    const want = SUDOKU[level];
    for (;;) {
      const sol = sudokuSolve(Array(81).fill(0), 1).sol, p = sol.slice();
      let clues = 81;
      for (const i of shuffle(range(81))) {
        if (clues <= want.clues) break;
        const v = p[i]; p[i] = 0;
        if (sudokuSolve(p, 2).count === 1) clues--; else p[i] = v;
      }
      if (clues <= Math.max(want.clues, 30) && sudokuRate(p) === want.rate) return { puzzle: p, solution: sol };
    }
  }

  /* ---------- Minesweeper ---------- */
  const MINES = [{ w: 8, h: 10, m: 10 }, { w: 9, h: 14, m: 22 }, { w: 10, h: 17, m: 34 }];
  function neighbours(w, h) {
    return range(w * h).map(i => {
      const x = i % w, y = Math.floor(i / w), out = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
        if ((dx || dy) && x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h) out.push((y + dy) * w + x + dx);
      return out;
    });
  }
  const mineCounts = (mines, nb) => nb.map(l => l.reduce((s, j) => s + mines[j], 0));
  function minesReveal(open, mines, counts, nb, start, blocked) {
    const stack = [start];
    while (stack.length) {
      const i = stack.pop();
      if (open[i] || mines[i] || (blocked && blocked[i])) continue;
      open[i] = 1;
      if (!counts[i]) stack.push(...nb[i]);
    }
  }
  function minesSolvable(mines, w, h, start) { // ohne Raten lösbar?
    const nb = neighbours(w, h), counts = mineCounts(mines, nb), n = w * h;
    const total = mines.reduce((a, b) => a + b, 0), open = Array(n).fill(0), flag = Array(n).fill(0);
    minesReveal(open, mines, counts, nb, start);
    for (;;) {
      let moved = false;
      const safe = i => { if (!open[i]) { if (mines[i]) throw new Error('Löser irrt'); minesReveal(open, mines, counts, nb, i); moved = true; } };
      const mine = i => { if (!flag[i]) { if (!mines[i]) throw new Error('Löser irrt'); flag[i] = 1; moved = true; } };
      const cons = [];
      for (let i = 0; i < n; i++) if (open[i] && counts[i]) {
        const u = nb[i].filter(j => !open[j] && !flag[j]);
        if (!u.length) continue;
        const c = counts[i] - nb[i].reduce((s, j) => s + flag[j], 0);
        if (c === 0) u.forEach(safe); else if (c === u.length) u.forEach(mine); else cons.push({ i, u, c });
      }
      if (moved) continue;
      for (const a of cons) for (const b of cons) {
        if (a === b || Math.abs(a.i % w - b.i % w) > 2 || Math.abs(Math.floor(a.i / w) - Math.floor(b.i / w)) > 2) continue;
        const onlyB = b.u.filter(j => !a.u.includes(j));
        if (b.c - a.c === onlyB.length) { // alles nur in b ist Mine, alles nur in a ist sicher
          onlyB.forEach(mine);
          a.u.filter(j => !b.u.includes(j)).forEach(safe);
        }
        if (moved) break;
      }
      if (moved) continue;
      const rest = range(n).filter(i => !open[i] && !flag[i]);
      if (!rest.length) return true;
      if (total === flag.reduce((a, b) => a + b, 0)) return true;
      return false;
    }
  }
  function minesCreate(level, start) {
    const { w, h, m } = MINES[level], nb = neighbours(w, h);
    const free = range(w * h).filter(i => i !== start && !nb[start].includes(i));
    let mines;
    for (let t = 0; t < 4000; t++) {
      mines = Array(w * h).fill(0);
      shuffle(free).slice(0, m).forEach(i => { mines[i] = 1; });
      if (minesSolvable(mines, w, h, start)) break;
    }
    return mines;
  }

  /* ---------- Nonogramm ---------- */
  const NONO = [5, 8, 10, 12];
  function clue(line) {
    const out = []; let run = 0;
    for (const v of line) { if (v === 1) run++; else if (run) { out.push(run); run = 0; } }
    if (run) out.push(run);
    return out;
  }
  const row = (g, n, y) => g.slice(y * n, y * n + n);
  const col = (g, n, x) => range(n).map(y => g[y * n + x]);
  const nonoClues = (g, n) => ({ rows: range(n).map(y => clue(row(g, n, y))), cols: range(n).map(x => clue(col(g, n, x))) });
  function lineSolve(cl, line) { // -1 unbekannt, 0 leer, 1 voll
    const n = line.length, can0 = Array(n).fill(false), can1 = Array(n).fill(false), memo = new Map();
    const fit = (k, pos) => {
      const key = k * 100 + pos;
      if (memo.has(key)) return memo.get(key);
      let ok = false;
      if (k === cl.length) {
        ok = true;
        for (let i = pos; i < n; i++) if (line[i] === 1) ok = false;
        if (ok) for (let i = pos; i < n; i++) can0[i] = true;
      } else for (let s = pos; s + cl[k] <= n; s++) {
        if (s > pos && line[s - 1] === 1) break;
        const e = s + cl[k];
        let good = e === n || line[e] !== 1;
        for (let i = s; good && i < e; i++) if (line[i] === 0) good = false;
        if (good && fit(k + 1, Math.min(n, e + 1))) {
          ok = true;
          for (let i = pos; i < s; i++) can0[i] = true;
          for (let i = s; i < e; i++) can1[i] = true;
          if (e < n) can0[e] = true;
        }
      }
      memo.set(key, ok);
      return ok;
    };
    fit(0, 0);
    return line.map((v, i) => v !== -1 ? v : can0[i] && can1[i] ? -1 : can1[i] ? 1 : 0);
  }
  function nonoSolvable(clues, n) {
    const g = Array(n * n).fill(-1);
    for (let moved = true; moved;) {
      moved = false;
      for (let k = 0; k < 2 * n; k++) {
        const idx = range(n).map(i => k < n ? k * n + i : i * n + k - n);
        const res = lineSolve(k < n ? clues.rows[k] : clues.cols[k - n], idx.map(i => g[i]));
        idx.forEach((i, j) => { if (g[i] !== res[j]) { g[i] = res[j]; moved = true; } });
      }
    }
    return !g.includes(-1);
  }
  function nonoCreate(level) {
    const n = NONO[level];
    for (;;) {
      const sol = range(n * n).map(() => random() < 0.58 ? 1 : 0), clues = nonoClues(sol, n);
      if (clues.rows.every(c => c.length) && clues.cols.every(c => c.length) && nonoSolvable(clues, n)) return { n, solution: sol, clues };
    }
  }

  /* ---------- 2048 ---------- */
  const T2048 = [{ n: 5, target: 2048 }, { n: 4, target: 2048 }, { n: 3, target: 256 }];
  function t2048Spawn(g) {
    const free = range(g.length).filter(i => !g[i]);
    if (!free.length) return -1;
    const i = free[rnd(free.length)];
    g[i] = random() < 0.9 ? 2 : 4;
    return i;
  }
  function t2048Move(g, n, dir) { // 0 links, 1 hoch, 2 rechts, 3 runter
    const out = Array(n * n).fill(0), merged = [], path = []; let gain = 0;
    for (let k = 0; k < n; k++) {
      const idx = range(n).map(i => {
        const p = dir > 1 ? n - 1 - i : i;
        return dir % 2 ? p * n + k : k * n + p;
      });
      const full = idx.filter(i => g[i]), vals = full.map(i => g[i]);
      let w = 0;
      for (let i = 0; i < vals.length; i++) {
        path.push([full[i], idx[w]]);
        if (vals[i] === vals[i + 1]) { path.push([full[i + 1], idx[w]]); out[idx[w]] = vals[i] * 2; gain += vals[i] * 2; merged.push(idx[w]); i++; } else out[idx[w]] = vals[i];
        w++;
      }
    }
    return { grid: out, gain, merged, path, moved: out.some((v, i) => v !== g[i]) };
  }
  const t2048Stuck = (g, n) => [0, 1].every(d => !t2048Move(g, n, d).moved) && [2, 3].every(d => !t2048Move(g, n, d).moved);

  /* ---------- Lichter aus ---------- */
  const LIGHTS = [{ n: 4, min: 3, max: 5 }, { n: 5, min: 6, max: 9 }, { n: 6, min: 12, max: 20 }];
  function lightsPress(g, n, i) {
    const x = i % n, y = Math.floor(i / n);
    g[i] ^= 1;
    if (x) g[i - 1] ^= 1; if (x < n - 1) g[i + 1] ^= 1;
    if (y) g[i - n] ^= 1; if (y < n - 1) g[i + n] ^= 1;
  }
  function lightsSolve(grid, n) { // kürzeste Lösung: erste Zeile durchprobieren, Rest folgt zwingend
    let best = null;
    for (let m = 0; m < 1 << n; m++) {
      const g = grid.slice(), p = [];
      for (let i = 0; i < n * n; i++) if (i < n ? m >> i & 1 : g[i - n]) { lightsPress(g, n, i); p.push(i); }
      if (!g.includes(1) && (!best || p.length < best.length)) best = p;
    }
    return best;
  }
  function lightsCreate(level) {
    const { n, min, max } = LIGHTS[level];
    for (;;) {
      const g = Array(n * n).fill(0);
      for (let i = 0; i < n * n; i++) if (random() < 0.5) lightsPress(g, n, i);
      const s = lightsSolve(g, n).length;
      if (s >= min && s <= max) return { n, grid: g, best: s };
    }
  }

  /* ---------- Code knacken ---------- */
  const CODE = [{ len: 4, colors: 5, tries: 10, repeat: false }, { len: 4, colors: 6, tries: 9, repeat: true }, { len: 5, colors: 8, tries: 10, repeat: true }];
  function codeCreate(level) {
    const c = CODE[level];
    return c.repeat ? range(c.len).map(() => rnd(c.colors)) : shuffle(range(c.colors)).slice(0, c.len);
  }
  function codeScore(secret, guess) {
    let hit = 0; const a = [], b = [];
    secret.forEach((s, i) => { if (s === guess[i]) hit++; else { a.push(s); b.push(guess[i]); } });
    let near = 0;
    for (const v of b) { const k = a.indexOf(v); if (k >= 0) { near++; a.splice(k, 1); } }
    return { hit, near };
  }

  /* ---------- Binairo ---------- */
  const BINAIRO = [{ n: 6, keep: 0.5 }, { n: 8, keep: 0.4 }, { n: 10, keep: 0 }, { n: 12, keep: 0 }];
  const LINES = {};
  function binLines(n) { // alle erlaubten Reihen als Bitmuster
    if (LINES[n]) return LINES[n];
    const out = [];
    for (let m = 0; m < 1 << n; m++) if (bits(m) === n / 2) {
      let ok = true;
      for (let i = 0; i < n - 2; i++) { const t = m >> i & 7; if (t === 0 || t === 7) { ok = false; break; } }
      if (ok) out.push(m);
    }
    return LINES[n] = out;
  }
  const binIdx = (n, k) => range(n).map(i => k < n ? k * n + i : i * n + k - n); // k < n Zeilen, danach Spalten
  function binSolve(start, n) { // nur logische Schritte, -1 = offen
    const g = start.slice(), lines = binLines(n), idx = range(2 * n).map(k => binIdx(n, k));
    for (let moved = true; moved;) {
      moved = false;
      const full = idx.map(c => c.some(i => g[i] < 0) ? -1 : c.reduce((m, i, j) => m | g[i] << j, 0));
      for (let k = 0; k < 2 * n; k++) {
        if (full[k] >= 0) continue;
        let one = 0, zero = 0;
        idx[k].forEach((i, j) => { if (g[i] === 1) one |= 1 << j; else if (g[i] === 0) zero |= 1 << j; });
        const taken = full.slice(k < n ? 0 : n, k < n ? n : 2 * n);
        let and = (1 << n) - 1, or = 0;
        for (const m of lines) if ((m & one) === one && !(m & zero) && !taken.includes(m)) { and &= m; or |= m; }
        idx[k].forEach((i, j) => { if (g[i] < 0 && (and >> j & 1) === (or >> j & 1)) { g[i] = and >> j & 1; moved = true; } });
      }
    }
    return g;
  }
  function binFill(n) {
    const lines = binLines(n), rows = [];
    let steps = 0;
    const rec = () => {
      if (rows.length === n) return new Set(range(n).map(x => rows.map(r => r >> x & 1).join(''))).size === n;
      if (++steps > 3000) return false;
      for (const m of shuffle(lines.slice())) {
        if (rows.includes(m)) continue;
        const y = rows.length;
        if (y > 1 && ((m & rows[y - 1] & rows[y - 2]) || (~m & ~rows[y - 1] & ~rows[y - 2] & ((1 << n) - 1)))) continue;
        rows.push(m);
        const ok = range(n).every(x => { const c = rows.reduce((a, r) => a + (r >> x & 1), 0); return c <= n / 2 && rows.length - c <= n / 2; });
        if (ok && rec()) return true;
        rows.pop();
        if (steps > 3000) return false;
      }
      return false;
    };
    return rec() ? rows.flatMap(r => range(n).map(x => r >> x & 1)) : null;
  }
  function binCreate(level) {
    const { n, keep } = BINAIRO[level];
    let sol = null; while (!sol) sol = binFill(n);
    const p = sol.slice(); let left = n * n;
    for (const i of shuffle(range(n * n))) {
      if (left <= keep * n * n) break;
      p[i] = -1;
      if (binSolve(p, n).includes(-1)) p[i] = sol[i]; else left--;
    }
    return { n, puzzle: p, solution: sol };
  }
  function binErrors(g, n) { // Felder, die gegen eine Regel verstoßen
    const bad = new Set(), keys = [];
    for (let k = 0; k < 2 * n; k++) {
      const idx = binIdx(n, k), v = idx.map(i => g[i]);
      for (let j = 0; j < n - 2; j++) if (v[j] >= 0 && v[j] === v[j + 1] && v[j] === v[j + 2]) [0, 1, 2].forEach(d => bad.add(idx[j + d]));
      for (const b of [0, 1]) if (v.filter(x => x === b).length > n / 2) idx.forEach((i, j) => { if (v[j] === b) bad.add(i); });
      const key = v.includes(-1) ? null : (k < n) + v.join('');
      if (key && keys.includes(key)) idx.forEach(i => bad.add(i));
      keys.push(key);
    }
    return bad;
  }

  /* ---------- Kreuzworträtsel ---------- */
  const W = typeof WORDS !== 'undefined' ? WORDS : require('./words.js');
  const CROSS = [{ box: 9, words: 8, first: true }, { box: 11, words: 13, first: false }, { box: 13, words: 19, first: false }];
  function crossLayout(pool, box, want) {
    const grid = Array(box * box).fill(''), used = Array(box * box).fill(0), placed = []; // used: Bit 1 waagerecht, Bit 2 senkrecht
    const at = (x, y) => x < 0 || y < 0 || x >= box || y >= box ? '' : grid[y * box + x];
    const score = (w, x, y, down) => {
      const dx = down ? 0 : 1, dy = 1 - dx;
      if (x < 0 || y < 0 || x + dx * (w.length - 1) >= box || y + dy * (w.length - 1) >= box) return -1;
      if (at(x - dx, y - dy) || at(x + dx * w.length, y + dy * w.length)) return -1;
      let hits = 0;
      for (let i = 0; i < w.length; i++) {
        const cx = x + dx * i, cy = y + dy * i, c = at(cx, cy);
        if (c) { if (c !== w[i] || used[cy * box + cx] & (down ? 2 : 1)) return -1; hits++; } else if (at(cx + dy, cy + dx) || at(cx - dy, cy - dx)) return -1;
      }
      return hits;
    };
    const put = (entry, x, y, down) => {
      const w = entry[0];
      for (let i = 0; i < w.length; i++) { const k = (y + (down ? i : 0)) * box + x + (down ? 0 : i); grid[k] = w[i]; used[k] |= down ? 2 : 1; }
      placed.push({ w, clue: entry[1], x, y, down });
    };
    for (const entry of pool) {
      const w = entry[0];
      if (w.length > box) continue;
      if (!placed.length) { if (w.length >= 5) put(entry, (box - w.length) >> 1, box >> 1, false); continue; }
      let best = 0, spots = [];
      for (let k = 0; k < box * box; k++) if (grid[k]) for (let i = 0; i < w.length; i++) if (grid[k] === w[i]) for (const down of [false, true]) {
        const x = k % box - (down ? 0 : i), y = Math.floor(k / box) - (down ? i : 0), s = score(w, x, y, down);
        if (s > best) { best = s; spots = [[x, y, down]]; } else if (s > 0 && s === best) spots.push([x, y, down]);
      }
      if (spots.length) put(entry, ...spots[rnd(spots.length)]);
      if (placed.length === want) break;
    }
    return placed;
  }
  function crossCreate(level, avoid = []) {
    const lang = level < 3 ? 'de' : 'en', c = CROSS[level % 3];
    const pool = W[lang].clues.filter(e => !avoid.includes(e[0]));
    let words = [];
    for (let t = 0; t < 40 && words.length < c.words; t++) { const p = crossLayout(shuffle(pool.slice()), c.box, c.words); if (p.length > words.length) words = p; }
    const x0 = Math.min(...words.map(o => o.x)), y0 = Math.min(...words.map(o => o.y));
    const w = Math.max(...words.map(o => o.x + (o.down ? 1 : o.w.length))) - x0, h = Math.max(...words.map(o => o.y + (o.down ? o.w.length : 1))) - y0;
    const sol = Array(w * h).fill(''), given = Array(w * h).fill(0);
    const list = words.map(o => {
      const cells = range(o.w.length).map(i => (o.y - y0 + (o.down ? i : 0)) * w + o.x - x0 + (o.down ? 0 : i));
      cells.forEach((k, i) => { sol[k] = o.w[i]; });
      if (c.first) given[cells[0]] = 1;
      return { cells, clue: o.clue, down: o.down };
    }).sort((a, b) => a.cells[0] - b.cells[0]);
    let nr = 0, last = -1;
    list.forEach(o => { if (o.cells[0] !== last) { nr++; last = o.cells[0]; } o.nr = nr; });
    list.sort((a, b) => a.down - b.down || a.nr - b.nr);
    return { lang, w, h, sol, given, words: list };
  }

  /* ---------- Wordle ---------- */
  const WORDLE = [{ tries: 8, strict: false }, { tries: 6, strict: false }, { tries: 6, strict: true }];
  function wordleCreate(level, avoid = []) {
    const lang = level < 3 ? 'de' : 'en', pool = W[lang].targets.split(' ').filter(w => !avoid.includes(w));
    return { lang, secret: pool[rnd(pool.length)] };
  }
  function wordleKnown(lang, w) { const s = W[lang].allowed; for (let i = 0; i < s.length; i += 5) if (s.startsWith(w, i)) return true; return false; }
  function wordleScore(secret, guess) { // 2 richtig, 1 falsche Stelle, 0 nicht enthalten
    const out = Array(5).fill(0), rest = [];
    for (let i = 0; i < 5; i++) if (secret[i] === guess[i]) out[i] = 2; else rest.push(secret[i]);
    for (let i = 0; i < 5; i++) if (!out[i]) { const k = rest.indexOf(guess[i]); if (k >= 0) { out[i] = 1; rest.splice(k, 1); } }
    return out;
  }
  function wordleViolation(rows, secret, guess) { // schwere Stufe: Hinweise müssen verwendet werden
    for (const r of rows) {
      const s = wordleScore(secret, r), need = {};
      for (let i = 0; i < 5; i++) {
        if (s[i] === 2 && guess[i] !== r[i]) return `Grün bleibt: ${r[i]} muss an Stelle ${i + 1} stehen`;
        if (s[i]) need[r[i]] = (need[r[i]] || 0) + 1;
      }
      for (const c in need) if (guess.split(c).length - 1 < need[c]) return `${c} muss ${need[c] > 1 ? need[c] + '-mal ' : ''}im Wort vorkommen`;
    }
    return '';
  }

  /* ---------- Solitär (Klondike) ---------- */
  // Karte = Farbe * 13 + Rang; Farben: 0 Pik, 1 Herz, 2 Karo, 3 Kreuz. Oberste Karte liegt am Ende des Arrays.
  const SOLI = [{ draw: 1, passes: Infinity }, { draw: 3, passes: Infinity }, { draw: 3, passes: 3 }];
  const suit = c => Math.floor(c / 13), rank = c => c % 13, red = c => suit(c) === 1 || suit(c) === 2;
  function soliDeal() {
    const deck = shuffle(range(52)), tab = range(7).map(i => ({ d: deck.splice(0, i), u: deck.splice(0, 1) }));
    return { stock: deck, waste: [], found: [0, 0, 0, 0], tab, pass: 1 };
  }
  function soliDraw(s, cfg) {
    if (s.stock.length) { for (let i = 0; i < cfg.draw && s.stock.length; i++) s.waste.push(s.stock.pop()); return true; }
    if (!s.waste.length || s.pass >= cfg.passes) return false;
    s.stock = s.waste.reverse(); s.waste = []; s.pass++;
    return true;
  }
  // Quelle/Ziel: ['w'], ['f', Farbe], ['t', Spalte, Index der ersten bewegten Karte]
  function soliCards(s, f) { return f[0] === 'w' ? s.waste.slice(-1) : f[0] === 'f' ? (s.found[f[1]] ? [f[1] * 13 + s.found[f[1]] - 1] : []) : s.tab[f[1]].u.slice(f[2]); }
  function soliCan(s, f, to) {
    const c = soliCards(s, f);
    if (!c.length || (f[0] === to[0] && f[1] === to[1])) return false;
    if (to[0] === 'f') return c.length === 1 && f[0] !== 'f' && suit(c[0]) === to[1] && rank(c[0]) === s.found[to[1]];
    const u = s.tab[to[1]].u, top = u[u.length - 1];
    return top === undefined ? rank(c[0]) === 12 : red(top) !== red(c[0]) && rank(top) === rank(c[0]) + 1;
  }
  function soliMove(s, f, to) {
    const c = soliCards(s, f);
    if (f[0] === 'w') s.waste.pop(); else if (f[0] === 'f') s.found[f[1]]--; else {
      const t = s.tab[f[1]]; t.u.splice(f[2]);
      if (!t.u.length && t.d.length) t.u.push(t.d.pop());
    }
    if (to[0] === 'f') s.found[to[1]]++; else s.tab[to[1]].u.push(...c);
  }
  function soliMoves(s) { // sinnvolle Züge, beste zuerst
    const out = [], add = (p, f, to) => { if (soliCan(s, f, to)) out.push({ p, f, to }); };
    s.tab.forEach((t, i) => {
      if (t.u.length) {
        const c = t.u[t.u.length - 1]; add(t.u.length === 1 && t.d.length ? 5 : 3, ['t', i, t.u.length - 1], ['f', suit(c)]);
        if (t.d.length || rank(t.u[0]) !== 12) for (let j = 0; j < 7; j++) add(t.d.length ? 4 : 2, ['t', i, 0], ['t', j]);
      }
    });
    if (s.waste.length) {
      add(3, ['w'], ['f', suit(s.waste[s.waste.length - 1])]);
      for (let j = 0; j < 7; j++) add(2, ['w'], ['t', j]);
    }
    return out.sort((a, b) => b.p - a.p);
  }
  const soliDone = s => !s.stock.length && !s.waste.length && s.tab.every(t => !t.d.length);
  function soliPlayout(start, cfg) { // zufällige, aber vernünftige Partie; liefert die Züge bei Sieg
    const s = JSON.parse(JSON.stringify(start)), log = []; let idle = 0;
    while (log.length < 600) {
      if (soliDone(s)) return log;
      const m = soliMoves(s).filter(o => random() < o.p * 0.45);
      if (m.length) { soliMove(s, m[0].f, m[0].to); log.push(m[0]); idle = 0; } else {
        if (!soliDraw(s, cfg)) return null;
        log.push(null);
        if (++idle > 60 / cfg.draw + 8) return null;
      }
    }
    return null;
  }
  function soliCreate(level) { // nur Partien, die nachweislich aufgehen
    for (;;) {
      const s = soliDeal();
      for (let t = 0; t < 25; t++) if (soliPlayout(s, SOLI[level])) return s;
    }
  }

  /* ---------- Farben sortieren ---------- */
  const SORT = [{ colors: 5 }, { colors: 8 }, { colors: 11 }];
  const CAP = 4;
  function sortRun(t) { let k = 0; while (k < t.length && t[t.length - 1 - k] === t[t.length - 1]) k++; return k; }
  function sortCan(tubes, a, b) {
    const s = tubes[a], d = tubes[b];
    return a !== b && s.length > 0 && d.length < CAP && (!d.length || d[d.length - 1] === s[s.length - 1]);
  }
  function sortPour(tubes, a, b) { const n = Math.min(sortRun(tubes[a]), CAP - tubes[b].length); for (let i = 0; i < n; i++) tubes[b].push(tubes[a].pop()); }
  const sortFull = t => t.length === CAP && sortRun(t) === CAP;
  const sortDone = tubes => tubes.every(t => !t.length || sortFull(t));
  function sortMoves(tubes) { // nur Züge, die etwas ändern; Zusammenlegen vor leeren Gläsern
    const good = [], empty = []; let blank = false;
    for (let b = 0; b < tubes.length; b++) {
      if (!tubes[b].length) { if (blank) continue; blank = true; }
      for (let a = 0; a < tubes.length; a++) {
        if (!sortCan(tubes, a, b) || sortFull(tubes[a])) continue;
        if (tubes[b].length) good.push([a, b]); else if (sortRun(tubes[a]) < tubes[a].length) empty.push([a, b]);
      }
    }
    return good.concat(empty);
  }
  function sortSolve(start, cap = 20000) { // liefert Züge, null = unlösbar oder Grenze erreicht
    const seen = new Set(), path = []; let nodes = 0;
    const rec = tubes => {
      if (sortDone(tubes)) return true;
      const id = tubes.map(t => t.join('.')).sort().join('|');
      if (seen.has(id) || ++nodes > cap) return false;
      seen.add(id);
      for (const [a, b] of sortMoves(tubes)) {
        const next = tubes.map(t => t.slice()); sortPour(next, a, b); path.push([a, b]);
        if (rec(next)) return true;
        path.pop();
      }
      return false;
    };
    return rec(start) ? path : null;
  }
  function sortCreate(level) {
    const n = SORT[level].colors;
    for (;;) {
      const all = shuffle(range(n * CAP).map(i => i % n)), tubes = range(n).map(i => all.slice(i * CAP, i * CAP + CAP)).concat([[], []]);
      if (!tubes.some(sortFull) && sortSolve(tubes)) return tubes;
    }
  }

  /* ---------- Wortsuche ---------- */
  const SEARCH = [{ n: 8, words: 6, dirs: [[1, 0], [0, 1]] }, { n: 10, words: 9, dirs: [[1, 0], [0, 1], [1, 1], [1, -1]] },
    { n: 12, words: 12, dirs: [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]] }];
  function searchCreate(level, avoid = []) {
    const lang = level < 3 ? 'de' : 'en', c = SEARCH[level % 3], n = c.n, back = w => [...w].reverse().join('');
    const pool = W[lang].clues.map(e => e[0]).filter(w => w.length > 3 && w.length <= n && !avoid.includes(w));
    for (;;) {
      const grid = Array(n * n).fill(''), words = [];
      for (const w of shuffle(pool.slice())) {
        if (words.length === c.words) break;
        if (words.some(o => o.includes(w) || w.includes(o) || o.includes(back(w)) || w.includes(back(o)))) continue;
        for (let t = 0; t < 60; t++) {
          const [dx, dy] = c.dirs[rnd(c.dirs.length)], x = rnd(n), y = rnd(n), ex = x + dx * (w.length - 1), ey = y + dy * (w.length - 1);
          if (ex < 0 || ey < 0 || ex >= n || ey >= n) continue;
          const at = range(w.length).map(i => (y + dy * i) * n + x + dx * i);
          if (at.some((k, i) => grid[k] && grid[k] !== w[i])) continue;
          at.forEach((k, i) => { grid[k] = w[i]; }); words.push(w); break;
        }
      }
      if (words.length < c.words) continue;
      const letters = words.join('');
      return { lang, n, grid: grid.map(v => v || letters[rnd(letters.length)]), words: words.sort((a, b) => a.localeCompare(b, lang)) };
    }
  }
  function searchLine(n, a, b) { // Felder von a in Richtung b, auf die nächste der 8 Richtungen eingerastet
    const ax = a % n, ay = Math.floor(a / n), dx = b % n - ax, dy = Math.floor(b / n) - ay, len = Math.max(Math.abs(dx), Math.abs(dy));
    if (!len) return [a];
    const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, sx = Math.round(Math.cos(ang)), sy = Math.round(Math.sin(ang)), out = [];
    for (let i = 0; i <= len; i++) { const x = ax + sx * i, y = ay + sy * i; if (x < 0 || y < 0 || x >= n || y >= n) break; out.push(y * n + x); }
    return out;
  }

  /* ---------- Brücken bauen (Hashi) ---------- */
  const HASHI = [{ n: 6, isles: 8, guess: false }, { n: 7, isles: 13, guess: false }, { n: 9, isles: 20, guess: false }, { n: 10, isles: 28, guess: true }];
  function hashiEdges(isles, n) { // alle möglichen Brücken zwischen sichtbaren Nachbarn, samt Kreuzungen
    const at = new Map(isles.map((c, i) => [c, i])), edges = [];
    isles.forEach((c, i) => {
      for (const [step, max] of [[1, n - 1 - c % n], [n, n - 1 - Math.floor(c / n)]]) {
        const cells = [];
        for (let k = 1; k <= max; k++) { const p = c + step * k; if (at.has(p)) { if (cells.length) edges.push({ a: i, b: at.get(p), cells, down: step === n, cross: [] }); break; } cells.push(p); }
      }
    });
    edges.forEach((e, i) => edges.forEach((f, j) => { if (e.down !== f.down && e.cells.some(c => f.cells.includes(c))) e.cross.push(j); }));
    return edges;
  }
  function hashiJoined(count, edges, on) {
    const seen = new Set([0]), stack = [0];
    while (stack.length) { const i = stack.pop(); edges.forEach((e, k) => { if (on(k) && (e.a === i || e.b === i)) { const o = e.a === i ? e.b : e.a; if (!seen.has(o)) { seen.add(o); stack.push(o); } } }); }
    return seen.size === count;
  }
  function hashiSolve(need, edges, limit = 2) { // zählt Lösungen; guessed = Fallunterscheidung war nötig
    const of = need.map((_, i) => edges.flatMap((e, k) => e.a === i || e.b === i ? [k] : [])), res = { count: 0, sol: null, guessed: false }; let nodes = 0;
    const tighten = (lo, hi) => {
      for (let moved = true; moved;) {
        moved = false;
        for (let i = 0; i < need.length; i++) {
          let L = 0, H = 0; for (const k of of[i]) { L += lo[k]; H += hi[k]; }
          if (L > need[i] || H < need[i]) return false;
          for (const k of of[i]) {
            const h = need[i] - (L - lo[k]), l = need[i] - (H - hi[k]);
            if (h < hi[k]) { H -= hi[k] - h; hi[k] = h; moved = true; }
            if (l > lo[k]) { L += l - lo[k]; lo[k] = l; moved = true; }
            if (lo[k] > hi[k]) return false;
          }
        }
        for (let k = 0; k < edges.length; k++) if (lo[k]) for (const j of edges[k].cross) if (hi[j]) { if (lo[j]) return false; hi[j] = 0; moved = true; }
      }
      return hashiJoined(need.length, edges, k => hi[k] > 0);
    };
    (function rec(lo, hi) {
      if (++nodes > 3000) { res.count = limit; return; }
      if (!tighten(lo, hi)) return;
      const k = lo.findIndex((v, i) => v < hi[i]);
      if (k < 0) { res.count++; res.sol = lo; return; }
      res.guessed = true;
      for (let v = hi[k]; v >= lo[k] && res.count < limit; v--) { const l = lo.slice(), h = hi.slice(); l[k] = h[k] = v; rec(l, h); }
    })(edges.map(() => 0), edges.map(() => 2));
    return res;
  }
  function hashiCreate(level) {
    const { n, isles: want, guess } = HASHI[level];
    for (;;) {
      const isles = [rnd(n * n)], used = new Set(isles), links = [];
      for (let t = 0; t < 400 && isles.length < want; t++) {
        const from = isles[rnd(isles.length)], d = rnd(4), dx = [1, -1, 0, 0][d], dy = [0, 0, 1, -1][d], len = 2 + rnd(3);
        const x = from % n + dx * len, y = Math.floor(from / n) + dy * len;
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const path = range(len).map(i => from + (dx + dy * n) * (i + 1)), end = path[len - 1];
        if (path.some(c => used.has(c)) || [1, -1, n, -n].some(s => isles.includes(end + s) && (Math.abs(s) === n || Math.floor((end + s) / n) === y))) continue;
        path.forEach(c => used.add(c)); isles.push(end); links.push([from, end, 1 + rnd(2)]);
      }
      if (isles.length < want) continue;
      isles.sort((a, b) => a - b);
      const edges = hashiEdges(isles, n), sol = edges.map(e => { const l = links.find(([a, b]) => (a === isles[e.a] && b === isles[e.b]) || (b === isles[e.a] && a === isles[e.b])); return l ? l[2] : 0; });
      edges.forEach((e, k) => { if (!sol[k] && e.cross.every(j => !sol[j]) && random() < 0.5) sol[k] = 1 + rnd(2); }); // Schleifen
      const need = isles.map((_, i) => edges.reduce((s, e, k) => s + (e.a === i || e.b === i ? sol[k] : 0), 0)), r = hashiSolve(need, edges);
      if (r.count === 1 && (guess || !r.guessed)) return { n, isles, need, sol };
    }
  }

  return { seeded, shuffle, SORT, CAP, sortRun, sortCan, sortPour, sortFull, sortDone, sortMoves, sortSolve, sortCreate, SEARCH, searchCreate, searchLine,
    HASHI, hashiEdges, hashiJoined, hashiSolve, hashiCreate, BINAIRO, binLines, binIdx, binSolve, binCreate, binErrors, CROSS, crossCreate, WORDLE, wordleCreate, wordleKnown, wordleScore, wordleViolation,
    SOLI, suit, rank, red, soliDeal, soliDraw, soliCards, soliCan, soliMove, soliMoves, soliDone, soliPlayout, soliCreate, range, bits, UNITS, PEERS, sudokuSolve, sudokuRate, sudokuCreate, MINES, neighbours, mineCounts, minesReveal, minesSolvable, minesCreate,
    NONO, clue, row, col, nonoClues, nonoSolvable, nonoCreate, T2048, t2048Spawn, t2048Move, t2048Stuck, LIGHTS, lightsPress, lightsSolve, lightsCreate, CODE, codeCreate, codeScore };
})();
if (typeof module !== 'undefined') module.exports = Logic;
