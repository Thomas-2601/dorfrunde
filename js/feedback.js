// Feedback an Supabase senden und im Admin-Bereich lesen. Ohne Konfiguration: Fallback auf Teilen/Kopieren.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const configured = () => !!(SUPABASE_URL && SUPABASE_KEY);
const base = () => SUPABASE_URL.replace(/\/$/, '');
const hdr = (token) => ({ apikey: SUPABASE_KEY, Authorization: 'Bearer ' + (token || SUPABASE_KEY), 'Content-Type': 'application/json' });

/** Schickt Feedback ab. Bremse: höchstens 1 Eintrag pro 30 s je Gerät. */
export async function sendFeedback({ type, game, text }) {
  const last = Number(localStorage.getItem('dr.fbLast') || 0);
  if (Date.now() - last < 30000) throw new Error('Bitte kurz warten, dann nochmal.');
  const r = await fetch(base() + '/rest/v1/feedback', {
    method: 'POST', headers: { ...hdr(), Prefer: 'return=minimal' },
    body: JSON.stringify({ kind: String(type).slice(0, 20), game: String(game || '').slice(0, 30), body: String(text).slice(0, 1000) }),
  });
  if (!r.ok) throw new Error('Senden fehlgeschlagen (' + r.status + ')');
  localStorage.setItem('dr.fbLast', String(Date.now()));
}

// ---- Admin (Anmeldung über Supabase Auth, Lesen nur mit gültigem Admin-Token) ----
let session = null;
export const adminIn = () => !!session;
export async function adminLogin(email, password) {
  const r = await fetch(base() + '/auth/v1/token?grant_type=password', { method: 'POST', headers: hdr(), body: JSON.stringify({ email, password }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(j.error_description || j.msg || 'Anmeldung fehlgeschlagen');
  session = j.access_token;
}
export const adminOut = () => { session = null; };
export async function adminList() {
  const r = await fetch(base() + '/rest/v1/feedback?select=*&order=created_at.desc&limit=200', { headers: hdr(session) });
  if (!r.ok) throw new Error('Lesen nicht erlaubt (' + r.status + ')');
  return r.json();
}
export async function adminDone(id, done) {
  await fetch(base() + '/rest/v1/feedback?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: hdr(session), body: JSON.stringify({ done }) });
}
export async function adminDelete(id) {
  await fetch(base() + '/rest/v1/feedback?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: hdr(session) });
}
