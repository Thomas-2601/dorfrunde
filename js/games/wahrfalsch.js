// Wahr oder Falsch: Wer falsch liegt, trinkt.
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

const QS = [
  ['Ein Oktopus hat drei Herzen.', true, 'Zwei Kiemenherzen und ein Körperherz.'],
  ['Ein Blitz schlägt nie zweimal an derselben Stelle ein.', false, 'Der Empire State Building wird mehrmals im Jahr getroffen.'],
  ['Honig kann praktisch nicht verderben.', true, 'Er ist so zuckerreich und trocken, dass Bakterien keine Chance haben.'],
  ['Die Chinesische Mauer ist mit bloßem Auge vom Mond aus zu sehen.', false, 'Sie ist viel zu schmal.'],
  ['Bananen sind botanisch gesehen Beeren.', true, 'Erdbeeren dagegen nicht.'],
  ['Erdnüsse sind botanisch gesehen Nüsse.', false, 'Sie gehören zu den Hülsenfrüchten.'],
  ['Der Mensch nutzt nur etwa 10 % seines Gehirns.', false, 'Das ist ein Mythos – wir nutzen praktisch alles.'],
  ['Goldfische haben ein Gedächtnis von nur 3 Sekunden.', false, 'Sie können sich Monate lang erinnern.'],
  ['Haie sind Säugetiere.', false, 'Sie sind Knorpelfische.'],
  ['Die Tomate ist botanisch eine Frucht.', true, 'Genauer: eine Beere.'],
  ['Ein Tag auf der Venus dauert länger als ein Venus-Jahr.', true, 'Die Venus dreht sich extrem langsam.'],
  ['Strauße stecken bei Gefahr den Kopf in den Sand.', false, 'Das tun sie nicht.'],
  ['Das Oktoberfest findet größtenteils im September statt.', true, 'Es beginnt im September und endet Anfang Oktober.'],
  ['Kamele speichern Wasser in ihren Höckern.', false, 'Dort ist Fett gespeichert.'],
  ['Alkohol wärmt den Körper wirklich auf.', false, 'Er erweitert die Gefäße, der Körper kühlt dadurch eher aus.'],
  ['Fledermäuse sind blind.', false, 'Sie sehen sogar ganz gut.'],
  ['Ein Pferd kann sich nicht übergeben.', true, 'Der Schließmuskel am Magen lässt es nicht zu.'],
  ['Spinnen sind Insekten.', false, 'Sie sind Spinnentiere mit 8 Beinen.'],
  ['Wale sind Fische.', false, 'Sie sind Säugetiere.'],
  ['Der Mensch hat genau fünf Sinne.', false, 'Es gibt noch Gleichgewicht, Temperatur, Schmerz …'],
  ['Eine Garnele hat ihr Herz im Kopf.', true, 'Es sitzt im Kopfbrustbereich.'],
  ['Heißes Wasser gefriert manchmal schneller als kaltes (Mpemba-Effekt).', true, 'Unter bestimmten Bedingungen, die Forscher noch diskutieren.'],
];

function load(gs) {
  gs.round++;
  gs.q = gs.deck[(gs.round - 1) % gs.deck.length];
  gs.answers = {};
  gs.res = null;
  gs.phase = 'ask';
}
function resolve(gs, ctx) {
  const truth = gs.q[1];
  const wrong = gs.ids.filter((id) => gs.answers[id] !== truth);
  wrong.forEach((id) => ctx.drink(id, 1));
  gs.res = { truth, wrong, answers: { ...gs.answers } };
  gs.phase = 'result';
}

export default {
  id: 'wahrfalsch',
  name: 'Wahr oder Falsch',
  emoji: '🧠',
  color: '#14b8a6',
  tagline: 'Stimmt die Behauptung? Wer falsch liegt, trinkt.',
  phones: 'optional',
  hotseat: true,
  min: 2,
  max: 16,
  rules: [
    'Eine Behauptung erscheint. Tippe auf „Wahr“ oder „Falsch“.',
    'Wer falsch liegt (oder nicht antwortet), trinkt 1.',
    'Nach der Auflösung gibt es eine kurze Erklärung.',
  ],
  settings: [{ key: 'rounds', label: 'Fragen', def: 8, options: [{ v: 5, l: '5' }, { v: 8, l: '8' }, { v: 12, l: '12' }, { v: 22, l: 'Alle' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], deck: shuffle(QS), rounds: Number(ctx.opts.rounds) || 8, round: 0 };
    load(gs);
    return gs;
  },
  act(gs, a, ctx) {
    if (a.type === 'answer' && gs.phase === 'ask') {
      if (!gs.ids.includes(a.from) || a.from in gs.answers || typeof a.v !== 'boolean') return;
      gs.answers[a.from] = a.v;
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.answers)) resolve(gs, ctx);
    } else if (a.type === 'reveal' && ctx.isHost(a.from) && gs.phase === 'ask') resolve(gs, ctx);
    else if (a.type === 'next' && ctx.isHost(a.from) && gs.phase === 'result') {
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else load(gs);
    }
  },
  pending: (gs) => (gs.phase === 'ask' ? gs.ids.filter((id) => !(id in gs.answers)) : []),
  pub(gs) {
    if (gs.phase !== 'ask') return { ...gs, deck: [] };
    return { ...gs, deck: [], q: [gs.q[0]], answers: Object.fromEntries(Object.keys(gs.answers).map((k) => [k, 1])) };
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>🏁 Quiz vorbei</h2></div>`;
    const head = `<div class="bigcard" style="--c:#14b8a6"><small>Behauptung ${gs.round}/${gs.rounds}</small><p>${esc(gs.q[0])}</p></div>`;
    if (gs.phase === 'result') {
      const r = gs.res;
      return `<div class="card-stage">${head}<p class="resmsg"><b class="${r.truth ? 'good-t' : 'bad-t'}">${r.truth ? '✔ WAHR' : '✘ FALSCH'}</b><br><span class="muted">${esc(gs.q[2])}</span></p>
        <p>${r.wrong.length ? `<b class="drink">Trinken (${ui.u(1)}):</b> ${r.wrong.map((i) => esc(ui.name(i))).join(', ')}` : 'Alle richtig! 🎉'}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Fertig' : 'Nächste Frage')}</div>`;
    }
    const n = Object.keys(gs.answers).length;
    const inGame = gs.ids.includes(ui.me);
    const body = !inGame ? '<p class="muted">Du schaust nur zu.</p>' : ui.me in gs.answers ? '<p class="muted">✔ Antwort gespeichert …</p>'
      : `<div class="row2"><button class="btn big" style="background:#16a34a;color:#fff" data-act="answer" data-p='{"v":true}'>✔ Wahr</button><button class="btn big" style="background:#dc2626;color:#fff" data-act="answer" data-p='{"v":false}'>✘ Falsch</button></div>`;
    return `<div class="card-stage">${head}${body}<p class="muted">${n}/${gs.ids.length} haben geantwortet</p>${ui.isHost && n ? '<button class="btn" data-act="reveal">Jetzt auflösen</button>' : ''}</div>`;
  },
};
