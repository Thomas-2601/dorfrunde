// Alle Befehle, die per data-do="…" aus dem HTML ausgelöst werden.
import { getGame } from '../games/index.js';
import { BOOK } from '../rulebook.js';
import { $, esc } from '../util.js';
import { sp } from '../spotify.js';
import { micOn, micOff, measurePeak } from '../mic.js';
import { sendAction } from './session.js';
import { S, LS, sheet, closeSheet, toast, confetti } from './state.js';
import { fanfare } from '../sound.js';
import { configured as fbConfigured, sendFeedback, adminLogin, adminOut, adminList, adminDone, adminDelete, adminIn } from '../feedback.js';
import { applyCustom } from '../games/content.js';
import { render } from './render.js';
import { startHost, doJoin, leave } from './session.js';
import { nameField, rulesSheet, gameSheet, scoresSheet, inviteSheet, joinSheet, wheelSheet, spotifySheet, partySheet, guideSheet, feedbackSheet, adminSheet, customSheet, teamSheet, teamDraw, boardSheet, playSnd } from './sheets.js';

export const CMD = {
  close: closeSheet,
  // ---- Lautstärke-Duell (Mikrofon) ----
  async loudRec() {
    const out = $('#clap-out'), bar = $('#loud-bar');
    if (!(await micOn())) { out.textContent = 'Mikrofon nicht erlaubt – überspringen.'; return; }
    out.textContent = '🎤 JETZT LAUT SEIN!';
    const peak = await measurePeak(3000, (l, p) => { if (bar) bar.style.width = Math.min(100, p * 140) + '%'; });
    micOff();
    out.textContent = 'Fertig!';
    sendAction({ type: 'level', v: Math.min(100, peak * 140) });
  },
  pause() { S.room.pause(); sp.pause(); },
  resume() { S.room.resume(); if (sp.ready() && S.room.gameId === 'songraten' && S.room.gs?.phase !== 'guess') sp.resume().catch(() => {}); },
  filter(k) { S.filter = k; render(); },
  spotifySheet,
  partySheet,
  guide: guideSheet,
  partyStart() {
    const n = Number(document.querySelector('#sheet [data-gset="party"] input:checked')?.value) || 12;
    const r = S.room.startParty(n);
    if (!r.ok) return toast(r.reason || 'Konnte den Party-Modus nicht starten');
    closeSheet();
  },
  partyNext() { S.room.partyNext(); },
  customSheet,
  feedbackSheet,
  fbType(t) { S.fbType = t; document.querySelectorAll('#sheet [data-fbtype] .chip').forEach((c) => c.classList.toggle('on', c.dataset.arg === t)); },
  async fbSend(game) {
    const txt = $('#f-fb')?.value.trim();
    if (!txt) return toast('Bitte kurz etwas eintippen.');
    const msg = `Dorfrunde-Feedback ${S.fbType || '💡 Wunsch'}${game ? ' (Spiel: ' + game + ')' : ''}:\n${txt}`;
    if (fbConfigured()) {
      try { await sendFeedback({ type: S.fbType || '💡 Wunsch', game, text: txt }); closeSheet(); toast('Danke für dein Feedback! 🙌'); } catch (e) { toast(e.message); }
      return;
    }
    if (navigator.share) { try { await navigator.share({ title: 'Dorfrunde-Feedback', text: msg }); closeSheet(); return; } catch { return; } }
    try { await navigator.clipboard.writeText(msg); toast('Kopiert – schick es dem Entwickler 👍'); } catch { toast('Kopieren nicht möglich'); }
  },
  adminSheet,
  async adminGo() {
    try { await adminLogin($('#f-am').value.trim(), $('#f-ap').value); await adminSheet(); } catch (e) { toast(e.message); }
  },
  async adminTick(a) { const [id, d] = String(a).split(','); await adminDone(id, d === '1'); adminSheet(); },
  async adminDel(id) { await adminDelete(id); adminSheet(); },
  adminBye() { adminOut(); closeSheet(); },
  teamSheet,
  teamDraw,
  boardSheet,
  snd: playSnd,
  teamPts(a) {
    const [i, d] = String(a).split(',').map(Number), t = LS.get('teams');
    if (!t) return;
    t.teams[i].pts += d; LS.set('teams', t); teamSheet();
  },
  teamEnd() {
    const t = LS.get('teams'); if (!t) return;
    const [a, b] = t.teams, w = a.pts === b.pts ? null : a.pts > b.pts ? a : b;
    sheet(`<h2>🏆 Siegerehrung</h2><p class="resmsg">${w ? `<b>${esc(w.name)}</b> gewinnt mit ${w.pts} : ${(w === a ? b : a).pts}!` : 'Unentschieden – Stechen mit Ex-Duell!'}</p><button class="btn big" data-do="close">Prost!</button>`);
    confetti(); fanfare();
  },
  custSave() {
    const c = {};
    for (const t of document.querySelectorAll('#sheet [data-cust]')) c[t.dataset.cust] = t.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 40);
    LS.set('custom', c); applyCustom(c); closeSheet(); toast('Gespeichert ✔');
  },
  async spIn() {
    const f = $('#f-client');
    if (f?.value.trim()) sp.setClientId(f.value);
    if (!sp.clientId()) return toast('Bitte die Client-ID eintragen.');
    try { await sp.login(); } catch (e) { toast(e.message); }
  },
  async spPlay() {
    const g = S.room?.gs;
    if (!g?.song?.t) return;
    sp.activate();
    S.spStatus = '⏳ Song wird gestartet …'; S.lastHtml = ''; render();
    try {
      await sp.playQuery({ fielded: `track:${g.song.t} artist:${g.song.a}`, plain: `${g.song.t} ${g.song.a}` });
      S.spStatus = '🎧 Läuft';
    } catch (e) { S.spStatus = '⚠️ ' + sp.friendly(e); }
    S.lastHtml = ''; render();
  },
  spOut() { sp.logout(); spotifySheet(); },
  async spTest() {
    try {
      await sp.playQuery({ fielded: 'track:Dancing Queen artist:ABBA', plain: 'Dancing Queen ABBA' });
      sp.activate();
      toast('Läuft! 🎶');
    } catch (e) { toast(sp.friendly(e)); }
  },
  tgl(k) { S.local[k] = !S.local[k]; S.lastHtml = ''; render(); },
  peek() { S.local.peek = !S.local.peek; S.lastHtml = ''; render(); },
  unlock(id) { S.hot = { id }; S.local.num = ''; S.local.txt = ''; S.lastHtml = ''; render(); },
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
