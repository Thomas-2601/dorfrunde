// Königsbecher (Ring of Fire): Karte ziehen, jede Zahl ist eine Regel. Der 4. König trinkt den Becher.
import { esc, shuffle } from '../util.js';
import { waitHost } from './kit.js';

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K', 'A'];
const SUITS = ['♠', '♥', '♦', '♣'];
const RULES = [
  ['Du', 'Zeig auf jemanden – er trinkt.'],
  ['Ich', 'Du trinkst selbst.'],
  ['Boden', 'Alle fassen den Boden an. Der Letzte trinkt.'],
  ['Himmel', 'Alle strecken die Hand nach oben. Der Letzte trinkt.'],
  ['Kategorie', 'Du nennst eine Kategorie, reihum wird genannt. Wer nichts weiß, trinkt.'],
  ['Reimen', 'Du nennst ein Wort, reihum wird gereimt. Wer nichts weiß, trinkt.'],
  ['Trinkpartner', 'Such dir einen Partner – ab jetzt trinkt ihr immer zusammen.'],
  ['Nie-Regel', '„Ich hab noch nie …“ – wer es getan hat, trinkt.'],
  ['Regelmeister', 'Du erfindest eine Regel, die bis zum Ende gilt.'],
  ['Daumenmeister', 'Leg irgendwann den Daumen auf den Tisch – der Letzte, der es merkt, trinkt.'],
  ['Fragemeister', 'Wer auf deine Fragen antwortet, trinkt.'],
  ['Königsbecher', 'Kipp einen Schluck deines Getränks in den Becher. Der 4. König trinkt ihn!'],
  ['Wasserfall', 'Alle trinken – du fängst an, der Nächste darf erst aufhören, wenn der Vorgänger aufhört.'],
];
const rankOf = (c) => c % 13;
// Index in RULES = Rang: 2→0 … K→11, A→12
const cardHtml = (c) => `<div class="pcard ${c % 4 === 1 || c % 4 === 2 ? 'red' : ''}"><b>${RANKS[rankOf(c)]}</b><span>${SUITS[c % 4]}</span></div>`;

export default {
  id: 'koenig',
  name: 'Königsbecher',
  emoji: '👑',
  color: '#a16207',
  tagline: 'Der Ring-of-Fire-Klassiker: Jede Karte hat eine Regel.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Reihum zieht jemand eine Karte. Auf dem Bildschirm steht die Regel dazu.',
    'Wasserfall, Boden, Himmel, Reimen, Kategorie … jede Zahl macht etwas anderes.',
    'Der Becher in der Mitte füllt sich bei jedem Königsbecher.',
    'Wer den 4. König zieht, trinkt den Becher – das Spiel ist aus.',
    'Ein Handy reicht: der aktuelle Spieler (oder der Host) tippt auf „Karte ziehen“.',
  ],
  init(ctx) {
    return { ids: [...ctx.ids], turn: Math.floor(Math.random() * ctx.ids.length), deck: shuffle([...Array(52).keys()]), card: null, by: null, kings: 0, phase: 'play' };
  },
  act(gs, a, ctx) {
    if (a.type !== 'draw' || gs.phase !== 'play') return;
    const cur = gs.ids[gs.turn];
    if (!(a.from === cur || ctx.isHost(a.from))) return;
    const c = gs.deck.pop();
    gs.card = c;
    gs.by = cur;
    const r = rankOf(c);
    if (r === 1) ctx.drink(cur, 1);
    if (r === 11) {
      gs.kings++;
      if (gs.kings >= 4) { gs.phase = 'end'; ctx.drink(cur, 3); return; }
    }
    if (!gs.deck.length) gs.phase = 'end';
    gs.turn = (gs.turn + 1) % gs.ids.length;
  },
  pub(gs) { return { ...gs, deck: [], left: gs.deck.length }; },
  view(gs, ui) {
    const cup = `<div class="muted">👑 ${gs.kings}/4 Könige · noch ${gs.left} Karten</div>`;
    let body = '';
    if (gs.card !== null) {
      const [t, d] = RULES[rankOf(gs.card)];
      body = `<div class="cards">${cardHtml(gs.card)}</div><div class="bigcard" style="--c:#a16207"><small>${esc(ui.name(gs.by))} hat gezogen</small><p>${esc(t)}</p><span>${esc(d)}</span></div>`;
    }
    if (gs.phase === 'end') return `<div class="card-stage">${cup}${body}<h2>${gs.kings >= 4 ? `👑 ${esc(ui.name(gs.by))} trinkt den Königsbecher!` : 'Stapel leer!'}</h2></div>`;
    const cur = gs.ids[gs.turn];
    const may = ui.me === cur || ui.isHost;
    return `<div class="card-stage">${cup}${body}<div class="turn-tag">${esc(ui.name(cur))} ist dran</div>${may ? '<button class="btn big" data-act="draw">Karte ziehen</button>' : waitHost}</div>`;
  },
};
