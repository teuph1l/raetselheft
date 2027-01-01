// Legt beim ersten Öffnen alles auf dem Gerät ab; danach kommt jede Datei von dort. VERSION und FILES setzt build-ios.sh.
const CACHE = 'raetselheft-d46b363ce9', FILES = ["./", "app.js", "bot.js", "cards-logic.js", "crime-art.js", "crime-logic.js", "duel-logic.js", "duel.js", "extra-logic.js", "games-cards.js", "games-crime.js", "games-extra.js", "games-modern.js", "games-more.js", "games-new.js", "games-snake.js", "games.js", "icon-180.png", "icon-512.png", "ios.css", "ios.js", "logic.js", "manifest.webmanifest", "modern-logic.js", "motion.js", "party.js", "snake-logic.js", "snake-words.js", "sound.js", "style.css", "words.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('raetselheft-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
