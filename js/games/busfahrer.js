// Busfahrer (Kartenfragen): Jeder beantwortet nacheinander 4 Fragen zu aufgedeckten Karten. Falsch = trinken.
import { esc, shuffle } from '../util.js';
import { cardHtml, isRed, nextBtn } from './kit.js';

const newDeck = () => shuffle([...Array(52).keys()]);
const QTXT = ['Rot oder Schwarz?', 'Höher oder tiefer als die erste Karte?', 'Zwischen den beiden Karten – oder außerhalb?', 'Welche Farbe (Symbol) hat die nächste Karte?'];

export default {
  id: 'busfahrer',
  name: 'Busfahrer',
  emoji: '🚌',
  color: '#ca8a04',
  tagline: '4 Kartenfragen pro Spieler. Wer falsch rät, trinkt – von Frage zu Frage mehr.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Jeder Spieler ist einmal mit 4 Fragen dran – der Reihe nach.',
    '1. Rot oder Schwarz? 2. Höher oder tiefer als Karte 1? 3. Zwischen den ersten beiden Karten oder außerhalb? 4. Welches Symbol?',
    'Eine falsche Antwort kostet so viele Schlücke, wie die Frage Nummer hat (1 bis 4).',
    'Gleichstand (z. B. gleicher Wert) zählt als falsch. Wer am Ende am meisten getrunken hat, ist der Busfahrer!',
  ],
  init(ctx) {
    return { ids: [...ctx.ids], turn: 0, q: 0, hand: [], deck: newDeck(), phase: 'ask', res: null, total: {} };
  },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    if (!(a.from === cur || ctx.isHost(a.from))) return;
    if (a.type === 'ans' && gs.phase === 'ask') {
      if (!gs.deck.length) gs.deck = newDeck();
      const c = gs.deck.pop();
      const h = gs.hand, v = a.v, r = (x) => x % 13;
      let ok = false;
      if (gs.q === 0) ok = v === 'red' ? isRed(c) : v === 'black' ? !isRed(c) : false;
      else if (gs.q === 1) ok = v === 'hi' ? r(c) > r(h[0]) : v === 'lo' ? r(c) < r(h[0]) : false;
      else if (gs.q === 2) { const lo = Math.min(r(h[0]), r(h[1])), hi = Math.max(r(h[0]), r(h[1])); ok = v === 'in' ? r(c) > lo && r(c) < hi : v === 'out' ? r(c) < lo || r(c) > hi : false; }
      else ok = v === c % 4;
      h.push(c);
      if (!ok) { ctx.drink(cur, gs.q + 1); gs.total[cur] = (gs.total[cur] || 0) + gs.q + 1; }
      gs.res = { ok, c };
      gs.phase = 'result';
    } else if (a.type === 'next' && gs.phase === 'result') {
      if (gs.q < 3) { gs.q++; gs.phase = 'ask'; }
      else { gs.turn++; gs.q = 0; gs.hand = []; gs.phase = gs.turn >= gs.ids.length ? 'end' : 'ask'; }
      gs.res = null;
    }
  },
  pub(gs) { return { ...gs, deck: [] }; },
  view(gs, ui) {
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.total[b] || 0) - (gs.total[a] || 0));
      return `<div class="center-col"><h2>🚌 Endstand</h2><ul class="rank">${rank.map((id, i) => `<li class="${i === 0 ? 'bad' : ''}"><span>${i === 0 ? '🚌 ' : ''}${esc(ui.name(id))}</span><span>${ui.u(gs.total[id] || 0)}</span></li>`).join('')}</ul><p class="muted">${esc(ui.name(rank[0]))} ist der Busfahrer!</p></div>`;
    }
    const cur = gs.ids[gs.turn];
    const may = ui.isHost || ui.me === cur;
    const hand = `<div class="cards">${gs.hand.map((c, i) => cardHtml(c, gs.hand.length > 2 ? 'small' : '')).join('') || '<div class="pcard back">?</div>'}</div>`;
    const head = `<div class="turn-tag">${esc(ui.name(cur))} · Frage ${gs.q + 1}/4</div>`;
    if (gs.phase === 'result') {
      return `<div class="card-stage">${head}${hand}<p class="resmsg">${gs.res.ok ? '<b class="good-t">Richtig!</b>' : `<b class="bad-t">Falsch!</b> ${esc(ui.name(cur))} trinkt ${ui.u(gs.q + 1)}.`}</p>${may ? `<button class="btn big" data-act="next">${gs.q < 3 ? 'Nächste Frage' : 'Nächster Spieler'}</button>` : '<p class="muted">Warte …</p>'}</div>`;
    }
    const B = (v, t, cls = '') => `<button class="btn big ${cls}" data-act="ans" data-p='${JSON.stringify({ v })}'>${t}</button>`;
    const opts = [
      B('red', '🟥 Rot') + B('black', '⬛ Schwarz', 'alt'),
      B('hi', '⬆️ Höher') + B('lo', '⬇️ Tiefer', 'alt'),
      B('in', '↔️ Dazwischen') + B('out', '↕️ Außerhalb', 'alt'),
    ][gs.q];
    const suits = gs.q === 3 ? `<div class="row2">${[0, 1, 2, 3].map((i) => `<button class="btn big ${i % 2 ? 'alt' : ''}" data-act="ans" data-p='{"v":${i}}'>${['♠', '♥', '♦', '♣'][i]}</button>`).join('')}</div>` : '';
    return `<div class="card-stage">${head}${hand}<h3>${QTXT[gs.q]}</h3>${may ? (gs.q === 3 ? suits : `<div class="row2">${opts}</div>`) : '<p class="muted">Warte auf den Tipp …</p>'}</div>`;
  },
};
