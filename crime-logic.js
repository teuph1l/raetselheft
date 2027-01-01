'use strict';
// Tatort: Fälle erzeugen und rein logisch lösen. Personen 0 bis n-2 sind Verdächtige, n-1 ist das Opfer. In jeder Reihe und Spalte steht genau eine Person.
const Crime = (() => {
  const rnd = n => Math.floor(Math.random() * n), range = n => [...Array(n).keys()], pickOne = a => a[rnd(a.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const LEVELS = [{ n: 6, rooms: 4 }, { n: 7, rooms: 5 }, { n: 8, rooms: 6 }];
  // Gegenstände: die ersten zwei kann man betreten, die anderen versperren das Feld
  const THINGS = [['Stuhl', 'auf einem Stuhl'], ['Teppich', 'auf einem Teppich'], ['Pflanze', 'neben einer Pflanze'], ['Tisch', 'neben einem Tisch'], ['Regal', 'neben einem Regal'], ['Lampe', 'neben einer Lampe']], OPEN = 2;
  const PLACES = [
    ['Villa', ['Küche', 'in der Küche'], ['Bibliothek', 'in der Bibliothek'], ['Salon', 'im Salon'], ['Bad', 'im Bad'], ['Keller', 'im Keller'], ['Garten', 'im Garten'], ['Flur', 'im Flur']],
    ['Hotel', ['Lobby', 'in der Lobby'], ['Bar', 'in der Bar'], ['Restaurant', 'im Restaurant'], ['Küche', 'in der Küche'], ['Suite', 'in der Suite'], ['Terrasse', 'auf der Terrasse'], ['Sauna', 'in der Sauna']],
    ['Museum', ['Foyer', 'im Foyer'], ['Archiv', 'im Archiv'], ['Café', 'im Café'], ['Werkstatt', 'in der Werkstatt'], ['Galerie', 'in der Galerie'], ['Innenhof', 'im Innenhof'], ['Laden', 'im Laden']],
    ['Schiff', ['Brücke', 'auf der Brücke'], ['Kombüse', 'in der Kombüse'], ['Speisesaal', 'im Speisesaal'], ['Kabine', 'in der Kabine'], ['Casino', 'im Casino'], ['Sonnendeck', 'auf dem Sonnendeck'], ['Lager', 'im Lager']],
    ['Zirkus', ['Manege', 'in der Manege'], ['Tribüne', 'auf der Tribüne'], ['Garderobe', 'in der Garderobe'], ['Kasse', 'an der Kasse'], ['Wohnwagen', 'im Wohnwagen'], ['Stall', 'im Stall'], ['Imbiss', 'am Imbiss']],
    ['Bahnhof', ['Halle', 'in der Halle'], ['Bahnsteig', 'auf dem Bahnsteig'], ['Kiosk', 'im Kiosk'], ['Wartesaal', 'im Wartesaal'], ['Schalter', 'am Schalter'], ['Speisewagen', 'im Speisewagen'], ['Gepäckraum', 'im Gepäckraum']],
    ['Bauernhof', ['Scheune', 'in der Scheune'], ['Stall', 'im Stall'], ['Stube', 'in der Stube'], ['Küche', 'in der Küche'], ['Hofladen', 'im Hofladen'], ['Obstgarten', 'im Obstgarten'], ['Weide', 'auf der Weide']]
  ];
  const NAMES = [['Anna', 'Arno'], ['Berta', 'Bruno'], ['Clara', 'Carlo'], ['Doris', 'David'], ['Emma', 'Emil'], ['Frida', 'Felix'], ['Greta', 'Gustav']];
  const beside = (n, a, b) => Math.abs(a % n - b % n) + Math.abs(Math.floor(a / n) - Math.floor(b / n)) === 1;

  function rooms(n, want) { // Rechtecke teilen, bis genug da sind, danach einzelne zu Winkeln verschmelzen
    for (;;) {
      const list = [[0, 0, n, n]], extra = want > 4 ? 2 : 1;
      for (let t = 0; t < 200 && list.length < want + extra; t++) {
        const k = rnd(list.length), [x, y, w, h] = list[k], flat = w === h ? rnd(2) : w > h; if ((flat ? w : h) < 4) continue;
        const c = 2 + rnd((flat ? w : h) - 3); list.splice(k, 1, ...(flat ? [[x, y, c, h], [x + c, y, w - c, h]] : [[x, y, w, c], [x, y + c, w, h - c]]));
      }
      if (list.length < want + extra) continue;
      const of = Array(n * n); list.forEach(([x, y, w, h], r) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) of[j * n + i] = r; });
      for (let k = 0; k < extra; k++) {
        const ids = [...new Set(of)], small = ids.sort((a, b) => of.filter(r => r === a).length - of.filter(r => r === b).length)[0];
        const next = pickOne([...new Set(range(n * n).filter(c => of[c] !== small && range(n * n).some(d => of[d] === small && beside(n, c, d))).map(c => of[c]))]); of.forEach((r, c) => { if (r === small) of[c] = next; });
      }
      const ids = [...new Set(of)]; if (ids.some(r => of.filter(q => q === r).length > n * n * .4)) continue;
      return of.map(r => ids.indexOf(r));
    }
  }

  // Hinweise: t = Art, a = Raum, Gegenstand oder Reihe, q = andere Person
  const row = (n, c) => Math.floor(c / n), near = (z, c, k) => z.near[k][c];
  const single = { // hängt nur vom eigenen Feld ab
    room: (z, c, a) => z.room[c] === a, noroom: (z, c, a) => z.room[c] !== a, on: (z, c, a) => z.thing[c] === a, noton: (z, c, a) => z.thing[c] !== a, by: (z, c, a) => near(z, c, a),
    row: (z, c, a) => row(z.n, c) === a, col: (z, c, a) => c % z.n === a
  };
  const pairs = { // c = eigenes Feld, d = Feld der anderen Person
    up: (z, c, d) => row(z.n, c) < row(z.n, d), down: (z, c, d) => row(z.n, c) > row(z.n, d), left: (z, c, d) => c % z.n < d % z.n, right: (z, c, d) => c % z.n > d % z.n,
    up1: (z, c, d) => row(z.n, c) === row(z.n, d) - 1, down1: (z, c, d) => row(z.n, c) === row(z.n, d) + 1, left1: (z, c, d) => c % z.n === d % z.n - 1, right1: (z, c, d) => c % z.n === d % z.n + 1,
    same: (z, c, d) => z.room[c] === z.room[d], apart: (z, c, d) => z.room[c] !== z.room[d]
  };
  const holds = (z, h, pos) => { // stimmt der Hinweis h in der Aufstellung pos?
    if (h.t === 'alone') return pos.every((d, q) => q === h.p || z.room[d] !== z.room[pos[h.p]]);
    return single[h.t] ? single[h.t](z, pos[h.p], h.a) : pairs[h.t](z, pos[h.p], pos[h.q]);
  };

  // Schließt nur aus, was sicher unmöglich ist. Bleibt je Person ein Feld, ist die Lösung eindeutig und ohne Raten zu finden.
  function solve(z, hints, given = []) {
    const { n, room } = z, V = n - 1, all = range(n), free = range(n * n).filter(c => !(z.thing[c] >= OPEN)), order = [], alone = hints.filter(h => h.t === 'alone').map(h => h.p);
    const dom = all.map(p => given[p] >= 0 ? [given[p]] : free.filter(c => hints.every(h => h.p !== p || !single[h.t] || single[h.t](z, c, h.a)))), duo = [];
    for (const h of hints) if (pairs[h.t]) duo.push([h.p, h.q, pairs[h.t]]);
    for (const p of alone) for (const q of all) if (q !== p) duo.push([p, q, pairs.apart]);
    let changed = true; const cut = (p, f) => { const d = dom[p].filter(f); if (d.length < dom[p].length) { dom[p] = d; changed = true; } };
    while (changed) {
      changed = false;
      if (dom.some(d => !d.length)) return { ok: false, dom, order };
      for (const p of all) if (dom[p].length === 1 && !order.includes(p)) order.push(p);
      for (const p of all) for (const q of all) if (p !== q) { // Reihe oder Spalte sicher von q belegt
        const r = new Set(dom[q].map(c => row(n, c))), k = new Set(dom[q].map(c => c % n));
        if (r.size === 1) cut(p, c => !r.has(row(n, c))); if (k.size === 1) cut(p, c => !k.has(c % n));
      }
      for (const line of [c => row(n, c), c => c % n]) for (const i of all) { const who = all.filter(p => dom[p].some(c => line(c) === i)); if (!who.length) return { ok: false, dom, order }; if (who.length === 1) cut(who[0], c => line(c) === i); }
      for (const [p, q, f] of duo) { cut(p, c => dom[q].some(d => f(z, c, d))); cut(q, d => dom[p].some(c => f(z, c, d))); }
      // Opfer: genau eine weitere Person im selben Raum
      const sure = r => all.filter(p => p !== V && dom[p].every(c => room[c] === r));
      cut(V, c => sure(room[c]).length < 2 && all.some(p => p !== V && dom[p].some(d => room[d] === room[c] && row(n, d) !== row(n, c) && d % n !== c % n)));
      const vr = new Set(dom[V].map(c => room[c]));
      if (vr.size === 1) { const r = [...vr][0], s = sure(r), may = all.filter(p => p !== V && dom[p].some(c => room[c] === r)); if (s.length === 1) all.forEach(p => { if (p !== V && p !== s[0]) cut(p, c => room[c] !== r); }); else if (may.length === 1) cut(may[0], c => room[c] === r); }
    }
    return { ok: dom.every(d => d.length === 1), dom, order };
  }

  function truths(z, p) { // alles Wahre über p, grob nach Schärfe
    const { n } = z, c = z.sol[p], V = n - 1, out = [], add = (t, a, q) => out.push(q === undefined ? { p, t, a } : { p, t, q });
    add('room', z.room[c]); range(z.names.length).forEach(r => { if (r !== z.room[c]) add('noroom', r); });
    range(THINGS.length).forEach(k => { if (k < OPEN) add(z.thing[c] === k ? 'on' : 'noton', k); else if (near(z, c, k)) add('by', k); });
    add('row', row(n, c)); add('col', c % n);
    range(n).forEach(q => { if (q !== p) for (const t in pairs) if ((q !== V || !['same', 'apart'].includes(t)) && pairs[t](z, c, z.sol[q])) add(t, 0, q); });
    if (holds(z, { p, t: 'alone' }, z.sol)) add('alone');
    return out;
  }
  // Gewicht je Hinweisart und Stufe
  const W = { room: [9, 5, 2], noroom: [0, .3, .5], on: [9, 6, 5], noton: [0, .5, .7], by: [9, 7, 6], row: [6, 1.5, .4], col: [6, 1.5, .4], up: [.5, .8, 1], down: [.5, .8, 1], left: [.5, .8, 1], right: [.5, .8, 1], up1: [1, 1.5, 1.5], down1: [1, 1.5, 1.5], left1: [1, 1.5, 1.5], right1: [1, 1.5, 1.5], same: [1, 2, 2], apart: [0, .3, .6], alone: [2, 5, 6] };
  function draw(list, level) { const w = list.map(h => W[h.t][level]); let r = Math.random() * w.reduce((a, b) => a + b, 0); return list[w.findIndex(x => (r -= x) < 0)] || list[0]; }

  function scene(level) {
    const { n, rooms: want } = LEVELS[level], V = n - 1;
    for (;;) {
      const room = rooms(n, want), thing = Array(n * n).fill(-1), place = pickOne(PLACES), names = shuffle(place.slice(1)).slice(0, want);
      for (let r = 0; r < want; r++) { const cells = shuffle(range(n * n).filter(c => room[c] === r)); cells.slice(0, Math.round(cells.length * .42)).forEach(c => { thing[c] = rnd(THINGS.length); }); }
      const cols = shuffle(range(n)), at = cols.map((x, y) => y * n + x); if (at.some(c => thing[c] >= OPEN)) continue;
      const duos = range(want).map(r => at.filter(c => room[c] === r)).filter(l => l.length === 2); if (!duos.length) continue;
      const dead = pickOne(pickOne(duos)), sol = [...shuffle(at.filter(c => c !== dead)), dead];
      const nearBy = THINGS.map((_, k) => range(n * n).map(c => range(n * n).some(d => thing[d] === k && room[d] === room[c] && beside(n, c, d))));
      return { level, n, place: place[0], names, who: NAMES.slice(0, V).map(pickOne), room, thing, near: nearBy, sol };
    }
  }
  function create(level) {
    for (;;) {
      const z = scene(level), V = z.n - 1, all = range(V).map(p => truths(z, p));
      for (let t = 0; t < 12; t++) {
        const hints = all.map(l => draw(l, level));
        for (const p of range(V)) { const have = hints[p], rest = all[p].filter(h => h.t !== have.t && ![have.t, h.t].every(x => ['room', 'noroom'].includes(x))); hints.push(draw(rest, level)); }
        if (!solve(z, hints).ok) continue; // erst alle Hinweise auf einmal versuchen, das ist viel schneller
        for (const h of shuffle(hints.slice())) { const less = hints.filter(x => x !== h); if (less.some(x => x.p === h.p) && solve(z, less).ok) hints.splice(hints.indexOf(h), 1); } // Überflüssiges weg, jede Person behält einen Hinweis
        hints.sort((a, b) => a.p - b.p); delete z.near; return { ...z, hints };
      }
    }
  }
  function open(z) { if (!z.near) Object.defineProperty(z, 'near', { value: THINGS.map((_, k) => range(z.n * z.n).map(c => range(z.n * z.n).some(d => z.thing[d] === k && z.room[d] === z.room[c] && beside(z.n, c, d)))) }); return z; } // nicht mitspeichern
  const killer = z => range(z.n - 1).find(p => z.room[z.sol[p]] === z.room[z.sol[z.n - 1]]);

  function text(z, h) {
    const V = z.n - 1, of = h.q === V ? 'das Opfer' : z.who[h.q], to = h.q === V ? 'dem Opfer' : z.who[h.q], from = h.q === V ? 'vom Opfer' : `von ${z.who[h.q]}`, nth = (a, m, first, last) => a === 0 ? first : a === z.n - 1 ? last : `in der ${a + 1}. ${m}`;
    return { room: () => z.names[h.a][1], noroom: () => 'nicht ' + z.names[h.a][1], on: () => THINGS[h.a][1], noton: () => 'nicht ' + THINGS[h.a][1], by: () => THINGS[h.a][1],
      row: () => nth(h.a, 'Reihe von oben', 'in der obersten Reihe', 'in der untersten Reihe'), col: () => nth(h.a, 'Spalte von links', 'in der Spalte ganz links', 'in der Spalte ganz rechts'),
      up: () => `weiter oben als ${of}`, down: () => `weiter unten als ${of}`, left: () => `weiter links als ${of}`, right: () => `weiter rechts als ${of}`,
      up1: () => `genau eine Reihe über ${to}`, down1: () => `genau eine Reihe unter ${to}`, left1: () => `genau eine Spalte links ${from}`, right1: () => `genau eine Spalte rechts ${from}`,
      same: () => `im selben Raum wie ${of}`, apart: () => `nicht im selben Raum wie ${of}`, alone: () => 'allein im Raum' }[h.t]();
  }
  const clue = (z, p) => p === z.n - 1 ? 'war mit dem Täter allein in einem Raum.' : 'war ' + z.hints.filter(h => h.p === p).map(h => text(z, h)).join(' und ') + '.';
  return { LEVELS, THINGS, OPEN, PLACES, NAMES, create, open, solve, holds, killer, clue, text };
})();
if (typeof module !== 'undefined') module.exports = Crime;
