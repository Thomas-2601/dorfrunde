// Verbindung und Sitzung: Host (Raum + Netz), Client (Beitreten), Aktionen senden, Bildschirm wachhalten.
import { Room } from '../room.js';
import { getGame } from '../games/index.js';
import { HostNet, ClientNet } from '../net.js';
import { esc, makeCode } from '../util.js';
import { sp } from '../spotify.js';
import { S, LS, toast, sheet, closeSheet, confetti } from './state.js';
import { sadTrombone, fanfare } from '../sound.js';
import { scoresSheet } from './sheets.js';
import { applyCustom } from '../games/content.js';
import { render } from './render.js';
import { joinSheet } from './sheets.js';

export function startHost(name, restore) {
  const room = restore ? Room.restore(restore) : new Room({ code: makeCode() });
  if (!restore) room.addPlayer({ name, host: true });
  S.role = 'host';
  applyCustom(LS.get('custom', {}));
  S.room = room;
  S.me = room.hostId;
  room.subscribe(onRoom);
  onRoom();
  keepAwake();
}
function setSpStatus(t) {
  if (S.spStatus === t) return;
  S.spStatus = t;
  if (S.snap) { S.lastHtml = ''; render(); }
}
export function runFx() {
  const r = S.room;
  const g = r.gameId && getGame(r.gameId);
  if (!g?.fx) return;
  if (!S.fx || S.fx.run !== r.run) S.fx = { run: r.run, st: {} };
  try { g.fx(r.gs, S.fx.st, { sp, toast, status: setSpStatus, sfx: { sad: sadTrombone, fanfare } }); } catch (e) { console.error(e); }
}
export function funStuff() {
  const r = S.room;
  // Wasser-Erinnerung nach jeweils ~25 getrunkenen Einheiten
  const total = Object.values(r.sips).reduce((a, b) => a + b, 0), t = Math.floor(total / 25);
  if (S.waterT === undefined) S.waterT = t;
  if (t > S.waterT) { S.waterT = t; toast('💧 Wasser-Pause! Alle trinken ein Glas Wasser.'); }
  // Konfetti + Fanfare, wenn ein Spiel zu Ende ist
  if (r.gameId && r.gs?.phase === 'end' && S.endRun !== r.run) { S.endRun = r.run; confetti(); fanfare(); navigator.vibrate?.([60, 40, 120]); }
}
function partyEndCheck() {
  const r = S.room;
  if (r.partyEnded && !S.pEnd) { S.pEnd = true; confetti(); fanfare(); scoresSheet(); } else if (!r.partyEnded) S.pEnd = false;
}
function onRoom() {
  runFx();
  funStuff();
  partyEndCheck();
  S.snap = S.room.snapshot(S.me);
  S.net?.broadcast((pid) => S.room.snapshot(pid));
  LS.set('host', S.room.toSave());
  render();
}
export async function openNet() {
  if (S.net && S.netStatus === 'open') return true;
  S.net?.close();
  const room = S.room;
  const net = new HostNet(room.code, {
    join: (m) => room.joinPhone({ id: typeof m.pid === 'string' ? m.pid : undefined, name: String(m.name || '') })?.id,
    joined: () => onRoom(),
    act: (pid, a) => room.dispatch(pid, a),
    leave: (pid) => room.setOnline(pid, false),
    status: (s) => { S.netStatus = s; render(); },
    codeChanged: (c) => { room.code = c; },
  });
  S.net = net;
  try {
    await net.open();
    room.code = net.code;
    room.emit();
    return true;
  } catch {
    net.close();
    S.net = null;
    return false;
  }
}

export async function doJoin(code, name) {
  code = code.trim().toUpperCase();
  const saved = LS.get('client');
  const pid = saved?.code === code ? saved.pid : undefined;
  const net = new ClientNet({
    snap: (s) => { S.snap = s; render(); },
    status: (s) => { S.conn = s; render(); },
    kick: () => { toast('Du wurdest vom Host entfernt.'); leave(true); },
  });
  sheet(`<h2>Verbinde …</h2><p class="muted">Raum ${esc(code)}</p>`);
  let newPid;
  try {
    newPid = await net.connect(code, name, pid);
  } catch (e) {
    net.close();
    const msg = { 'not-found': 'Raum nicht gefunden. Stimmt der Code? Läuft die App beim Host noch?', timeout: 'Keine Antwort vom Host. Prüfe deine Verbindung.', full: 'Der Raum ist voll.', network: 'Verbindung zum Vermittlungsserver fehlgeschlagen.' }[e.message] || 'Verbindung fehlgeschlagen.';
    joinSheet(code);
    toast(msg);
    return;
  }
  S.role = 'client';
  S.net = net;
  S.me = newPid;
  S.conn = 'open';
  LS.set('client', { code, pid: newPid, name, t: Date.now() });
  LS.set('name', name);
  closeSheet();
  try { history.replaceState(null, '', location.pathname); } catch {}
  keepAwake();
  render();
}

export function leave(silent) {
  if (S.role === 'host') { S.room = null; LS.del('host'); }
  else LS.del('client');
  S.net?.close();
  S.net = null; S.role = null; S.snap = null; S.me = null; S.conn = 'idle'; S.netStatus = 'idle'; S.run = -1;
  closeSheet();
  render();
}

// ---------- Aktionen ----------
export function sendAction(a) {
  if (S.role === 'host') S.room.dispatch(S.hot ? S.hot.id : S.me, a);
  else if (S.role === 'client') S.net?.send(a);
}
export function fireAct(el, ts) {
  let a;
  try { a = { type: el.dataset.act, ...JSON.parse(el.dataset.p || '{}') }; } catch { return; }
  if (el.hasAttribute('data-num')) a.n = Number(S.local.num || NaN); // Zahl vom Ziffernblock
  if (el.dataset.txt) { a.t = String(S.local[el.dataset.txt] || '').trim(); if (a.t.length < 3) return; S.local[el.dataset.txt] = ''; }
  if (el.hasAttribute('data-fast')) {
    // Reaktionszeit relativ zum Moment, in dem "Grün" angezeigt wurde (siehe ampel.js: local.t0)
    const ms = S.local.t0 ? Math.round(ts - S.local.t0) : 0;
    a.ms = Number.isFinite(ms) ? ms : 0;
    el.classList.add('pressed');
  }
  sendAction(a);
  if (el.hasAttribute('data-num')) S.local.num = ''; // Eingabe des Vorgängers darf nicht stehen bleiben
}

let wake = null;
export async function keepAwake() {
  try { if (!wake || wake.released) wake = await navigator.wakeLock?.request('screen'); } catch {}
}
