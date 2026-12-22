// Hausregeln: Jede Runde kommt eine neue Regel dazu, bis es richtig chaotisch ist.
import { esc, shuffle } from '../util.js';
import { waitHost } from './kit.js';

const RULES = [
  'Wer „Bier“ sagt, trinkt.', 'Vor jedem Schluck „Prost, [Name]!“ zum Nachbarn sagen.', 'Nur mit der linken Hand trinken.',
  'Wer aufs Handy schaut, trinkt.', 'Alle sprechen nur noch hochdeutsch – Dialekt kostet einen Schluck.', 'Wer lacht, trinkt – wer zuerst lacht, doppelt.',
  'Niemand darf Namen sagen – nur „Du da“.', 'Wer flucht, trinkt.', 'Beim Anstoßen müssen sich alle in die Augen schauen.', 'Wer zeigt, trinkt (mit dem Finger auf Menschen).',
  'Jeder Satz muss mit „Also“ beginnen.', 'Wer den Tisch verlässt, muss vorher um Erlaubnis bitten.', 'Beim Trinken muss man aufstehen.',
  'Wer „ich“ sagt, trinkt.', 'Zum Trinken muss man einen Reim sagen.', 'Alle duzen sich als „Herr“ und „Frau“.', 'Wer zuletzt ‘Daumen hoch’ zeigt, wenn jemand niest, trinkt.',
  'Man darf nur flüstern.', 'Wer „nein“ sagt, trinkt.', 'Wer den Becher abstellt, ohne zu trinken, trinkt doppelt.',
];

export default {
  id: 'hausregeln',
  name: 'Hausregeln',
  emoji: '📜',
  color: '#6366f1',
  tagline: 'Jede Runde eine neue Regel – bis keiner mehr durchblickt.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Tippt auf „Neue Regel“. Sie gilt ab sofort für alle.',
    'Es gelten immer die letzten 6 Regeln, die älteste fliegt raus.',
    'Wer eine Regel bricht, trinkt 1 – jeder darf den Verstoß melden, der Host tippt „Verstoß“ beim Namen.',
    'Läuft nebenbei zu jedem anderen Spiel oder am Tisch.',
  ],
  init(ctx) { return { ids: [...ctx.ids], deck: shuffle(RULES), active: [], n: 0 }; },
  act(gs, a, ctx) {
    if (a.type === 'new' && (ctx.isHost(a.from) || gs.ids.includes(a.from))) {
      if (!gs.deck.length) gs.deck = shuffle(RULES);
      gs.active.push(gs.deck.pop());
      gs.n++;
      if (gs.active.length > 6) gs.active.shift();
    } else if (a.type === 'breach' && ctx.isHost(a.from) && gs.ids.includes(a.who)) ctx.drink(a.who, 1);
  },
  pub(gs) { return { ...gs, deck: [] }; },
  view(gs, ui) {
    const list = gs.active.map((r, i) => `<li class="${i === gs.active.length - 1 ? 'good' : ''}"><span>${i === gs.active.length - 1 ? '🆕' : '📜'} ${esc(r)}</span></li>`).join('');
    const chips = ui.isHost ? `<p class="muted">Regel gebrochen? Name antippen:</p><div class="chips">${gs.ids.map((id) => `<button class="chip" data-act="breach" data-p='${JSON.stringify({ who: id })}'>${esc(ui.name(id))}</button>`).join('')}</div>` : '';
    return `<div class="card-stage"><h3>Aktive Regeln (${gs.active.length})</h3><ul class="rank">${list || '<li><span class="muted">Noch keine Regel.</span></li>'}</ul>
      ${gs.ids.includes(ui.me) || ui.isHost ? '<button class="btn big" data-act="new">Neue Regel</button>' : waitHost}${chips}</div>`;
  },
};
