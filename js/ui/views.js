// Reine HTML-Bausteine für Startseite, Lobby und Spielrahmen.
import { scaleN, INTENSITIES } from '../room.js';
import { GAMES, IDEAS, CATS, catOf, getGame } from '../games/index.js';
import { esc, unitText } from '../util.js';
import { sp } from '../spotify.js';
import { S, LS, attr } from './state.js';
import { sendAction } from './session.js';

const TAGLINES = ['Prost, ihr Helden!', 'Kurz, laut, lustig.', 'Heute wird nicht geschlafen.', 'Wasser nicht vergessen! 💧', 'Auf die Dorfgemeinschaft!', 'Eine Runde geht noch.', 'Niemand ist hier zum Aufpassen.'];
const TAGLINE = TAGLINES[Math.floor(Math.random() * TAGLINES.length)];
const LEVELS = [[1, '😇 Harmlos'], [2, '😏 Normal'], [3, '🔥 Scharf']];

export function banner() {
  if (S.role === 'client' && S.conn !== 'open')
    return `<div class="banner warn">📡 Verbindung verloren – verbinde neu … <button data-do="retry">Jetzt versuchen</button></div>`;
  if (S.role === 'host' && S.net && S.netStatus === 'connecting') return `<div class="banner warn">📡 Verbinde mit dem Vermittler …</div>`;
  return '';
}

export function homeHtml() {
  const savedHost = LS.get('host');
  const savedClient = LS.get('client');
  const resume = [];
  if (savedHost?.players?.length)
    resume.push(`<button class="resume" data-do="resumeHost">▶️ Eigene Runde fortsetzen <small>Raum ${esc(savedHost.code)} · ${savedHost.players.length} Spieler</small></button>`);
  if (savedClient && Date.now() - savedClient.t < 6 * 3600e3)
    resume.push(`<button class="resume" data-do="resumeClient">▶️ Zurück in Raum ${esc(savedClient.code)} <small>als ${esc(savedClient.name)}</small></button>`);
  return `<div class="home">
    <div class="logo">🍻</div><h1>Dorfrunde</h1>
    <p class="sub">Die Saufspiele-Sammlung fürs Dorffest.<br>Ein Handy reicht – oder alle machen mit.<br><b class="tagline">${TAGLINE}</b></p>
    <div class="stack">
      ${resume.join('')}
      <button class="btn big" data-do="hostSheet">🍻 Neue Runde starten</button>
      <button class="btn big alt" data-do="joinSheet">📲 Runde beitreten</button>
      <button class="btn" data-do="spotifySheet">🎵 Spotify für Song-Raten</button>
      ${S.installEvt ? `<button class="btn" data-do="install">⬇️ App installieren</button>` : ''}
    </div>
    <div class="games-preview">${GAMES.filter((g) => !g.hidden).map((g) => `<span>${g.emoji} ${esc(g.name)}</span>`).join('')}</div>
    <p class="fine">Ab 18. Trinkt verantwortungsvoll, fahrt nicht selbst und lasst jeden aussteigen, der nicht mehr will.<br><button class="linkbtn" data-do="feedbackSheet">💬 Feedback & Wünsche</button><br>Tipp: Auf dem iPhone über „Teilen → Zum Home-Bildschirm“ installieren.</p>
  </div>`;
}

