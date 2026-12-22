// Tipp-Rennen: 8 Sekunden so oft wie möglich tippen. Gezählt wird lokal, nur das Ergebnis geht übers Netz.
import { esc } from '../util.js';
import { nextBtn, rows } from './kit.js';

const DURATION = 8000;

function startRound(gs, ctx) {
  gs.round++;
  gs.phase = 'ready';
  gs.scores = {};
  gs.res = null;
  ctx.after(3000, 'begin');
}
function resolve(gs, ctx) {
  const ok = gs.ids.filter((id) => id in gs.scores).sort((a, b) => gs.scores[b] - gs.scores[a]);
  const miss = gs.ids.filter((id) => !(id in gs.scores));
  const loser = ok.length >= 2 ? ok[ok.length - 1] : null;
  const drinks = {};
  if (loser) drinks[loser] = 2;
  miss.forEach((id) => (drinks[id] = 2));
  for (const [id, n] of Object.entries(drinks)) ctx.drink(id, n);
  gs.res = { ok, miss, winner: ok[0] || null, drinks, scores: { ...gs.scores } };
  gs.phase = 'result';
}

export default {
  id: 'tipprennen',
  name: 'Tipp-Rennen',
  emoji: '👆',
  color: '#f59e0b',
  tagline: '8 Sekunden hämmern, was das Zeug hält. Der Langsamste trinkt.',
  phones: 'required',
  min: 2,
  max: 16,
  rules: [
    'Wenn „LOS!“ kommt, tippst du 8 Sekunden lang so schnell du kannst auf die große Fläche.',
    'Der Fleißigste verteilt 2 Schlücke, der Letzte trinkt 2.',
    'Wer nichts abgibt, trinkt ebenfalls 2.',
  ],
  settings: [{ key: 'rounds', label: 'Runden', def: 3, options: [{ v: 1, l: '1' }, { v: 3, l: '3' }, { v: 5, l: '5' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], rounds: Number(ctx.opts.rounds) || 3, round: 0 };
    startRound(gs, ctx);
    return gs;
  },
  act(gs, a, ctx) {
    if (a.type === 'timer') {
      if (a.name === 'begin' && gs.phase === 'ready') {
        gs.phase = 'go';
        ctx.after(DURATION + 2000, 'end'); // 2 s Netz-Kulanz
      } else if (a.name === 'end' && gs.phase === 'go') resolve(gs, ctx);
    } else if (a.type === 'score' && gs.phase === 'go') {
      const n = Math.round(Number(a.n));
      if (!gs.ids.includes(a.from) || a.from in gs.scores || !Number.isFinite(n)) return;
      gs.scores[a.from] = Math.max(0, Math.min(n, 250));
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.scores)) resolve(gs, ctx);
    } else if (a.type === 'next' && ctx.isHost(a.from) && gs.phase === 'result') {
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else startRound(gs, ctx);
    }
  },
  pub(gs) {
    return gs.phase === 'result' || gs.phase === 'end' ? gs : { ...gs, scores: Object.fromEntries(Object.keys(gs.scores).map((k) => [k, 1])) };
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>🏁 Das war’s!</h2></div>`;
    const tag = `<div class="turn-tag">Runde ${gs.round}/${gs.rounds}</div>`;
    if (gs.phase === 'result') {
      const r = gs.res;
      const list = [...r.ok.map((id, i) => `<li class="${i === 0 ? 'good' : r.drinks[id] ? 'bad' : ''}"><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${r.scores[id]} Tipps${r.drinks[id] ? ` <b class="drink">+${r.drinks[id]}</b>` : ''}</span></li>`),
        ...r.miss.map((id) => `<li class="bad"><span>💤 ${esc(ui.name(id))}</span><span>nichts <b class="drink">+2</b></span></li>`)];
      return `<div class="card-stage">${tag}${rows(list)}<p class="muted">${r.winner ? `${esc(ui.name(r.winner))} verteilt ${ui.u(2)}.` : ''}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Fertig' : 'Nächste Runde')}</div>`;
    }
    const inGame = gs.ids.includes(ui.me);
    const done = ui.me in gs.scores;
    if (gs.phase === 'ready') ui.local.count = 0;
    if (gs.phase === 'go' && ui.local.armed !== gs.round) {
      ui.local.armed = gs.round;
      ui.local.count = 0;
      ui.vibrate(40);
      const round = gs.round;
      ui.later(DURATION, () => { if (ui.local.armed === round) ui.send({ type: 'score', n: ui.local.count || 0 }); });
    }
    const live = inGame && gs.phase === 'go' && !done && ui.local.armed === gs.round;
    const msg = gs.phase === 'ready' ? 'Gleich geht’s los – Finger bereit!' : done ? '✔ Abgegeben – warte auf die anderen …' : 'TIPPEN!';
    return `<div class="ampel-wrap">${tag}<button class="tapzone ${live ? 'green' : ''}" ${live ? 'data-count' : 'disabled'}>
      <div class="bigtime"><span class="cnt">${ui.local.count || 0}</span><small>Tipps</small></div><div class="ampel-msg">${inGame ? msg : 'Du schaust nur zu.'}</div></button></div>`;
  },
};
