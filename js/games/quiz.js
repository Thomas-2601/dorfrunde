// Quiz: 4 Antworten, eine stimmt. Wer falsch liegt, trinkt.
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

const QS = [
  ['Was ist die Hauptstadt von Australien?', 'Canberra', ['Sydney', 'Melbourne', 'Perth']],
  ['Wie viele Planeten hat unser Sonnensystem?', '8', ['7', '9', '10']],
  ['Welches chemische Symbol hat Gold?', 'Au', ['Ag', 'Go', 'Gd']],
  ['Wer malte die Mona Lisa?', 'Leonardo da Vinci', ['Michelangelo', 'Rembrandt', 'Picasso']],
  ['Welches ist der größte Ozean der Erde?', 'Pazifik', ['Atlantik', 'Indischer Ozean', 'Arktischer Ozean']],
  ['Welcher Fluss fließt durch Köln?', 'Rhein', ['Elbe', 'Main', 'Donau']],
  ['In welchem Land liegt Machu Picchu?', 'Peru', ['Mexiko', 'Chile', 'Bolivien']],
  ['Wer schrieb „Faust“?', 'Goethe', ['Schiller', 'Lessing', 'Brecht']],
  ['Was ist die Hauptzutat von Guacamole?', 'Avocado', ['Gurke', 'Erbse', 'Zucchini']],
  ['Wie viele Ringe hat das Olympia-Symbol?', '5', ['4', '6', '7']],
  ['Was ist die Hauptstadt von Kanada?', 'Ottawa', ['Toronto', 'Montreal', 'Vancouver']],
  ['Welches ist das größte Landsäugetier?', 'Afrikanischer Elefant', ['Nashorn', 'Giraffe', 'Flusspferd']],
  ['Wie viele Beine hat eine Spinne?', '8', ['6', '10', '12']],
  ['Welches chemische Element hat das Symbol O?', 'Sauerstoff', ['Gold', 'Osmium', 'Wasserstoff']],
  ['Aus welcher Stadt stammt das Kölsch?', 'Köln', ['Düsseldorf', 'Bonn', 'Aachen']],
  ['Welche Farbe entsteht aus Blau und Gelb?', 'Grün', ['Orange', 'Lila', 'Braun']],
  ['Wie heißt die Hauptstadt von Italien?', 'Rom', ['Mailand', 'Neapel', 'Venedig']],
  ['Wie viele Spieler hat eine Fußballmannschaft auf dem Feld?', '11', ['9', '10', '12']],
  ['Welches Getränk wird aus Hopfen, Malz, Hefe und Wasser gebraut?', 'Bier', ['Wein', 'Met', 'Cidre']],
  ['Welcher Planet ist der Sonne am nächsten?', 'Merkur', ['Venus', 'Mars', 'Erde']],
  ['In welcher Stadt steht das Brandenburger Tor?', 'Berlin', ['Dresden', 'Hamburg', 'München']],
];

function load(gs) {
  gs.round++;
  const [q, right, wrong] = gs.deck[(gs.round - 1) % gs.deck.length];
  const opts = shuffle([right, ...wrong]);
  Object.assign(gs, { q, opts, correct: opts.indexOf(right), answers: {}, res: null, phase: 'ask', gone: [] });
}
function resolve(gs, ctx) {
  const wrong = gs.ids.filter((id) => gs.answers[id] !== gs.correct);
  wrong.forEach((id) => ctx.drink(id, 1));
  gs.res = { wrong, answers: { ...gs.answers } };
  gs.phase = 'result';
}

export default {
  id: 'quiz',
  name: 'Quiz',
  emoji: '❓',
  color: '#2563eb',
  tagline: 'Vier Antworten, eine stimmt. Wer falsch liegt, trinkt.',
  phones: 'optional',
  hotseat: true,
  min: 2,
  max: 16,
  rules: [
    'Eine Frage mit vier Antworten erscheint.',
    'Jeder wählt heimlich – mit einem Handy wird es weitergegeben.',
    'Wer falsch oder gar nicht antwortet, trinkt 1.',
  ],
  settings: [{ key: 'rounds', label: 'Fragen', def: 8, options: [{ v: 5, l: '5' }, { v: 8, l: '8' }, { v: 12, l: '12' }, { v: 22, l: 'Alle' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], deck: shuffle(QS), rounds: Number(ctx.opts.rounds) || 8, round: 0 };
    load(gs);
    return gs;
  },
  pending(gs) { return gs.phase === 'ask' ? gs.ids.filter((id) => !(id in gs.answers)) : []; },
  act(gs, a, ctx) {
    if (a.type === 'answer' && gs.phase === 'ask') {
      if (!gs.ids.includes(a.from) || a.from in gs.answers || !(a.v >= 0 && a.v < 4)) return;
      gs.answers[a.from] = a.v;
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.answers)) resolve(gs, ctx);
    } else if (a.type === 'fifty' && ctx.isHost(a.from) && gs.phase === 'ask' && !gs.gone.length) {
      gs.gone = shuffle([0, 1, 2, 3].filter((i) => i !== gs.correct)).slice(0, 2);
    } else if (a.type === 'reveal' && ctx.isHost(a.from) && gs.phase === 'ask') resolve(gs, ctx);
    else if (a.type === 'next' && ctx.isHost(a.from) && gs.phase === 'result') {
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else load(gs);
    }
  },
  pub(gs) {
    const base = { ...gs, deck: [] };
    return gs.phase === 'ask' ? { ...base, correct: -1, answers: Object.fromEntries(Object.keys(gs.answers).map((k) => [k, 1])) } : base;
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>🏁 Quiz vorbei</h2></div>`;
    const head = `<div class="bigcard" style="--c:#2563eb"><small>Frage ${gs.round}/${gs.rounds}</small><p>${esc(gs.q)}</p></div>`;
    const L = ['A', 'B', 'C', 'D'];
    if (gs.phase === 'result') {
      const r = gs.res;
      return `<div class="card-stage">${head}<ul class="rank">${gs.opts.map((o, i) => `<li class="${i === gs.correct ? 'good' : ''}"><span>${L[i]}) ${esc(o)}</span><span>${gs.ids.filter((id) => r.answers[id] === i).map((id) => esc(ui.name(id))).join(', ')}</span></li>`).join('')}</ul>
        <p>${r.wrong.length ? `<b class="drink">Trinken (${ui.u(1)}):</b> ${r.wrong.map((i) => esc(ui.name(i))).join(', ')}` : 'Alle richtig! 🎉'}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Fertig' : 'Nächste Frage')}</div>`;
    }
    const n = Object.keys(gs.answers).length;
    const inGame = gs.ids.includes(ui.me);
    const body = !inGame ? '<p class="muted">Du schaust nur zu.</p>' : ui.me in gs.answers ? '<p class="muted">✔ Antwort gespeichert …</p>' : `<div class="answers">${gs.opts.map((o, i) => `<button class="btn" data-act="answer" data-p='{"v":${i}}' ${gs.gone?.includes(i) ? 'disabled style="opacity:.25"' : ''}><b>${L[i]}</b> ${esc(o)}</button>`).join('')}</div>`;
    return `<div class="card-stage">${head}${body}<p class="muted">${n}/${gs.ids.length} haben geantwortet</p>${ui.isHost ? `<div class="row2">${gs.gone?.length ? '' : '<button class="btn" data-act="fifty">💡 50:50 Hinweis</button>'}${n ? '<button class="btn" data-act="reveal">Jetzt auflösen</button>' : ''}</div>` : ''}</div>`;
  },
};
