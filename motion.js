'use strict';
// Kleine Bewegungen. Nur Optik: Der Spielstand ist immer schon fertig, und nichts wartet auf eine Animation.
const EASE = 'cubic-bezier(.2,.8,.3,1)', still = matchMedia('(prefers-reduced-motion:reduce)');
const moving = (e, frames, ms = 160, o = {}) => e && e.animate && !still.matches ? e.animate(frames, { duration: ms, easing: EASE, ...o }) : null;
const glide = (e, dx, dy, ms = 170, o = {}) => (dx || dy) && moving(e, [{ transform: `translate(${dx}px,${dy}px)`, zIndex: 20 }, { transform: 'none', zIndex: 20 }], ms, o); // kommt von dort angeflogen
const pop = (e, from = .6, ms = 160) => moving(e, [{ transform: `scale(${from})` }, { transform: 'none' }], ms);

// Neue Ziffern und Zeichen in Feldern wachsen kurz auf
new MutationObserver(list => {
  const old = new Map(), text = l => [...l].map(n => n.textContent).join('');
  for (const m of list) if (!old.has(m.target)) old.set(m.target, text(m.removedNodes));
  const fresh = [...old].filter(([e, was]) => e.isConnected && e.matches('.sudoku button,.kaku button,.cross button,.binairo button,.wordle span,.mines button') && !e.querySelector('i') && e.innerHTML && (e.textContent !== was || (e.firstElementChild && e.firstElementChild.tagName === 'svg'))).map(([e]) => e);
  if (fresh.length > 4) return; // ganzes Brett neu gezeichnet
  for (const e of fresh) {
    if (e.firstElementChild && e.firstElementChild.tagName === 'svg') { pop(e.firstElementChild, .4); continue; }
    const px = parseFloat(getComputedStyle(e).fontSize); moving(e, [{ fontSize: px * .6 + 'px' }, { fontSize: px * 1.1 + 'px', offset: .6 }, { fontSize: px + 'px' }], 170);
  }
}).observe(document.getElementById('app'), { childList: true, subtree: true });

// Karten: merkt sich vor dem Neuzeichnen, wo sie lagen, und lässt sie danach von dort an den neuen Platz gleiten
function cardSpots(board) {
  return [...board.children].filter(e => e.card !== undefined).map(e => { const m = /translate\((-?[\d.e-]+)px, ?(-?[\d.e-]+)px\)/.exec(e.style.transform) || [0, 0, 0]; return { c: e.card, x: parseFloat(e.style.left) + +m[1], y: parseFloat(e.style.top) + +m[2], w: e.style.width }; });
}
function cardGlide(board, old) {
  const now = [...board.children].filter(e => e.card !== undefined); if (!old.length || !now.length || old[0].w !== now[0].style.width) return;
  for (const e of now) {
    const x = parseFloat(e.style.left), y = parseFloat(e.style.top), far = o => Math.hypot(o.x - x, o.y - y), same = old.filter(o => o.c === e.card).sort((a, b) => far(a) - far(b))[0];
    if (!same) { moving(e, [{ transform: 'scaleX(.1)' }, { transform: 'none' }], 160); continue; } // gerade aufgedeckt
    old.splice(old.indexOf(same), 1); if (far(same) > 1) glide(e, same.x - x, same.y - y, 190);
  }
}
// Kacheln: gleiten beim Anpinnen an ihren neuen Platz
const tileSpots = () => new Map([...document.querySelectorAll('.tilebox')].map(e => [e.dataset.id, e.getBoundingClientRect()]));
function tileGlide(old) {
  document.querySelectorAll('.tilebox').forEach(e => { const a = old.get(e.dataset.id), b = e.getBoundingClientRect(); if (a) glide(e, a.x - b.x, a.y - b.y, 260); });
}
