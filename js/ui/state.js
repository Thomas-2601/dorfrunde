// Gemeinsamer UI-Zustand und kleine Helfer (Sheets, Toast, lokaler Speicher).
import { $, esc } from '../util.js';

export const S = { hot: null, wheel: null, role: null, room: null, net: null, netStatus: 'idle', snap: null, me: null, local: {}, run: -1, conn: 'idle', lastHtml: '', installEvt: null, fx: null, spStatus: '' };
export const LS = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('dr.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('dr.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('dr.' + k); } catch {} },
};
export const attr = (o) => esc(JSON.stringify(o));

// ---------- Sheets / Toast ----------
export function sheet(html) {
  $('#sheet .panel-body').innerHTML = html;
  $('#sheet').hidden = false;
  document.body.classList.add('modal');
}
export function closeSheet() {
  $('#sheet').hidden = true;
  document.body.classList.remove('modal');
}
export let toastT;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 3200);
}

/** Bunte Schnipsel regnen lassen (Sieg-/Ende-Feier) */
export function confetti() {
  let box = $('#confetti');
  if (!box) { box = document.createElement('div'); box.id = 'confetti'; document.body.appendChild(box); }
  const colors = ['#ffb938', '#ff4fa3', '#35e07a', '#3b82f6', '#a855f7', '#ffd23f'];
  for (let i = 0; i < 70; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.background = colors[i % colors.length];
    p.style.animationDuration = 2.2 + Math.random() * 2 + 's';
    p.style.animationDelay = Math.random() * 0.6 + 's';
    box.appendChild(p);
    setTimeout(() => p.remove(), 5200);
  }
}
