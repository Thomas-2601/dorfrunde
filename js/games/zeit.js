// Zeit schätzen: Im Kopf zählen und genau nach X Sekunden tippen. Kein Timer zu sehen!
import { esc, pick } from '../util.js';
import { nextBtn, rows } from './kit.js';

const curId = (gs) => gs.ids[gs.cur];
function startRound(gs, ctx) {
  gs.round++;
  gs.target = pick([5, 7, 8, 10, 12, 15]);
  gs.taps = {};
  gs.res = null;
  gs.cur = 0;
  gs.last = null;
  if (gs.mode === 'seq') gs.phase = 'intro';
  else {
    gs.phase = 'ready';
    ctx.after(3000, 'begin');
  }
}
function finishTurn(gs, ctx) {
  const id = curId(gs);
  gs.last = { id, v: gs.taps[id] ?? null };
  gs.cur++;
  if (gs.cur >= gs.ids.length) resolve(gs, ctx);
  else gs.phase = 'intro';
}
function resolve(gs, ctx) {
  const T = gs.target * 1000;
  const ok = gs.ids.filter((id) => id in gs.taps).sort((a, b) => Math.abs(gs.taps[a] - T) - Math.abs(gs.taps[b] - T));
  const miss = gs.ids.filter((id) => !(id in gs.taps));
  const loser = ok.length >= 2 ? ok[ok.length - 1] : null;
  const drinks = {};
  if (loser) drinks[loser] = 2;
  miss.forEach((id) => (drinks[id] = 2));
  for (const [id, n] of Object.entries(drinks)) ctx.drink(id, n);
  gs.res = { ok, miss, winner: ok[0] || null, drinks, times: { ...gs.taps } };
  gs.phase = 'result';
}

