// UI-Shell: Startseite, Lobby, Einladung (QR), Spielrahmen. Spiele selbst liegen in js/games/.
import { Room, scaleN, INTENSITIES } from './room.js';
import { GAMES, IDEAS, getGame } from './games/index.js';
import { HostNet, ClientNet } from './net.js';
import { $, esc, unitText, makeCode } from './util.js';
import { BOOK } from './rulebook.js';
import { sp } from './spotify.js';

const S = { hot: null, wheel: null, role: null, room: null, net: null, netStatus: 'idle', snap: null, me: null, local: {}, run: -1, conn: 'idle', lastHtml: '', installEvt: null };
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
      <button class="btn" data-do="spotifySheet">🎵 Spotify für Song-Raten</button>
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
      <div class="seg2"><span>Schärfe der Karten</span><div class="seg">${seg(LEVELS, snap.settings.level, 'level')}</div></div>
      <div class="seg2"><span>Schluck-Härte</span><div class="seg">${seg(INTENSITIES, snap.settings.intensity || 1, 'intensity')}</div></div></section>
      <div class="toolrow"><button data-do="random">🎲<br>Zufall</button><button data-do="wheel">🎡<br>Glücksrad</button><button data-do="mixSheet">🎉<br>Spielemix</button><button data-do="book">📚<br>Regelbuch</button><button data-do="spotifySheet">🎵<br>Spotify</button></div>
      <h3 class="h-games">Spiele</h3><div class="gamegrid">${GAMES.map((g) => {
        const chk = S.room.canStart(g.id);
        const meta = g.hotseat || g.seq ? '📱 1 oder mehr Handys' : g.phones === 'required' ? '📱 Handys nötig' : g.phones === 'optional' ? '📱 Handys optional' : '1 Handy reicht';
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
    u: (n) => unitText(scaleN(n, snap.settings.intensity || 1), snap.settings.unit),
    n: (n) => scaleN(n, snap.settings.intensity || 1),
    local: S.local,
    vibrate: (ms) => navigator.vibrate?.(ms),
    send: (a) => sendAction(a),
    later: (ms, fn) => setTimeout(fn, ms),
  };
}

/** Ein-Handy-Modus: Wer gerade geheim eingeben muss und am Host-Handy sitzt (ohne eigenes Handy oder der Host selbst) */
function hotseatId(snap, g) {
  if (S.role !== 'host' || !g.pending || !S.room.hasLocal()) return null;
  const dev = S.room.pendingIds().filter((id) => {
    const p = snap.players.find((x) => x.id === id);
    return p && (!p.phone || p.id === snap.hostId);
  });
  return dev[0] || null;
}
function gameHtml() {
  const snap = S.snap;
  const g = getGame(snap.gameId);
  if (!g) return `<div class="center-col"><p>Unbekanntes Spiel</p></div>`;
  if (S.run !== snap.run) { S.run = snap.run; S.local = {}; S.hot = null; }
  const hid = hotseatId(snap, g);
  if (S.hot && S.hot.id !== hid) S.hot = null;
  let view;
  if (hid && !S.hot) {
    const nm = esc(snap.players.find((p) => p.id === hid)?.name ?? '?');
    view = `<div class="center-col cover"><div class="logo">📱</div><h2>Gib das Handy an</h2><div class="covername">${nm}</div><p class="muted">Nur ${nm} schaut jetzt auf den Bildschirm!</p><button class="btn big" data-do="unlock" data-arg="${hid}">Ich bin ${nm}</button></div>`;
  } else if (hid) {
    const own = S.room.snapshot(hid);
    const ui = makeUi(own);
    ui.me = hid;
    ui.isHost = false;
    view = g.view(own.gs, ui);
  } else view = g.view(snap.gs, makeUi(snap));
  const mix = snap.mix;
  return `<div class="topbar"><div class="gtitle">${g.emoji} ${esc(g.name)}${mix ? ` <small class="muted">${mix.i}/${mix.n}</small>` : ''}</div><div class="gbtns">
    <button class="ibtn" data-do="rules" data-arg="${g.id}" aria-label="Regeln">📖</button><button class="ibtn" data-do="scores" aria-label="Stand">📊</button>
    ${S.role === 'host' ? `${mix ? `<button class="ibtn" data-do="mixNext" aria-label="Nächstes Spiel">⏭</button>` : ''}<button class="ibtn" data-do="stop" aria-label="Spiel beenden">⏹</button>` : ''}</div></div>${banner()}<div class="game g-${g.id}">${view}</div>`;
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
  const need = g.hotseat ? 'Ein Handy reicht (wird bei geheimen Eingaben weitergereicht) – mit eigenen Handys geht es auch.' : g.seq ? 'Alle parallel auf eigenen Handys oder nacheinander an einem Handy.' : g.phones === 'required' ? 'Alle Mitspieler brauchen ein eigenes Handy (mit der App verbunden).' : g.phones === 'optional' ? 'Läuft auf einem Handy; mit Handys der anderen noch besser.' : 'Ein Handy reicht.';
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
function runFx() {
  const r = S.room;
  const g = r.gameId && getGame(r.gameId);
  if (!g?.fx) return;
  if (!S.fx || S.fx.run !== r.run) S.fx = { run: r.run, st: {} };
  try { g.fx(r.gs, S.fx.st, { sp, toast }); } catch (e) { console.error(e); }
}
function onRoom() {
  runFx();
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
  if (S.role === 'host') S.room.dispatch(S.hot ? S.hot.id : S.me, a);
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

function wheelSvg(items) {
  const n = items.length, step = 360 / n, R = 96;
  const P = (a, r) => [100 + r * Math.sin((a * Math.PI) / 180), 100 - r * Math.cos((a * Math.PI) / 180)];
  const colors = ['#ef4444', '#f59e0b', '#22c55e', '#06b6d4', '#8b5cf6', '#ec4899', '#3b82f6', '#84cc16'];
  const slices = items.map((it, i) => {
    const [x1, y1] = P(i * step, R), [x2, y2] = P((i + 1) * step, R), mid = (i + 0.5) * step, [tx, ty] = P(mid, n > 12 ? 74 : 62);
    const lbl = n > 12 ? (it.emoji || it.label.slice(0, 3)) : (it.emoji ? it.emoji + ' ' : '') + (it.label.length > 11 ? it.label.slice(0, 10) + '…' : it.label);
    const fs = n > 16 ? 9 : n > 12 ? 11 : n > 8 ? 8 : 10;
    const path = n === 1 ? `<circle cx="100" cy="100" r="${R}" fill="${colors[0]}"/>` : `<path d="M100 100 L${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 ${step > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z" fill="${colors[i % colors.length]}" stroke="#14091f" stroke-width="1"/>`;
    return `${path}<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" font-size="${fs}" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="middle" transform="rotate(${mid - 90 + (mid > 180 ? 180 : 0)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${esc(lbl)}</text>`;
  });
  return `<svg viewBox="0 0 200 200" class="wheel-svg">${slices.join('')}<circle cx="100" cy="100" r="9" fill="#14091f"/></svg>`;
}
function wheelItems(mode) {
  if (mode === 'players') return S.snap.players.filter((p) => p.online).map((p) => ({ label: p.name, emoji: '👤', id: p.id }));
  if (mode === 'punish') {
    const u = (n) => unitText(scaleN(n, S.snap.settings.intensity || 1), S.snap.settings.unit);
    return [`${u(1)} trinken`, `${u(2)} trinken`, `${u(3)} trinken`, `${u(2)} verteilen`, 'Alle trinken', 'Trinkpause 😇', 'Ex! (Becher leer)', 'Nachbarn trinken', 'Wahrheit-Frage', 'Pflicht-Aufgabe'].map((l) => ({ label: l }));
  }
  return GAMES.filter((g) => S.room.canStart(g.id).ok).map((g) => ({ label: g.name, emoji: g.emoji, id: g.id }));
}
function wheelSheet(mode = 'games') {
  const items = wheelItems(mode);
  if (items.length < 2) return toast('Zu wenige Einträge für ein Rad.');
  S.wheel = { mode, items, rot: 0, busy: false };
  const tab = (m, l) => `<button class="${mode === m ? 'on' : ''}" data-do="wheelMode" data-arg="${m}">${l}</button>`;
  sheet(`<h2>🎡 Glücksrad</h2><div class="seg wheeltabs">${tab('games', '🎮 Spiel')}${tab('players', '👤 Wer trinkt?')}${tab('punish', '🍺 Strafe')}</div>
    <div class="wheel"><div class="pointer">▼</div><div id="wheel-rot">${wheelSvg(items)}</div></div><div id="wheel-res" class="wheel-res">Drück auf „Drehen“!</div>
    <button class="btn big" data-do="wheelSpin" id="wheel-btn">Drehen!</button><button class="btn alt" data-do="close">Schließen</button>`);
}

function spotifySheet() {
  const on = sp.ready();
  sheet(`<h2>🎵 Spotify (optional)</h2>
    <p class="muted">Nur für „Song-Raten“. Ohne Spotify spielt der Host die Songs selbst ab – die App zeigt Titel und Link.</p>
    <p class="note">Du brauchst <b>Spotify Premium</b> und eine eigene Spotify-App (kostenlos): developer.spotify.com/dashboard → „Create app“ → bei <b>Redirect URI</b> exakt diese Adresse eintragen:</p>
    <input id="f-redirect" readonly value="${esc(sp.redirectUri())}" onclick="this.select()">
    <label class="lbl">Client-ID deiner Spotify-App</label><input id="f-client" autocomplete="off" placeholder="z. B. 1a2b3c…" value="${esc(sp.clientId())}">
    <p class="muted">Status: ${on ? '✅ angemeldet' : '⚪ nicht angemeldet'}</p>
    ${on ? `<button class="btn" data-do="spTest">▶ Testsong abspielen</button><button class="btn alt" data-do="spOut">Abmelden</button>` : `<button class="btn big" data-do="spIn">Mit Spotify anmelden</button>`}
    <p class="muted">Hinweis: Die Anmeldung öffnet Spotify und lädt danach die App neu – am besten <b>vor</b> dem Start der Runde anmelden. Auf dem iPhone läuft der Ton über die Spotify-App (vorher einmal einen Song starten).</p>
    <button class="btn alt" data-do="close">Schließen</button>`);
}

const CMD = {
  close: closeSheet,
  spotifySheet,
  async spIn() {
    const id = $('#f-client').value.trim();
    if (!id) return toast('Bitte die Client-ID eintragen.');
    sp.setClientId(id);
    try { await sp.login(); } catch (e) { toast(e.message); }
  },
  spOut() { sp.logout(); spotifySheet(); },
  async spTest() {
    try {
      await sp.playQuery({ fielded: 'track:Dancing Queen artist:ABBA', plain: 'Dancing Queen ABBA' });
      sp.activate();
      toast('Läuft! 🎶');
    } catch (e) { toast(sp.friendly(e)); }
  },
  peek() { S.local.peek = !S.local.peek; S.lastHtml = ''; render(); },
  unlock(id) { S.hot = { id }; S.lastHtml = ''; render(); },
  random() {
    const id = S.room.randomGame();
    if (!id) return toast('Kein passendes Spiel gefunden.');
    gameSheet(id);
    toast('Zufall: ' + getGame(id).name + ' ' + getGame(id).emoji);
  },
  wheel() { wheelSheet('games'); },
  wheelMode(m) { wheelSheet(m); },
  wheelSpin() {
    const w = S.wheel;
    if (!w || w.busy) return;
    w.busy = true;
    const n = w.items.length, step = 360 / n, i = Math.floor(Math.random() * n);
    const jitter = (Math.random() - 0.5) * step * 0.7;
    w.rot += 360 * (5 + Math.floor(Math.random() * 3)) + (((360 - ((i + 0.5) * step + jitter)) - (w.rot % 360)) + 720) % 360;
    $('#wheel-rot').style.transform = `rotate(${w.rot}deg)`;
    $('#wheel-res').textContent = '…';
    navigator.vibrate?.(20);
    setTimeout(() => {
      w.busy = false;
      const it = w.items[i];
      const res = $('#wheel-res');
      if (!res) return;
      navigator.vibrate?.([40, 30, 80]);
      if (w.mode === 'games') res.innerHTML = `<b>${it.emoji} ${esc(it.label)}</b><br><button class="mini" data-do="game" data-arg="${it.id}">Spiel öffnen →</button>`;
      else if (w.mode === 'players') res.innerHTML = `<b>👉 ${esc(it.label)}</b> ist dran!`;
      else res.innerHTML = `<b>${esc(it.label)}</b>`;
      $('#wheel-btn').textContent = 'Nochmal drehen!';
    }, 4700);
  },
  mixSheet() {
    sheet(`<h2>🎉 Spielemix</h2><p class="muted">Die App wählt zufällige Spiele (kurze Runden) und reiht sie aneinander. Mit ⏭ oben geht es zum nächsten Spiel.</p>
      <div class="seg gset" data-gset="mix">${[3, 5, 8, 12].map((n) => `<label><input type="radio" name="mixn" value="${n}" ${n === 5 ? 'checked' : ''}><span>${n} Spiele</span></label>`).join('')}</div>
      <button class="btn big" data-do="mixStart">Mix starten</button><button class="btn alt" data-do="close">Abbrechen</button>`);
  },
  mixStart() {
    const n = Number(document.querySelector('#sheet [data-gset="mix"] input:checked')?.value) || 5;
    const r = S.room.startMix(n);
    if (!r.ok) return toast(r.reason || 'Konnte den Mix nicht starten');
    closeSheet();
  },
  mixNext() { S.room.nextMix(); },
  book() {
    sheet(`<h2>📚 Regelbuch</h2><p class="muted">Klassiker ohne App – für draußen.</p>${BOOK.map((b) => `<details class="book"><summary>${b.e} ${esc(b.n)}</summary><ul>${b.t.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`).join('')}<button class="btn" data-do="close">Schließen</button>`);
  },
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
sp.finishLogin().then((r) => { if (r) { toast(r.ok ? '🎵 Spotify verbunden!' : 'Spotify: ' + r.error); if (r.ok) spotifySheet(); } }).catch(() => {});
const m = location.hash.match(/join=([A-Za-z]{4})/);
if (m && LS.get('age18')) joinSheet(m[1].toUpperCase());
if (!LS.get('age18')) {
  sheet(`<h2>🔞 Ab 18</h2><p class="muted">Dorfrunde ist ein Trinkspiel für Erwachsene. Trink nur, wenn du magst, nie zu viel, und steig nicht ins Auto. Du kannst jederzeit auf „Punkte“ umstellen.</p><button class="btn big" data-do="age">Bin 18 und verstanden</button>`);
  CMD.age = () => { LS.set('age18', 1); closeSheet(); if (m) joinSheet(m[1].toUpperCase()); };
}
window.__dr = { S, CMD }; // zum Debuggen
