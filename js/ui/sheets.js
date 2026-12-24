// Modale Fenster (Sheets): Regeln, Spielstart, Statistik, Einladung, Beitreten, Glücksrad, Spotify.
import { scaleN } from '../room.js';
import { GAMES, getGame } from '../games/index.js';
import { $, esc, unitText } from '../util.js';
import { sp } from '../spotify.js';
import { S, LS, sheet, toast } from './state.js';
import { configured as fbConfigured, adminIn, adminList } from '../feedback.js';
import { CUSTOM_LABELS } from '../games/content.js';
import { sadTrombone, fanfare, pop, tone } from '../sound.js';
import { openNet } from './session.js';

export const nameField = (id = 'f-name') => `<label class="lbl">Dein Name</label><input id="${id}" maxlength="16" autocomplete="nickname" placeholder="z. B. Hannes" value="${esc(LS.get('name', ''))}">`;

export function rulesSheet(id) {
  const g = getGame(id);
  sheet(`<h2>${g.emoji} ${esc(g.name)}</h2><p class="muted">${esc(g.tagline)}</p><ol class="rules">${g.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol><button class="btn" data-do="close">Schließen</button>`);
}
export function gameSheet(id) {
  const g = getGame(id);
  const chk = S.room.canStart(id);
  const sets = (g.settings || []).map((s) => `<div class="setrow"><span>${esc(s.label)}</span><div class="seg gset" data-gset="${s.key}">${s.options.map((o) => `<label><input type="radio" name="gs-${s.key}" value="${esc(o.v)}" ${o.v === s.def ? 'checked' : ''}><span>${esc(o.l)}</span></label>`).join('')}</div></div>`).join('');
  const need = g.hotseat ? 'Ein Handy reicht (wird bei geheimen Eingaben weitergereicht) – mit eigenen Handys geht es auch.' : g.seq ? 'Alle parallel auf eigenen Handys oder nacheinander an einem Handy.' : g.phones === 'required' ? 'Alle Mitspieler brauchen ein eigenes Handy (mit der App verbunden).' : g.phones === 'optional' ? 'Läuft auf einem Handy; mit Handys der anderen noch besser.' : 'Ein Handy reicht.';
  sheet(`<h2>${g.emoji} ${esc(g.name)}</h2><p class="muted">${esc(g.tagline)}</p><p class="note">${need} ${g.min}–${g.max || '∞'} Spieler.</p>
    <ol class="rules">${g.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>${sets}
    ${chk.ok ? '' : `<p class="warn-t">⚠️ ${esc(chk.reason)}</p>`}
    <button class="btn big" ${chk.ok ? '' : 'disabled'} data-do="start" data-arg="${g.id}">Los geht’s!</button>`);
}
export function scoresSheet() {
  const snap = S.snap;
  const sorted = [...snap.players].sort((a, b) => (snap.sips[b.id] || 0) - (snap.sips[a.id] || 0));
  const rows = sorted.map((p, i) => `<li><span><i class="pdot" style="background:${p.color || '#888'}"></i>${i === 0 && (snap.sips[p.id] || 0) > 0 ? '🏆' : ''} ${esc(p.name)}</span><span>${unitText(snap.sips[p.id] || 0, snap.settings.unit)}</span></li>`).join('');
  const v = (p) => snap.sips[p.id] || 0;
  const awards = [];
  if (sorted.length >= 2 && v(sorted[0]) > 0) {
    awards.push(`🍺 <b>Trinkkönig:</b> ${esc(sorted[0].name)}`);
    const last = sorted[sorted.length - 1];
    if (v(last) < v(sorted[0])) awards.push(`😇 <b>Heilig:</b> ${esc(last.name)}`);
    if (sorted.length >= 3 && v(sorted[0]) - v(sorted[1]) >= 5) awards.push(`🚰 <b>Wasser-Beauftragte/r:</b> ${esc(sorted[1].name)} bringt ${esc(sorted[0].name)} ein Glas Wasser`);
  }
  sheet(`<h2>📊 Trink-Statistik</h2><ul class="rank">${rows}</ul>${awards.length ? `<div class="rulebox"><b>Auszeichnungen</b>${awards.map((a) => `<div class="jk">${a}</div>`).join('')}</div>` : ''}${S.role === 'host' ? `<button class="btn" data-do="resetScores">Zurücksetzen</button>` : ''}<button class="btn alt" data-do="close">Schließen</button>`);
}
export async function inviteSheet() {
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

export function joinSheet(code = '') {
  sheet(`<h2>📲 Runde beitreten</h2>${nameField()}<label class="lbl">Raum-Code</label>
    <input id="f-code" class="codein" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="ABCD" value="${esc(code)}">
    <button class="btn big" data-do="join">Beitreten</button><button class="btn alt" data-do="close">Abbrechen</button>`);
}

export function wheelSvg(items) {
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
export function wheelItems(mode) {
  if (mode === 'players') return S.snap.players.filter((p) => p.online).map((p) => ({ label: p.name, emoji: '👤', id: p.id }));
  if (mode === 'punish') {
    const u = (n) => unitText(scaleN(n, S.snap.settings.intensity || 1), S.snap.settings.unit);
    return [`${u(1)} trinken`, `${u(2)} trinken`, `${u(3)} trinken`, `${u(2)} verteilen`, 'Alle trinken', 'Trinkpause 😇', 'Ex! (Becher leer)', 'Nachbarn trinken', 'Wahrheit-Frage', 'Pflicht-Aufgabe'].map((l) => ({ label: l }));
  }
  return GAMES.filter((g) => !g.hidden && S.room.canStart(g.id).ok).map((g) => ({ label: g.name, emoji: g.emoji, id: g.id }));
}
export function wheelSheet(mode = 'games') {
  const items = wheelItems(mode);
  if (items.length < 2) return toast('Zu wenige Einträge für ein Rad.');
  S.wheel = { mode, items, rot: 0, busy: false };
  const tab = (m, l) => `<button class="${mode === m ? 'on' : ''}" data-do="wheelMode" data-arg="${m}">${l}</button>`;
  sheet(`<h2>🎡 Glücksrad</h2><div class="seg wheeltabs">${tab('games', '🎮 Spiel')}${tab('players', '👤 Wer trinkt?')}${tab('punish', '🍺 Strafe')}</div>
    <div class="wheel"><div class="pointer">▼</div><div id="wheel-rot">${wheelSvg(items)}</div></div><div id="wheel-res" class="wheel-res">Drück auf „Drehen“!</div>
    <button class="btn big" data-do="wheelSpin" id="wheel-btn">Drehen!</button><button class="btn alt" data-do="close">Schließen</button>`);
}

export function spotifySheet() {
  const on = sp.ready();
  const setup = !sp.builtIn();
  sheet(`<h2>🎵 Spotify (optional)</h2>
    <p class="muted">Nur für „Song-Raten“ und nur auf dem Host-Handy. Ohne Spotify spielst du die Songs selbst ab.</p>
    <p class="muted">Status: ${on ? '✅ angemeldet' : '⚪ nicht angemeldet'}</p>
    ${on ? `<button class="btn big" data-do="spTest">▶ Testsong abspielen</button><button class="btn alt" data-do="spOut">Abmelden</button>` : `<button class="btn big" data-do="spIn">Mit Spotify anmelden</button>`}
    ${setup ? `<details ${on ? '' : 'open'}><summary>Einmalige Einrichtung (Premium nötig)</summary>
      <p class="note">developer.spotify.com/dashboard → „Create app“ → bei <b>Redirect URI</b> exakt das eintragen:</p>
      <input id="f-redirect" readonly value="${esc(sp.redirectUri())}" onclick="this.select()">
      <label class="lbl">Client-ID der Spotify-App</label><input id="f-client" autocomplete="off" placeholder="z. B. 1a2b3c…" value="${esc(sp.clientId())}"></details>` : ''}
    <p class="muted">Vor der Runde anmelden. Danach in der Spotify-App einmal kurz einen Song starten, damit ein Gerät aktiv ist.</p>
    <button class="btn alt" data-do="close">Schließen</button>`);
}

export function customSheet() {
  const c = LS.get('custom', {});
  const fields = Object.entries(CUSTOM_LABELS).map(([k, l]) => `<label class="muted">${esc(l)}</label><textarea class="txt" rows="3" data-cust="${k}" placeholder="Eine pro Zeile">${esc((c[k] || []).join('\n'))}</textarea>`).join('');
  sheet(`<h2>✏️ Eigene Inhalte</h2><p class="muted">Insider aus eurem Dorf! Eine Zeile = ein Eintrag. Sie mischen sich in die passenden Spiele (gelten für alle Spieler, nur auf dem Host-Handy gespeichert).</p>${fields}<button class="btn big" data-do="custSave">Speichern</button><button class="btn alt" data-do="close">Abbrechen</button>`);
}

const TEAMNAMES = ['🔥 Feuerwehr', '🐄 Kuhstall', '🍺 Zapfhahn', '🚜 Traktor', '🌻 Sonnenblume', '🐗 Wildsau'];
export function teamSheet() {
  const t = LS.get('teams', null);
  const players = S.snap.players;
  const body = t ? t.teams.map((tm, i) => `<div class="rulebox"><b>${esc(tm.name)} · ${tm.pts} Punkte</b><div class="jk">${tm.ids.map((id) => esc(players.find((p) => p.id === id)?.name || '?')).join(', ')}</div><div class="chips"><button class="chip" data-do="teamPts" data-arg="${i},1">+1</button><button class="chip" data-do="teamPts" data-arg="${i},3">+3</button><button class="chip" data-do="teamPts" data-arg="${i},-1">−1</button></div></div>`).join('') : '<p class="muted">Noch keine Teams. Lose zwei Mannschaften aus und zählt die Punkte über den ganzen Abend (z. B. Sieger eines Spiels +3).</p>';
  const lead = t && t.teams[0].pts !== t.teams[1].pts ? `<p class="resmsg">Führung: <b>${esc((t.teams[0].pts > t.teams[1].pts ? t.teams[0] : t.teams[1]).name)}</b>. Die Verlierer-Mannschaft trinkt zum Schluss!</p>` : '';
  sheet(`<h2>👥 Teams & Turnier</h2>${body}${lead}<button class="btn big" data-do="teamDraw">🎲 Teams neu auslosen</button>${t ? '<button class="btn alt" data-do="teamEnd">🏆 Siegerehrung</button>' : ''}<button class="btn alt" data-do="close">Schließen</button>`);
}
export function teamDraw() {
  const ids = S.snap.players.map((p) => p.id).sort(() => Math.random() - 0.5);
  const names = [...TEAMNAMES].sort(() => Math.random() - 0.5);
  const h = Math.ceil(ids.length / 2);
  LS.set('teams', { teams: [{ name: names[0], ids: ids.slice(0, h), pts: 0 }, { name: names[1], ids: ids.slice(h), pts: 0 }] });
  teamSheet();
}
export function boardSheet() {
  const pads = [['🎺', 'Posaune', 'sad'], ['🎉', 'Fanfare', 'fan'], ['🫧', 'Plopp', 'pop'], ['🚨', 'Sirene', 'siren'], ['👏', 'Applaus', 'clap'], ['🥁', 'Trommel', 'drum']];
  sheet(`<h2>🔊 Soundboard</h2><p class="muted">Für zwischendurch – Ton an lassen!</p><div class="board">${pads.map(([e, n, k]) => `<button class="btn alt" data-do="snd" data-arg="${k}">${e}<br><small>${n}</small></button>`).join('')}</div><button class="btn alt" data-do="close">Schließen</button>`);
}
export function playSnd(k) {
  if (k === 'sad') sadTrombone();
  else if (k === 'fan') fanfare();
  else if (k === 'pop') pop();
  else if (k === 'siren') [0, 1, 2, 3].forEach((i) => setTimeout(() => tone(i % 2 ? 660 : 880, 260, 'square'), i * 280));
  else if (k === 'clap') for (let i = 0; i < 14; i++) setTimeout(() => tone(1800 + Math.random() * 1500, 40, 'sawtooth'), i * 70 + Math.random() * 40);
  else if (k === 'drum') [0, 1, 2].forEach((i) => setTimeout(() => tone(110 - i * 15, 160, 'triangle'), i * 160));
}

const REPO_ISSUES = 'https://github.com/Thomas-2601/dorfrunde/issues/new';
export function feedbackSheet() {
  const game = S.snap?.gameId ? S.snap.gameId : '';
  sheet(`<h2>💬 Feedback & Wünsche</h2><p class="muted">Was war gut, was nervt, welches Spiel fehlt? Kurz reicht!</p>
    <div class="chips" data-fbtype><button class="chip on" data-do="fbType" data-arg="💡 Wunsch">💡 Wunsch</button><button class="chip" data-do="fbType" data-arg="🐞 Fehler">🐞 Fehler</button><button class="chip" data-do="fbType" data-arg="👍 Lob">👍 Lob</button></div>
    <textarea class="txt" id="f-fb" rows="4" placeholder="z. B. „Ampel ist zu schnell vorbei“ oder „Bitte Spiel XY“"></textarea>
    <button class="btn big" data-do="fbSend" data-arg="${esc(game)}">📤 Abschicken (teilen / kopieren)</button>
    <a class="btn alt" target="_blank" rel="noopener" href="${REPO_ISSUES}">🐙 Oder auf GitHub eintragen</a>
    <button class="btn alt" data-do="close">Schließen</button>`);
}

export async function adminSheet() {
  if (!fbConfigured()) return sheet('<h2>🔒 Admin</h2><p class="muted">Noch nicht eingerichtet (siehe docs/ADMIN-SETUP.md).</p><button class="btn alt" data-do="close">Schließen</button>');
  if (!adminIn()) return sheet('<h2>🔒 Admin</h2><input class="txt" id="f-am" type="email" placeholder="E-Mail" autocomplete="username"><input class="txt" id="f-ap" type="password" placeholder="Passwort" autocomplete="current-password"><button class="btn big" data-do="adminGo">Anmelden</button><button class="btn alt" data-do="close">Schließen</button>');
  let rows = [];
  try { rows = await adminList(); } catch (e) { return sheet(`<h2>🔒 Admin</h2><p class="muted">${esc(e.message)}</p><button class="btn alt" data-do="adminBye">Abmelden</button>`); }
  const items = rows.map((r) => `<div class="rulebox ${r.done ? 'fbdone' : ''}"><b>${esc(r.kind)}${r.game ? ' · ' + esc(r.game) : ''}</b> <small class="muted">${new Date(r.created_at).toLocaleString('de-DE')}</small><div class="jk">${esc(r.body)}</div><div class="chips"><button class="chip" data-do="adminTick" data-arg="${r.id},${r.done ? 0 : 1}">${r.done ? '↩︎ offen' : '✔ erledigt'}</button><button class="chip" data-do="adminDel" data-arg="${r.id}">🗑</button></div></div>`).join('');
  sheet(`<h2>🔒 Feedback (${rows.filter((r) => !r.done).length} offen)</h2>${items || '<p class="muted">Noch nichts da.</p>'}<button class="btn alt" data-do="adminBye">Abmelden & schließen</button>`);
}

export function partySheet() {
  const n = S.snap.players.length;
  sheet(`<h2>🎉 Party-Modus</h2><p class="muted">Einmal starten, dann läuft der Abend von allein: Das <b>Glücksrad</b> entscheidet jede Runde – nächstes Spiel (immer kurz) oder ein Ereignis wie „X trinkt“, „Alle trinken“, Duell, Jackpot oder Wasser-Pause. Der Host tippt nur „Drehen“ und „Weiter“.</p>
    <div class="seg gset" data-gset="party">${[[8, '8 Runden ≈ 30 Min'], [12, '12 Runden ≈ 45 Min'], [20, '20 Runden ≈ 1,5 Std']].map(([v, l]) => `<label><input type="radio" name="partyn" value="${v}" ${v === 12 ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
    <p class="muted">${n} Spieler dabei · Härte und Schärfe stellst du in den Einstellungen ein. Pause ⏸ und Abbrechen ⏹ gehen jederzeit.</p>
    <button class="btn big" data-do="partyStart">🎉 Party starten!</button><button class="btn alt" data-do="close">Abbrechen</button>`);
}
export function guideSheet() {
  const step = (e, t, d) => `<div class="gstep"><span>${e}</span><div><b>${t}</b><small>${d}</small></div></div>`;
  sheet(`<h2>❓ So funktioniert’s</h2>
    ${step('1️⃣', 'Runde starten', 'Einer ist Host: „Neue Runde starten“ und Namen eingeben. Sein Handy steuert alles und sollte anbleiben.')}
    ${step('2️⃣', 'Mitspieler holen', 'Mit Handy: „📲 Handys einladen“ → QR-Code scannen. Ohne Handy: „＋ Ohne Handy“ – dann wird das Host-Handy herumgereicht.')}
    ${step('3️⃣', 'Spielen', '🎉 Party-Modus = alles automatisch mit Glücksrad. Oder ein einzelnes Spiel aus der Liste wählen. 🎲 Zufall, 🎡 Rad und 🎉 Mix gibt es auch.')}
    ${step('4️⃣', 'Schlücke', 'Die App sagt, wer wie viel trinkt. In den Einstellungen: Zahm bis Wahnsinn, oder auf Punkte umstellen. Niemand muss trinken!')}
    ${step('5️⃣', 'Hilfe unterwegs', '📖 zeigt die Regeln, 📊 den Stand, ⏸ pausiert alles, ⏹ beendet das Spiel. Jeder Spieler hat eine eigene Farbe.')}
    ${step('💧', 'Gut zu wissen', 'Trinkt zwischendurch Wasser, fahrt nicht selbst, und wer aussteigen will, darf das jederzeit. Ab 18.')}
    <button class="btn big" data-do="close">Los geht’s!</button>`);
}