export function lobbyHtml() {
  const snap = S.snap;
  const host = S.role === 'host';
  const players = snap.players
    .map((p) => `<span class="pchip ${p.online ? '' : 'off'}" style="border-color:${p.color || 'transparent'}"><i class="pdot" style="background:${p.color || '#888'}"></i>${p.host ? '👑' : p.phone ? '📱' : '👤'} ${esc(p.name)}${p.id === S.me ? ' (du)' : ''}${host && !p.host ? `<button data-do="rm" data-arg="${p.id}" aria-label="entfernen">×</button>` : ''}</span>`)
    .join('');
  const phones = snap.players.filter((p) => p.phone && !p.host && p.online).length;
  const seg = (items, cur, key) => items.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-do="set" data-arg='${attr({ [key]: v })}'>${l}</button>`).join('');

  const top = `<div class="topbar"><div class="brand">🍻 Dorfrunde</div><div class="gbtns"><button class="ibtn" data-do="scores" aria-label="Stand">📊</button><button class="ibtn" data-do="leave" aria-label="Verlassen">🚪</button></div></div>${banner()}`;
  const inviteLabel = S.net && S.netStatus === 'open' ? `📲 Raum ${esc(snap.code)} · ${phones} Handy${phones === 1 ? '' : 's'}` : '📲 Handys einladen';
  let body = `<section class="panel"><div class="row-between"><h3>Spieler <span class="count">${snap.players.length}</span></h3>${host ? `<div class="btnrow"><button class="mini" data-do="addSheet">＋ Ohne Handy</button><button class="mini hi" data-do="invite">${inviteLabel}</button></div>` : ''}</div><div class="plist">${players}</div></section>`;
  if (!host) {
    body += `<section class="panel center"><h3>⏳ Warte auf den Host …</h3><p class="muted">Der Host wählt gleich ein Spiel. Lass dieses Fenster geöffnet.</p></section>`;
  } else {
    const st = snap.settings;
    const short = (l) => String(l).split(' ').slice(1).join(' ');
    const summary = `${st.unit === 'Punkt' ? 'Punkte' : 'Schlücke'} · ${short((LEVELS.find((l) => l[0] === st.level) || LEVELS[1])[1])} · ${short((INTENSITIES.find((l) => l[0] === (st.intensity || 1)) || INTENSITIES[1])[1])}`;
    const f = S.filter || 'all';
    const list = GAMES.filter((g) => !g.hidden && (f === 'all' || catOf(g.id) === f));
    body += `<button class="partybtn" data-do="partySheet"><span>🎉</span><div><b>PARTY-MODUS</b><small>Rad dreht, Spiele & Überraschungen – du musst nur tippen</small></div></button><div class="toolrow"><button data-do="random">🎲<br>Zufall</button><button data-do="wheel">🎡<br>Glücksrad</button><button data-do="mixSheet">🎉<br>Spielemix</button><button data-do="book">📚<br>Regelbuch</button><button data-do="spotifySheet">🎵<br>Spotify</button><button data-do="customSheet">✏️<br>Eigenes</button><button data-do="teamSheet">👥<br>Teams</button><button data-do="boardSheet">🔊<br>Sounds</button><button data-do="guide">❓<br>So geht’s</button></div>
      <details class="panel settings" ${S.setOpen ? 'open' : ''}><summary><span>⚙️ Einstellungen</span><small>${summary}</small></summary>
        <div class="seg2"><span>Einheit</span><div class="seg">${seg([['Schluck', '🍺 Schlücke'], ['Punkt', '⭐ Punkte']], st.unit, 'unit')}</div></div>
        <div class="seg2"><span>Schärfe der Karten</span><div class="seg">${seg(LEVELS, st.level, 'level')}</div></div>
        <div class="seg2"><span>Schluck-Härte</span><div class="seg">${seg(INTENSITIES, st.intensity || 1, 'intensity')}</div></div></details>
      <h3 class="h-games">Spiele <span class="count">${list.length}</span></h3>
      <div class="filters">${CATS.map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-do="filter" data-arg="${k}">${l}</button>`).join('')}</div>
      <div class="gamegrid">${list.map((g) => {
        const chk = S.room.canStart(g.id);
        const meta = g.hotseat || g.seq ? '📱 1 oder mehr Handys' : g.phones === 'required' ? '📱 Handys nötig' : g.phones === 'optional' ? '📱 Handys optional' : '1 Handy reicht';
        return `<button class="gamecard ${chk.ok ? '' : 'dim'}" style="--c:${g.color}" data-do="game" data-arg="${g.id}"><span class="ge">${g.emoji}</span><b>${esc(g.name)}</b><small>${esc(g.tagline)}</small><em>${meta} · ab ${g.min}</em></button>`;
      }).join('')}</div>
      <h3 class="h-games">Demnächst</h3><div class="ideas">${IDEAS.map((i) => `<div class="idea"><span>${i.emoji}</span><div><b>${esc(i.name)}</b><small>${esc(i.text)}</small></div></div>`).join('')}</div>`;
  }
  return `${top}<div class="lobby">${body}<p class="fine"><button class="linkbtn" data-do="feedbackSheet">💬 Feedback & Wünsche</button><br>Ab 18 · Trinkt verantwortungsvoll · Niemand muss mittrinken – „Punkte“ gehen auch.</p></div>`;
}

