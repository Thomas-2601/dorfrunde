// Kategorien-Kette: reihum etwas zur Kategorie nennen, nichts doppelt, Zeitlimit.
import { esc, shuffle } from '../util.js';
import { KATEGORIEN } from './content.js';

function setTurn(gs, ctx) {
  for (let k = 0; k < gs.ids.length; k++) {
    if (ctx.online(gs.ids[gs.turn])) break;
    gs.turn = (gs.turn + 1) % gs.ids.length;
  }
  gs.tid++;
  ctx.after(gs.secs * 1000, 'timeout', { tid: gs.tid });
}
function newCat(gs) {
  if (!gs.deck.length) gs.deck = shuffle(KATEGORIEN);
  gs.cat = gs.deck.pop();
  gs.said = 0;
}

export default {
  id: 'kategorien',
  name: 'Kategorien-Kette',
  emoji: '🔗',
  color: '#06b6d4',
  tagline: 'Reihum was zur Kategorie nennen – nichts doppelt, nicht zu lahm.',
  phones: 'optional',
  min: 2,
  max: 16,
  rules: [
    'Eine Kategorie erscheint, z. B. „Biermarken“.',
    'Reihum nennt jeder etwas dazu – ohne Wiederholung.',
    'Wer dran ist und nichts weiß, zu lange braucht oder etwas doppelt sagt, trinkt 1.',
    'Jeder darf „Fehler!“ drücken, wenn jemand patzt. Danach kommt eine neue Kategorie.',
  ],
  settings: [{ key: 'secs', label: 'Zeit pro Antwort', def: 6, options: [{ v: 4, l: '4 s' }, { v: 6, l: '6 s' }, { v: 10, l: '10 s' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], turn: Math.floor(Math.random() * ctx.ids.length), tid: 0, secs: Number(ctx.opts.secs) || 6, deck: shuffle(KATEGORIEN), cat: '', said: 0, last: null };
    newCat(gs);
    setTurn(gs, ctx);
    return gs;
  },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    const fail = () => {
      ctx.drink(cur, 1);
      gs.last = cur;
      gs.turn = (gs.turn + 1) % gs.ids.length;
      newCat(gs);
      setTurn(gs, ctx);
    };
    if (a.type === 'ok' && (a.from === cur || ctx.isHost(a.from))) {
      gs.said++;
      gs.turn = (gs.turn + 1) % gs.ids.length;
      setTurn(gs, ctx);
    } else if (a.type === 'fail' && gs.ids.includes(a.from)) fail();
    else if (a.type === 'timer' && a.name === 'timeout' && a.tid === gs.tid) fail();
  },
  view(gs, ui) {
    const cur = gs.ids[gs.turn];
    const may = ui.me === cur || ui.isHost;
    const last = gs.last ? `<p class="muted">Letzter Fehler: ${esc(ui.name(gs.last))} (${ui.u(1)})</p>` : '';
    return `<div class="card-stage"><div class="turn-tag">${esc(ui.name(cur))} ist dran</div>
      <div class="bigcard" style="--c:#06b6d4"><small>Kategorie · ${gs.said} genannt</small><p>${esc(gs.cat)}</p></div>
      <div class="timebar"><i style="animation-duration:${gs.secs}s" data-k="${gs.tid}"></i></div>
      <div class="row2">${may ? '<button class="btn big" data-act="ok">✔ Genannt</button>' : ''}<button class="btn big alt" data-act="fail">✘ Fehler!</button></div>${last}</div>`;
  },
};
