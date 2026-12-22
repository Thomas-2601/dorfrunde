// Modale Fenster (Sheets): Regeln, Spielstart, Statistik, Einladung, Beitreten, Glücksrad, Spotify.
import { scaleN } from '../room.js';
import { GAMES, getGame } from '../games/index.js';
import { $, esc, unitText } from '../util.js';
import { sp } from '../spotify.js';
import { S, LS, sheet, toast } from './state.js';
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
  const rows = sorted.map((p, i) => `<li><span>${i === 0 && (snap.sips[p.id] || 0) > 0 ? '🏆' : ''} ${esc(p.name)}</span><span>${unitText(snap.sips[p.id] || 0, snap.settings.unit)}</span></li>`).join('');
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
  return GAMES.filter((g) => S.room.canStart(g.id).ok).map((g) => ({ label: g.name, emoji: g.emoji, id: g.id }));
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
