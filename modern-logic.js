'use strict';
// Kronen, Linie und Alibi: Rätsel erzeugen und prüfen, ohne Oberfläche.
const Modern = (() => {
  const rnd = n => Math.floor(Math.random() * n), range = n => [...Array(n).keys()], pick = a => a[rnd(a.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const next4 = (n, c) => [c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1, c - n, c + n].filter(d => d >= 0 && d < n * n);

  /* ---------- Kronen: je Reihe, Spalte und Farbe genau eine, keine zwei berühren sich ---------- */
  const CROWN = [{ n: 6, deep: 1 }, { n: 7, deep: 2 }, { n: 8, deep: 3 }];
  const hits = {}; // Felder, die eine Krone auf c sperrt (ohne Farbe)
  const strikes = (n, c) => (hits[n] = hits[n] || range(n * n).map(a => range(n * n).filter(b => a !== b && (a % n === b % n || Math.floor(a / n) === Math.floor(b / n) || (Math.abs(a % n - b % n) < 2 && Math.abs(Math.floor(a / n) - Math.floor(b / n)) < 2)))))[c];
  function crownSolve(n, reg, deep, given = []) { // rein logisch; order = Reihenfolge der gefundenen Kronen, left = offene Felder
    const can = Array(n * n).fill(true), done = new Set(), order = [], N = range(n);
    const units = [...N.map(r => N.map(x => r * n + x)), ...N.map(x => N.map(r => r * n + x)), ...N.map(k => range(n * n).filter(c => reg[c] === k))], idx = c => [Math.floor(c / n), n + c % n, 2 * n + reg[c]];
    const put = c => { idx(c).forEach(u => done.add(u)); order.push(c); strikes(n, c).forEach(d => { can[d] = false; }); units[2 * n + reg[c]].forEach(d => { can[d] = d === c; }); };
    for (const c of given) put(c);
    for (;;) {
      const open = range(3 * n).filter(u => !done.has(u)), list = {}; let moved = false;
      for (const u of open) { list[u] = units[u].filter(c => can[c]); if (!list[u].length) return { ok: false, order, left: 999 }; }
      if (!open.length) return { ok: true, order, left: 0 };
      const one = open.find(u => list[u].length === 1); if (one !== undefined) { put(list[one][0]); continue; }
      for (const u of open) { // was jedes offene Feld einer Einheit treffen würde, scheidet aus
        const [a, ...rest] = list[u]; if (rest.length > 6) continue;
        for (const d of new Set([...strikes(n, a), ...units[2 * n + reg[a]]])) if (can[d] && !list[u].includes(d) && rest.every(b => strikes(n, b).includes(d) || reg[b] === reg[d])) { can[d] = false; moved = true; }
      }
      if (moved) continue;
      for (let k = 2; k <= deep && !moved; k++) for (const [from, to] of [[2, 0], [2, 1], [0, 2], [1, 2]]) { // k Farben in nur k Reihen und umgekehrt
        const us = open.filter(u => Math.floor(u / n) === from), go = (i, chosen, seen) => {
          if (seen.size > k) return; if (chosen.length === k) { for (const t of seen) for (const c of list[t]) if (!chosen.includes(idx(c)[from]) && can[c]) { can[c] = false; moved = true; } return; }
          for (let j = i; j < us.length; j++) go(j + 1, [...chosen, us[j]], new Set([...seen, ...list[us[j]].map(c => idx(c)[to])]));
        }; go(0, [], new Set()); if (moved) break;
      }
      if (!moved) return { ok: false, order, left: can.filter(Boolean).length };
    }
  }
  function joined(n, reg, k) { const all = range(n * n).filter(c => reg[c] === k), seen = new Set([all[0]]); for (const c of seen) for (const d of next4(n, c)) if (reg[d] === k) seen.add(d); return seen.size === all.length; }
  function crownCreate(level) {
    const { n, deep } = CROWN[level];
    for (let round = 0; ; round++) {
      let p; do p = shuffle(range(n)); while (p.some((x, i) => i && Math.abs(x - p[i - 1]) < 2));
      const sol = p.map((x, r) => r * n + x), reg = Array(n * n).fill(-1); sol.forEach((c, k) => { reg[c] = k; });
      while (reg.includes(-1)) { const c = pick(range(n * n).filter(d => reg[d] < 0 && next4(n, d).some(e => reg[e] >= 0))); reg[c] = pick(next4(n, c).filter(e => reg[e] >= 0).map(e => reg[e])); }
      let best = crownSolve(n, reg, deep).left;
      for (let t = 0; t < 500 && best; t++) { // Grenzen verschieben, bis es ohne Raten aufgeht
        const c = rnd(n * n), old = reg[c]; if (sol.includes(c)) continue; const to = next4(n, c).map(d => reg[d]).filter(k => k !== old); if (!to.length) continue;
        reg[c] = pick(to); const now = joined(n, reg, old) ? crownSolve(n, reg, deep).left : 1e4; if (now <= best) best = now; else reg[c] = old;
      }
      if (!best && (deep < 3 || round > 12 || !crownSolve(n, reg, 1).ok)) return { n, reg, sol }; // Schwer soll mehr als die einfachen Schlüsse brauchen
    }
  }

  /* ---------- Linie: ein Weg durch alle Felder, die Zahlen der Reihe nach ---------- */
  const LINE = [{ n: 5, dots: 6, walls: 3 }, { n: 6, dots: 7, walls: 7 }, { n: 7, dots: 8, walls: 12 }];
  const wallKey = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
  function snake(n) { // Zufallsweg durch alle Felder: Schlangenlinie, dann immer wieder ein Ende umhängen
    let p = range(n * n).map(i => { const y = Math.floor(i / n), x = i % n; return y * n + (y % 2 ? n - 1 - x : x); });
    for (let t = 0; t < n * n * 12; t++) { if (rnd(2)) p.reverse(); const end = p[p.length - 1], d = pick(next4(n, end).filter(c => c !== p[p.length - 2])), i = p.indexOf(d); p = [...p.slice(0, i + 1), ...p.slice(i + 1).reverse()]; }
    return p;
  }
  function lineSolve(n, dots, walls, cap = 60000, want = 2) { // sucht bis zu want Lösungen; null = zu aufwendig
    const W = new Set(walls), near = range(n * n).map(c => next4(n, c).filter(d => !W.has(wallKey(c, d)))), num = Array(n * n).fill(0), used = new Uint8Array(n * n), found = [], path = [dots[0]], end = dots[dots.length - 1]; dots.forEach((c, i) => { num[c] = i + 1; }); let steps = 0;
    const fits = head => { // Rest zusammenhängend, höchstens eine Sackgasse
      const free = n * n - path.length; if (!free) return true; const seen = new Uint8Array(n * n), q = near[head].filter(d => !used[d]); if (!q.length) return false; const st = [q[0]]; seen[q[0]] = 1; let k = 0;
      while (st.length) { const c = st.pop(); k++; let deg = 0; for (const d of near[c]) { if (d === head) deg++; if (!used[d]) { deg++; if (!seen[d]) { seen[d] = 1; st.push(d); } } } if (deg < (c === end ? 1 : 2)) return false; }
      return k === free;
    };
    const go = (head, nextNum) => {
      if (++steps > cap || found.length >= want) return; if (path.length === n * n) { found.push(path.slice()); return; }
      if (!fits(head)) return;
      for (const d of near[head]) { if (used[d] || (num[d] && num[d] !== nextNum) || (d === end && path.length < n * n - 1)) continue; used[d] = 1; path.push(d); go(d, nextNum + (num[d] ? 1 : 0)); path.pop(); used[d] = 0; }
    };
    used[dots[0]] = 1; go(dots[0], 2); return steps > cap ? null : found;
  }
  function lineCreate(level) {
    const { n, dots: k, walls: most } = LINE[level];
    for (;;) {
      const sol = snake(n), at = new Set([0, n * n - 1]), step = (n * n - 1) / (k - 1), walls = [], where = c => sol.indexOf(c); for (let i = 1; i < k - 1; i++) at.add(Math.round(i * step) + rnd(3) - 1);
      const dots = () => [...at].sort((a, b) => a - b).map(i => sol[i]);
      for (let t = 0; t < 30; t++) {
        const all = lineSolve(n, dots(), walls); if (!all) break; const other = all.find(p => p.some((c, i) => c !== sol[i])); if (!other) return { n, sol, dots: dots(), walls };
        const bad = range(n * n - 1).filter(i => Math.abs(where(other[i]) - where(other[i + 1])) !== 1); // Schritte, die es in der Lösung nicht gibt
        if (walls.length < most) { const i = pick(bad); walls.push(wallKey(other[i], other[i + 1])); } else if (at.size < k + 4) at.add(pick(range(n * n).filter(i => other[i] !== sol[i] && !at.has(i)))); else break;
      }
    }
  }

  /* ---------- Alibi: aus wahren Aussagen schließen, wer schuldig ist ---------- */
  const ALIBI = [{ cols: 3, rows: 4, pair: false }, { cols: 4, rows: 4, pair: true }, { cols: 4, rows: 5, pair: true }];
  const PEOPLE = [['Anna', 'Arno'], ['Berta', 'Bruno'], ['Clara', 'Carlo'], ['Doris', 'David'], ['Emma', 'Emil'], ['Frida', 'Felix'], ['Greta', 'Gustav'], ['Hanna', 'Henrik'], ['Ida', 'Igor'], ['Jana', 'Jonas'], ['Karla', 'Kemal'], ['Lena', 'Luis'], ['Mara', 'Moritz'], ['Nina', 'Nils'], ['Olga', 'Otto'], ['Pia', 'Paul'], ['Rosa', 'Ralf'], ['Sofia', 'Samir'], ['Tina', 'Timo'], ['Ute', 'Uwe']];
  const JOBS = [['Koch', 'Köchin', 'Köche'], ['Arzt', 'Ärztin', 'Ärzte'], ['Lehrer', 'Lehrerin', 'Lehrer'], ['Gärtner', 'Gärtnerin', 'Gärtner'], ['Maler', 'Malerin', 'Maler'], ['Pilot', 'Pilotin', 'Piloten'], ['Bäcker', 'Bäckerin', 'Bäcker'], ['Musiker', 'Musikerin', 'Musiker']];
  const bits = m => { let k = 0; for (; m; m &= m - 1) k++; return k; };
  function group(z, s) { // Personengruppe als Bitmaske
    const { cols, rows } = z, all = range(cols * rows), [t, a, b] = s, x = a % cols, y = Math.floor(a / cols), of = f => all.reduce((m, c) => f(c % cols, Math.floor(c / cols), c) ? m | 1 << c : m, 0);
    return { row: () => of((i, j) => j === a), col: () => of(i => i === a), nb: () => of((i, j, c) => c !== a && Math.abs(i - x) < 2 && Math.abs(j - y) < 2), both: () => group(z, ['nb', a]) & group(z, ['nb', b]), corner: () => of((i, j) => i % (cols - 1) === 0 && j % (rows - 1) === 0),
      edge: () => of((i, j) => i % (cols - 1) === 0 || j % (rows - 1) === 0), left: () => of((i, j) => j === y && i < x), right: () => of((i, j) => j === y && i > x), up: () => of((i, j) => i === x && j < y), down: () => of((i, j) => i === x && j > y), job: () => of((i, j, c) => z.jobs[c] === a) }[t]();
  }
  // Aussage h: n = genau k, odd = ungerade/gerade, more/same = Vergleich zweier Gruppen, one = Person p gehört dazu; g = 1 zählt Schuldige, 0 Unschuldige
  const compile = (z, h) => { const s = group(z, h.s), b = h.b ? group(z, h.b) : 0; return { h, s, b, vars: s | b | (h.t === 'one' ? 1 << h.p : 0), size: bits(s) }; };
  function holds(c, W) {
    const { h, s, b } = c, guilty = bits(W & s), k = h.g ? guilty : c.size - guilty;
    return h.t === 'n' ? k === h.k : h.t === 'odd' ? k % 2 === h.k : h.t === 'more' ? guilty > bits(W & b) : h.t === 'same' ? guilty === bits(W & b) : k === h.k && (W >> h.p & 1) === h.g;
  }
  function forced(list, known, W) { // Maske der Personen, die aus diesen Aussagen sicher folgen
    let u = 0; for (const c of list) u |= c.vars; u &= ~known; if (!u) return 0; let and = -1, or = 0, sub = u; const base = W & known;
    for (;;) { const w = base | sub; if (list.every(c => holds(c, w))) { and &= sub; or |= sub; if (!(and & u) && (or & u) === u) return 0; } if (!sub) break; sub = sub - 1 & u; }
    return (and & u) | (u & ~or);
  }
  function deduce(cs, known, W, pairs) { // nächste Schlüsse mit den dafür nötigen Aussagen: [Maske, Aussagen]
    const out = [], live = cs.filter(c => c.vars & ~known); for (const c of live) { const f = forced([c], known, W); if (f) out.push([f, [c]]); }
    if (!out.length && pairs) for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; if (!(a.vars & b.vars & ~known) || bits((a.vars | b.vars) & ~known) > 11) continue; const f = forced([a, b], known, W); if (f) out.push([f, [a, b]]); }
    return out;
  }
  function closure(cs, known, W, pairs) { for (;;) { const f = deduce(cs, known, W, pairs).reduce((m, [x]) => m | x, 0); if (!f) return known; known |= f; } }
  function sayings(z, W, me) { // alle wahren Aussagen, die in Frage kommen
    const N = z.cols * z.rows, out = [], sets = [...range(z.rows).map(r => ['row', r]), ...range(z.cols).map(c => ['col', c]), ['corner'], ['edge']];
    range(N).forEach(c => { sets.push(['nb', c]); for (const t of ['left', 'right', 'up', 'down']) if (bits(group(z, [t, c])) > 1) sets.push([t, c]); const d = rnd(N); if (d !== c && bits(group(z, ['both', c, d])) > 1) sets.push(['both', Math.min(c, d), Math.max(c, d)]); });
    range(JOBS.length).forEach(j => { if (bits(group(z, ['job', j])) > 1) sets.push(['job', j]); });
    for (const s of sets) {
      const m = group(z, s), size = bits(m), guilty = bits(m & W), g = rnd(2), k = g ? guilty : size - guilty; out.push({ t: 'n', s, g, k });
      if (size > 2 && !['job', 'both'].includes(s[0])) out.push({ t: 'odd', s, g, k: k % 2 });
      if (k > 1 && !['job', 'both'].includes(s[0])) { const p = pick(range(N).filter(c => m >> c & 1 && (W >> c & 1) === g && c !== me).concat(-1)); if (p >= 0) out.push({ t: 'one', s, g, k, p }); }
      if (['row', 'col'].includes(s[0])) for (const b of sets) if (b[0] === s[0] && b[1] !== s[1]) { const o = bits(group(z, b) & W); if (guilty > o) out.push({ t: 'more', s, b }); else if (guilty === o && s[1] < b[1]) out.push({ t: 'same', s, b }); }
    }
    return out;
  }
  function alibiCreate(level) {
    const { cols, rows, pair } = ALIBI[level], N = cols * rows, full = 2 ** N - 1;
    for (;;) {
      const names = shuffle(range(PEOPLE.length)).slice(0, N).sort((a, b) => a - b).map(i => { const f = rnd(2); return [PEOPLE[i][f], f]; }), kinds = shuffle(range(JOBS.length)).slice(0, Math.ceil(N / 3)), z = { level, cols, rows, names: names.map(x => x[0]), male: names.map(x => x[1]), jobs: shuffle(range(N).map(i => kinds[i % kinds.length])) };
      const many = Math.round(N * (.35 + Math.random() * .3)); let W = 0; shuffle(range(N)).slice(0, many).forEach(c => { W |= 1 << c; });
      const say = Array(N).fill(null), cs = [], seen = new Set(), first = rnd(N); let known = 1 << first, todo = [first], ready = 0, ok = true;
      while (todo.length) {
        const me = todo.shift(), left = full & ~known; if (left) {
          const need = !(ready & ~known), max = level ? 2 : 3; let best = null;
          for (const h of shuffle(sayings(z, W, me)).slice(0, need ? 90 : 30)) {
            const c = compile(z, h), key = JSON.stringify([h.t, h.s, h.b, h.p]); if (!(c.vars & left) || seen.has(key)) continue;
            const alone = bits(forced([c], known, W)), f = alone ? alone : bits(deduce([...cs, c], known, W, pair).reduce((m, [x]) => m | x, 0) & ~ready);
            let score = need ? (f ? (f <= max ? 10 : 3) : -99) : f <= max ? 5 : 0; if (pair && f && !alone) score += 5; score += { n: 1, odd: 0, more: 1.5, same: 1.5, one: 1.5 }[h.t] + (['job', 'both', 'left', 'right', 'up', 'down'].includes(h.s[0]) ? 1 : 0) + Math.random() * 3;
            if (!best || score > best.score) best = { score, h, c, key };
          }
          if (best && best.score > -50) { say[me] = best.h; cs.push(best.c); seen.add(best.key); }
        }
        const f = deduce(cs, known, W, pair).reduce((m, [x]) => m | x, 0); ready = f;
        if (!todo.length) { const c = pick(range(N).filter(i => f >> i & 1 && !(known >> i & 1)).concat(f ? [] : -1)); if (c >= 0) { known |= 1 << c; todo.push(c); } else if (known !== full) ok = false; }
      }
      if (ok && known === full && closure(say.filter(Boolean).map(h => compile(z, h)), 1 << first, W, pair) === full) return { ...z, guilty: W, first, say };
    }
  }
  function certain(z, open, p) { // folgt die Einordnung von p sicher aus allem Sichtbaren? vollständig, nicht nur mit einfachen Schlüssen
    const N = z.cols * z.rows, cs = range(N).filter(c => open >> c & 1 && z.say[c]).map(c => compile(z, z.say[c])), known = open; let u = 0; for (const c of cs) u |= c.vars; u &= ~known; if (!(u >> p & 1)) return false;
    const base = z.guilty & known | (z.guilty >> p & 1 ? 0 : 1 << p); u &= ~(1 << p); let sub = u; // Gegenbeispiel suchen, in dem p das Gegenteil ist
    for (;;) { const w = base | sub; if (cs.every(c => holds(c, w))) return false; if (!sub) return true; sub = sub - 1 & u; }
  }
  function sayText(z, h, me) {
    if (!h) return 'Mehr weiß ich leider nicht.';
    const [t, a, b] = h.s, who = c => z.names[c], von = c => c === me ? 'mir' : who(c), Up = s => s[0].toUpperCase() + s.slice(1), adj = h.g ? 'schuldig' : 'unschuldig', place = ([k, i]) => ({ row: `in Reihe ${i + 1}`, col: `in Spalte ${'ABCD'[i]}`, corner: 'in den vier Ecken', edge: 'am Rand', left: `links von ${von(i)}`, right: `rechts von ${von(i)}`, up: `über ${von(i)}`, down: `unter ${von(i)}` })[k];
    if (h.t === 'more') return `${Up(place(h.s))} sind mehr Personen schuldig als ${place(h.b)}.`; if (h.t === 'same') return `${Up(place(h.s))} und ${place(h.b)} sind gleich viele Personen schuldig.`;
    if (h.t === 'odd') return t === 'nb' ? `Die Zahl ${a === me ? 'meiner' : 'der'} ${adj}en Nachbarn${a === me ? '' : ` von ${who(a)}`} ist ${h.k ? 'ungerade' : 'gerade'}.` : `Die Zahl der ${Up(adj)}en ${place(h.s)} ist ${h.k ? 'ungerade' : 'gerade'}.`;
    if (h.t === 'one') return t === 'nb' ? `${who(h.p)} gehört zu ${a === me ? 'meinen' : 'den'} ${h.k} ${adj}en Nachbarn${a === me ? '' : ` von ${who(a)}`}.` : `${who(h.p)} gehört zu den ${h.k} ${Up(adj)}en ${place(h.s)}.`;
    const count = h.k === 0 ? `keinen ${adj}en Nachbarn` : h.k === 1 ? `genau einen ${adj}en Nachbarn` : `genau ${h.k} ${adj}e Nachbarn`;
    if (t === 'nb') return a === me ? `Ich habe ${count}.` : `${who(a)} hat ${count}.`;
    if (t === 'both') return a === me || b === me ? `${who(a === me ? b : a)} und ich haben ${count} gemeinsam.` : `${who(a)} und ${who(b)} haben ${count} gemeinsam.`;
    if (t === 'job') { const size = bits(group(z, h.s)), all = `der ${size} ${JOBS[a][2]}`; if (h.k === size) return `${size === 2 ? 'Beide' : `Alle ${size}`} ${JOBS[a][2]} sind ${adj}.`; return h.k === 0 ? `Keiner ${all} ist ${adj}.` : h.k === 1 ? `Genau einer ${all} ist ${adj}.` : `Genau ${h.k} ${all} sind ${adj}.`; }
    return h.k === 0 ? `${Up(place(h.s))} ist niemand ${adj}.` : h.k === 1 ? `${Up(place(h.s))} ist genau eine Person ${adj}.` : `${Up(place(h.s))} sind genau ${h.k} Personen ${adj}.`;
  }
  function alibiTip(z, open) { // leichtester nächster Schluss: { p, from: Personen, deren Aussagen man braucht }
    const by = range(z.cols * z.rows).filter(c => open >> c & 1 && z.say[c]), cs = by.map(c => ({ ...compile(z, z.say[c]), by: c })), l = deduce(cs, open, z.guilty, true)[0];
    return l && { p: range(z.cols * z.rows).find(c => l[0] >> c & 1), from: l[1].map(c => c.by) };
  }
  return { CROWN, strikes, crownSolve, crownCreate, LINE, wallKey, lineSolve, lineCreate, ALIBI, PEOPLE, JOBS, bits, group, compile, holds, closure, alibiCreate, certain, sayText, alibiTip };
})();
if (typeof module !== 'undefined') module.exports = Modern;
