'use strict';
// Tatort: Verdächtige anhand ihrer Hinweise auf den Plan setzen. Regeln und Fälle in crime-logic.js. Es gibt eine gezeichnete Ansicht (crime-art.js) und eine schlichte. Muss vor games-new.js geladen werden (dort wird sortiert).
const THING = [ // Reihenfolge wie Crime.THINGS
  '<path d="M7 3v18M17 13v8M7 13h10M7 5h1v8" stroke-width="2.4"/>', '<rect x="2.500" y="5" width="19" height="14" rx="1.500"/><path d="M6 8.500h12v7H6z"/>',
  '<path d="M8 15h8l-1.200 6H9.200zM12 15V8M12 10C7 10 5 7 5 4c4 0 7 2 7 6zM12 12c4 0 6-2 6-5-4 0-6 2-6 5z"/>', '<path d="M2 8h20v4H2zM5 12v8M19 12v8"/>',
  '<path d="M4 3h16v18H4zM4 9h16M4 15h16M8 4.500V9M12 4.500V9M15 10.500V15M9 16.500V21"/>', '<path d="M8 3h8l3 8H5zM12 11v9M8 20.500h8"/>'];
const thingIcon = k => `<svg class="thing" viewBox="0 0 24 24">${THING[k]}</svg>`, BLOOD = ['#2b3640', '#fff'];
GAMES.push({
  id: 'crime', name: 'Tatort', color: '#8c1d3f', slow: 'Der Fall wird vorbereitet …',
  art: '<path d="M4 4h60v60H4z" fill="#fff" opacity=".22"/><path d="M4 4h60v60H4zM34 4v26M4 30h42M46 30v34" fill="none" stroke="#fff" stroke-width="3"/><circle cx="19" cy="17" r="7" fill="#fff"/><circle cx="55" cy="47" r="6" fill="#fff" opacity=".6"/><circle cx="24" cy="46" r="8" fill="none" stroke="#fff" stroke-width="3.500"/><path d="M30 52l7 7" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
  levels: Crime.LEVELS.map((l, i) => [['Leicht', 'Mittel', 'Schwer'][i], `${l.n - 1} Verdächtige, ${l.n}×${l.n} Felder`]),
  get rules() { // Zeichen passend zur gewählten Ansicht
    const pic = load('plain', false) ? thingIcon : CrimeArt.thing; return `Finde heraus, wo alle zur Tatzeit waren. In jeder <b>Reihe und Spalte</b> steht genau eine Person. Tippe unten auf eine Person und dann auf ihr Feld. Noch einmal tippen nimmt sie wieder weg. Betreten kann man leere Felder, ${pic(0)} Stuhl und ${pic(1)} Teppich. ${pic(2)} Pflanze, ${pic(3)} Tisch, ${pic(4)} Regal und ${pic(5)} Lampe versperren ihr Feld. <b>Neben</b> heißt direkt links, rechts, darüber oder darunter, im selben Raum. <b>O</b> ist das Opfer: Wer mit ihm <b>allein in einem Raum</b> war, ist der Täter. Mit <b>Notiz</b> merkst du dir mögliche Felder. Jeder Fall geht ohne Raten auf. <b>Tipp</b> zeigt einen Fehler oder setzt die nächste Person. <b>Ansicht</b> wechselt zwischen gezeichnetem und schlichtem Plan.`;
  },
  create(level) { const z = Crime.create(level); return { ...z, at: Array(z.n).fill(-1), m: Array(z.n * z.n).fill(0), who1: 0, note: false, undo: [], tips: 0 }; },
  mount(ui, s) {
    const z = Crime.open(s), n = s.n, V = n - 1, all = Logic.range(n), letter = p => p === V ? 'O' : s.who[p][0], color = p => p === V ? BLOOD : PEGS[p];
    const wrap = el('div', 'crime'), board = el('div', 'board plan'), list = el('div', 'clues'); let over = false, wrong = -1, fancy = !load('plain', false); board.style.setProperty('--n', n);
    const portrait = p => `<u>${p === V ? CrimeArt.body : CrimeArt.face(s.who[p], color(p)[0])}</u>`;
    const label = s.names.map((_, r) => all.flatMap(y => all.map(x => y * n + x)).find(c => s.room[c] === r && c % n < n - 1 && s.room[c + 1] === r)); // Raumname braucht zwei Felder Breite
    const cells = s.room.map((r, c) => {
      const b = el('button', `r${r}` + (s.thing[c] >= Crime.OPEN ? ' shut' : '')), k = s.thing[c]; // dicke Linie, wo ein anderer Raum beginnt
      if (c % n < n - 1 && s.room[c + 1] !== r) b.classList.add('wr'); if (c + n < n * n && s.room[c + n] !== r) b.classList.add('wd');
      b.setAttribute('aria-label', `${s.names[r][0]}, Reihe ${Math.floor(c / n) + 1}, Spalte ${c % n + 1}${k >= 0 ? ', ' + Crime.THINGS[k][0] : ''}`);
      b.innerHTML = (k >= 0 ? thingIcon(k) : '') + (label.includes(c) ? `<em>${s.names[r][0]}</em>` : '') + '<span></span>'; b.onclick = () => tap(c); board.append(b); return b;
    });
    const rows = all.map(p => { const b = el('button', 'clue1', `<i style="background:${color(p)[0]};color:${color(p)[1]}">${letter(p)}</i>${portrait(p)}<span><b>${p === V ? 'Das Opfer' : s.who[p]}</b> ${Crime.clue(z, p)}</span>`); b.onclick = () => { s.who1 = p; draw(); }; list.append(b); return b; });
    board.insertAdjacentHTML('afterbegin', CrimeArt.plan(z)); wrap.append(board, list); ui.stage.append(wrap);
    const fit = () => { board.style.setProperty('--s', size(ui.stage, n, n, 0, 4, 62) + 'px'); const room = ui.stage.clientHeight - 150; board.style.setProperty('--s', Math.max(24, Math.min(parseInt(board.style.getPropertyValue('--s')), Math.floor(room / n))) + 'px'); }; ui.fit(fit);
    const push = () => { s.undo.push([s.at.slice(), s.m.slice()]); if (s.undo.length > 100) s.undo.shift(); };
    function tap(c) {
      if (over) return; wrong = -1; const p = s.who1, there = s.at.indexOf(c);
      if (there >= 0 && there !== p) { s.who1 = there; return draw(); }
      if (s.thing[c] >= Crime.OPEN) return;
      if (s.note && there < 0) { if (s.at[p] < 0) { push(); s.m[c] ^= 1 << p; done(); } return; } // wer schon steht, braucht keine Notiz
      push();
      set(p, there === p ? -1 : c); done();
    }
    function set(p, c) { s.at[p] = c; if (c >= 0) { s.m[c] = 0; pop(cells[c].lastChild, .5); } }
    const undo = ui.tool('undo', 'Zurück', () => { const u = s.undo.pop(); if (u && !over) { [s.at, s.m] = u; wrong = -1; done(); } });
    const note = ui.tool('pen', 'Notiz', () => { s.note = !s.note; draw(); });
    ui.tool('tip', 'Tipp', () => {
      if (over) return; s.tips++; wrong = s.at.findIndex((c, p) => c >= 0 && c !== s.sol[p]);
      if (wrong >= 0) { s.who1 = wrong; draw(`<b>${wrong === V ? 'Das Opfer' : s.who[wrong]}</b> steht noch falsch`); return ui.commit(); }
      const p = Crime.solve(z, s.hints, s.at).order.find(q => s.at[q] < 0); push(); s.who1 = p; set(p, s.sol[p]); done();
    });
    ui.tool('view', 'Ansicht', () => { fancy = !fancy; store('plain', !fancy); wrap.classList.toggle('fancy', fancy); fit(); draw(); });
    wrap.classList.toggle('fancy', fancy);
    const clash = p => s.at[p] >= 0 && all.some(q => q !== p && s.at[q] >= 0 && (s.at[q] % n === s.at[p] % n || Math.floor(s.at[q] / n) === Math.floor(s.at[p] / n)));
    function draw(text) {
      cells.forEach((b, c) => {
        const p = s.at.indexOf(c), t = b.lastChild, taken = p < 0 && s.at.some(d => d >= 0 && (d % n === c % n || Math.floor(d / n) === Math.floor(c / n)));
        b.classList.toggle('taken', taken); t.className = p >= 0 ? 'man' + (p === wrong || clash(p) ? ' bad' : '') + (p === s.who1 ? ' sel' : '') : 'memo'; t.style.cssText = p >= 0 ? `background:${color(p)[0]};color:${color(p)[1]}` : '';
        if (p >= 0) t.innerHTML = portrait(p) + `<b>${letter(p)}</b>`; else t.textContent = all.filter(q => s.m[c] >> q & 1 && s.at[q] < 0).map(letter).join('');
      });
      rows.forEach((b, p) => { b.className = 'clue1' + (p === s.who1 ? ' sel' : '') + (s.at[p] >= 0 ? ' set' : ''); });
      const r = rows[s.who1], top = r.offsetTop - list.offsetTop; if (top < list.scrollTop) list.scrollTop = top; else if (top + r.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + r.offsetHeight - list.clientHeight;
      note.classList.toggle('on', s.note); undo.disabled = !s.undo.length;
      const left = s.at.filter(c => c < 0).length; ui.info.innerHTML = text ? `<span>${text}</span>` : left ? `<span>Tatort: <b>${s.place}</b></span><span>Noch <b>${left}</b> ${left === 1 ? 'Person' : 'Personen'}</span>` : s.at.every((c, p) => c === s.sol[p]) ? '<b>Der Fall ist gelöst</b>' : '<b>Da stimmt noch etwas nicht</b>';
    }
    function done() {
      draw(); ui.commit(); if (!s.at.every((c, p) => c === s.sol[p])) return;
      over = true; const k = Crime.killer(z); ui.win(`Täter: <b>${s.who[k]}</b>, mit dem Opfer allein ${s.names[s.room[s.sol[V]]][1]}.${s.tips ? ` Tipps: ${s.tips}.` : ''}`, !s.tips);
    }
    draw();
  }
});
