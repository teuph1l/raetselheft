'use strict';
// Leise Töne, direkt erzeugt statt aus Dateien. Je Bedienschritt klingt nur einer, und zwar der wichtigste.
const TONES = { // Rang, dann Noten: [Beginn in s, Frequenz, Dauer in s, Lautstärke, Zielfrequenz]; Frequenz 0 = weiches Rauschen
  tap: [0, [0, 620, .05, .22]],
  move: [1, [0, 440, .09, .4, 520]],
  card: [1, [0, 0, .09, .5]],
  dice: [2, [0, 0, .05, .7], [.07, 0, .05, .5], [.13, 0, .05, .65], [.21, 0, .06, .4]],
  tick: [1, [0, 880, .05, .3]],
  ...Object.fromEntries([392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319].map((f, i) => ['letter' + i, [0, [0, f, .09, .3]]])), // Wortschlange: je Buchstabe etwas höher
  great: [3, [0, 523, .12, .3], [.07, 659, .12, .3], [.14, 784, .12, .3], [.21, 1047, .35, .35]],
  miss: [2, [0, 520, .22, .35, 330]],
  bad: [2, [0, 392, .16, .4, 349]],
  good: [2, [0, 659, .12, .35], [.08, 880, .22, .35]],
  sunk: [3, [0, 523, .14, .35], [.09, 659, .14, .35], [.18, 880, .3, .35]],
  end: [4, [0, 587, .5, .4], [.02, 880, .4, .15]],
  lose: [4, [0, 494, .25, .35], [.18, 440, .25, .35], [.36, 370, .5, .35]],
  win: [4, [0, 523, .3, .3], [.11, 659, .3, .3], [.22, 784, .3, .3], [.33, 1047, .7, .35], [.46, 1319, .3, .14], [.56, 1568, .4, .14]]
};
let audio = null, queued = '', quiet = false, rest = 0;
function tones(ctx, name) { // legt die Noten auf die Zeitachse
  const t0 = ctx.currentTime + .01, soft = ctx.createBiquadFilter(), vol = ctx.createGain();
  soft.type = 'lowpass'; soft.frequency.value = 2200; vol.gain.value = .3; soft.connect(vol); vol.connect(ctx.destination);
  for (const [at, f, len, loud, to] of TONES[name].slice(1)) {
    const g = ctx.createGain(), t = t0 + at; let src;
    if (f) { src = ctx.createOscillator(); src.type = 'sine'; src.frequency.setValueAtTime(f, t); if (to) src.frequency.exponentialRampToValueAtTime(to, t + len); }
    else { const n = Math.ceil(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; src = ctx.createBufferSource(); src.buffer = b; }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + len);
    src.connect(g); g.connect(soft); src.start(t); src.stop(t + len);
  }
}
function sfx(name) {
  if (quiet) return;
  if (!queued) setTimeout(() => { const n = queued; queued = ''; if (load('sound', true)) playTone(n); });
  if (!queued || TONES[name][0] >= TONES[queued][0]) queued = name;
}
function playTone(name) {
  try {
    audio = audio || new AudioContext(); if (audio.state !== 'running') audio.resume().catch(() => {});
    tones(audio, name); clearTimeout(rest); rest = setTimeout(() => audio.suspend(), 10000); // spart Akku
  } catch (e) { /* ohne Ton weiterspielen */ }
}
const stepSound = g => sfx(['soli', 'spider', 'freecell', 'memory', 'pmemory'].includes(g.id) ? 'card' : 'move');
addEventListener('click', e => { if (e.target.closest && e.target.closest('button')) sfx('tap'); }, true);
