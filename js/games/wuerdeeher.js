// Wer würde eher …: geheime Abstimmung auf den Handys, die Stimmen entscheiden, wer trinkt.
import { esc, shuffle } from '../util.js';
import { WUERDE_EHER } from './content.js';

function nextQ(gs) {
  gs.votes = {};
  gs.res = null;
  if (gs.i >= gs.deck.length) { gs.phase = 'end'; return; }
  gs.q = gs.deck[gs.i++];
  gs.phase = 'vote';
}
function reveal(gs, ctx) {
  const counts = {};
  for (const t of Object.values(gs.votes)) counts[t] = (counts[t] || 0) + 1;
  const max = Math.max(0, ...Object.values(counts));
  const drinks = {};
  for (const [id, c] of Object.entries(counts)) {
    if (gs.mode === 'each') drinks[id] = c;
    else if (c === max) drinks[id] = 2;
  }
  for (const [id, n] of Object.entries(drinks)) ctx.drink(id, n);
  gs.res = { counts, drinks };
  gs.phase = 'result';
}

export default {
  id: 'wuerdeeher',
  name: 'Wer würde eher …?',
  emoji: '👉',
  color: '#22c55e',
  tagline: 'Alle stimmen heimlich ab – die meisten Stimmen trinken.',
  phones: 'optional',
  hotseat: true,
  min: 3,
  max: 16,
  rules: [
    'Eine Frage erscheint: „Wer würde eher …?“.',
    'Jeder wählt heimlich auf seinem Handy eine Person (auch sich selbst).',
    'Wenn alle gewählt haben, werden die Stimmen aufgedeckt.',
    'Modus „Meiste Stimmen“: Wer die meisten hat, trinkt 2. Modus „Jede Stimme“: Jede Stimme = 1 Schluck.',
  ],
  settings: [{ key: 'mode', label: 'Wer trinkt?', def: 'most', options: [{ v: 'most', l: 'Meiste Stimmen' }, { v: 'each', l: 'Jede Stimme' }] }],
  init(ctx) {
    const deck = shuffle(WUERDE_EHER.filter(([l]) => l <= ctx.settings.level).map(([, t]) => t));
    const gs = { ids: [...ctx.ids], deck, i: 0, mode: ctx.opts.mode, votes: {}, phase: 'vote', q: '', res: null };
    nextQ(gs);
    return gs;
  },
  act(gs, a, ctx) {
    if (a.type === 'vote' && gs.phase === 'vote') {
      if (!gs.ids.includes(a.from) || !gs.ids.includes(a.to) || a.from in gs.votes) return;
      gs.votes[a.from] = a.to;
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.votes)) reveal(gs, ctx);
    } else if (a.type === 'reveal' && gs.phase === 'vote' && ctx.isHost(a.from)) {
      if (Object.keys(gs.votes).length) reveal(gs, ctx);
    } else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) nextQ(gs);
  },
  pending: (gs) => (gs.phase === 'vote' ? gs.ids.filter((id) => !(id in gs.votes)) : []),
  pub(gs) {
    if (gs.phase !== 'vote') return gs;
    return { ...gs, deck: [], votes: Object.fromEntries(Object.keys(gs.votes).map((k) => [k, 1])) };
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>Keine Fragen mehr 🎉</h2></div>`;
    const head = `<div class="bigcard" style="--c:#22c55e"><small>Wer würde eher …</small><p>${esc(gs.q)}</p></div>`;
    if (gs.phase === 'result') {
      const { counts, drinks } = gs.res;
      const rows = [...gs.ids].sort((a, b) => (counts[b] || 0) - (counts[a] || 0)).map((id) =>
        `<li class="${drinks[id] ? 'bad' : ''}"><span>${esc(ui.name(id))}</span><span>${counts[id] || 0} Stimme(n)${drinks[id] ? ` <b class="drink">trinkt ${ui.n(drinks[id])}</b>` : ''}</span></li>`).join('');
      return `<div class="card-stage">${head}<ul class="rank">${rows}</ul>${ui.isHost ? '<button class="btn big" data-act="next">Nächste Frage</button>' : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    }
    const voted = Object.keys(gs.votes).length;
    const inGame = gs.ids.includes(ui.me);
    const mine = ui.me in gs.votes;
    const body = !inGame ? '<p class="muted">Du schaust nur zu.</p>'
      : mine ? '<p class="muted">✔ Stimme abgegeben – warte auf die anderen …</p>'
      : `<div class="chips">${gs.ids.map((id) => `<button class="chip" data-act="vote" data-p='${JSON.stringify({ to: id })}'>${esc(ui.name(id))}</button>`).join('')}</div>`;
    return `<div class="card-stage">${head}${body}<p class="muted">${voted}/${gs.ids.length} haben gewählt</p>
      ${ui.isHost && voted ? '<button class="btn" data-act="reveal">Jetzt aufdecken</button>' : ''}</div>`;
  },
};
