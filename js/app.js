// UI-Shell: Startseite, Lobby, Einladung (QR), Spielrahmen. Spiele selbst liegen in js/games/.
import { Room } from './room.js';
import { GAMES, IDEAS, getGame } from './games/index.js';
import { HostNet, ClientNet } from './net.js';
import { $, esc, unitText, makeCode } from './util.js';

const S = { role: null, room: null, net: null, netStatus: 'idle', snap: null, me: null, local: {}, run: -1, conn: 'idle', lastHtml: '', installEvt: null };
const LS = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem('dr.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('dr.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('dr.' + k); } catch {} },
};
const attr = (o) => esc(JSON.stringify(o));
const LEVELS = [[1, '😇 Harmlos'], [2, '😏 Normal'], [3, '🔥 Scharf']];

// ---------- Rendering ----------
function render() {
  let html;
  if (!S.role) html = homeHtml();
  else if (S.snap?.gameId) html = gameHtml();
  else html = lobbyHtml();
  if (html !== S.lastHtml) {
    $('#screen').innerHTML = html;
    S.lastHtml = html;
  }
}

function banner() {
  if (S.role === 'client' && S.conn !== 'open')
    return `<div class="banner warn">📡 Verbindung verloren – verbinde neu … <button data-do="retry">Jetzt versuchen</button></div>`;
  if (S.role === 'host' && S.net && S.netStatus === 'connecting') return `<div class="banner warn">📡 Verbinde mit dem Vermittler …</div>`;
  return '';
}

function homeHtml() {
  const savedHost = LS.get('host');
  const savedClient = LS.get('client');
  const resume = [];
  if (savedHost?.players?.length)
    resume.push(`<button class="resume" data-do="resumeHost">▶️ Eigene Runde fortsetzen <small>Raum ${esc(savedHost.code)} · ${savedHost.players.length} Spieler</small></button>`);
  if (savedClient && Date.now() - savedClient.t < 6 * 3600e3)
    resume.push(`<button class="resume" data-do="resumeClient">▶️ Zurück in Raum ${esc(savedClient.code)} <small>als ${esc(savedClient.name)}</small></button>`);
  return `<div class="home">
    <div class="logo">🍻</div><h1>Dorfrunde</h1>
    <p class="sub">Die Saufspiele-Sammlung fürs Dorffest.<br>Ein Handy reicht – oder alle machen mit.</p>
    <div class="stack">
      ${resume.join('')}
      <button class="btn big" data-do="hostSheet">🍻 Neue Runde starten</button>
      <button class="btn big alt" data-do="joinSheet">📲 Runde beitreten</button>
      ${S.installEvt ? `<button class="btn" data-do="install">⬇️ App installieren</button>` : ''}
    </div>
    <div class="games-preview">${GAMES.map((g) => `<span>${g.emoji} ${esc(g.name)}</span>`).join('')}</div>
    <p class="fine">Ab 18. Trinkt verantwortungsvoll, fahrt nicht selbst und lasst jeden aussteigen, der nicht mehr will.<br>Tipp: Auf dem iPhone über „Teilen → Zum Home-Bildschirm“ installieren.</p>
  </div>`;
}

