'use strict';
const app = document.getElementById('app'), sheet = document.getElementById('sheet');
// In der App speichert Android selbst (window.Speicher, siehe MainActivity), im Browser localStorage. Auf dem iPhone stellt ios/ios.js den Speicher (web: true).
const speicher = window.Speicher;
if (speicher && !speicher.web) for (const k of Object.keys(localStorage)) { // Stände aus Version 1.0 einmalig übernehmen
  if (speicher.get(k) === null) speicher.set(k, localStorage.getItem(k));
  localStorage.removeItem(k);
}
const loadRaw = (k, d) => { try { return JSON.parse(speicher ? speicher.get(k) : localStorage.getItem(k)) ?? d; } catch { return d; } };
const storeRaw = (k, v) => { try { if (speicher) speicher.set(k, v === null ? null : JSON.stringify(v)); else if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* Speicher voll: Spiel läuft weiter */ } };
// Profile: Das erste (id 0) nutzt die Schlüssel ohne Vorsatz, so gehören ihm alle Stände aus älteren Versionen.
let profiles = loadRaw('profiles', [{ id: 0, name: 'Spieler 1' }]);
let who = profiles.find(p => p.id === loadRaw('profile', 0)) || profiles[0];
const key = (k, p = who) => p.id ? `p${p.id}:${k}` : k;
const load = (k, d) => loadRaw(key(k), d), store = (k, v) => storeRaw(key(k), v);
const clock = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
const bestKey = (g, l, opt = '') => `best:${g.id}:${l}${opt}`; // opt: eigene Einstellungen mit eigenem Rekord (Wortschlange)
const bestText = (g, l, opt) => { const b = load(bestKey(g, l, opt), null); return b === null ? '' : g.score ? `Rekord ${b}` : `Bestzeit ${clock(b)}`; };
// Der Klick, der ein Spiel beendet, darf nicht gleich auf einen Knopf im neuen Fenster durchschlagen.
let sheetSince = 0;
sheet.addEventListener('click', e => { if (Date.now() - sheetSince < 350) e.stopImmediatePropagation(); }, true);
let run = null; // laufendes Spiel: { g, save, active, refit, persist }
let page = 'home';

// Statistik je Profil und Spiel: n begonnen, w gelöst, t Sekunden aller gelösten, d Verteilung der Wordle-Versuche
function bump(g, change) { const s = load('stats:' + g.id, { n: 0, w: 0, t: 0 }); change(s); store('stats:' + g.id, s); }

// Tägliches Rätsel: Datum bestimmt Spiel und Aufgabe, deshalb ist es in allen Profilen gleich
const DAILY = ['sudoku', 'cross', 'binairo', 'wordle', 'hashi', 'search', 'soli', 'nono', 'sort', 'lights', 'code'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date());
const dayBefore = day => { const [y, m, d] = day.split('-').map(Number); return iso(new Date(y, m - 1, d - 1, 12)); };
function dailyGame(day) { const n = Date.parse(day + 'T00:00:00Z') / 864e5; return GAMES.find(g => g.id === DAILY[n % DAILY.length]); }
function streak() { // zählt weiter, solange heute noch offen ist
  const log = load('daily', {}); let day = today(), n = 0;
  if (!log[day]?.ok) day = dayBefore(day);
  while (log[day]?.ok) { n++; day = dayBefore(day); }
  return n;
}
const days = n => n === 1 ? '1 Tag in Folge' : `${n} Tage in Folge`;
function dailySave() { const s = load('save:daily', null); return s && s.daily === today() ? s : null; }
function playDaily() {
  const day = today(), g = dailyGame(day);
  if (load('daily', {})[day]) return dailySheet(day);
  const old = dailySave();
  if (old) return play(g, old);
  bump(g, s => { s.n++; });
  play(g, { level: 1, time: 0, daily: day, state: Logic.seeded(day + g.id, () => g.create(1, true)) });
}
function dailySheet(day, head = 'Rätsel des Tages', text = '') {
  const rows = profiles.flatMap(p => { const r = loadRaw(key('daily', p), {})[day]; return r ? [{ p, ...r }] : []; })
    .sort((a, b) => b.ok - a.ok || a.tips - b.tips || a.t - b.t);
  const n = streak();
  openSheet(head, `${text}${n ? ` <b>${days(n)}</b>.` : ''} Morgen gibt es ein neues Rätsel.
    <span class="rank">${rows.map(r => `<span${r.p === who ? ' class="me"' : ''}><b>${esc(r.p.name)}</b>${r.ok ? clock(r.t) + (r.tips ? ', mit Tipp' : '') : 'nicht gelöst'}</span>`).join('')}</span>`, [['Zur Übersicht', home, 'main']], home);
}

