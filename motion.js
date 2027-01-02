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

// Jubel nach einem gelösten Rätsel oder Sieg, direkt nach openSheet aufrufen: bunte Welle übers Brett, Abzeichen im Ergebnis, Konfetti. big: neuer Rekord, also mehr davon.
// Liegt nur obenauf und fängt keine Eingaben ab.
const PARTYCOLORS = ['#f0b400', '#e8483f', '#2b9be0', '#35b26a', '#b05be0', '#ff8ac0'];
const CHEERS = ['Stark!', 'Klasse!', 'Super!', 'Bravo!', 'Spitze!', 'Prima!', 'Glückwunsch!'], oneOf = l => l[Math.floor(Math.random() * l.length)];
function celebrate(stage, big) {
  const panel = sheet.querySelector('.panel'), badge = document.createElement('div');
  badge.className = 'cheer'; badge.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500l2.900 6.200 6.800.800-5 4.600 1.300 6.700-6-3.300-6 3.300 1.300-6.700-5-4.600 6.800-.800z"/></svg><b>${big ? 'Neuer Rekord!' : oneOf(CHEERS)}</b>`;
  panel.prepend(badge); panel.classList.add('won');
  moving(badge, [{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: .6 }, { transform: 'none' }], 480, { delay: 420, fill: 'backwards' });
  moving(badge.firstChild, [{ transform: 'rotate(-200deg)' }, { transform: 'none' }], 800, { delay: 420, fill: 'backwards' });
  if (still.matches) return;
  const cells = [...stage.querySelectorAll('.board>button,.board>span,.tube')];
  if (!cells.length) moving(stage, [{ transform: 'none' }, { transform: 'scale(1.025)' }, { transform: 'none' }], 320);
  cells.forEach(c => { const d = (c.offsetLeft + c.offsetTop) / (stage.clientWidth || 1); moving(c, [{}, { transform: 'scale(1.12)', backgroundColor: PARTYCOLORS[Math.floor(d * 9) % PARTYCOLORS.length], offset: .4 }, {}], 420, { delay: d * 380 }); });
  setTimeout(() => confetti(panel, big ? 150 : 85), 380);
}
function confetti(panel, count) {
  if (!sheet.contains(panel)) return; // Fenster schon wieder zu
  const old = document.querySelector('.confetti'); if (old) old.remove();
  const c = document.createElement('canvas'), x = c.getContext('2d'), W = innerWidth, H = innerHeight, q = Math.min(2, devicePixelRatio || 1), top = Math.max(H * .25, Math.min(H * .7, panel.getBoundingClientRect().top));
  c.className = 'confetti'; c.width = W * q; c.height = H * q; document.body.append(c); x.scale(q, q);
  const colors = [...PARTYCOLORS, getComputedStyle(document.body).getPropertyValue('--acc').trim()], bits = Array.from({ length: count }, (_, i) => { // zwei Kanonen links und rechts über dem Fenster
    const left = i % 2, a = (55 + Math.random() * 35) * Math.PI / 180, v = H * (.55 + Math.random() * .6);
    return { x: left ? -8 : W + 8, y: top + 20, vx: Math.cos(a) * v * (left ? 1 : -1) * W / H * 1.3, vy: -Math.sin(a) * v, r: Math.random() * 6, w: 5 + Math.random() * 5, h: 7 + Math.random() * 6, s: 4 + Math.random() * 8, round: i % 4 === 0, color: colors[i % colors.length] };
  });
  let last = performance.now(), t = 0, alpha = 1;
  const frame = now => {
    const dt = Math.min(.04, (now - last) / 1000); last = now; t += dt;
    alpha -= t > 1.9 ? dt * 2 : 0; if (!sheet.contains(panel)) alpha -= dt * 5; // wer weiterspielt, hat es gleich wieder ruhig
    if (alpha <= 0 || !c.isConnected) return c.remove();
    x.clearRect(0, 0, W, H); x.globalAlpha = alpha;
    for (const b of bits) {
      b.vy += H * 1.25 * dt; b.vx *= 1 - dt * .9; if (b.vy > H * .38) b.vy = H * .38; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.s * dt;
      x.save(); x.translate(b.x, b.y); x.rotate(b.r * .6); x.scale(1, Math.cos(b.r)); x.fillStyle = b.color;
      if (b.round) { x.beginPath(); x.arc(0, 0, b.w / 2, 0, 7); x.fill(); } else x.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      x.restore();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
