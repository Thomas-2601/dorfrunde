// Nicht lachen! Flachwitze – wer lacht, trinkt. Bewusst kurz und albern.
import { esc, shuffle } from '../util.js';
import { waitHost } from './kit.js';

const JOKES = [
  ['Treffen sich zwei Jäger.', 'Beide tot.'], ['Was ist grün und klopft an die Tür?', 'Ein Klopfsalat.'], ['Wie nennt man einen Boomerang, der nicht zurückkommt?', 'Stock.'],
  ['Was ist ein Keks unter einem Baum?', 'Ein schattiges Plätzchen.'], ['Was steht auf dem Grabstein eines Mathematikers?', 'Problem gelöst.'], ['Wie heißt ein Spanier ohne Auto?', 'Carlos.'],
  ['Was macht ein Clown im Büro?', 'Faxen.'], ['Was ist weiß und stört beim Essen?', 'Eine Lawine.'], ['Wie nennt man ein Kamel ohne Höcker?', 'Pferd.'],
  ['Was liegt am Strand und spricht undeutlich?', 'Eine Nuschel.'], ['Was sagt ein Fisch, der gegen die Wand schwimmt?', 'Damm.'], ['Warum können Seeräuber keinen Kreis zeichnen?', 'Weil sie Pi-raten sind.'],
  ['Was ist gelb und kann nicht schwimmen?', 'Ein Bagger.'], ['Was sagt der Teddybär, wenn er nichts mehr essen mag?', 'Danke, ich bin schon voll gestopft.'], ['Was macht ein Pirat am Computer?', 'Er drückt die Enter-Taste.'],
  ['Warum können Geister so schlecht lügen?', 'Weil man sie leicht durchschaut.'], ['Was ist braun, klebrig und läuft durch die Wüste?', 'Ein Karamel.'], ['Was sagt der große Stift zum kleinen Stift?', 'Wachs-mal-stift!'],
  ['Was trinkt ein Mähdrescher am liebsten?', 'Korn.'], ['Was macht der Landwirt, wenn er schlecht drauf ist?', 'Er geht dem Hahn auf den Kamm.'], ['Warum hat der Maibaum keinen Führerschein?', 'Er steht lieber.'],
  ['Wie nennt man jemanden, der mit seiner Kuh spricht?', 'Weidlich verwirrt.'],
];

function load(gs) {
  gs.round++;
  gs.joke = gs.deck[(gs.round - 1) % gs.deck.length];
  gs.laughed = [];
  gs.phase = 'setup';
}

export default {
  id: 'nichtlachen',
  name: 'Nicht lachen!',
  emoji: '😂',
  color: '#f59e0b',
  tagline: 'Flachwitze am Fließband – wer lacht, trinkt. Kurz und albern.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Der Host liest den Witz vor (Setup, dann die Pointe).',
    'Wer lacht, grinst oder prustet, muss sich selbst oder von den anderen antippen lassen.',
    'Jeder Lacher trinkt 1. Wer ganz ernst blieb, verteilt nichts – das ist Strafe genug.',
    'Zwischendurch wirklich: Wer „nur schmunzelt“, zählt!',
  ],
  settings: [{ key: 'rounds', label: 'Witze', def: 8, options: [{ v: 5, l: '5' }, { v: 8, l: '8' }, { v: 12, l: '12' }, { v: 20, l: '20' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], deck: shuffle(JOKES), round: 0, rounds: Number(ctx.opts.rounds) || 8, total: {} };
    load(gs);
    return gs;
  },
  act(gs, a, ctx) {
    const host = ctx.isHost(a.from);
    if (a.type === 'punch' && gs.phase === 'setup' && host) gs.phase = 'punch';
    else if (a.type === 'laugh' && gs.phase === 'punch' && gs.ids.includes(a.pid) && (host || a.from === a.pid)) {
      gs.laughed = gs.laughed.includes(a.pid) ? gs.laughed.filter((x) => x !== a.pid) : [...gs.laughed, a.pid];
    } else if (a.type === 'next' && gs.phase === 'punch' && host) {
      gs.laughed.forEach((id) => { ctx.drink(id, 1); gs.total[id] = (gs.total[id] || 0) + 1; });
      gs.last = gs.laughed.length;
      if (gs.round >= gs.rounds) gs.phase = 'end'; else load(gs);
    }
  },
  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.total[b] || 0) - (gs.total[a] || 0));
      return `<div class="center-col"><h2>😂 Das war’s!</h2><p class="muted">Meiste Lacher zuerst:</p><ul class="rank">${rank.map((id, i) => `<li class="${i === 0 ? 'bad' : ''}"><span>${i === 0 ? '🤣 ' : ''}${nm(id)}</span><span>${gs.total[id] || 0}× gelacht</span></li>`).join('')}</ul></div>`;
    }
    const tag = `<div class="turn-tag">Witz ${gs.round}/${gs.rounds}</div>`;
    if (gs.phase === 'setup') return `<div class="card-stage">${tag}<div class="bigcard" style="--c:#f59e0b"><p>${esc(gs.joke[0])}</p></div>${ui.isHost ? '<button class="btn big" data-act="punch">Pointe!</button>' : waitHost}</div>`;
    return `<div class="card-stage">${tag}<div class="bigcard" style="--c:#f59e0b"><small>${esc(gs.joke[0])}</small><p>${esc(gs.joke[1])}</p></div><h3>Wer hat gelacht?</h3>
      <div class="chips">${gs.ids.map((id) => `<button class="chip ${gs.laughed.includes(id) ? 'on' : ''}" data-act="laugh" data-p='${JSON.stringify({ pid: id })}'>${nm(id)}</button>`).join('')}</div>
      ${ui.isHost ? `<button class="btn big" data-act="next">${gs.laughed.length ? `${gs.laughed.length} Lacher trinken ${ui.u(1)} →` : 'Keiner gelacht →'}</button>` : waitHost}</div>`;
  },
};
