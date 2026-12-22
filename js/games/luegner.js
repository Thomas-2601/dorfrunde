// Lügner: Erzähl eine Geschichte – wahr oder erfunden? Die anderen stimmen ab.
import { esc, shuffle } from '../util.js';
import { nextBtn, waitHost } from './kit.js';

const PROMPTS = [
  'Dein peinlichster Moment auf einem Fest', 'Wann du zuletzt richtig Ärger bekommen hast', 'Eine Mutprobe aus deiner Jugend', 'Dein schlimmster Kater',
  'Ein Tier, das dir mal einen Streich gespielt hat', 'Das Verrückteste, was du im Urlaub erlebt hast', 'Eine Begegnung mit einer berühmten Person',
  'Wie du dich einmal verlaufen hast', 'Ein Geschenk, das richtig schiefging', 'Dein erstes Date', 'Eine Nacht, an die du dich kaum erinnerst',
  'Etwas, das du als Kind geklaut hast', 'Ein Streit mit den Nachbarn', 'Wie du mal fast verhaftet wurdest', 'Deine peinlichste Nachricht an die falsche Person',
  'Ein Job, den du schnell wieder hingeschmissen hast', 'Dein größter Fehlkauf', 'Eine Panne beim Autofahren oder Radfahren', 'Wann du zuletzt vor anderen geweint hast',
  'Ein Geheimnis, das du lange für dich behalten hast',
];

function load(gs) {
  gs.speaker = gs.order[gs.round % gs.order.length];
  gs.round++;
  gs.prompt = gs.deck[(gs.round - 1) % gs.deck.length];
  Object.assign(gs, { truth: null, votes: {}, res: null, phase: 'choose' });
}
const voters = (gs) => gs.ids.filter((id) => id !== gs.speaker);

export default {
  id: 'luegner',
  name: 'Lügner',
  emoji: '🤥',
  color: '#7c3aed',
  tagline: 'Erzähl eine Geschichte – wahr oder erfunden? Die anderen müssen raten.',
  phones: 'optional',
  hotseat: true,
  min: 3,
  max: 16,
  rules: [
    'Ein Thema erscheint. Der Erzähler entscheidet heimlich: wahre Geschichte oder erfunden?',
    'Dann erzählt er sie laut. Die anderen dürfen Fragen stellen.',
    'Alle anderen stimmen geheim ab: „Glaub ich“ oder „Lüge!“.',
    'Wer falsch liegt, trinkt 1. Hat die Mehrheit falsch gelegen, verteilt der Erzähler 2 – sonst trinkt er 2.',
  ],
  settings: [{ key: 'rounds', label: 'Geschichten', def: 0, options: [{ v: 0, l: 'Jeder 1×' }, { v: 6, l: '6' }, { v: 10, l: '10' }] }],
  init(ctx) {
    const order = shuffle(ctx.ids);
    const gs = { ids: [...ctx.ids], order, deck: shuffle(PROMPTS), round: 0, rounds: Number(ctx.opts.rounds) || order.length };
    load(gs);
    return gs;
  },
  pending(gs) {
    if (gs.phase === 'choose') return [gs.speaker];
    if (gs.phase === 'vote') return voters(gs).filter((id) => !(id in gs.votes));
    return [];
  },
  act(gs, a, ctx) {
    const sp = gs.speaker;
    if (a.type === 'choose' && gs.phase === 'choose' && a.from === sp) {
      gs.truth = a.truth === true;
      gs.phase = 'tell';
    } else if (a.type === 'told' && gs.phase === 'tell' && (a.from === sp || ctx.isHost(a.from))) gs.phase = 'vote';
    else if (a.type === 'vote' && gs.phase === 'vote') {
      if (!voters(gs).includes(a.from) || a.from in gs.votes || typeof a.believe !== 'boolean') return;
      gs.votes[a.from] = a.believe;
      if (voters(gs).filter((id) => ctx.online(id)).every((id) => id in gs.votes)) {
        const wrong = voters(gs).filter((id) => id in gs.votes && gs.votes[id] !== gs.truth);
        const right = Object.keys(gs.votes).length - wrong.length;
        wrong.forEach((id) => ctx.drink(id, 1));
        const fooled = wrong.length > right;
        if (wrong.length === right) gs.res = { wrong, outcome: 'tie', votes: { ...gs.votes } };
        else { gs.res = { wrong, outcome: fooled ? 'fooled' : 'caught', votes: { ...gs.votes } }; if (!fooled) ctx.drink(sp, 2); }
        gs.phase = 'result';
      }
    } else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) {
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else load(gs);
    }
  },
  pub(gs, ctx, v) {
    const base = { ...gs, deck: [] };
    if (gs.phase === 'result' || gs.phase === 'end') return base;
    return { ...base, truth: v === gs.speaker ? gs.truth : null, votes: Object.fromEntries(Object.keys(gs.votes).map((k) => [k, 1])) };
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>🤥 Ende</h2><p class="muted">Alle Geschichten sind erzählt.</p></div>`;
    const sp = esc(ui.name(gs.speaker));
    const head = `<div class="bigcard" style="--c:#7c3aed"><small>${sp} erzählt · ${gs.round}/${gs.rounds}</small><p>${esc(gs.prompt)}</p></div>`;
    const me = ui.me, isSp = me === gs.speaker;
    if (gs.phase === 'choose') return `<div class="card-stage">${head}${isSp ? `<p class="muted">Entscheide geheim:</p><div class="row2"><button class="btn big" data-act="choose" data-p='{"truth":true}'>✅ Wahr</button><button class="btn big alt" data-act="choose" data-p='{"truth":false}'>🤥 Erfunden</button></div>` : `<p class="muted">${sp} überlegt sich eine Geschichte …</p>`}</div>`;
    if (gs.phase === 'tell') return `<div class="card-stage">${head}<h3>${sp} erzählt jetzt!</h3><p class="muted">Stellt Fragen – findet die Lücken.</p>${isSp || ui.isHost ? '<button class="btn big" data-act="told">Fertig erzählt → Abstimmen</button>' : waitHost}</div>`;
    if (gs.phase === 'vote') {
      const n = Object.keys(gs.votes).length;
      const body = isSp ? '<p class="muted">Du bist Erzähler – warte auf die Stimmen.</p>' : me in gs.votes ? '<p class="muted">✔ Stimme abgegeben</p>' : `<div class="row2"><button class="btn big" data-act="vote" data-p='{"believe":true}'>👍 Glaub ich</button><button class="btn big alt" data-act="vote" data-p='{"believe":false}'>🤥 Lüge!</button></div>`;
      return `<div class="card-stage">${head}${body}<p class="muted">${n}/${gs.ids.length - 1} haben gewählt</p></div>`;
    }
    const r = gs.res;
    const verdict = gs.truth ? '✅ Die Geschichte war WAHR' : '🤥 Die Geschichte war ERFUNDEN';
    const out = { tie: 'Unentschieden – der Erzähler bleibt verschont.', fooled: `${sp} hat die Mehrheit getäuscht und verteilt ${ui.u(2)}!`, caught: `${sp} wurde durchschaut und trinkt ${ui.u(2)}.` }[r.outcome];
    return `<div class="card-stage">${head}<h3>${verdict}</h3><p class="resmsg">${out}</p><p class="muted">${r.wrong.length ? `Falsch gelegen (${ui.u(1)}): ${r.wrong.map((i) => esc(ui.name(i))).join(', ')}` : 'Alle haben richtig gelegen!'}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Ende' : 'Nächste Geschichte')}</div>`;
  },
};
