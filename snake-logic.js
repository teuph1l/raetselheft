'use strict';
// Regeln und Erzeugung für die Wortschlange, ohne Oberfläche.
const Snake = (() => {
  const W = typeof SNAKE_WORDS !== 'undefined' ? SNAKE_WORDS : require('./snake-words.js');
  const LEVELS = [{ n: 4, time: 240, duel: 120, min: 3, words: [60, 90, 130], seed: [6, 8] }, { n: 4, time: 180, duel: 120, min: 3, words: [35, 50, 80], seed: [6, 9] }, { n: 5, time: 180, duel: 180, min: 4, words: [20, 50, 60], seed: [7, 10] }]; // n, time und duel gelten ohne eigene Einstellung; words: so viele gängige Wörter stecken bei 4×4, 5×5 und 6×6 mindestens drin
  const points = w => [1, 2, 4, 6, 9, 12][Math.min(w.length, 8) - 3];
  const rnd = n => Math.floor(Math.random() * n), cache = {};
  function list(lang, kind) { // gepackte Liste auslesen, siehe pack() in snakewords.py
    const key = lang + kind; if (cache[key]) return cache[key];
    const out = []; let prev = '';
    for (const [, n, rest] of W[lang][kind].matchAll(/(\d)(\D*)/g)) out.push(prev = prev.slice(0, n) + rest.toUpperCase());
    return cache[key] = out;
  }
  const near = n => Array.from({ length: n * n }, (_, c) => { // Nachbarfelder, auch schräg
    const o = [], x = c % n, y = Math.floor(c / n);
    for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) if (i >= 0 && j >= 0 && i < n && j < n && (i !== x || j !== y)) o.push(j * n + i);
    return o;
  });
  function solve(grid, n, words, min) { // alle Wörter der sortierten Liste, die sich im Feld legen lassen
    const nb = near(n), used = Array(n * n).fill(false), found = new Set();
    const first = (lo, hi, at, c) => { while (lo < hi) { const m = lo + hi >> 1; if ((words[m].charCodeAt(at) || 0) < c) lo = m + 1; else hi = m; } return lo; };
    const walk = (c, at, lo, hi) => { // words[lo..hi) beginnen alle mit dem bisherigen Weg
      const code = grid[c].charCodeAt(0); lo = first(lo, hi, at, code); hi = first(lo, hi, at, code + 1);
      if (lo >= hi) return;
      if (words[lo].length === at + 1 && at + 1 >= min) found.add(words[lo]);
      used[c] = true; for (const d of nb[c]) if (!used[d]) walk(d, at + 1, lo, hi); used[c] = false;
    };
    for (let c = 0; c < n * n; c++) walk(c, 0, 0, words.length);
    return found;
  }
  function lay(word, n) { // legt ein Wort als zufällige Schlange ins leere Feld
    const nb = near(n), grid = Array(n * n).fill('');
    const go = (c, k) => { grid[c] = word[k]; if (k === word.length - 1) return true; for (const d of nb[c].slice().sort(() => Math.random() - .5)) if (!grid[d] && go(d, k + 1)) return true; grid[c] = ''; return false; };
    return go(rnd(n * n), 0) ? grid : null;
  }
  function create(level, avoid = [], n = LEVELS[level % 3].n) {
    const lang = level < 3 ? 'de' : 'en', { min, words, seed } = LEVELS[level % 3], common = list(lang, 'common');
    const pool = common.filter(w => w.length >= seed[0] && w.length <= seed[1] && !avoid.includes(w)), letters = common.join('').replace(/Q/g, '');
    for (;;) {
      const word = pool[rnd(pool.length)], grid = lay(word, n); if (!grid) continue;
      for (let c = 0; c < n * n; c++) if (!grid[c]) grid[c] = letters[rnd(letters.length)];
      if (solve(grid, n, common, min).size >= words[n - 4]) return { lang, n, min, grid, word };
    }
  }
  function path(grid, n, word) { // Felder, über die das Wort läuft
    const nb = near(n), go = (c, k, way) => { if (grid[c] !== word[k]) return null; if (k === word.length - 1) return [...way, c]; for (const d of nb[c]) { const r = d !== c && !way.includes(d) && go(d, k + 1, [...way, c]); if (r) return r; } return null; };
    for (let c = 0; c < n * n; c++) { const r = go(c, 0, []); if (r) return r; }
    return null;
  }
  function longest(grid, n, lang, min, found = []) { // längstes mögliches Wort, bei Gleichstand lieber ein gängiges; derbe nur, wenn sie jemand gefunden hat
    const no = list(lang, 'no'), all = [...solve(grid, n, list(lang, 'all'), min)].filter(w => !no.includes(w) || found.includes(w)), max = Math.max(...all.map(w => w.length)), top = all.filter(w => w.length === max), common = new Set(list(lang, 'common'));
    return top.find(w => common.has(w)) || top[0];
  }
  const turn = (grid, n) => grid.map((_, c) => grid[(n - 1 - c % n) * n + Math.floor(c / n)]); // Vierteldrehung nach rechts
  return { LEVELS, points, list, near, solve, create, path, longest, turn };
})();
if (typeof module !== 'undefined') module.exports = Snake;
