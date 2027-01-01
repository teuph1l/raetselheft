'use strict';
// iPhone-Fassung: ersetzt die Android-Brücke (MainActivity). Wird vor app.js geladen; openSheet, load, audio usw. gibt es erst nach dem Start.
(() => {
  let datei = null, lock = null, holt = false, wach = false;
  const merken = file => file.text().then(t => { datei = t; restoreAsk(); }, () => backupDone(false));
  const wachhalten = async () => { // iOS gibt die Sperre beim Verlassen der App von selbst frei
    if (!wach || lock || holt || document.hidden || !navigator.wakeLock) return;
    holt = true;
    try {
      const l = lock = await navigator.wakeLock.request('screen');
      l.addEventListener('release', () => { if (lock === l) lock = null; });
      if (!wach) l.release();
    } catch { /* dann geht der Bildschirm eben aus */ }
    holt = false;
  };
  window.Speicher = {
    web: true,
    get: k => localStorage.getItem(k),
    set(k, v) { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); },
    wach(an) { wach = an; if (an) wachhalten(); else if (lock) lock.release(); },
    // Gleiches Dateiformat wie Android, Sicherungen lassen sich also zwischen beiden austauschen
    sichern(name) {
      const file = new File([JSON.stringify({ app: 'raetselheft', format: 1, data: { ...localStorage } })], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).then(() => backupDone(true), e => { if (e.name !== 'AbortError') backupDone(false); });
        return;
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    },
    oeffnen() {
      const alt = document.getElementById('datei'); if (alt) alt.remove();
      const i = document.createElement('input'); i.type = 'file'; i.id = 'datei'; i.hidden = true;
      i.onchange = () => { if (i.files[0]) merken(i.files[0]); i.remove(); };
      document.body.append(i); i.click();
    },
    geladen() { const t = datei; datei = null; return t; },
    ersetzen(json) {
      const alt = { ...localStorage }, fuellen = o => { localStorage.clear(); for (const k in o) localStorage.setItem(k, o[k]); };
      try { fuellen(JSON.parse(json)); } catch { fuellen(alt); } // kein Platz: alter Stand bleibt
    }
  };
  document.addEventListener('visibilitychange', wachhalten);
  addEventListener('gesturestart', e => e.preventDefault()); // kein Zoomen mit zwei Fingern
  addEventListener('focusout', () => scrollTo(0, 0)); // nach der Tastatur wieder an den Anfang
  // Ton muss direkt im ersten Tippen starten; „ambient“ folgt dem Stummschalter und lässt Musik weiterlaufen
  if (navigator.audioSession) navigator.audioSession.type = 'ambient';
  addEventListener('click', () => { if (!audio && load('sound', true)) { audio = new AudioContext(); audio.resume().catch(() => {}); } }, true);

  addEventListener('load', () => {
    if (navigator.serviceWorker) {
      const neu = !navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').catch(() => {});
      if (neu && navigator.standalone) navigator.serviceWorker.ready.then(() => { if (!run && sheet.hidden) openSheet('Bereit für unterwegs', 'Alles ist auf dem iPhone gespeichert. Ab jetzt brauchst du kein Internet mehr.', [['Los geht’s', () => {}, 'main']]); });
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    // Safari und Home-Bildschirm haben getrennte Spielstände, deshalb gleich am Anfang hinweisen
    if (navigator.standalone === false && navigator.maxTouchPoints > 1 && sheet.hidden) openSheet('Auf den Home-Bildschirm', 'Tippe in Safari auf <b>Teilen</b>, in neueren Versionen erst auf die drei Punkte. Wähle dann <b>Zum Home-Bildschirm</b> und tippe auf <b>Hinzufügen</b>. Öffne das Rätselheft danach einmal mit Internet über das neue Symbol. Ab dann geht es auch ohne. Was du hier im Browser spielst, wird nicht in die App übernommen.', [['Alles klar', () => {}, 'main']]);
  });
})();