function theme(g, node = document.body) { node.dataset.g = g.id; node.style.setProperty('--acc', g.color); }
// Einstellungen und Lieblingsspiele, je Profil
const buzz = () => { if (!load('buzz', true)) return; if (window.Speicher && Speicher.vibrieren) Speicher.vibrieren(); else if (navigator.vibrate) navigator.vibrate([70, 80, 130]); };
const look = () => document.documentElement.classList.toggle('big', load('big', false));
function settings() {
  const flip = (k, d) => () => { store(k, !load(k, d)); look(); if (k === 'buzz') buzz(); if (k === 'sound') sfx('good'); settings(); }, on = v => v ? 'an' : 'aus';
  openSheet('Einstellungen', `Gelten für ${esc(who.name)}. Lieblingsspiele pinnst du mit dem Stern auf der Kachel nach oben.`, [
    ['Größere Schrift', flip('big', false), '', on(load('big', false))], ['Töne', flip('sound', true), '', on(load('sound', true))], ...(navigator.vibrate || (speicher && speicher.vibrieren) ? [['Vibrieren beim Lösen', flip('buzz', true), '', on(load('buzz', true))]] : []), ['Fertig', () => {}, 'main']]);
}
const pinned = (list, pre = '') => { const p = load('pins', []), is = g => p.includes(pre + g.id); return [...list.filter(is), ...list.filter(g => !is(g))]; };
function withStar(tile, id, redraw) { // Kachel mit Stern zum Anpinnen
  const box = el('div', 'tilebox'), on = load('pins', []).includes(id), b = el('button', 'star' + (on ? ' on' : ''), '<svg viewBox="0 0 24 24"><path d="M12 3.500l2.600 5.600 6.100.700-4.500 4.200 1.200 6-5.400-3-5.400 3 1.200-6L3.300 9.800l6.100-.7z"/></svg>');
  b.setAttribute('aria-label', on ? 'Nicht mehr anpinnen' : 'Oben anpinnen'); b.setAttribute('aria-pressed', on);
  b.onclick = () => { const p = load('pins', []), y = app.firstChild.scrollTop; store('pins', on ? p.filter(q => q !== id) : [...p, id]); const spots = tileSpots(); redraw(); app.firstChild.style.animation = 'none'; app.firstChild.scrollTop = y; tileGlide(spots); };
  box.dataset.id = id;
  box.append(tile, b); return box;
}
function closeSheet() {
  if (!sheet.hidden && !still.matches) { // die Kopie gleitet hinaus, das Fenster selbst ist sofort zu
    const old = el('div', 'leaving'); old.append(...sheet.childNodes); document.body.append(old); setTimeout(() => old.remove(), 180);
  }
  sheet.hidden = true; sheet.replaceChildren();
}
function openSheet(title, text, opts, onDismiss) {
  const p = el('div', 'panel');
  p.append(el('h2', '', title));
  if (text) p.append(el('p', '', text));
  for (const [label, act, cls, sub] of opts) {
    const b = el('button', 'opt ' + (cls || ''), `<span>${label}</span>${sub ? `<small>${sub}</small>` : ''}`);
    b.onclick = () => { closeSheet(); act(); };
    p.append(b);
  }
  const old = document.querySelector('.leaving'); if (old) old.remove();
  sheet.className = old || !sheet.hidden ? 'swap' : run && !run.active ? 'late' : ''; // direkt danach geöffnet: ohne neues Hereinfahren; am Spielende: letzten Zug erst zeigen
  sheet.replaceChildren(p); sheet.hidden = false; sheetSince = Date.now();
  sheet.dismiss = onDismiss || closeSheet;
  sheet.onclick = e => { if (e.target === sheet) sheet.dismiss(); };
}

