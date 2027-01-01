'use strict';
// Regeln für FreeCell und Spider. Karte = Farbe * 13 + Wert, wie beim Solitär in logic.js.
// Züge sind { f, to }: ['t', Spalte, Stelle], ['c', Zelle], ['f', Farbe], ['s'] = neue Reihe geben.
const Cards = (() => {
  const L = typeof Logic !== 'undefined' ? Logic : require('./logic.js');
  const { range, shuffle, suit, rank, red } = L, last = a => a[a.length - 1];

  const path = n => { const out = []; for (; n.m; n = n.up) out.unshift(n.m); return out; };

  /* FreeCell */
  const FREE = [{ cells: 4, easy: true }, { cells: 4 }, { cells: 3 }];
  const free = {
    deal(cells) { const d = shuffle(range(52)), tab = range(8).map(() => []); d.forEach((c, i) => tab[i % 8].push(c)); return { cells: Array(cells).fill(-1), found: [0, 0, 0, 0], tab }; },
    copy: s => ({ cells: s.cells.slice(), found: s.found.slice(), tab: s.tab.map(t => t.slice()) }),
    key: s => s.found.join() + '|' + [...s.cells].sort((a, b) => a - b).join() + '|' + s.tab.map(t => t.join()).sort().join('/'),
    cards: (s, f) => f[0] === 'c' ? (s.cells[f[1]] < 0 ? [] : [s.cells[f[1]]]) : s.tab[f[1]].slice(f[2]),
    run: c => c.every((x, i) => !i || (red(x) !== red(c[i - 1]) && rank(x) === rank(c[i - 1]) - 1)),
    can(s, f, to) {
      const c = free.cards(s, f); if (!c.length || !free.run(c)) return false;
      if (to[0] === 'f') return c.length === 1 && suit(c[0]) === to[1] && rank(c[0]) === s.found[to[1]];
      if (to[0] === 'c') return c.length === 1 && f[0] === 't' && s.cells[to[1]] < 0;
      if (f[0] === 't' && f[1] === to[1]) return false;
      const t = s.tab[to[1]], top = last(t); // mehrere Karten wandern einzeln über freie Zellen und leere Spalten
      if (c.length > (s.cells.filter(x => x < 0).length + 1) * 2 ** s.tab.filter((q, i) => !q.length && i !== to[1]).length) return false;
      return top === undefined || (red(top) !== red(c[0]) && rank(top) === rank(c[0]) + 1);
    },
    move(s, f, to) {
      const c = free.cards(s, f);
      if (f[0] === 'c') s.cells[f[1]] = -1; else s.tab[f[1]].length = f[2];
      if (to[0] === 'f') s.found[to[1]]++; else if (to[0] === 'c') s.cells[to[1]] = c[0]; else s.tab[to[1]].push(...c);
    },
    safe: (s, c) => rank(c) === s.found[suit(c)] && (rank(c) < 2 || range(4).every(z => red(z * 13) === red(c) || s.found[z] >= rank(c))), // wird sicher nicht mehr gebraucht
    moves(s) {
      const src = [...s.tab.flatMap((t, i) => t.length ? [['t', i, t.length - 1]] : []), ...s.cells.flatMap((c, i) => c < 0 ? [] : [['c', i]])], out = [];
      for (const f of src) { const c = free.cards(s, f)[0]; if (rank(c) === s.found[suit(c)]) { const m = { f, to: ['f', suit(c)] }; if (free.safe(s, c)) return [m]; out.push(m); } }
      const hole = s.tab.findIndex(t => !t.length), cell = s.cells.indexOf(-1);
      s.tab.forEach((t, i) => {
        let k = t.length - 1; if (k < 0) return;
        while (k > 0 && free.run(t.slice(k - 1, k + 1))) k--;
        for (let q = k; q < t.length; q++) {
          for (let j = 0; j < 8; j++) if (s.tab[j].length && free.can(s, ['t', i, q], ['t', j])) out.push({ f: ['t', i, q], to: ['t', j] });
          if (hole >= 0 && q && q === k && free.can(s, ['t', i, q], ['t', hole])) out.push({ f: ['t', i, q], to: ['t', hole] });
        }
        if (cell >= 0) out.push({ f: ['t', i, t.length - 1], to: ['c', cell] });
        if (hole >= 0 && t.length > 1 && k < t.length - 1) out.push({ f: ['t', i, t.length - 1], to: ['t', hole] });
      });
      s.cells.forEach((c, i) => { if (c >= 0) { for (let j = 0; j < 8; j++) if (s.tab[j].length && free.can(s, ['c', i], ['t', j])) out.push({ f: ['c', i], to: ['t', j] }); if (hole >= 0) out.push({ f: ['c', i], to: ['t', hole] }); } });
      return out;
    },
    cost(s) {
      let v = 4 * (52 - s.found.reduce((a, b) => a + b)) + 3 * s.cells.filter(c => c >= 0).length - 3 * s.tab.filter(t => !t.length).length;
      for (const t of s.tab) { let min = 99; t.forEach((c, i) => { if (i && !free.run([t[i - 1], c])) v += 1; if (rank(c) > min) v += 2; min = Math.min(min, rank(c)); if (rank(c) === s.found[suit(c)]) v += 2 * (t.length - 1 - i); }); }
      return v;
    },
    solve(start, max) { // Bestensuche: immer die Stellung mit der kleinsten Bewertung weiterverfolgen
      const seen = new Set([free.key(start)]), heap = [[{ s: start, m: null, up: null }]]; let low = 0;
      for (let n = 0; n < max; n++) {
        while (low < heap.length && !(heap[low] && heap[low].length)) low++;
        if (low >= heap.length) return null;
        const up = heap[low].pop();
        for (const m of free.moves(up.s)) {
          const s = free.copy(up.s); free.move(s, m.f, m.to);
          const k = free.key(s); if (seen.has(k)) continue; seen.add(k);
          const o = { s, m, up }; if (free.done(s)) return path(o);
          const v = Math.max(0, free.cost(s)); (heap[v] = heap[v] || []).push(o); if (v < low) low = v;
        }
      }
      return null;
    },
    done: s => s.tab.every(t => t.every((c, i) => !i || rank(c) <= rank(t[i - 1]))), // nichts liegt mehr im Weg, der Rest geht von selbst auf
    finish(s) { for (;;) { const src = [...s.tab.flatMap((t, i) => t.length ? [['t', i, t.length - 1]] : []), ...s.cells.map((_, i) => ['c', i])], f = src.find(q => { const c = free.cards(s, q)[0]; return c !== undefined && rank(c) === s.found[suit(c)]; }); if (!f) return; free.move(s, f, ['f', suit(free.cards(s, f)[0])]); } },
    create(level) { // nur Partien, für die eine Lösung gefunden wurde
      const o = FREE[level], deep = s => s.tab.reduce((n, t) => n + t.reduce((a, c, i) => a + (rank(c) < 3 ? (t.length - 1 - i) * (3 - rank(c)) : 0), 0), 0);
      for (;;) {
        const s = o.easy ? range(40).map(() => free.deal(o.cells)).sort((a, b) => deep(a) - deep(b))[0] : free.deal(o.cells);
        if (free.solve(s, 4000)) return s;
      }
    }
  };

  /* Spider: Spalte = { d: verdeckt, u: offen } */
  const SPI = [1, 2, 4], WIDTH = [10, 15, 30], TEN = range(10);
  const spider = {
    deal(suits) { const d = shuffle(range(104).map(i => [0, 1, 3, 2][Math.floor(i / 13) % suits] * 13 + i % 13)), tab = TEN.map(i => { const t = d.splice(0, i < 4 ? 6 : 5); return { d: t.slice(0, -1), u: t.slice(-1) }; }); return { tab, stock: d, out: [] }; },
    copy: s => ({ tab: s.tab.map(t => ({ d: t.d.slice(), u: t.u.slice() })), stock: s.stock.slice(), out: s.out.slice() }),
    cards: (s, f) => s.tab[f[1]].u.slice(f[2]),
    run: c => c.every((x, i) => !i || x === c[i - 1] - 1 && rank(c[i - 1]) > 0),
    can(s, f, to) {
      if (f[0] === 's') return s.stock.length > 0; // auch bei leeren Spalten, sonst gäbe es Sackgassen
      const c = spider.cards(s, f), top = last(s.tab[to[1]].u);
      return c.length > 0 && f[1] !== to[1] && spider.run(c) && (top === undefined || rank(top) === rank(c[0]) + 1);
    },
    move(s, f, to) {
      if (f[0] === 's') { s.tab.forEach(t => t.u.push(s.stock.pop())); TEN.forEach(i => spider.tidy(s, i)); return; }
      s.tab[to[1]].u.push(...s.tab[f[1]].u.splice(f[2])); spider.tidy(s, f[1]); spider.tidy(s, to[1]);
    },
    tidy(s, i) { // volle Reihe wegräumen, neue Karte aufdecken
      const t = s.tab[i], r = t.u.slice(-13);
      if (r.length === 13 && rank(r[0]) === 12 && spider.run(r)) { t.u.length -= 13; s.out.push(suit(r[0])); }
      if (!t.u.length && t.d.length) t.u.push(t.d.pop());
    },
    start(u) { let k = u.length - 1; while (k > 0 && spider.run(u.slice(k - 1, k + 1))) k--; return k; },
    moves(s) { // beste zuerst
      const out = [], hole = s.tab.findIndex(t => !t.u.length);
      s.tab.forEach((t, i) => {
        if (!t.u.length) return; const k = spider.start(t.u);
        for (let j = 0; j < 10; j++) if (j !== i && s.tab[j].u.length) { const q = k + rank(t.u[k]) + 1 - rank(last(s.tab[j].u)); if (q < k || q >= t.u.length) continue; const same = last(s.tab[j].u) === t.u[q] + 1; if (q > k && !same) continue; out.push({ p: (same ? 4 : 1) + (q === k && !k ? (t.d.length ? 3 : 2) : 0) + (q > k ? -2.5 : 0), f: ['t', i, q], to: ['t', j] }); }
        if (hole >= 0 && (k || t.d.length)) out.push({ p: k ? .5 : 2, f: ['t', i, k], to: ['t', hole] });
      });
      if (spider.can(s, ['s'])) out.push({ p: 0, f: ['s'], to: null });
      return out.sort((a, b) => b.p - a.p);
    },
    column(t) { // Bewertung einer Spalte: verdeckte Karten und Brüche in der Folge kosten
      let v = 15 * t.d.length - (t.u.length ? 0 : 20);
      for (let i = 1; i < t.u.length; i++) { const o = t.u[i - 1], c = t.u[i]; v += o === c + 1 && rank(o) ? -4 : rank(o) === rank(c) + 1 ? 3 : 8; }
      return v;
    },
    solve(start, width) { // Strahlsuche: je Schritt nur die besten Stellungen weiterverfolgen. Unveränderte Spalten werden geteilt
      const mark = t => { t.v = spider.column(t); t.k = t.d.length + ':' + t.u.join(); return t; }, key = s => s.stock.length + '|' + s.tab.map(t => t.k).join('/');
      const first = spider.copy(start); first.tab.forEach(mark);
      let layer = [{ s: first, m: null, up: null }]; const seen = new Set([key(first)]);
      for (let d = 0; d < 400 && layer.length; d++) {
        const next = [];
        for (const up of layer) for (const m of spider.moves(up.s)) {
          const all = m.f[0] === 's', s = { stock: up.s.stock.slice(), out: up.s.out.slice(), tab: up.s.tab.map((t, i) => all || i === m.f[1] || i === m.to[1] ? { d: t.d.slice(), u: t.u.slice() } : t) };
          spider.move(s, m.f, m.to); if (spider.done(s)) return path({ s, m, up });
          let v = 3 * s.stock.length - 60 * s.out.length; for (const t of s.tab) v += (t.k === undefined ? mark(t) : t).v;
          next.push({ s, m, up, v });
        }
        layer = [];
        for (const n of next.sort((a, b) => a.v - b.v)) { const k = key(n.s); if (seen.has(k)) continue; seen.add(k); layer.push(n); if (layer.length === width) break; }
      }
      return null;
    },
    done: s => s.out.length === 8,
    create(level) {
      for (;;) { const s = spider.deal(SPI[level]); if (spider.solve(s, WIDTH[level])) return s; }
    }
  };
  return { FREE, SPI, WIDTH, free, spider };
})();
if (typeof module !== 'undefined') module.exports = Cards;
