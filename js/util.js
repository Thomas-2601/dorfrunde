// Kleine Helfer, die Spiele und App gemeinsam nutzen. Kein DOM-Zugriff beim Import (Node-Tests!).
export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const rnd = (n) => Math.floor(Math.random() * n);
export const pick = (a) => a[rnd(a.length)];
export function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const uid = () => Math.random().toString(36).slice(2, 8);

const PLURAL = { Schluck: 'Schlücke', Punkt: 'Punkte' };
export const unitText = (n, unit = 'Schluck') => `${n} ${n === 1 ? unit : PLURAL[unit] || unit}`;

// Code-Alphabet ohne verwechselbare Zeichen (kein O/0, I/1)
export const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const makeCode = (len = 4) => Array.from({ length: len }, () => CODE_CHARS[rnd(CODE_CHARS.length)]).join('');
