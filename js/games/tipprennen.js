// Tipp-Rennen: 8 Sekunden so oft wie möglich tippen. Gezählt wird lokal, nur das Ergebnis geht übers Netz.
import { esc } from '../util.js';
import { nextBtn, rows } from './kit.js';

const DURATION = 8000;

const curId = (gs) => gs.ids[gs.cur];
function startRound(gs, ctx) {
  gs.round++;
  gs.scores = {};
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
  gs.last = { id, v: gs.scores[id] ?? 0 };
  gs.cur++;
  if (gs.cur >= gs.ids.length) resolve(gs, ctx);
  else gs.phase = 'intro';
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
  seq: true,
  min: 2,
  max: 16,
  rules: [
    'Wenn „LOS!“ kommt, tippst du 8 Sekunden lang so schnell du kannst auf die große Fläche.',
    'Der Fleißigste verteilt 2 Schlücke, der Letzte trinkt 2.',
    'Wer nichts abgibt, trinkt ebenfalls 2.',
  ],
  settings: [
    { key: 'mode', label: 'Modus', def: 'auto', options: [{ v: 'auto', l: 'Automatisch' }, { v: 'par', l: 'Alle parallel' }, { v: 'seq', l: 'Nacheinander' }] },
    { key: 'rounds', label: 'Runden', def: 3, options: [{ v: 1, l: '1' }, { v: 3, l: '3' }, { v: 5, l: '5' }] },
  ],
  init(ctx) {
    const seq = ctx.opts.mode === 'seq' || (ctx.opts.mode === 'auto' && ctx.players.some((p) => !p.phone));
    const gs = { ids: [...ctx.ids], mode: seq ? 'seq' : 'par', rounds: Number(ctx.opts.rounds) || 3, round: 0, tt: 0, cur: 0 };
    startRound(gs, ctx);
    return gs;
  },
  act(gs, a, ctx) {
    const seq = gs.mode === 'seq';
    if (a.type === 'timer') {
      if (seq && a.t !== gs.tt) return;
      if (a.name === 'begin' && gs.phase === 'ready') {
        gs.phase = 'go';
        ctx.after(DURATION + 2000, 'end', { t: gs.tt }); // 2 s Netz-Kulanz
      } else if (a.name === 'end' && gs.phase === 'go') {
        if (seq) finishTurn(gs, ctx);
        else resolve(gs, ctx);
      }
    } else if (a.type === 'start' && seq && gs.phase === 'intro') {
      gs.phase = 'ready';
      gs.tt++;
      ctx.after(1500, 'begin', { t: gs.tt });
    } else if (a.type === 'score' && gs.phase === 'go') {
      const who = seq ? curId(gs) : a.from;
      const n = Math.round(Number(a.n));
      if (!gs.ids.includes(who) || who in gs.scores || !Number.isFinite(n)) return;
      gs.scores[who] = Math.max(0, Math.min(n, 250));
      if (seq) finishTurn(gs, ctx);
      else if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.scores)) resolve(gs, ctx);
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
      const list = [...r.ok.map((id, i) => `<li class="${i === 0 ? 'good' : r.drinks[id] ? 'bad' : ''}"><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${r.scores[id]} Tipps${r.drinks[id] ? ` <b class="drink">+${ui.n(r.drinks[id])}</b>` : ''}</span></li>`),
        ...r.miss.map((id) => `<li class="bad"><span>💤 ${esc(ui.name(id))}</span><span>nichts <b class="drink">+${ui.n(2)}</b></span></li>`)];
      return `<div class="card-stage">${tag}${rows(list)}<p class="muted">${r.winner ? `${esc(ui.name(r.winner))} verteilt ${ui.u(2)}.` : ''}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Fertig' : 'Nächste Runde')}</div>`;
    }
    const seq = gs.mode === 'seq';
    if (gs.phase === 'intro') {
      const l = gs.last;
      return `<div class="center-col">${tag}<h2>📱 Handy an<br>${esc(ui.name(gs.ids[gs.cur]))}</h2>${l ? `<p class="muted">Zuletzt: ${esc(ui.name(l.id))} – ${l.v} Tipps</p>` : ''}${ui.isHost ? '<button class="btn big" data-act="start">Los geht’s!</button>' : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    }
    const who = seq ? gs.ids[gs.cur] : ui.me;
    const inGame = seq ? ui.isHost : gs.ids.includes(ui.me);
    const done = who in gs.scores;
    const akey = `${gs.round}-${gs.cur}`;
    if (gs.phase === 'ready') ui.local.count = 0;
    if (gs.phase === 'go' && ui.local.armed !== akey) {
      ui.local.armed = akey;
      ui.local.count = 0;
      ui.vibrate(40);
      ui.later(DURATION, () => { if (ui.local.armed === akey && inGame) ui.send({ type: 'score', n: ui.local.count || 0 }); });
    }
    const live = inGame && gs.phase === 'go' && !done && ui.local.armed === akey;
    const msg = gs.phase === 'ready' ? 'Gleich geht’s los – Finger bereit!' : done ? '✔ Abgegeben – warte auf die anderen …' : 'TIPPEN!';
    return `<div class="ampel-wrap">${tag}<button class="tapzone ${live ? 'green' : ''}" ${live ? 'data-count' : 'disabled'}>
      <div class="bigtime"><span class="cnt">${ui.local.count || 0}</span><small>Tipps</small></div><div class="ampel-msg">${inGame ? msg : seq ? `${esc(ui.name(who))} ist dran …` : 'Du schaust nur zu.'}</div></button></div>`;
  },
};
