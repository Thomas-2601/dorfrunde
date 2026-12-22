// Wahrheit oder Pflicht: reihum, mit Dorf-Aufgaben. Passen kostet einen Schluck-Strafe.
import { esc, shuffle } from '../util.js';
import { WAHRHEIT, PFLICHT } from './content.js';

const deckOf = (list, lvl) => shuffle(list.filter(([l]) => l <= lvl).map(([, t]) => t));
function advance(gs, ctx) {
  for (let k = 0; k < gs.ids.length; k++) {
    gs.turn = (gs.turn + 1) % gs.ids.length;
    if (ctx.online(gs.ids[gs.turn])) break;
  }
  gs.phase = 'pick';
  gs.text = '';
}

export default {
  id: 'wahrheitpflicht',
  name: 'Wahrheit oder Pflicht',
  emoji: '🎭',
  color: '#f97316',
  tagline: 'Reihum Wahrheit oder Pflicht – passen kostet.',
  phones: 'optional',
  min: 2,
  max: 16,
  rules: [
    'Der Reihe nach ist jemand dran und wählt Wahrheit oder Pflicht.',
    'Die Aufgabe erscheint für alle auf dem Bildschirm.',
    'Erledigt? Dann geht’s weiter. Wer passt, trinkt 2.',
    'Wie scharf die Karten sind, stellst du in der Lobby ein.',
  ],
  init(ctx) {
    const lvl = ctx.settings.level;
    const ids = [...ctx.ids];
    return { ids, turn: Math.floor(Math.random() * ids.length), phase: 'pick', kind: null, text: '', dt: deckOf(WAHRHEIT, lvl), dd: deckOf(PFLICHT, lvl), lvl };
  },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    const may = a.from === cur || ctx.isHost(a.from);
    if (!may) return;
    if (a.type === 'pick' && gs.phase === 'pick') {
      const kind = a.kind === 'dare' ? 'dare' : 'truth';
      const key = kind === 'dare' ? 'dd' : 'dt';
      if (!gs[key].length) gs[key] = deckOf(kind === 'dare' ? PFLICHT : WAHRHEIT, gs.lvl);
      gs.kind = kind;
      gs.text = gs[key].pop();
      gs.phase = 'card';
    } else if (a.type === 'done' && gs.phase === 'card') advance(gs, ctx);
    else if (a.type === 'pass' && gs.phase === 'card') {
      ctx.drink(cur, 2);
      advance(gs, ctx);
    }
  },
  pub(gs) { return { ...gs, dt: [], dd: [] }; },
  view(gs, ui) {
    const cur = gs.ids[gs.turn];
    const may = ui.me === cur || ui.isHost;
    const who = `<div class="turn-tag">${esc(ui.name(cur))} ist dran</div>`;
    if (gs.phase === 'pick') {
      return `<div class="card-stage">${who}<div class="bigcard" style="--c:#f97316"><p>Wahrheit oder Pflicht?</p></div>
        ${may ? `<div class="row2"><button class="btn big" data-act="pick" data-p='{"kind":"truth"}'>🤔 Wahrheit</button><button class="btn big alt" data-act="pick" data-p='{"kind":"dare"}'>🔥 Pflicht</button></div>` : '<p class="muted">Warte auf die Entscheidung …</p>'}</div>`;
    }
    return `<div class="card-stage">${who}<div class="bigcard" style="--c:${gs.kind === 'dare' ? '#ef4444' : '#3b82f6'}"><small>${gs.kind === 'dare' ? 'Pflicht' : 'Wahrheit'}</small><p>${esc(gs.text)}</p></div>
      ${may ? `<div class="row2"><button class="btn big" data-act="done">✔ Erledigt</button><button class="btn big alt" data-act="pass">Passen (${ui.u(2)})</button></div>` : '<p class="muted">Warte …</p>'}</div>`;
  },
};