const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function switchTo(p) { who = p; storeRaw('profiles', profiles); storeRaw('profile', p.id); look(); home(); }
function profileSheet() {
  openSheet('Wer spielt?', 'Jedes Profil hat eigene Spielstände und Bestzeiten.', [
    ...profiles.map(p => [esc(p.name), () => switchTo(p), '', p === who ? 'spielt gerade' : '']),
    ['Neues Profil', () => nameSheet('Neues Profil', `Spieler ${profiles.length + 1}`, name => { const p = { id: Date.now(), name }; profiles.push(p); switchTo(p); }), 'main'],
    ['Einstellungen', settings, 'plain'],
    [`${esc(who.name)} umbenennen`, () => nameSheet('Profil umbenennen', who.name, name => { who.name = name; switchTo(who); }), 'plain'],
    ...(profiles.length > 1 ? [[`${esc(who.name)} löschen`, deleteSheet, 'plain']] : []),
    ...(speicher ? [['Sicherung', backupSheet, 'plain']] : [])
  ]);
}
function nameSheet(title, value, done, back = profileSheet) {
  const input = el('input', 'name');
  input.value = value; input.maxLength = 16; input.setAttribute('aria-label', 'Name'); input.autocomplete = 'off';
  openSheet(title, '', [['Speichern', () => done(input.value.trim() || value), 'main'], ['Abbrechen', back, 'plain']]);
  const save = sheet.querySelector('.main');
  save.before(input);
  input.onkeydown = e => { if (e.key === 'Enter') save.click(); };
  input.focus(); input.select();
}
function deleteSheet() {
  openSheet(`${esc(who.name)} löschen?`, 'Alle Spielstände und Bestzeiten dieses Profils gehen verloren.', [['Behalten', profileSheet, 'main'], ['Endgültig löschen', () => {
    for (const g of GAMES) { store('save:' + g.id, null); store('seen:' + g.id, null); store('stats:' + g.id, null); g.levels.forEach((_, l) => ['', ...(g.opts || [])].forEach(o => store(bestKey(g, l, o), null))); }
    for (const k of ['daily', 'save:daily', 'pins', 'big', 'buzz', 'sound', 'plain', 'snakeset']) store(k, null);
    for (const g of ['cross', 'wordle', 'search', 'hang', 'snake']) for (const l of ['de', 'en']) store(`used:${g}:${l}`, null);
    forgetPlayer(who.id);
    profiles = profiles.filter(p => p !== who); switchTo(profiles[0]);
  }, 'plain']]);
}

