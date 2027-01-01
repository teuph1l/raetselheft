'use strict';
// Regeln der Spiele zu zweit, ohne Oberfläche. Spieler sind immer 0 und 1.
const Duel = (() => {
  const L = typeof Logic !== 'undefined' ? Logic : require('./logic.js');
  const { range } = L, rnd = n => Math.floor(Math.random() * n);

  /* Vier gewinnt: 7 Spalten, 6 Zeilen, -1 leer */
  const fourDrop = (b, x) => { for (let y = 5; y >= 0; y--) if (b[y * 7 + x] < 0) return y * 7 + x; return -1; };
  function fourLine(b) {
    for (let i = 0; i < 42; i++) if (b[i] >= 0) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      const x = i % 7 + dx * 3, y = Math.floor(i / 7) + dy * 3;
      if (x < 0 || x > 6 || y > 5) continue;
      const l = range(4).map(k => i + (dy * 7 + dx) * k);
      if (l.every(k => b[k] === b[i])) return l;
    }
    return null;
  }

  /* Käsekästchen: erst (n+1)*n waagerechte Kanten, dann n*(n+1) senkrechte */
  const boxEdges = (n, b) => { const x = b % n, y = Math.floor(b / n), v = (n + 1) * n; return [y * n + x, (y + 1) * n + x, v + y * (n + 1) + x, v + y * (n + 1) + x + 1]; };
  function boxPlay(s, e) { // liefert, ob mindestens ein Kästchen geschlossen wurde
    s.edges[e] = s.turn; let got = false;
    for (let b = 0; b < s.n * s.n; b++) if (s.box[b] < 0 && boxEdges(s.n, b).every(k => s.edges[k] >= 0)) { s.box[b] = s.turn; got = true; }
    if (!got) s.turn = 1 - s.turn;
    return got;
  }

  /* Reversi */
  const DIR8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const revStart = () => { const b = Array(64).fill(-1); b[27] = b[36] = 1; b[28] = b[35] = 0; return b; };
  function revFlips(b, i, p) {
    if (b[i] >= 0) return [];
    const out = [], X = i % 8, Y = Math.floor(i / 8);
    for (const [dx, dy] of DIR8) {
      let x = X + dx, y = Y + dy, n = 0;
      while (x >= 0 && x < 8 && y >= 0 && y < 8 && b[y * 8 + x] === 1 - p) { x += dx; y += dy; n++; }
      if (n && x >= 0 && x < 8 && y >= 0 && y < 8 && b[y * 8 + x] === p) while (n--) { x -= dx; y -= dy; out.push(y * 8 + x); }
    }
    return out;
  }
  const revMoves = (b, p) => range(64).filter(i => revFlips(b, i, p).length);

  /* Mühle: Punkte 0-23, je acht pro Ring von außen nach innen, im Uhrzeigersinn ab links oben */
  const MILLS = range(3).flatMap(r => [0, 2, 4, 6].map(k => [r * 8 + k, r * 8 + k + 1, r * 8 + (k + 2) % 8])).concat([1, 3, 5, 7].map(k => [k, k + 8, k + 16]));
  const NEXT = range(24).map(i => { const r = Math.floor(i / 8) * 8, k = i % 8, out = [r + (k + 1) % 8, r + (k + 7) % 8]; if (k % 2) { if (i >= 8) out.push(i - 8); if (i < 16) out.push(i + 8); } return out; });
  const milStart = () => ({ b: Array(24).fill(-1), hand: [9, 9], turn: 0, take: false, quiet: 0 });
  const MILLS_AT = range(24).map(i => MILLS.filter(m => m.includes(i)));
  const inMill = (b, i) => MILLS_AT[i].some(m => m.every(k => b[k] === b[i]));
  const milCount = (s, p) => s.b.filter(v => v === p).length;
  function milMoves(s) { // [von, nach]; von = -1 beim Setzen
    const free = range(24).filter(i => s.b[i] < 0), p = s.turn;
    if (s.hand[p]) return free.map(i => [-1, i]);
    const own = range(24).filter(i => s.b[i] === p);
    return own.length === 3 ? own.flatMap(a => free.map(i => [a, i])) : own.flatMap(a => NEXT[a].filter(i => s.b[i] < 0).map(i => [a, i]));
  }
  function milTakes(s) { const o = range(24).filter(i => s.b[i] === 1 - s.turn), open = o.filter(i => !inMill(s.b, i)); return open.length ? open : o; }
  function milPlay(s, from, to) {
    if (from < 0) s.hand[s.turn]--; else s.b[from] = -1;
    s.b[to] = s.turn; s.quiet = from < 0 ? 0 : s.quiet + 1;
    if (inMill(s.b, to)) s.take = true; else s.turn = 1 - s.turn;
  }
  function milTake(s, i) { s.b[i] = -1; s.take = false; s.quiet = 0; s.turn = 1 - s.turn; }
  function milEnd(s) { // null = läuft, -1 = Remis, sonst Sieger
    if (s.take) return null;
    if (milCount(s, s.turn) + s.hand[s.turn] < 3 || !milMoves(s).length) return 1 - s.turn;
    return s.quiet >= 100 ? -1 : null;
  }

  /* Dame: 1/2 = Stein/Dame von Spieler 0 (zieht nach oben), -1/-2 von Spieler 1 */
  const dameStart = () => ({ b: range(64).map(i => (i + Math.floor(i / 8)) % 2 === 0 ? 0 : i < 24 ? -1 : i >= 40 ? 1 : 0), turn: 0, chain: null, quiet: 0 });
  const side = v => v > 0 ? 0 : v < 0 ? 1 : -1;
  function dameHits(b, i, taken = []) { // [{ to, hit }]
    const v = b[i], p = side(v), out = [];
    for (const [dx, dy] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
      if (Math.abs(v) === 1 && dy !== (p ? 1 : -1)) continue;
      let x = i % 8 + dx, y = Math.floor(i / 8) + dy, hit = -1;
      for (; x >= 0 && x < 8 && y >= 0 && y < 8; x += dx, y += dy) {
        const k = y * 8 + x;
        if (hit < 0) {
          if (!b[k]) { if (Math.abs(v) === 1) break; continue; }
          if (side(b[k]) === p || taken.includes(k)) break;
          hit = k;
        } else { if (b[k]) break; out.push({ from: i, to: k, hit }); if (Math.abs(v) === 1) break; }
      }
    }
    return out;
  }
  function dameSlides(b, i) {
    const v = b[i], p = side(v), out = [];
    for (const [dx, dy] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
      if (Math.abs(v) === 1 && dy !== (p ? 1 : -1)) continue;
      for (let x = i % 8 + dx, y = Math.floor(i / 8) + dy; x >= 0 && x < 8 && y >= 0 && y < 8 && !b[y * 8 + x]; x += dx, y += dy) { out.push({ from: i, to: y * 8 + x, hit: -1 }); if (Math.abs(v) === 1) break; }
    }
    return out;
  }
  function dameMoves(s) {
    if (s.chain) return dameHits(s.b, s.chain.at, s.chain.taken);
    const own = range(64).filter(i => side(s.b[i]) === s.turn), hits = own.flatMap(i => dameHits(s.b, i));
    return hits.length ? hits : own.flatMap(i => dameSlides(s.b, i));
  }
  function damePlay(s, m) {
    const v = s.b[m.from], crown = Math.abs(v) === 1 && Math.floor(m.to / 8) === (s.turn ? 7 : 0);
    s.quiet = m.hit >= 0 || Math.abs(v) === 1 ? 0 : s.quiet + 1;
    s.b[m.from] = 0; s.b[m.to] = crown ? v * 2 : v;
    if (m.hit >= 0) {
      const taken = [...(s.chain ? s.chain.taken : []), m.hit];
      if (!crown && dameHits(s.b, m.to, taken).length) { s.chain = { at: m.to, taken }; return; }
      taken.forEach(k => { s.b[k] = 0; }); // geschlagene Steine erst am Zugende entfernen
    }
    s.chain = null; s.turn = 1 - s.turn;
  }
  const dameEnd = s => s.chain ? null : !dameMoves(s).length ? 1 - s.turn : s.quiet >= 50 ? -1 : null;

  /* Schiffe versenken: Schiff = { c: erstes Feld, len, down } */
  const SEA = [{ n: 8, fleet: [4, 3, 3, 2, 2] }, { n: 10, fleet: [5, 4, 3, 3, 2, 2] }];
  const shipCells = (o, n) => range(o.len).map(i => o.c + i * (o.down ? n : 1));
  const around = (cells, n) => [...new Set(cells.flatMap(c => [-1, 0, 1].flatMap(dy => [-1, 0, 1].flatMap(dx => { const x = c % n + dx, y = Math.floor(c / n) + dy; return x < 0 || y < 0 || x >= n || y >= n ? [] : [y * n + x]; }))))];
  const shipFits = (o, n) => o.c >= 0 && (o.down ? Math.floor(o.c / n) : o.c % n) + o.len <= n && o.c < n * n;
  function shipsOk(list, n) { return list.every((o, i) => { if (!shipFits(o, n)) return false; const near = around(shipCells(o, n), n); return list.every((q, j) => i === j || !shipCells(q, n).some(c => near.includes(c))); }); }
  function shipsRandom(level) {
    const { n, fleet } = SEA[level];
    for (;;) {
      const out = [];
      for (const len of fleet) for (let t = 0; t < 200; t++) { const o = { c: rnd(n * n), len, down: Math.random() < 0.5 }; if (shipFits(o, n) && shipsOk([...out, o], n)) { out.push(o); break; } }
      if (out.length === fleet.length) return out;
    }
  }
  function shoot(ships, shots, n, c) { // verändert shots; 'miss' | 'hit' | 'sunk'
    shots.push(c);
    const o = ships.find(q => shipCells(q, n).includes(c));
    if (!o) return 'miss';
    if (!shipCells(o, n).every(k => shots.includes(k))) return 'hit';
    around(shipCells(o, n), n).forEach(k => { if (!shots.includes(k)) shots.push(k); }); // rundherum ist sicher Wasser
    return 'sunk';
  }
  const sunk = (o, shots, n) => shipCells(o, n).every(c => shots.includes(c));

  /* Kniffel */
  const KN = ['Einser', 'Zweier', 'Dreier', 'Vierer', 'Fünfer', 'Sechser', 'Dreierpasch', 'Viererpasch', 'Full House', 'Kleine Straße', 'Große Straße', 'Kniffel', 'Chance'];
  function knScore(dice, f, joker) { // joker: weiterer Kniffel zählt in jedem freien Feld den Höchstwert
    if (joker) return f < 6 ? (f + 1) * 5 : [30, 30, 25, 30, 40, 50, 30][f - 6];
    const sum = dice.reduce((a, b) => a + b, 0), cnt = range(6).map(k => dice.filter(d => d === k + 1).length), max = Math.max(...cnt);
    const run = k => [0, 1, 2, 3].slice(0, 7 - k).some(a => range(k).every(i => cnt[a + i]));
    if (f < 6) return cnt[f] * (f + 1);
    return [max >= 3 ? sum : 0, max >= 4 ? sum : 0, cnt.includes(3) && cnt.includes(2) ? 25 : 0, run(4) ? 30 : 0, run(5) ? 40 : 0, max === 5 ? 50 : 0, sum][f - 6];
  }
  const knJoker = (dice, sheet) => sheet[11] === 50 && dice.every(d => d === dice[0]);
  function knTotal(sheet, extra) { const up = sheet.slice(0, 6).reduce((a, v) => a + (v || 0), 0), low = sheet.slice(6).reduce((a, v) => a + (v || 0), 0); return { up, bonus: up >= 63 ? 35 : 0, all: up + (up >= 63 ? 35 : 0) + low + extra * 50 }; }

  return { fourDrop, fourLine, boxEdges, boxPlay, revStart, revFlips, revMoves, MILLS, NEXT, milStart, inMill, milCount, milMoves, milTakes, milPlay, milTake, milEnd,
    dameStart, side, dameHits, dameMoves, damePlay, dameEnd, SEA, shipCells, around, shipFits, shipsOk, shipsRandom, shoot, sunk, KN, knScore, knJoker, knTotal };
})();
if (typeof module !== 'undefined') module.exports = Duel;
