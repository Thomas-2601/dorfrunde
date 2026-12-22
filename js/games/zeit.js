// Zeit schätzen: Im Kopf zählen und genau nach X Sekunden tippen. Kein Timer zu sehen!
import { esc, pick } from '../util.js';
import { nextBtn, rows } from './kit.js';

function startRound(gs, ctx) {
  gs.round++;
  gs.target = pick([5, 7, 8, 10, 12, 15]);
  gs.taps = {};
  gs.res = null;
  gs.phase = 'ready';
  ctx.after(3000, 'begin');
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
  min: 2,
  max: 16,
  rules: [
    'Ein Ziel erscheint, z. B. „7 Sekunden“.',
    'Wenn „LOS!“ kommt, zählst du im Kopf (keine Uhr, kein Zählen mit anderen!).',
    'Tippe, wenn du glaubst, dass die Zeit um ist.',
    'Wer am weitesten danebenliegt, trinkt 2. Der Genaueste verteilt 2.',
  ],
  settings: [{ key: 'rounds', label: 'Runden', def: 5, options: [{ v: 3, l: '3' }, { v: 5, l: '5' }, { v: 8, l: '8' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], rounds: Number(ctx.opts.rounds) || 5, round: 0 };
    startRound(gs, ctx);
    return gs;
  },
  act(gs, a, ctx) {
    if (a.type === 'timer') {
      if (a.name === 'begin' && gs.phase === 'ready') {
        gs.phase = 'go';
        ctx.after(gs.target * 2000 + 3000, 'timeout');
      } else if (a.name === 'timeout' && gs.phase === 'go') resolve(gs, ctx);
    } else if (a.type === 'tap' && gs.phase === 'go') {
      const ms = Math.round(Number(a.ms));
      if (!gs.ids.includes(a.from) || a.from in gs.taps || !(ms > 0)) return;
      gs.taps[a.from] = Math.min(ms, 99999);
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.taps)) resolve(gs, ctx);
    } else if (a.type === 'next' && ctx.isHost(a.from) && gs.phase === 'result') {
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else startRound(gs, ctx);
    }
  },
  pub(gs) {
    return gs.phase === 'go' || gs.phase === 'ready' ? { ...gs, taps: Object.fromEntries(Object.keys(gs.taps).map((k) => [k, 1])) } : gs;
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>🏁 Das war’s!</h2></div>`;
    const tag = `<div class="turn-tag">Runde ${gs.round}/${gs.rounds}</div>`;
    if (gs.phase === 'result') {
      const r = gs.res;
      const T = gs.target * 1000;
      const list = [...r.ok.map((id, i) => { const d = r.times[id] - T; return `<li class="${i === 0 ? 'good' : r.drinks[id] ? 'bad' : ''}"><span>${i === 0 ? '🎯 ' : ''}${esc(ui.name(id))}</span><span>${(r.times[id] / 1000).toFixed(2)} s (${d >= 0 ? '+' : ''}${(d / 1000).toFixed(2)})${r.drinks[id] ? ` <b class="drink">+${r.drinks[id]}</b>` : ''}</span></li>`; }),
        ...r.miss.map((id) => `<li class="bad"><span>💤 ${esc(ui.name(id))}</span><span>zu spät <b class="drink">+2</b></span></li>`)];
      return `<div class="card-stage">${tag}<h2>Ziel: ${gs.target} Sekunden</h2>${rows(list)}<p class="muted">${r.winner ? `${esc(ui.name(r.winner))} verteilt ${ui.u(2)}.` : ''}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Fertig' : 'Nächste Runde')}</div>`;
    }
    const inGame = gs.ids.includes(ui.me);
    const tapped = ui.me in gs.taps;
    if (gs.phase === 'go') {
      if (ui.local.goRound !== gs.round) { ui.local.goRound = gs.round; ui.local.t0 = performance.now(); ui.vibrate(40); }
    } else ui.local.t0 = 0;
    const msg = gs.phase === 'ready' ? 'Mach dich bereit …' : tapped ? '✔ Gestoppt – warte auf die anderen …' : 'LOS! Zähle im Kopf …';
    const can = inGame && gs.phase === 'go' && !tapped;
    return `<div class="ampel-wrap">${tag}<button class="tapzone ${gs.phase === 'go' && !tapped ? 'green' : ''}" ${can ? 'data-act="tap" data-fast' : 'disabled'}>
      <div class="bigtime">${gs.target}<small>Sekunden</small></div><div class="ampel-msg">${inGame ? msg : 'Du schaust nur zu.'}</div>${can ? '<div class="muted">Tippe, wenn die Zeit um ist</div>' : ''}</button></div>`;
  },
};
