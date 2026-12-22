// Schnick-Schnack-Schnuck-Duelle: Zwei treten gegeneinander an, der Verlierer trinkt.
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

const SYM = { r: '✊ Stein', p: '✋ Papier', s: '✌️ Schere' };
const beats = { r: 's', s: 'p', p: 'r' };

function nextDuel(gs) {
  gs.round++;
  const pool = gs.queue.length >= 2 ? gs.queue : shuffle(gs.ids);
  gs.queue = pool.slice(2);
  gs.pair = pool.slice(0, 2);
  gs.picks = {};
  gs.res = null;
  gs.again = false;
  gs.phase = 'pick';
}

export default {
  id: 'schnick',
  name: 'Schnick-Schnack-Schnuck',
  emoji: '✂️',
  color: '#0891b2',
  tagline: 'Duelle im Stein-Schere-Papier – der Verlierer trinkt.',
  phones: 'optional',
  hotseat: true,
  min: 2,
  max: 16,
  rules: [
    'Die App lost zwei Spieler für ein Duell aus.',
    'Beide wählen heimlich Stein, Schere oder Papier – mit einem Handy wird es weitergegeben.',
    'Unentschieden? Dann noch einmal. Der Verlierer trinkt 2, der Sieger verteilt 1.',
  ],
  settings: [{ key: 'rounds', label: 'Duelle', def: 6, options: [{ v: 3, l: '3' }, { v: 6, l: '6' }, { v: 10, l: '10' }, { v: 15, l: '15' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], queue: shuffle(ctx.ids), round: 0, rounds: Number(ctx.opts.rounds) || 6, wins: {} };
    nextDuel(gs);
    return gs;
  },
  pending(gs) { return gs.phase === 'pick' ? gs.pair.filter((id) => !(id in gs.picks)) : []; },
  act(gs, a, ctx) {
    if (a.type === 'pick' && gs.phase === 'pick') {
      if (!gs.pair.includes(a.from) || a.from in gs.picks || !SYM[a.v]) return;
      gs.picks[a.from] = a.v;
      if (gs.pair.every((id) => id in gs.picks)) {
        const [x, y] = gs.pair, px = gs.picks[x], py = gs.picks[y];
        if (px === py) { gs.res = { tie: true, picks: { ...gs.picks } }; gs.again = true; }
        else {
          const [w, l] = beats[px] === py ? [x, y] : [y, x];
          ctx.drink(l, 2);
          gs.wins[w] = (gs.wins[w] || 0) + 1;
          gs.res = { winner: w, loser: l, picks: { ...gs.picks } };
        }
        gs.phase = 'result';
      }
    } else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) {
      if (gs.res.tie) { gs.picks = {}; gs.res = null; gs.phase = 'pick'; return; }
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else nextDuel(gs);
    }
  },
  pub(gs) { return gs.phase === 'pick' ? { ...gs, picks: Object.fromEntries(Object.keys(gs.picks).map((k) => [k, 1])) } : gs; },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.wins[b] || 0) - (gs.wins[a] || 0));
      return `<div class="center-col"><h2>✂️ Endstand</h2><ul class="rank">${rank.map((id, i) => `<li><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${gs.wins[id] || 0} Siege</span></li>`).join('')}</ul></div>`;
    }
    const [x, y] = gs.pair;
    const head = `<div class="turn-tag">Duell ${gs.round}/${gs.rounds}</div><h2>${nm(x)} ⚔️ ${nm(y)}</h2>`;
    if (gs.phase === 'result') {
      const r = gs.res;
      const line = r.tie ? `<p class="resmsg">Beide: ${SYM[r.picks[x]]} – unentschieden! Nochmal.</p>` : `<p class="resmsg">${nm(x)}: ${SYM[r.picks[x]]}<br>${nm(y)}: ${SYM[r.picks[y]]}<br><b class="good-t">${nm(r.winner)} gewinnt</b> – ${nm(r.loser)} trinkt ${ui.u(2)}, ${nm(r.winner)} verteilt ${ui.u(1)}.</p>`;
      return `<div class="card-stage">${head}${line}${nextBtn(ui, r.tie ? 'Nochmal' : gs.round >= gs.rounds ? 'Endstand' : 'Nächstes Duell')}</div>`;
    }
    const me = ui.me;
    if (!gs.pair.includes(me)) return `<div class="card-stage">${head}<p class="muted">Die beiden wählen gerade …</p></div>`;
    if (me in gs.picks) return `<div class="card-stage">${head}<p class="muted">✔ Gewählt – warte auf den Gegner …</p></div>`;
    return `<div class="card-stage">${head}<h3>${esc(ui.name(me))}, wähle!</h3>${Object.entries(SYM).map(([k, t]) => `<button class="btn big ${k === 's' ? 'alt' : ''}" data-act="pick" data-p='${JSON.stringify({ v: k })}'>${t}</button>`).join('')}</div>`;
  },
};
