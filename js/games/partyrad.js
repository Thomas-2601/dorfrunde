// Party-Rad: Zwischenspiel im Party-Modus. Das Rad entscheidet: nächstes Spiel oder Ereignis ("X trinkt" usw.).
// Wird nur vom Room (startParty) gestartet, steht nicht in der Spieleliste.
import { esc } from '../util.js';
import { getGame } from './index.js';
import { CUSTOM_EVENTS } from './content.js';

// 12 Felder: abwechselnd Spiel (🎮) und Ereignis
export const SLICES = [
  ['game', '🎮'], ['drink', '🍺'], ['game', '🎮'], ['give', '🎁'], ['game', '🎮'], ['all', '🥂'],
  ['game', '🎮'], ['duel', '⚔️'], ['game', '🎮'], ['rule', '📜'], ['game', '🎮'], ['jackpot', '🎰'],
];
const COLS = ['#f59e0b', '#ef4444', '#3b82f6', '#a855f7', '#22c55e', '#ec4899'];
const STEP = 360 / SLICES.length;

function slicePick(hasGame) {
  const ok = SLICES.map((s, i) => [s, i]).filter(([s]) => hasGame || s[0] !== 'game');
  return ok[Math.floor(Math.random() * ok.length)][1];
}

export default {
  id: 'partyrad',
  name: 'Party-Rad',
  emoji: '🎡',
  color: '#f59e0b',
  tagline: 'Das Rad entscheidet.',
  hidden: true,
  mixable: false,
  phones: 'none',
  min: 1,
  max: 16,
  rules: ['Der Host dreht das Rad. Es landet bei einem Spiel oder einem Ereignis – dann geht es weiter.'],
  init(ctx) {
    const next = ctx.opts.nextGame || null;
    const idx = slicePick(!!next);
    const kind = SLICES[idx][0];
    const [p, q] = ctx.shuffle([...ctx.ids]);
    const alt = ctx.ids.length < 2;
    const gs = { ids: [...ctx.ids], phase: 'ready', idx, rot: 360 * 5 - (idx * STEP + STEP / 2), step: ctx.opts.step || 1, steps: ctx.opts.steps || 1, nextGame: next, outcome: { kind, p, q: alt ? null : q }, tt: 0 };
    if (kind === 'all' && Math.random() < 0.25) gs.outcome.water = true;
    if (kind === 'rule' && CUSTOM_EVENTS.length && Math.random() < 0.6) { gs.outcome.kind = 'custom'; gs.outcome.text = CUSTOM_EVENTS[Math.floor(Math.random() * CUSTOM_EVENTS.length)].replaceAll('{p}', ctx.name(p)); }
    const rc = ctx.opts.recap;
    if (rc) gs.recap = { game: rc.game, d: rc.d };
    if (kind === 'duel' && alt) { gs.outcome.kind = 'drink'; }
    return gs;
  },
  act(gs, a, ctx) {
    const host = ctx.isHost(a.from);
    if (a.type === 'timer') {
      if (a.name === 'land' && gs.phase === 'spin') {
        gs.phase = 'result';
        const o = gs.outcome;
        if (o.kind === 'drink') ctx.drink(o.p, 2);
        if (o.kind === 'all' && !o.water) gs.ids.forEach((id) => ctx.drink(id, 1));
      }
      return;
    }
    if (!host) return;
    if (a.type === 'spin' && gs.phase === 'ready') { gs.phase = 'spin'; ctx.after(4300, 'land'); }
    else if (a.type === 'loser' && gs.phase === 'result' && gs.outcome.kind === 'duel' && !gs.outcome.done && [gs.outcome.p, gs.outcome.q].includes(a.pid)) { gs.outcome.done = a.pid; ctx.drink(a.pid, 2); }
    else if (a.type === 'go' && gs.phase === 'result') gs.leave = true;
  },
  view(gs, ui) {
    const dot = (id) => `<i class="pdot" style="background:${ui.color ? ui.color(id) : '#888'}"></i>`;
    const nm = (id) => `<b>${dot(id)}${esc(ui.name(id))}</b>`;
    const tag = `<div class="turn-tag">🎡 Party-Rad · Runde ${gs.step}/${gs.steps}</div>`;
    const sips = ui.sips || {};
    const board = `<div class="sipboard">${[...gs.ids].sort((a, b) => (sips[b] || 0) - (sips[a] || 0)).map((id) => `<span class="pchip" style="border-color:${ui.color ? ui.color(id) : 'transparent'}">${esc(ui.name(id))} <b>${sips[id] || 0}</b></span>`).join('')}</div>`;
    let rec = '';
    if (gs.recap && gs.phase === 'ready') {
      const ent = Object.entries(gs.recap.d).filter(([id]) => gs.ids.includes(id)).sort((a, b) => b[1] - a[1]);
      const g = getGame(gs.recap.game);
      if (ent.length && ent[0][1] > 0) rec = `<div class="rulebox recap"><b>🏆 Siegerehrung · ${g ? g.emoji + ' ' + esc(g.name) : ''}</b><div class="jk">🥴 Am meisten getrunken: <b>${esc(ui.name(ent[0][0]))}</b> (${ent[0][1]})</div>${ent[ent.length - 1][1] === 0 ? `<div class="jk">😇 Trocken geblieben: ${ent.filter(([, n]) => n === 0).map(([id]) => `<b>${esc(ui.name(id))}</b>`).join(', ')}</div>` : ''}</div>`;
    }
    const bg = SLICES.map((_, i) => `${COLS[i % COLS.length]} ${i * STEP}deg ${(i + 1) * STEP}deg`).join(',');
    const labels = SLICES.map(([, e], i) => `<span class="wl" style="transform:rotate(${i * STEP + STEP / 2}deg) translateY(-112px)"><em style="transform:rotate(${-(i * STEP + STEP / 2)}deg)">${e}</em></span>`).join('');
    const spin = gs.phase !== 'ready';
    const wheel = `<div class="pwheel"><div class="pptr">▼</div><div class="pdisc ${gs.phase === 'spin' ? 'spinning' : ''}" style="background:conic-gradient(${bg});${spin ? `--rot:${gs.rot}deg;transform:rotate(${gs.rot}deg)` : ''}">${labels}</div></div>`;
    if (gs.phase === 'ready') return `<div class="card-stage">${tag}${rec}${wheel}${ui.isHost ? '<button class="btn big" data-act="spin">🎡 Drehen!</button>' : '<p class="muted">Der Host dreht das Rad …</p>'}</div>`;
    if (gs.phase === 'spin') return `<div class="card-stage">${tag}${wheel}<p class="muted">Es dreht sich …</p></div>`;
    const o = gs.outcome;
    let body = '', extra = '';
    if (o.kind === 'game') { const g = getGame(gs.nextGame); body = `<h2>${g.emoji} ${esc(g.name)}</h2><p class="muted">${esc(g.tagline)}</p>`; }
    else if (o.kind === 'drink') body = `<h2>🍺 ${nm(o.p)} trinkt ${ui.u(2)}!</h2>`;
    else if (o.kind === 'give') body = `<h2>🎁 ${nm(o.p)} verteilt ${ui.u(3)}!</h2>`;
    else if (o.kind === 'all') body = o.water ? '<h2>💧 Wasser-Pause!</h2><p class="muted">Alle trinken ein Glas Wasser.</p>' : `<h2>🥂 Alle trinken ${ui.u(1)} – Prost!</h2>`;
    else if (o.kind === 'rule') body = `<h2>📜 ${nm(o.p)} erfindet eine Regel!</h2><p class="muted">Sie gilt bis zum nächsten Rad. Wer sie bricht, trinkt ${ui.u(1)}.</p>`;
    else if (o.kind === 'custom') body = `<h2>📝 ${esc(o.text)}</h2>`;
    else if (o.kind === 'jackpot') body = `<h2>🎰 Jackpot für ${nm(o.p)}!</h2><p class="muted">Darf bestimmen, wer ${ui.u(3)} trinkt.</p>`;
    else if (o.kind === 'duel') {
      body = `<h2>⚔️ Duell!</h2><p>${nm(o.p)} gegen ${nm(o.q)} – Schnick-Schnack-Schnuck!</p>`;
      extra = o.done ? `<p class="resmsg">${nm(o.done)} trinkt ${ui.u(2)}.</p>` : (ui.isHost ? `<p class="muted">Wer hat verloren?</p><div class="chips">${[o.p, o.q].map((id) => `<button class="chip" data-act="loser" data-p='${JSON.stringify({ pid: id })}'>${esc(ui.name(id))}</button>`).join('')}</div>` : '<p class="muted">Der Host trägt den Verlierer ein …</p>');
    }
    const ready = o.kind !== 'duel' || o.done;
    const label = o.kind === 'game' ? 'Los geht’s! ▶' : 'Weiter ▶';
    return `<div class="card-stage">${tag}${wheel}<div class="bigcard" style="--c:#f59e0b">${body}</div>${extra}${ready ? (ui.isHost ? `<button class="btn big" data-act="go">${label}</button>` : '<p class="muted">Warte auf den Host …</p>') : ''}${board}</div>`;
  },
};
