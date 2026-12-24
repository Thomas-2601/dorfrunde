// Kartenpyramide: Jeder bekommt 4 geheime Karten. Die Pyramide wird aufgedeckt – wer den Rang hat, verteilt Schlücke (Bluffen erlaubt!).
import { esc, shuffle } from '../util.js';
import { RANKS, SUITS, cardHtml, nextBtn } from './kit.js';

const ROWS = [5, 4, 3, 2, 1]; // unten nach oben: 1..5 Schlücke
const LEVEL = ROWS.flatMap((n, r) => Array(n).fill(r + 1));

export default {
  id: 'pyramide',
  name: 'Kartenpyramide',
  emoji: '🔺',
  color: '#7c3aed',
  tagline: 'Merk dir deine Karten – wer den Rang hat (oder blufft), verteilt.',
  phones: 'none',
  hotseat: true,
  min: 2,
  max: 8,
  rules: [
    'Jeder bekommt 4 verdeckte Karten und darf sie sich ansehen (👀). Merken!',
    'Der Host deckt die Pyramide Karte für Karte auf, unten beginnend. Wer den aufgedeckten Rang auf der Hand hat, verteilt Schlücke: untere Reihe 1, dann 2, 3, 4 – die Spitze 5.',
    'Bluffen ist erlaubt! Wird jemand beim Lügen erwischt (👀 Karten zeigen), trinkt er doppelt so viel.',
    'Zwischendurch darfst du jederzeit nochmal auf „Karten ansehen“ tippen.',
  ],
  init(ctx) {
    const deck = shuffle(Array.from({ length: 52 }, (_, i) => i));
    const ids = [...ctx.ids];
    const hands = Object.fromEntries(ids.map((id) => [id, [deck.pop(), deck.pop(), deck.pop(), deck.pop()]]));
    const pyr = Array.from({ length: LEVEL.length }, () => deck.pop());
    return { ids, hands, pyr, flipped: 0, peek: ids[0], seen: {}, phase: 'deal' };
  },
  pending(gs) { return gs.peek ? [gs.peek] : []; },
  act(gs, a, ctx) {
    if (a.type === 'seen' && gs.peek && (a.from === gs.peek || ctx.isHost(a.from))) {
      gs.seen[gs.peek] = 1;
      if (gs.phase === 'deal') {
        const nxt = gs.ids.find((id) => !gs.seen[id]);
        if (nxt) gs.peek = nxt; else { gs.peek = null; gs.phase = 'play'; }
      } else gs.peek = null;
    } else if (a.type === 'peek' && gs.phase === 'play' && !gs.peek && gs.ids.includes(a.pid) && (a.from === a.pid || ctx.isHost(a.from))) gs.peek = a.pid;
    else if (a.type === 'flip' && gs.phase === 'play' && !gs.peek && ctx.isHost(a.from)) { gs.flipped++; if (gs.flipped >= gs.pyr.length) gs.phase = 'end'; }
  },
  pub(gs, ctx, v) {
    const hands = gs.phase === 'end' ? gs.hands : Object.fromEntries(Object.entries(gs.hands).filter(([id]) => id === v && gs.peek === v));
    return { ...gs, hands };
  },
  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    const pyr = (() => {
      let i = 0;
      return `<div class="pyr">${ROWS.map((n, r) => `<div class="pyrow">${Array.from({ length: n }, () => { const idx = i++; const up = idx < gs.flipped; return up ? cardHtml(gs.pyr[idx], 'small') : `<div class="pcard back small">${LEVEL[idx]}</div>`; }).join('')}</div>`).reverse().join('')}</div>`;
    })();
    if (gs.phase === 'end') return `<div class="card-stage"><h3>🔺 Alle Karten sind offen</h3>${pyr}<p class="muted">Zeigt eure Hände – wer hat geblufft?</p><ul class="rank">${gs.ids.map((id) => `<li><span>${nm(id)}</span><span class="cards">${(gs.hands[id] || []).map((c) => `${RANKS[c % 13]}${SUITS[c % 4]}`).join(' ')}</span></li>`).join('')}</ul></div>`;
    if (gs.peek) {
      if (ui.me === gs.peek) return `<div class="card-stage"><h3>${nm(ui.me)}, deine Karten:</h3><div class="cards">${(gs.hands[ui.me] || []).map((c) => cardHtml(c)).join('')}</div><button class="btn big" data-act="seen">Gemerkt!</button></div>`;
      return `<div class="card-stage"><p class="muted">${nm(gs.peek)} schaut sich die Karten an …</p></div>`;
    }
    const lvl = gs.flipped ? LEVEL[gs.flipped - 1] : 0;
    const last = gs.flipped ? gs.pyr[gs.flipped - 1] : null;
    const peekBtns = (ui.isHost ? gs.ids : gs.ids.filter((id) => id === ui.me)).map((id) => `<button class="chip" data-act="peek" data-p='${JSON.stringify({ pid: id })}'>👀 ${nm(id)}</button>`).join('');
    return `<div class="card-stage">${pyr}${last !== null ? `<p class="resmsg"><b>${RANKS[last % 13]}</b> aufgedeckt – wer sie hat (oder blufft), verteilt <b>${ui.u(lvl)}</b>!</p>` : '<p class="muted">Die Pyramide ist bereit.</p>'}<div class="chips">${peekBtns}</div>${nextBtn(ui, gs.flipped ? 'Nächste Karte aufdecken' : 'Erste Karte aufdecken', 'flip')}</div>`;
  },
};