export default {
  id: 'zeit',
  name: 'Zeit schätzen',
  emoji: '⏱️',
  color: '#f43f5e',
  tagline: 'Tippe genau nach X Sekunden – ohne Uhr. Wer am meisten danebenliegt, trinkt.',
  phones: 'required',
  seq: true,
  min: 2,
  max: 16,
  rules: [
    'Ein Ziel erscheint, z. B. „7 Sekunden“.',
    'Wenn „LOS!“ kommt, zählst du im Kopf (keine Uhr, kein Zählen mit anderen!).',
    'Tippe, wenn du glaubst, dass die Zeit um ist.',
    'Wer am weitesten danebenliegt, trinkt 2. Der Genaueste verteilt 2.',
  ],
  settings: [
    { key: 'mode', label: 'Modus', def: 'auto', options: [{ v: 'auto', l: 'Automatisch' }, { v: 'par', l: 'Alle parallel' }, { v: 'seq', l: 'Nacheinander' }] },
    { key: 'rounds', label: 'Runden', def: 5, options: [{ v: 3, l: '3' }, { v: 5, l: '5' }, { v: 8, l: '8' }] },
  ],
  init(ctx) {
    const seq = ctx.opts.mode === 'seq' || (ctx.opts.mode === 'auto' && ctx.players.some((p) => !p.phone));
    const gs = { ids: [...ctx.ids], mode: seq ? 'seq' : 'par', rounds: Number(ctx.opts.rounds) || 5, round: 0, tt: 0, cur: 0 };
    startRound(gs, ctx);
    return gs;
  },
  act(gs, a, ctx) {
    const seq = gs.mode === 'seq';
    if (a.type === 'timer') {
      if (seq && a.t !== gs.tt) return;
      if (a.name === 'begin' && gs.phase === 'ready') {
        gs.phase = 'go';
        ctx.after(gs.target * 2000 + 3000, 'timeout', { t: gs.tt });
      } else if (a.name === 'timeout' && gs.phase === 'go') {
        if (seq) finishTurn(gs, ctx);
        else resolve(gs, ctx);
      }
    } else if (a.type === 'start' && seq && gs.phase === 'intro') {
      gs.phase = 'ready';
      gs.tt++;
      ctx.after(1500, 'begin', { t: gs.tt });
    } else if (a.type === 'tap' && gs.phase === 'go') {
      const who = seq ? curId(gs) : a.from;
      const ms = Math.round(Number(a.ms));
      if (!gs.ids.includes(who) || who in gs.taps || !(ms > 0)) return;
      gs.taps[who] = Math.min(ms, 99999);
      if (seq) finishTurn(gs, ctx);
      else if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.taps)) resolve(gs, ctx);
    } else if (a.type === 'next' && ctx.isHost(a.from) && gs.phase === 'result') {
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else startRound(gs, ctx);
    }
  },
  pub(gs) {
    return gs.phase !== 'result' && gs.phase !== 'end' ? { ...gs, taps: Object.fromEntries(Object.keys(gs.taps).map((k) => [k, 1])) } : gs;
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>🏁 Das war’s!</h2></div>`;
    const tag = `<div class="turn-tag">Runde ${gs.round}/${gs.rounds}</div>`;
    if (gs.phase === 'result') {
      const r = gs.res;
      const T = gs.target * 1000;
      const list = [...r.ok.map((id, i) => { const d = r.times[id] - T; return `<li class="${i === 0 ? 'good' : r.drinks[id] ? 'bad' : ''}"><span>${i === 0 ? '🎯 ' : ''}${esc(ui.name(id))}</span><span>${(r.times[id] / 1000).toFixed(2)} s (${d >= 0 ? '+' : ''}${(d / 1000).toFixed(2)})${r.drinks[id] ? ` <b class="drink">+${ui.n(r.drinks[id])}</b>` : ''}</span></li>`; }),
        ...r.miss.map((id) => `<li class="bad"><span>💤 ${esc(ui.name(id))}</span><span>zu spät <b class="drink">+${ui.n(2)}</b></span></li>`)];
      return `<div class="card-stage">${tag}<h2>Ziel: ${gs.target} Sekunden</h2>${rows(list)}<p class="muted">${r.winner ? `${esc(ui.name(r.winner))} verteilt ${ui.u(2)}.` : ''}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Fertig' : 'Nächste Runde')}</div>`;
    }
    const seq = gs.mode === 'seq';
    if (gs.phase === 'intro') {
      const l = gs.last;
      const lt = l && l.v ? `<p class="muted">Zuletzt: ${esc(ui.name(l.id))} – ${(l.v / 1000).toFixed(2)} s</p>` : '';
      return `<div class="center-col">${tag}<h2>Ziel: ${gs.target} Sekunden</h2><h2>📱 Handy an<br>${esc(ui.name(gs.ids[gs.cur]))}</h2>${lt}${ui.isHost ? '<button class="btn big" data-act="start">Los geht’s!</button>' : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    }
    const who = seq ? gs.ids[gs.cur] : ui.me;
    const inGame = seq ? ui.isHost : gs.ids.includes(ui.me);
    const tapped = who in gs.taps;
    if (gs.phase === 'go') {
      const key = `${gs.round}-${gs.cur}`;
      if (ui.local.goRound !== key) { ui.local.goRound = key; ui.local.t0 = performance.now(); ui.vibrate(40); }
    } else ui.local.t0 = 0;
    const msg = gs.phase === 'ready' ? 'Mach dich bereit …' : tapped ? '✔ Gestoppt – warte auf die anderen …' : 'LOS! Zähle im Kopf …';
    const can = inGame && gs.phase === 'go' && !tapped;
    return `<div class="ampel-wrap">${tag}<button class="tapzone ${gs.phase === 'go' && !tapped ? 'green' : ''}" ${can ? 'data-act="tap" data-fast' : 'disabled'}>
      <div class="bigtime">${gs.target}<small>Sekunden</small></div><div class="ampel-msg">${inGame ? msg : seq ? `${esc(ui.name(who))} ist dran …` : 'Du schaust nur zu.'}</div>${can ? '<div class="muted">Tippe, wenn die Zeit um ist</div>' : ''}</button></div>`;
  },
};