function lobbyHtml() {
  const snap = S.snap;
  const host = S.role === 'host';
  const players = snap.players
    .map((p) => `<span class="pchip ${p.online ? '' : 'off'}">${p.host ? '👑' : p.phone ? '📱' : '👤'} ${esc(p.name)}${p.id === S.me ? ' (du)' : ''}${host && !p.host ? `<button data-do="rm" data-arg="${p.id}" aria-label="entfernen">×</button>` : ''}</span>`)
    .join('');
  const phones = snap.players.filter((p) => p.phone && !p.host && p.online).length;
  const seg = (items, cur, key) => items.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-do="set" data-arg='${attr({ [key]: v })}'>${l}</button>`).join('');

  let top = `<div class="topbar"><div class="brand">🍻 Dorfrunde</div><div class="gbtns"><button class="ibtn" data-do="scores" aria-label="Stand">📊</button><button class="ibtn" data-do="leave" aria-label="Verlassen">🚪</button></div></div>${banner()}`;
  let body = `<section class="panel"><div class="row-between"><h3>Spieler (${snap.players.length})</h3>${host ? `<button class="mini" data-do="addSheet">＋ Ohne Handy</button>` : ''}</div><div class="plist">${players}</div>
    ${host ? `<div class="invite-row">${S.net && S.netStatus === 'open' ? `<button class="btn" data-do="invite">📲 Raum ${esc(snap.code)} · ${phones} Handy${phones === 1 ? '' : 's'} verbunden</button>` : `<button class="btn" data-do="invite">📲 Handys einladen (QR-Code)</button>`}</div>` : ''}</section>`;
  if (!host) {
    body += `<section class="panel center"><h3>⏳ Warte auf den Host …</h3><p class="muted">Der Host wählt gleich ein Spiel. Lass dieses Fenster geöffnet.</p></section>`;
  } else {
    body += `<section class="panel"><div class="seg2"><span>Einheit</span><div class="seg">${seg([['Schluck', '🍺 Schlücke'], ['Punkt', '⭐ Punkte']], snap.settings.unit, 'unit')}</div></div>
      <div class="seg2"><span>Schärfe</span><div class="seg">${seg(LEVELS, snap.settings.level, 'level')}</div></div></section>
      <h3 class="h-games">Spiele</h3><div class="gamegrid">${GAMES.map((g) => {
        const chk = S.room.canStart(g.id);
        const meta = g.phones === 'required' ? '📱 Handys nötig' : g.phones === 'optional' ? '📱 Handys optional' : '1 Handy reicht';
        return `<button class="gamecard ${chk.ok ? '' : 'dim'}" style="--c:${g.color}" data-do="game" data-arg="${g.id}"><span class="ge">${g.emoji}</span><b>${esc(g.name)}</b><small>${esc(g.tagline)}</small><em>${meta} · ab ${g.min}</em></button>`;
      }).join('')}</div>
      <h3 class="h-games">Demnächst</h3><div class="ideas">${IDEAS.map((i) => `<div class="idea"><span>${i.emoji}</span><div><b>${esc(i.name)}</b><small>${esc(i.text)}</small></div></div>`).join('')}</div>`;
  }
  return `${top}<div class="lobby">${body}<p class="fine">Ab 18 · Trinkt verantwortungsvoll · Niemand muss mittrinken – „Punkte“ gehen auch.</p></div>`;
}

function makeUi(snap) {
  return {
    me: S.me, isHost: S.role === 'host', hostId: snap.hostId, ids: snap.gp, settings: snap.settings, opts: snap.opts, sips: snap.sips,
    name: (id) => snap.players.find((p) => p.id === id)?.name ?? '?',
    u: (n) => unitText(n, snap.settings.unit),
    local: S.local,
    vibrate: (ms) => navigator.vibrate?.(ms),
    send: (a) => sendAction(a),
    later: (ms, fn) => setTimeout(fn, ms),
  };
}

function gameHtml() {
  const snap = S.snap;
  const g = getGame(snap.gameId);
  if (!g) return `<div class="center-col"><p>Unbekanntes Spiel</p></div>`;
  if (S.run !== snap.run) { S.run = snap.run; S.local = {}; }
  const view = g.view(snap.gs, makeUi(snap));
  return `<div class="topbar"><div class="gtitle">${g.emoji} ${esc(g.name)}</div><div class="gbtns">
    <button class="ibtn" data-do="rules" data-arg="${g.id}" aria-label="Regeln">📖</button><button class="ibtn" data-do="scores" aria-label="Stand">📊</button>
    ${S.role === 'host' ? `<button class="ibtn" data-do="stop" aria-label="Spiel beenden">⏹</button>` : ''}</div></div>${banner()}<div class="game g-${g.id}">${view}</div>`;
}

// ---------- Sheets / Toast ----------
function sheet(html) {
  $('#sheet .panel-body').innerHTML = html;
  $('#sheet').hidden = false;
  document.body.classList.add('modal');
}
function closeSheet() {
  $('#sheet').hidden = true;
  document.body.classList.remove('modal');
}
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 3200);
}

const nameField = (id = 'f-name') => `<label class="lbl">Dein Name</label><input id="${id}" maxlength="16" autocomplete="nickname" placeholder="z. B. Hannes" value="${esc(LS.get('name', ''))}">`;

function rulesSheet(id) {
  const g = getGame(id);
  sheet(`<h2>${g.emoji} ${esc(g.name)}</h2><p class="muted">${esc(g.tagline)}</p><ol class="rules">${g.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol><button class="btn" data-do="close">Schließen</button>`);
}
function gameSheet(id) {
  const g = getGame(id);
  const chk = S.room.canStart(id);
  const sets = (g.settings || []).map((s) => `<div class="setrow"><span>${esc(s.label)}</span><div class="seg gset" data-gset="${s.key}">${s.options.map((o) => `<label><input type="radio" name="gs-${s.key}" value="${esc(o.v)}" ${o.v === s.def ? 'checked' : ''}><span>${esc(o.l)}</span></label>`).join('')}</div></div>`).join('');
  const need = g.phones === 'required' ? 'Alle Mitspieler brauchen ein eigenes Handy (mit der App verbunden).' : g.phones === 'optional' ? 'Läuft auf einem Handy; mit Handys der anderen noch besser.' : 'Ein Handy reicht.';
  sheet(`<h2>${g.emoji} ${esc(g.name)}</h2><p class="muted">${esc(g.tagline)}</p><p class="note">${need} ${g.min}–${g.max || '∞'} Spieler.</p>
    <ol class="rules">${g.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>${sets}
    ${chk.ok ? '' : `<p class="warn-t">⚠️ ${esc(chk.reason)}</p>`}
    <button class="btn big" ${chk.ok ? '' : 'disabled'} data-do="start" data-arg="${g.id}">Los geht’s!</button>`);
}
function scoresSheet() {
  const snap = S.snap;
  const rows = [...snap.players].sort((a, b) => (snap.sips[b.id] || 0) - (snap.sips[a.id] || 0))
    .map((p, i) => `<li><span>${i === 0 && (snap.sips[p.id] || 0) > 0 ? '🏆' : ''} ${esc(p.name)}</span><span>${unitText(snap.sips[p.id] || 0, snap.settings.unit)}</span></li>`).join('');
  sheet(`<h2>📊 Trink-Statistik</h2><ul class="rank">${rows}</ul>${S.role === 'host' ? `<button class="btn" data-do="resetScores">Zurücksetzen</button>` : ''}<button class="btn alt" data-do="close">Schließen</button>`);
}
async function inviteSheet() {
  sheet(`<h2>📲 Handys einladen</h2><p class="muted">Verbinde …</p>`);
  const ok = await openNet();
  if (!ok) return sheet(`<h2>📲 Handys einladen</h2><p class="warn-t">Der Vermittlungsserver ist gerade nicht erreichbar (oder du bist offline). Alle Spiele ohne Handy-Pflicht gehen trotzdem – oder versuch es gleich nochmal.</p><button class="btn" data-do="invite">Nochmal versuchen</button><button class="btn alt" data-do="close">Schließen</button>`);
  const code = S.room.code;
  const url = `${location.origin}${location.pathname}#join=${code}`;
  let svg = '';
  try {
    const qr = window.qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    svg = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  } catch {}
  sheet(`<h2>📲 Handys einladen</h2><div class="qr">${svg}</div><div class="code">${esc(code)}</div>
    <p class="muted">QR-Code scannen oder in der App „Runde beitreten“ und den Code eingeben. Alle im selben WLAN oder mit Mobilfunk – egal.</p>
    <button class="btn" data-do="share" data-arg="${esc(url)}">🔗 Link teilen</button><button class="btn alt" data-do="close">Fertig</button>`);
}

// ---------- Host ----------
function startHost(name, restore) {
  const room = restore ? Room.restore(restore) : new Room({ code: makeCode() });
  if (!restore) room.addPlayer({ name, host: true });
  S.role = 'host';
  S.room = room;
  S.me = room.hostId;
  room.subscribe(onRoom);
  onRoom();
  keepAwake();
}
function onRoom() {
  S.snap = S.room.snapshot(S.me);
  S.net?.broadcast((pid) => S.room.snapshot(pid));
  LS.set('host', S.room.toSave());
  render();
}
async function openNet() {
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

// ---------- Client ----------
async function doJoin(code, name) {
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
function joinSheet(code = '') {
  sheet(`<h2>📲 Runde beitreten</h2>${nameField()}<label class="lbl">Raum-Code</label>
    <input id="f-code" class="codein" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="ABCD" value="${esc(code)}">
    <button class="btn big" data-do="join">Beitreten</button><button class="btn alt" data-do="close">Abbrechen</button>`);
}

function leave(silent) {
  if (S.role === 'host') { S.room = null; LS.del('host'); }
  else LS.del('client');
  S.net?.close();
  S.net = null; S.role = null; S.snap = null; S.me = null; S.conn = 'idle'; S.netStatus = 'idle'; S.run = -1;
  closeSheet();
  render();
}

// ---------- Aktionen ----------
function sendAction(a) {
  if (S.role === 'host') S.room.dispatch(S.me, a);
  else if (S.role === 'client') S.net?.send(a);
}
function fireAct(el, ts) {
  let a;
  try { a = { type: el.dataset.act, ...JSON.parse(el.dataset.p || '{}') }; } catch { return; }
  if (el.hasAttribute('data-num')) a.n = Number(S.local.num || NaN); // Zahl vom Ziffernblock
  if (el.hasAttribute('data-fast')) {
    // Reaktionszeit relativ zum Moment, in dem "Grün" angezeigt wurde (siehe ampel.js: local.t0)
    const ms = S.local.t0 ? Math.round(ts - S.local.t0) : 0;
    a.ms = Number.isFinite(ms) ? ms : 0;
    el.classList.add('pressed');
  }
  sendAction(a);
}

const CMD = {
  close: closeSheet,
  hostSheet() {
    sheet(`<h2>🍻 Neue Runde</h2>${nameField()}<button class="btn big" data-do="host">Los geht’s</button><button class="btn alt" data-do="close">Abbrechen</button>`);
  },
  host() {
    const name = $('#f-name').value.trim();
    if (!name) return toast('Bitte gib deinen Namen ein.');
    LS.set('name', name);
    closeSheet();
    startHost(name);
  },
  resumeHost() { startHost('', LS.get('host')); },
  resumeClient() { const c = LS.get('client'); doJoin(c.code, c.name); },
  joinSheet() { joinSheet(); },
  join() {
    const name = $('#f-name').value.trim();
    const code = $('#f-code').value.trim();
    if (!name) return toast('Bitte gib deinen Namen ein.');
    if (code.length < 4) return toast('Der Code hat 4 Buchstaben.');
    doJoin(code, name);
  },
  retry() { S.net?.retryNow?.(); S.net?.reconnectIfNeeded?.(); },
  addSheet() {
    sheet(`<h2>👤 Spieler ohne Handy</h2><p class="muted">Für Spiele, die auf einem Handy laufen (z. B. „Ich hab noch nie“).</p>
      <input id="f-local" maxlength="16" placeholder="Name"><button class="btn big" data-do="addLocal">Hinzufügen</button><button class="btn alt" data-do="close">Fertig</button>`);
    setTimeout(() => $('#f-local')?.focus(), 50);
  },
  addLocal() {
    const el = $('#f-local');
    const name = el.value.trim();
    if (!name) return;
    if (!S.room.addPlayer({ name, phone: false })) toast('Maximal 16 Spieler.');
    el.value = '';
    el.focus();
    toast(`${name} ist dabei`);
  },
  rm(id) { S.room.removePlayer(id); S.net?.kick(id); },
  set(arg) { S.room.setSettings(JSON.parse(arg)); },
  invite: inviteSheet,
  async share(url) {
    if (navigator.share) { try { await navigator.share({ title: 'Dorfrunde', text: 'Komm in meine Dorfrunde!', url }); return; } catch {} }
    try { await navigator.clipboard.writeText(url); toast('Link kopiert'); } catch { toast(url); }
  },
  game: gameSheet,
  rules: rulesSheet,
  start(id) {
    const opts = {};
    for (const grp of document.querySelectorAll('#sheet [data-gset]')) {
      const v = grp.querySelector('input:checked')?.value;
      if (v !== undefined) opts[grp.dataset.gset] = /^\d+$/.test(v) ? Number(v) : v;
    }
    const r = S.room.startGame(id, opts);
    if (!r.ok) return toast(r.reason);
    closeSheet();
  },
  stop() {
    sheet(`<h2>Spiel beenden?</h2><p class="muted">Alle landen wieder in der Lobby.</p><button class="btn big" data-do="stopYes">Ja, beenden</button><button class="btn alt" data-do="close">Weiterspielen</button>`);
  },
  stopYes() { closeSheet(); S.room.stopGame(); },
  scores: scoresSheet,
  resetScores() { S.room.resetSips(); scoresSheet(); },
  leave() {
    const host = S.role === 'host';
    sheet(`<h2>${host ? 'Runde beenden?' : 'Raum verlassen?'}</h2><p class="muted">${host ? 'Alle Verbindungen werden getrennt und die Spielerliste gelöscht.' : 'Du kannst über „Zurück in Raum“ wieder rein.'}</p>
      <button class="btn big" data-do="leaveYes">${host ? 'Runde beenden' : 'Verlassen'}</button><button class="btn alt" data-do="close">Abbrechen</button>`);
  },
  leaveYes() { leave(); },
  async install() { S.installEvt?.prompt(); S.installEvt = null; render(); },
};

document.addEventListener('pointerdown', (e) => {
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
  if (e.target.id === 'f-code') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('#f-name,#f-code,#f-local')) {
    const btn = $('#sheet .btn.big');
    btn?.click();
  }
});

// ---------- Plattform ----------
let wake = null;
async function keepAwake() {
  try { if (!wake || wake.released) wake = await navigator.wakeLock?.request('screen'); } catch {}
}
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
const m = location.hash.match(/join=([A-Za-z]{4})/);
if (m && LS.get('age18')) joinSheet(m[1].toUpperCase());
if (!LS.get('age18')) {
  sheet(`<h2>🔞 Ab 18</h2><p class="muted">Dorfrunde ist ein Trinkspiel für Erwachsene. Trink nur, wenn du magst, nie zu viel, und steig nicht ins Auto. Du kannst jederzeit auf „Punkte“ umstellen.</p><button class="btn big" data-do="age">Bin 18 und verstanden</button>`);
  CMD.age = () => { LS.set('age18', 1); closeSheet(); if (m) joinSheet(m[1].toUpperCase()); };
}
window.__dr = { S, CMD }; // zum Debuggen