// Sicherung: Android öffnet den Dateidialog und schreibt/liest, hier wird nur gefragt und geprüft
function backupSheet() {
  openSheet('Sicherung', 'Speichert alle Profile, Spielstände, Bestzeiten und Siege in einer Datei. Auf einem neuen Handy liest du sie wieder ein.', [
    ['In Datei sichern', () => speicher.sichern(`Raetselheft-Sicherung-${today()}.json`), 'main'],
    ['Aus Datei wiederherstellen', () => speicher.oeffnen()], ['Abbrechen', profileSheet, 'plain']]);
}
function backupDone(ok) { openSheet(ok ? 'Gesichert' : 'Das hat nicht geklappt', ok ? 'Die Datei ist gespeichert. Heb sie außerhalb dieses Handys auf, zum Beispiel per Mail an dich selbst.' : 'Die Datei konnte nicht gelesen oder geschrieben werden. Versuch es noch einmal an einem anderen Ort.', [['Alles klar', () => {}, 'main']]); }
function restoreAsk() {
  const text = speicher && speicher.geladen();
  if (!text) return;
  let data = null;
  try {
    const f = JSON.parse(text);
    if (f.app === 'raetselheft' && f.data && Object.values(f.data).every(v => typeof v === 'string' && JSON.parse(v) !== undefined)) data = f.data;
  } catch { /* keine gültige Datei */ }
  if (!data) return openSheet('Das ist keine Sicherung', 'Diese Datei stammt nicht aus dem Rätselheft oder ist beschädigt. Es wurde nichts geändert.', [['Alles klar', () => {}, 'main']]);
  const names = JSON.parse(data.profiles || '[{"name":"Spieler 1"}]').map(p => esc(String(p.name))).join(', ');
  openSheet('Sicherung einlesen?', `Enthält: <b>${names}</b>. Alles, was gerade in der App gespeichert ist, wird dadurch ersetzt.`, [
    ['Einlesen und ersetzen', () => { run = null; speicher.ersetzen(JSON.stringify(data)); location.reload(); }, 'main'], ['Abbrechen', () => {}, 'plain']]);
}

