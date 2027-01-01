'use strict';
// Computergegner für die Spiele zu zweit. Stufe 0 = leicht, 1 = mittel, 2 = stark.
// Er bekommt nur, was ein Mensch an seiner Stelle auch wüsste.
const Bot = (() => {
  const D = typeof Duel !== 'undefined' ? Duel : require('./duel-logic.js');
  const L = typeof Logic !== 'undefined' ? Logic : require('./logic.js');
  const { range, shuffle } = L, pickOne = a => a[Math.floor(Math.random() * a.length)], WIN = 1e6;
  const ended = (e, p) => e < 0 ? 0 : e === p ? WIN : -WIN;

  /* Vier gewinnt */
  const FOUR = range(42).flatMap(i => [[1, 0], [0, 1], [1, 1], [-1, 1]].flatMap(([dx, dy]) => { const x = i % 7 + dx * 3, y = Math.floor(i / 7) + dy * 3; return x < 0 || x > 6 || y > 5 ? [] : [range(4).map(k => i + (dy * 7 + dx) * k)]; }));
  const FOUR_AT = range(42).map(i => FOUR.filter(l => l.includes(i)));
  const four = {
    copy: s => ({ b: s.b.slice(), turn: s.turn, last: s.last }),
    moves: s => [3, 2, 4, 1, 5, 0, 6].filter(x => s.b[x] < 0),
    play(s, x) { const i = D.fourDrop(s.b, x); s.b[i] = s.turn; s.last = i; s.turn = 1 - s.turn; },
    end: s => s.last >= 0 && FOUR_AT[s.last].some(([a, b, c, d]) => s.b[a] === s.b[b] && s.b[b] === s.b[c] && s.b[c] === s.b[d]) ? s.b[s.last] : s.b.includes(-1) ? null : -1,
    value(s, p) {
      let v = 0;
      for (const l of FOUR) { let a = 0, b = 0; for (const k of l) { const q = s.b[k]; if (q === p) a++; else if (q >= 0) b++; } if (!b) v += [0, 1, 6, 25][a]; else if (!a) v -= [0, 1, 6, 25][b]; }
      return v;
    }
  };

  /* Käsekästchen */
  const NEAR = {}; // Kante -> angrenzende Kästchen
  const near = n => NEAR[n] = NEAR[n] || (() => { const o = range(2 * n * (n + 1)).map(() => []); range(n * n).forEach(b => D.boxEdges(n, b).forEach(e => o[e].push(b))); return o; })();
  function boxLook(s) { // schließende Kanten, sichere Kanten und Zahl der Seiten je Kästchen
    const n = s.n, at = near(n), sides = range(n * n).map(b => D.boxEdges(n, b).filter(e => s.edges[e] >= 0).length), free = range(s.edges.length).filter(e => s.edges[e] < 0);
    return { at, sides, free, caps: free.filter(e => at[e].some(b => sides[b] === 3)), safe: free.filter(e => at[e].every(b => sides[b] < 2)) };
  }
  function boxOpenings(s, { at, sides, free }) { // je Art von Kette ein Zug, kürzeste zuerst
    const seen = new Map();
    for (const e of free) {
      const list = at[e].filter(b => sides[b] === 2), boxes = new Set(list), edges = new Set([e]);
      for (const b of boxes) for (const k of D.boxEdges(s.n, b)) if (s.edges[k] < 0) { edges.add(k); at[k].forEach(q => { if (sides[q] === 2) boxes.add(q); }); }
      const key = [boxes.size, edges.size === boxes.size, boxes.size === 2 && list.length === 2].join();
      if (!seen.has(key)) seen.set(key, { e, size: boxes.size, mid: list.length });
    }
    return [...seen.values()].sort((a, b) => a.size - b.size || b.mid - a.mid).map(o => o.e);
  }
  const boxes = {
    copy: s => ({ n: s.n, edges: s.edges.slice(), box: s.box.slice(), turn: s.turn }),
    moves(s) {
      const v = boxLook(s);
      if (!v.caps.length) return v.safe.length ? v.safe : boxOpenings(s, v);
      if (v.safe.length) return [v.caps[0]];
      const give = v.caps.flatMap(e => v.at[e].filter(b => v.sides[b] === 2).flatMap(b => D.boxEdges(s.n, b).filter(k => k !== e && s.edges[k] < 0))); // zwei Kästchen opfern, um am Zug zu bleiben
      return [...new Set([v.caps[0], ...give])];
    },
    play: (s, e) => { D.boxPlay(s, e); },
    calm: s => !boxLook(s).caps.length,
    diff: (s, p) => s.box.reduce((n, v) => n + (v < 0 ? 0 : v === p ? 1 : -1), 0),
    end: s => { if (s.box.includes(-1)) return null; const d = boxes.diff(s, 0); return d ? (d > 0 ? 0 : 1) : -1; },
    value: (s, p) => boxes.diff(s, p) * 10
  };

  /* Reversi */
  const ROW = [[100, -25, 10, 5], [-25, -45, -3, -2], [10, -3, 3, 2], [5, -2, 2, 1]], REV = range(64).map(i => { const f = k => Math.min(k, 7 - k); return ROW[f(Math.floor(i / 8))][f(i % 8)]; });
  const reversi = {
    copy: s => ({ b: s.b.slice(), turn: s.turn, over: false }),
    moves: s => D.revMoves(s.b, s.turn).sort((a, b) => REV[b] - REV[a]),
    play(s, i) {
      const p = s.turn; D.revFlips(s.b, i, p).forEach(k => { s.b[k] = p; }); s.b[i] = p;
      if (D.revMoves(s.b, 1 - p).length) s.turn = 1 - p; else if (!D.revMoves(s.b, p).length) s.over = true;
    },
    end: s => { if (!s.over) return null; const d = s.b.reduce((n, v) => n + (v < 0 ? 0 : v ? -1 : 1), 0); return d ? (d > 0 ? 0 : 1) : -1; },
    value(s, p) {
      let v = 0, full = 0; s.b.forEach((q, i) => { if (q >= 0) { full++; v += q === p ? REV[i] : -REV[i]; } });
      if (full > 52) return s.b.reduce((n, q) => n + (q < 0 ? 0 : q === p ? 10 : -10), v);
      return v + 8 * (D.revMoves(s.b, p).length - D.revMoves(s.b, 1 - p).length);
    }
  };

  /* Mühle: Zug = [von, nach] oder ein Punkt zum Wegnehmen */
  const mill = {
    copy: s => ({ b: s.b.slice(), hand: s.hand.slice(), turn: s.turn, take: s.take, quiet: s.quiet }),
    moves: s => s.take ? D.milTakes(s) : D.milMoves(s),
    play(s, m) { if (s.take) D.milTake(s, m); else D.milPlay(s, m[0], m[1]); },
    calm: s => !s.take,
    end: s => D.milEnd(s),
    value(s, p) {
      let v = 0;
      for (const l of D.MILLS) { let a = 0, b = 0; for (const k of l) { if (s.b[k] === p) a++; else if (s.b[k] >= 0) b++; } if (!b) v += [0, 1, 8, 12][a]; else if (!a) v -= [0, 1, 8, 12][b]; }
      for (let i = 0; i < 24; i++) if (s.b[i] >= 0) { const f = D.NEXT[i].reduce((n, k) => n + (s.b[k] < 0 ? 1 : 0), 0); v += (s.b[i] === p ? 1 : -1) * (50 + 2 * f); }
      return v + 50 * (s.hand[p] - s.hand[1 - p]);
    }
  };

  /* Dame */
  const dame = {
    copy: s => ({ b: s.b.slice(), turn: s.turn, chain: s.chain && { at: s.chain.at, taken: s.chain.taken.slice() }, quiet: s.quiet }),
    moves: s => D.dameMoves(s),
    play: (s, m) => D.damePlay(s, m),
    calm: (s, m) => m[0].hit < 0, // Schlagfolgen immer zu Ende rechnen
    end: s => D.dameEnd(s),
    value(s, p) {
      let v = 0;
      s.b.forEach((q, i) => { if (!q) return; const y = Math.floor(i / 8), w = Math.abs(q) === 2 ? 330 : 100 + 3 * (q > 0 ? 7 - y : y) + (i % 8 > 1 && i % 8 < 6 ? 3 : 0) + (y === (q > 0 ? 7 : 0) ? 8 : 0); v += D.side(q) === p ? w : -w; });
      return v;
    }
  };

  /* Suche: Alpha-Beta, schrittweise tiefer bis zur Zeitgrenze. Wer am Zug bleibt, wechselt das Vorzeichen nicht. */
  const G = { four, boxes, reversi, mill, dame };
  function search(g, s, max, ms) {
    const until = Date.now() + ms; let nodes = 0;
    const next = (o, m) => { const c = g.copy(o); g.play(c, m); return c; };
    const go = (o, d, a, b, ply) => {
      if (!(++nodes & 63) && Date.now() > until) throw go;
      const e = g.end(o); if (e !== null) { const v = ended(e, o.turn); return v - Math.sign(v) * ply; }
      if (d <= 0 && !g.calm) return g.value(o, o.turn);
      const list = g.moves(o), calm = !g.calm || g.calm(o, list);
      if (calm && d <= 0) return g.value(o, o.turn);
      for (const m of list) {
        const c = next(o, m), k = calm ? d - 1 : d, v = c.turn === o.turn ? go(c, k, a, b, ply + 1) : -go(c, k, -b, -a, ply + 1);
        if (v > a) { a = v; if (a >= b) break; }
      }
      return a;
    };
    let list = shuffle(g.moves(s)), best = list[0], depth = 0;
    try {
      while (list.length > 1 && depth < max) {
        let a = -Infinity, top = best;
        for (const m of list) { const c = next(s, m), v = c.turn === s.turn ? go(c, depth, a, Infinity, 1) : -go(c, depth, -Infinity, -a, 1); if (v > a) { a = v; top = m; } }
        best = top; depth++; list = [best, ...list.filter(m => m !== best)];
        if (Math.abs(a) > WIN / 2) break;
      }
    } catch (e) { if (e !== go) throw e; }
    return { move: best, depth, nodes };
  }
  const LEVEL = { four: [[2, .25], [4, .05]], reversi: [[1, .4], [2, .1]], mill: [[1, .25], [2, .05]], dame: [[1, .3], [3, .05]] }; // [Tiefe, Anteil Zufallszüge]
  function board(id, s, level, ms = 500) {
    const g = G[id];
    if (id === 'boxes') {
      const v = boxLook(s);
      if (!level && Math.random() < .25) return pickOne(v.free);
      if (level < 2 || (v.safe.length > 8 && !v.caps.length)) return v.caps.length ? v.caps[0] : v.safe.length ? pickOne(v.safe) : boxOpenings(s, v)[0];
      return search(g, s, 40, ms).move;
    }
    if (level > 1) return search(g, s, 40, ms).move;
    const [depth, luck] = LEVEL[id][level];
    return Math.random() < luck ? pickOne(g.moves(s)) : search(g, s, depth, ms).move;
  }

  /* Schiffe versenken: kennt nur Schüsse, Treffer und die noch fehlenden Schiffe */
  function sea(ships, shots, n, level) {
    const left = ships.filter(o => !D.sunk(o, shots, n)), open = left.flatMap(o => D.shipCells(o, n)).filter(c => shots.includes(c)), free = range(n * n).filter(c => !shots.includes(c));
    if (!level && Math.random() < .65) return pickOne(free);
    const heat = Array(n * n).fill(0);
    for (const { len } of left) for (const down of [false, true]) for (let c = 0; c < n * n; c++) {
      const o = { c, len, down }; if (!D.shipFits(o, n)) continue;
      const cells = D.shipCells(o, n); if (cells.some(k => shots.includes(k) && !open.includes(k))) continue;
      const hits = cells.filter(k => open.includes(k)).length; if (open.length && !hits) continue;
      cells.forEach(k => { heat[k] += 100 ** Math.max(0, hits - 1); });
    }
    if (level < 2 && !open.length) return pickOne(free);
    const top = Math.max(...free.map(c => heat[c]));
    return pickOne(free.filter(c => heat[c] === top));
  }

  /* Memory: merkt sich gesehene Karten je nach Stufe */
  const KEEP = [.25, .55, .9];
  function memory(s) {
    const known = (s.mem || []).filter(i => s.owner[i] < 0 && !s.open.includes(i)), free = range(s.cards.length).filter(i => s.owner[i] < 0 && !s.open.includes(i)), fresh = free.filter(i => !known.includes(i));
    const hit = s.open.length ? known.find(i => s.cards[i] === s.cards[s.open[0]]) : known.find(i => known.some(k => k !== i && s.cards[k] === s.cards[i]));
    return hit !== undefined ? hit : pickOne(fresh.length ? fresh : free);
  }

  /* Kniffel: alle 252 Würfe und 462 möglichen Reste, daraus der beste Erwartungswert */
  const PAR = [2, 5, 8.5, 12, 15.5, 19, 21, 13, 22, 29, 32, 16, 22]; // was ein Feld im Schnitt einbringt
  let table = null;
  function tables() {
    if (table) return table;
    const sets = k => k ? sets(k - 1).flatMap(a => range(6).filter(d => !a.length || d + 1 >= a[a.length - 1]).map(d => [...a, d + 1])) : [[]];
    const fact = [1, 1, 2, 6, 24, 120], ways = a => range(6).reduce((n, d) => n / fact[a.filter(x => x === d + 1).length], fact[a.length]) / 6 ** a.length;
    const full = sets(5), id = new Map(full.map((a, i) => [a.join(''), i])), keeps = new Map();
    for (let k = 0; k < 6; k++) { const add = sets(5 - k).map(a => [a, ways(a)]); for (const a of sets(k)) keeps.set(a.join(''), add.map(([b, w]) => [id.get([...a, ...b].sort().join('')), w])); }
    return table = { full, id, keeps, subs: full.map(a => [...new Set(range(32).map(m => a.filter((_, i) => m >> i & 1).join('')))]) };
  }
  function kniffel(s, level) { // { field } zum Eintragen oder { hold }
    const sheet = s.sheet[s.turn], free = range(13).filter(f => sheet[f] === null);
    const worth = (dice, f) => { const v = D.knScore(dice, f, D.knJoker(dice, sheet)); return level < 2 ? v : v - PAR[f] + (f < 6 ? (v - 3 * (f + 1)) * .4 : 0); };
    const bestField = dice => free.reduce((a, f) => worth(dice, f) > worth(dice, a) ? f : a);
    if (s.rolls > 2) return { field: bestField(s.dice) };
    if (!level) { // hält einfach die häufigste Zahl und verzichtet oft auf den dritten Wurf
      if (s.rolls === 2 && Math.random() < .5) return { field: bestField(s.dice) };
      if (Math.max(...free.map(f => D.knScore(s.dice, f))) >= 25) return { field: bestField(s.dice) };
      const c = d => s.dice.filter(x => x === d).length, top = s.dice.reduce((a, d) => c(d) > c(a) || (c(d) === c(a) && d > a) ? d : a);
      return c(top) === 5 ? { field: bestField(s.dice) } : { hold: s.dice.map(d => d === top) };
    }
    const t = tables(), expect = V => { const m = new Map(); for (const [k, out] of t.keeps) m.set(k, out.reduce((n, [i, w]) => n + w * V[i], 0)); return m; };
    let E = expect(t.full.map(a => worth(a, bestField(a))));
    if (s.rolls === 1 && level > 1) E = expect(t.subs.map(l => Math.max(...l.map(k => E.get(k)))));
    const keep = t.subs[t.id.get([...s.dice].sort().join(''))].reduce((a, k) => E.get(k) > E.get(a) + 1e-9 ? k : a);
    if (keep.length === 5) return { field: bestField(s.dice) };
    const rest = [...keep]; return { hold: s.dice.map(d => { const i = rest.indexOf(String(d)); if (i >= 0) rest.splice(i, 1); return i >= 0; }) };
  }
  return { search, G, board, sea, memory, KEEP, kniffel };
})();
if (typeof module !== 'undefined') module.exports = Bot;
