// Höher oder Tiefer: Risiko-Kartenspiel. Serie ausbauen und verteilen – oder riskieren.
import { esc, shuffle } from '../util.js';

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K', 'A'];
const MAXSTREAK = 5;
const rank = (c) => c % 13;
const newDeck = () => shuffle([...Array(52).keys()]);
const draw = (gs) => { if (!gs.deck.length) gs.deck = newDeck(); return gs.deck.pop(); };
function nextPlayer(gs, ctx) {
  for (let k = 0; k < gs.ids.length; k++) {
    gs.turn = (gs.turn + 1) % gs.ids.length;
    if (ctx.online(gs.ids[gs.turn])) break;
  }
  gs.streak = 0;
}
const cardHtml = (c, cls = '') => `<div class="pcard ${cls} ${c % 4 === 1 || c % 4 === 2 ? 'red' : ''}"><b>${RANKS[rank(c)]}</b><span>${SUITS[c % 4]}</span></div>`;

export default {
  id: 'hoehertiefer',
  name: 'Höher oder Tiefer',
  emoji: '🃏',
  color: '#eab308',
  tagline: 'Rate die nächste Karte. Je länger die Serie, desto mehr verteilst du – oder verlierst.',
  phones: 'optional',
  min: 2,
  max: 16,
  rules: [
    'Der aktuelle Spieler sieht eine Karte und rät: Ist die nächste höher oder tiefer? (Ass ist am höchsten.)',
    'Richtig: Die Serie wächst. Du darfst weiterraten oder stoppen und die Serie als Schlücke verteilen.',
    'Falsch oder gleich: Du trinkst 1 plus die Serie.',
    'Bei 5 richtigen in Folge wird automatisch verteilt.',
  ],
  init(ctx) {
    const gs = { ids: [...ctx.ids], turn: Math.floor(Math.random() * ctx.ids.length), deck: newDeck(), card: 0, prev: null, streak: 0, phase: 'guess', res: null, give: 0 };
    gs.card = draw(gs);
    return gs;
  },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    if (!(a.from === cur || ctx.isHost(a.from))) return;
    if (a.type === 'guess' && gs.phase === 'guess') {
      const old = gs.card;
      const nw = draw(gs);
      gs.prev = old;
      gs.card = nw;
      const hi = rank(nw) > rank(old), lo = rank(nw) < rank(old);
      const ok = a.dir === 'hi' ? hi : lo;
      gs.phase = 'result';
      if (ok) {
        gs.streak++;
        gs.res = gs.streak >= MAXSTREAK ? 'max' : 'ok';
        if (gs.res === 'max') gs.give = gs.streak;
      } else {
        const n = 1 + gs.streak;
        ctx.drink(cur, n);
        gs.res = rank(nw) === rank(old) ? 'tie' : 'bad';
        gs.lost = n;
      }
    } else if (a.type === 'stop' && gs.phase === 'guess' && gs.streak > 0) {
      gs.give = gs.streak;
      gs.res = 'give';
      gs.phase = 'result';
    } else if (a.type === 'next' && gs.phase === 'result') {
      if (gs.res === 'ok') gs.phase = 'guess';
      else { nextPlayer(gs, ctx); gs.phase = 'guess'; }
      gs.res = null;
    }
  },
  pub(gs) { return { ...gs, deck: [] }; },
  view(gs, ui) {
    const cur = gs.ids[gs.turn];
    const may = ui.me === cur || ui.isHost;
    const who = `<div class="turn-tag">${esc(ui.name(cur))} ist dran · Serie ${gs.streak}</div>`;
    if (gs.phase === 'guess') {
      return `<div class="card-stage">${who}<div class="cards">${cardHtml(gs.card)}</div>
        ${may ? `<div class="row2"><button class="btn big" data-act="guess" data-p='{"dir":"hi"}'>⬆️ Höher</button><button class="btn big alt" data-act="guess" data-p='{"dir":"lo"}'>⬇️ Tiefer</button></div>
        ${gs.streak ? `<button class="btn" data-act="stop">Stopp – ${ui.u(gs.streak)} verteilen</button>` : ''}` : '<p class="muted">Warte auf den Tipp …</p>'}</div>`;
    }
    const msg = {
      ok: `<b class="good-t">Richtig!</b> Serie: ${gs.streak}`,
      bad: `<b class="bad-t">Falsch!</b> ${esc(ui.name(cur))} trinkt ${ui.u(gs.lost || 1)}.`,
      tie: `<b class="bad-t">Gleich!</b> Zählt als falsch – ${esc(ui.name(cur))} trinkt ${ui.u(gs.lost || 1)}.`,
      give: `<b class="good-t">Gestoppt!</b> ${esc(ui.name(cur))} verteilt ${ui.u(gs.give)}.`,
      max: `<b class="good-t">5 in Folge!</b> ${esc(ui.name(cur))} verteilt ${ui.u(gs.give)}.`,
    }[gs.res];
    const cards = gs.res === 'give' ? cardHtml(gs.card) : cardHtml(gs.prev, 'small') + '<span class="arrow">➜</span>' + cardHtml(gs.card);
    return `<div class="card-stage">${who}<div class="cards">${cards}</div><p class="resmsg">${msg}</p>
      ${may ? `<button class="btn big" data-act="next">${gs.res === 'ok' ? 'Weiterraten' : 'Weiter'}</button>` : '<p class="muted">Warte …</p>'}</div>`;
  },
};