function stats() {
  page = 'stats';
  const h = el('div', 'home stats'), all = GAMES.map(g => ({ g, s: load('stats:' + g.id, null) })).filter(o => o.s);
  const sum = k => all.reduce((a, o) => a + o.s[k], 0), log = Object.values(load('daily', {})).filter(r => r.ok).length;
  const top = el('div', 'bar'); top.innerHTML = '<button class="icon" aria-label="Zur Übersicht"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div><h2>Statistik</h2><small></small></div>';
  top.firstChild.onclick = home; top.querySelector('small').textContent = who.name;
  const long = t => t < 3600 ? `${Math.round(t / 60)} min` : `${Math.floor(t / 3600)} h ${Math.round(t % 3600 / 60)} min`;
  h.append(top, el('div', 'facts', [[sum('w'), 'gelöst'], [sum('n'), 'begonnen'], [long(sum('t')), 'Spielzeit gelöster Rätsel'], [streak(), streak() === 1 ? 'Tag in Folge' : 'Tage in Folge'], [log, 'Tagesrätsel gelöst']]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')));
  if (!all.length) h.append(el('p', 'none', 'Noch nichts gezählt. Die Statistik beginnt mit dem nächsten Spiel.'));
  for (const { g, s } of all) {
    const c = el('section'); theme(g, c);
    const best = g.levels.flatMap(([name], l) => { const b = bestText(g, l); return b ? [`<li><span>${name}</span>${b}</li>`] : []; }).join('');
    c.innerHTML = `<h3>${g.name}</h3><p>${s.w} von ${s.n} gelöst${s.w ? `, im Schnitt ${clock(Math.round(s.t / s.w))}` : ''}</p>${best ? `<ul>${best}</ul>` : ''}`;
    if (s.d) {
      const max = Math.max(...Object.values(s.d));
      c.append(el('div', 'dist', '<p>Erraten im Versuch</p>' + Logic.range(8).map(i => { const v = s.d[i + 1] || 0; return `<div><span>${i + 1}</span><i style="width:${v / max * 80}%"></i><b>${v}</b></div>`; }).join('')));
    }
    h.append(c);
  }
  app.replaceChildren(h);
}

const KINDS = { Wörter: ['cross', 'wordle', 'snake', 'search', 'hang'], Karten: ['soli', 'freecell', 'spider'] }; // alles andere ist Logik
const kind = g => Object.keys(KINDS).find(k => KINDS[k].includes(g.id)) || 'Logik';
let filter = 'Alle';
function lastOpen() { // zuletzt geöffnetes, noch nicht beendetes Rätsel. Das Tagesrätsel hat seinen eigenen Knopf
  return GAMES.map(g => ({ g, s: load('save:' + g.id, null) })).filter(x => x.s && x.s.at).sort((a, b) => b.s.at - a.s.at)[0];
}
function home() {
  if (run) { run.persist(); run = null; }
  closeSheet(); page = 'home';
  document.body.removeAttribute('data-g'); document.body.style.removeProperty('--acc');
  const h = el('div', 'home'), t = el('div', 'tiles');
  const head = el('div', 'head'), me = el('button', 'who', `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.500-7 8-7s8 2 8 7"/></svg><span>${esc(who.name)}</span>`);
  me.setAttribute('aria-label', `Profil: ${who.name}. Wechseln`); me.onclick = profileSheet;
  head.append(el('h1', '', 'Rätselheft'), me);
  const g = dailyGame(today()), log = load('daily', {})[today()], n = streak(), day = el('button', 'daily');
  day.innerHTML = `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2v5M16 2v5M8.500 15.500l2.500 2.500 4.500-4.500"/></svg><span><b>Rätsel des Tages: ${g.name}</b><small>${log ? (log.ok ? `Gelöst in ${clock(log.t)}` : 'Heute nicht gelöst') : dailySave() ? 'Angefangen' : 'Heute noch offen'}${n ? `, ${days(n)}` : ''}</small></span>`;
  day.onclick = playDaily;
  const two = el('button', 'daily two', `<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="3.500"/><circle cx="17" cy="9" r="2.800"/><path d="M2 20c0-4 2.500-6 6-6s6 2 6 6M15.500 14.500c3.500-.5 6.500 1.500 6.500 5"/></svg><span><b>Zu zweit</b><small>Oder gegen den Computer</small></span>`);
  two.onclick = duels;
  const all = el('button', 'partybtn', '<svg viewBox="0 0 24 24"><path d="M4 20l5-13 8 8zM14 6c1-2 3-2 4-4M17 9c2-1 3 0 5-1M19 14l2 1"/></svg><span><b>Party</b><small>2 bis 6 Personen</small></span>'), row = el('div', 'groups');
  all.onclick = parties; row.append(two, all);
  const last = lastOpen(), chips = el('div', 'chips');
  h.append(head);
  if (last) {
    const { g, s } = last, go = el('button', 'daily resume', `<svg viewBox="0 0 68 68" aria-hidden="true">${g.art}</svg><span><b>Weiterspielen: ${g.name}</b><small>${g.levels[s.level][0]}, ${clock(s.time)}</small></span>`);
    theme(g, go); go.onclick = () => play(g, s); h.append(go);
  }
  for (const k of ['Alle', 'Logik', 'Wörter', 'Karten']) {
    const c = el('button', '', k); c.dataset.k = k; c.onclick = () => { filter = k; show(); }; chips.append(c);
  }
  h.append(day, row, chips, t);
  const tiles = pinned(GAMES).map(g => {
    const s = load('save:' + g.id, null), b = el('button', 'tile');
    theme(g, b);
    b.innerHTML = `<svg viewBox="0 0 68 68" aria-hidden="true">${g.art}</svg><b>${g.name}</b><span>${s ? `Weiter: ${g.levels[s.level][0]}, ${clock(s.time)}` : `${g.levels.length} Stufen`}</span>`;
    b.onclick = () => { const cur = load('save:' + g.id, null); if (cur) play(g, cur); else { theme(g); pick(g); } };
    return { g, box: withStar(b, g.id, home) };
  });
  const st = el('button', 'tile plain', '<svg viewBox="0 0 68 68" aria-hidden="true"><g fill="currentColor"><rect x="6" y="36" width="14" height="26" rx="4" opacity=".45"/><rect x="27" y="20" width="14" height="42" rx="4"/><rect x="48" y="6" width="14" height="56" rx="4" opacity=".7"/></g></svg><b>Statistik</b><span>Deine Ergebnisse</span>');
  st.onclick = stats;
  const show = () => {
    for (const c of chips.children) c.setAttribute('aria-pressed', c.dataset.k === filter);
    t.replaceChildren(...tiles.filter(x => filter === 'Alle' || kind(x.g) === filter).map(x => x.box), ...(filter === 'Alle' ? [st] : []));
  };
  show(); app.replaceChildren(h);
}

function pick(g) {
  const text = run && run.active ? 'Dein laufendes Spiel wird dabei ersetzt.' : 'Wähle eine Stufe.';
  openSheet(g.name, text, [...(g.extra ? g.extra(() => pick(g)) : []), ...g.levels.map(([name, desc], l) => [name, () => start(g, l), '', [desc, bestText(g, l, g.opt && g.opt(l))].filter(Boolean).join('<br>')])]);
}
function start(g, level) {
  run = null; const go = () => { bump(g, s => { s.n++; }); play(g, { level, time: 0, state: g.create(level) }); };
  if (!g.slow) return go();
  const note = el('p', 'shuffling', g.slow === true ? 'Karten werden gemischt …' : g.slow); app.replaceChildren(note); setTimeout(() => { if (note.isConnected) go(); }, 50); // die Suche nach einer lösbaren Partie kann etwas dauern
}

// Ergebnis erst zeigen, wenn kein anderes Fenster offen ist, und nur, solange das Spiel noch auf dem Bildschirm steht
function whenFree(me, act) { if (run !== me) return; if (sheet.hidden) act(); else setTimeout(() => whenFree(me, act), 300); }

function play(g, save) {
  theme(g); save.at = Date.now();
  const root = el('div', 'game'), bar = el('div', 'bar'), title = el('div'), info = el('div', 'info'), stage = el('div', 'stage'), tools = el('div', 'tools');
  const time = el('small');
  const rules = () => openSheet('So geht’s', g.rules, [['Verstanden', () => {}, 'main']]);
  const icon = (label, path, act) => { const b = el('button', 'icon', `<svg viewBox="0 0 24 24">${path}</svg>`); b.setAttribute('aria-label', label); b.onclick = act; return b; };
  const leave = save.race ? duels : home;
  title.append(el('h2', '', g.name), time);
  bar.append(icon('Zur Übersicht', '<path d="M15 5l-7 7 7 7"/>', leave), title,
    icon('Regeln', '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.4-1 .9-1 1.700M12 16.800v.1"/>', rules),
    ...(save.race ? [icon('Aufgeben', '<path d="M6 21V4M6 4h12l-3 4.500 3 4.500H6"/>', () => { if (me.active) openSheet('Aufgeben?', 'Dann zählt das Rätsel für dich als nicht gelöst.', [['Weiterspielen', () => {}, 'main'], ['Aufgeben', () => { finish(); raceDone(save, false); }, 'plain']]); })] : save.daily ? [] : [icon('Neues Spiel', '<path d="M12 5v14M5 12h14"/>', () => pick(g))]));
  root.append(bar, info, stage, tools);
  app.replaceChildren(root);

  const slot = save.daily ? 'save:daily' : 'save:' + g.id;
  const keep = v => save.race ? storeRaw('duel:save:race', v) : store(slot, v); // Duelle gehören keinem Profil
  const me = run = { g, save, active: true, refit() {}, leave, persist() { if (me.active) keep(save); } };
  const showTime = () => { time.textContent = `${save.race ? pname(save.race.players[save.race.turn]) + ' · ' : save.daily ? 'Heute · ' : ''}${g.levels[save.level][0]} · ${clock(save.time)}`; };
  let onTick = () => {};
  me.tick = () => { save.time++; showTime(); onTick(); if (save.race || save.time % 5 === 0) me.persist(); };
  const again = [['Nochmal spielen', () => start(g, save.level), 'main'], ['Andere Stufe', () => pick(g)], ['Zur Übersicht', home, 'plain']];
  const setBest = v => { const k = bestKey(g, save.level, save.state.opt), old = load(k, null); if (old !== null && (g.score ? v <= old : v >= old)) return false; store(k, v); return true; };
  const finish = () => { me.active = false; root.classList.add('over'); keep(null); };
  const solved = () => bump(g, s => { s.w++; s.n = Math.max(s.n, s.w); s.t += save.time; if (g.id === 'wordle') { const k = save.state.rows.length; s.d = s.d || {}; s.d[k] = (s.d[k] || 0) + 1; } });
  const endDaily = (ok, tips, head, text) => { const log = load('daily', {}); log[save.daily] = { ok, t: save.time, tips }; store('daily', log); dailySheet(save.daily, head, text); };
  const ui = {
    stage, info, tools,
    tool(ic, label, act) { const b = el('button', 'tool', ICON[ic] + `<span>${label}</span>`); b.onclick = act; if (!save.race || ic !== 'tip') tools.append(b); return b; }, // im Duell gibt es keine Tipps
    fit(fn) { me.refit = fn; },
    tick(fn) { onTick = fn; },
    best: () => load(bestKey(g, save.level, save.state.opt), null),
    commit() { if (g.score && save.state.score) setBest(save.state.score); me.persist(); stepSound(g); },
    win(text, counts = true) { // counts: mit Tipps gelöst zählt nicht als Bestzeit
      finish(); buzz(); sfx('win');
      if (save.race) return raceDone(save, true);
      solved();
      if (save.daily) { endDaily(true, !counts, 'Geschafft!', `${text} Zeit <b>${clock(save.time)}</b>.`); return celebrate(stage); }
      const record = counts && setBest(save.time);
      openSheet('Geschafft!', `${text} Zeit <b>${clock(save.time)}</b>${record ? ', neue Bestzeit.' : '.'}`, again); celebrate(stage, record);
    },
    reached(text) { solved(); buzz(); sfx('win'); openSheet(text, `Du hast <b>${save.state.score}</b> Punkte.`, [['Weiterspielen', () => {}, 'main'], ['Neues Spiel', () => pick(g)]]); celebrate(stage); },
    over(head, text, reveal, record) { // Jubel ab dem halben Rekord. Spiel auf Zeit: zu Ende gespielt zählt als gelöst. reveal(weiter) zeigt vor dem Ergebnis noch etwas auf dem Brett
      finish(); solved(); buzz(); sfx('end'); const show = () => whenFree(me, () => { openSheet(head, text, again); const n = save.state.score; if (n && n * 2 >= ui.best()) celebrate(stage, record); }); if (reveal) reveal(show); else show();
    },
    lose(head, text, undo) {
      finish(); sfx('lose');
      if (save.race) return raceDone(save, false);
      if (save.daily) return endDaily(false, false, head, text);
      const revive = () => { closeSheet(); me.active = true; root.classList.remove('over'); undo(); };
      openSheet(head, text, undo ? [['Letzten Zug zurück', revive], ...again] : again);
    }
  };
  showTime();
  g.mount(ui, save.state);
  me.refit(); me.persist();
  if (!load('seen:' + g.id, false)) { store('seen:' + g.id, true); rules(); } // Anleitung beim ersten Mal von selbst
}

setInterval(() => { if (run && run.active && sheet.hidden && !document.hidden) { quiet = true; try { run.tick(); } finally { quiet = false; } } }, 1000);
addEventListener('resize', () => { if (run) run.refit(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && run) run.persist(); });
addEventListener('contextmenu', e => e.preventDefault());
// Zurück-Taste von Android: true = hier verarbeitet, false = App schließen
function handleBack() {
  if (!sheet.hidden) { sheet.dismiss(); return true; }
  if (run) { run.leave(); return true; }
  if (page === 'duel' && !app.querySelector('.versus')) { duels(); return true; } // Übergabe-Bildschirm im Rätsel-Duell
  if (page !== 'home') { home(); return true; }
  return false;
}
look();
home();
restoreAsk(); // falls Android die App während des Dateidialogs neu gestartet hat