function makeUi(snap) {
  return {
    me: S.me, isHost: S.role === 'host', hostId: snap.hostId, ids: snap.gp, settings: snap.settings, opts: snap.opts, sips: snap.sips,
    name: (id) => snap.players.find((p) => p.id === id)?.name ?? '?',
    color: (id) => snap.players.find((p) => p.id === id)?.color || '#888',
    phoneOf: (id) => !!snap.players.find((p) => p.id === id)?.phone,
    u: (n) => unitText(scaleN(n, snap.settings.intensity || 1), snap.settings.unit),
    n: (n) => scaleN(n, snap.settings.intensity || 1),
    local: S.local,
    vibrate: (ms) => navigator.vibrate?.(ms),
    send: (a) => sendAction(a),
    later: (ms, fn) => setTimeout(fn, ms),
    spReady: sp.ready(),
    spStatus: S.spStatus,
  };
}

/** Ein-Handy-Modus: Wer gerade geheim eingeben muss und am Host-Handy sitzt (ohne eigenes Handy oder der Host selbst) */
export function hotseatId(snap, g) {
  if (S.role !== 'host' || !g.pending || !S.room.hasLocal()) return null;
  const dev = S.room.pendingIds().filter((id) => {
    const p = snap.players.find((x) => x.id === id);
    return p && (!p.phone || p.id === snap.hostId);
  });
  return dev[0] || null;
}
export function gameHtml() {
  const snap = S.snap;
  const g = getGame(snap.gameId);
  if (!g) return `<div class="center-col"><p>Unbekanntes Spiel</p></div>`;
  if (S.run !== snap.run) { S.run = snap.run; S.local = {}; S.hot = null; }
  const hid = hotseatId(snap, g);
  if (S.hot && S.hot.id !== hid) S.hot = null;
  let view;
  if (hid && !S.hot) {
    const nm = esc(snap.players.find((p) => p.id === hid)?.name ?? '?');
    view = `<div class="center-col cover"><div class="logo">📱</div><h2>Gib das Handy an</h2><div class="covername" style="color:${snap.players.find((p) => p.id === hid)?.color || 'inherit'}">${nm}</div><p class="muted">Nur ${nm} schaut jetzt auf den Bildschirm!</p><button class="btn big" data-do="unlock" data-arg="${hid}">Ich bin ${nm}</button></div>`;
  } else if (hid) {
    const own = S.room.snapshot(hid);
    const ui = makeUi(own);
    ui.me = hid;
    ui.isHost = false;
    view = g.view(own.gs, ui);
  } else view = g.view(snap.gs, makeUi(snap));
  const mix = snap.mix, party = snap.party;
  const partyBar = party && S.role === 'host' && g.id !== 'partyrad' && snap.gs?.phase === 'end' ? `<div class="partybar"><button class="btn big" data-do="partyNext">🎡 Weiter zum Party-Rad</button></div>` : '';
  return `<div class="topbar"><div class="gtitle">${g.emoji} ${esc(g.name)}${mix ? ` <small class="muted">${mix.i}/${mix.n}</small>` : ''}${party && g.id !== 'partyrad' ? ` <small class="muted">🎉 ${party.i}/${party.n}</small>` : ''}</div><div class="gbtns">
    <button class="ibtn" data-do="rules" data-arg="${g.id}" aria-label="Regeln">📖</button><button class="ibtn" data-do="scores" aria-label="Stand">📊</button>
    ${S.role === 'host' ? `<button class="ibtn" data-do="pause" aria-label="Pause">⏸</button>${mix ? `<button class="ibtn" data-do="mixNext" aria-label="Nächstes Spiel">⏭</button>` : ''}${party ? `<button class="ibtn" data-do="partyNext" aria-label="Weiter im Party-Modus">⏭</button>` : ''}<button class="ibtn" data-do="stop" aria-label="Spiel beenden">⏹</button>` : ''}</div></div>${banner()}<div class="game g-${g.id}">${view}</div>${partyBar}${snap.paused ? pauseOverlay() : ''}`;
}

function pauseOverlay() {
  return `<div class="pause-ov"><div class="pause-box"><div class="logo">⏸</div><h2>Pause</h2><p class="muted">Kurz durchatmen, etwas trinken (Wasser!) oder Snacks holen.</p>${S.role === 'host' ? '<button class="btn big" data-do="resume">▶ Weiter spielen</button>' : '<p class="muted">Der Host startet gleich wieder …</p>'}</div></div>`;
}
