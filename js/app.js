// Einstiegspunkt: verdrahtet Events, Plattform-Funktionen und Start. Die Logik liegt in js/ui/.
import { $ } from './util.js';
import { sp } from './spotify.js';
import { tone, TONES } from './sound.js';
import { S, LS, sheet, closeSheet, toast } from './ui/state.js';
import { render } from './ui/render.js';
import { CMD } from './ui/commands.js';
import { fireAct, keepAwake } from './ui/session.js';
import { joinSheet, spotifySheet } from './ui/sheets.js';

document.addEventListener('pointerdown', (e) => {
  const pad = e.target.closest('.pad:not(:disabled)'); // eigener Tipp auf eine Farbe: sofort der passende Ton
  if (pad) tone(TONES[Number(pad.dataset.tone)] || 330, 220);
  if (sp.ready()) sp.activate(); // Browser darf Spotify-Ton nur nach einer Berührung starten
  const cnt = e.target.closest('[data-count]'); // reiner Tipp-Zähler: bleibt lokal, kein Netzverkehr
  if (cnt && !cnt.disabled) {
    e.preventDefault();
    S.local.count = (S.local.count || 0) + 1;
    const c = cnt.querySelector('.cnt');
    if (c) c.textContent = S.local.count;
    return;
  }
  const el = e.target.closest('[data-fast]');
  if (!el || el.disabled) return;
  e.preventDefault();
  fireAct(el, e.timeStamp);
});
document.addEventListener('click', (e) => {
  if (e.target.id === 'sheet') return closeSheet();
  const key = e.target.closest('[data-key]'); // Ziffernblock: lokaler Zustand, wird erst beim Abschicken gesendet
  if (key) {
    let v = S.local.num || '';
    if (key.dataset.key === 'del') v = v.slice(0, -1);
    else if (v.length < 9) v += key.dataset.key;
    S.local.num = v;
    S.lastHtml = '';
    return render();
  }
  const el = e.target.closest('[data-act],[data-do]');
  if (!el || el.disabled || el.hasAttribute('data-fast')) return;
  if (el.dataset.do) CMD[el.dataset.do]?.(el.dataset.arg);
  else fireAct(el, e.timeStamp);
});
document.addEventListener('input', (e) => {
  if (e.target.dataset?.local) S.local[e.target.dataset.local] = e.target.value; // Texteingabe bleibt lokal bis zum Abschicken
  if (e.target.id === 'f-code') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
});
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details.settings')) S.setOpen = e.target.open; }, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('#f-name,#f-code,#f-local')) {
    const btn = $('#sheet .btn.big');
    btn?.click();
  }
});

// ---------- Plattform ----------
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !S.role) return;
  keepAwake();
  S.net?.reconnectIfNeeded?.();
  if (S.role === 'client' && S.conn !== 'open') S.net?.retryNow();
});
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvt = e; if (!S.role) render(); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('./sw.js').catch(() => {});

// ---------- Start ----------
render();
sp.finishLogin().then((r) => { if (r) { toast(r.ok ? '🎵 Spotify verbunden!' : 'Spotify: ' + r.error); if (r.ok) spotifySheet(); } }).catch(() => {});
const m = location.hash.match(/join=([A-Za-z]{4})/);
if (m && LS.get('age18')) joinSheet(m[1].toUpperCase());
if (!LS.get('age18')) {
  sheet(`<h2>🔞 Ab 18</h2><p class="muted">Dorfrunde ist ein Trinkspiel für Erwachsene. Trink nur, wenn du magst, nie zu viel, und steig nicht ins Auto. Du kannst jederzeit auf „Punkte“ umstellen.</p><button class="btn big" data-do="age">Bin 18 und verstanden</button>`);
  CMD.age = () => { LS.set('age18', 1); closeSheet(); if (m) joinSheet(m[1].toUpperCase()); };
}
if (/#admin/.test(location.hash) && LS.get('age18')) CMD.adminSheet();
window.__dr = { S, CMD }; // zum Debuggen
