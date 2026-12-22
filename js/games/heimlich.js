// Heimliche Aufgabe: Jeder bekommt geheim eine kleine Aufgabe für den Abend. Wer sie unbemerkt schafft, verteilt.
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

const TASKS = [
  'Bring jemanden dazu, das Wort „Traktor“ zu sagen.', 'Fasse dir im Gespräch fünfmal ans Ohr.', 'Bring jemanden dazu, dir die Hand zu schütteln.',
  'Erwähne beiläufig, dass du heimlich Opernsänger bist.', 'Sag „Prost“ mit einem anderen Wort (z. B. „Gesundheit“) und alle stoßen trotzdem mit an.',
  'Bring zwei Leute dazu, gleichzeitig dasselbe Wort zu sagen.', 'Frage jemanden nach der Uhrzeit, obwohl du eine Uhr trägst.', 'Mache jemandem ein ernst gemeintes Kompliment über seine Schuhe.',
  'Bring jemanden dazu, „Echt jetzt?“ zu sagen.', 'Rede dreimal mit einem Dialekt, den du sonst nie sprichst.', 'Nimm dir ein Getränk von jemand anderem und gib es freundlich zurück.',
  'Lass jemanden dich ein Stück tragen oder stützen (z. B. Huckepack-Angebot).', 'Bring jemanden dazu, dich zu fragen, woher du eine Kleinigkeit hast, die du trägst.', 'Erzähle einen Witz, den niemand kennt.',
  'Wechsle den Platz mit jemandem, ohne zu sagen warum.', 'Bring jemanden dazu, einen Reim zu bilden.', 'Sag dreimal „Wie auch immer“ in einem Satz mit mehr als fünf Wörtern.',
  'Starte ein kleines Gruppenspiel (z. B. Daumen-Ringen) und gewinne es.', 'Bring jemanden zum Singen (auch nur eine Zeile).', 'Mache ein Foto mit einer Person, die gerade nicht damit rechnet.',
];

export default {
  id: 'heimlich',
  name: 'Heimliche Aufgabe',
  emoji: '🕵️',
  color: '#475569',
  tagline: 'Jeder hat geheim eine Mini-Aufgabe. Wer sie unbemerkt schafft, verteilt.',
  phones: 'optional',
  hotseat: true,
  mixable: false,
  min: 3,
  max: 16,
  rules: [
    'Jeder bekommt eine geheime, harmlose Aufgabe (merk sie dir gut!).',
    'Die Runde läuft nebenbei weiter: Quatscht, trinkt, spielt – und erledigt heimlich eure Aufgabe.',
    'Der Host beendet die Runde, wenn es genug ist. Dann bekennt jeder ehrlich: geschafft oder nicht.',
    'Wer es geschafft hat, verteilt 2. Wer nicht, trinkt 1.',
  ],
  init(ctx) {
    const t = shuffle(TASKS);
    return { ids: [...ctx.ids], tasks: Object.fromEntries(ctx.ids.map((id, i) => [id, t[i % t.length]])), acks: {}, claims: {}, phase: 'reveal', res: null };
  },
  pending(gs) {
    if (gs.phase === 'reveal') return gs.ids.filter((id) => !gs.acks[id]);
    if (gs.phase === 'claim') return gs.ids.filter((id) => !(id in gs.claims));
    return [];
  },
  act(gs, a, ctx) {
    if (a.type === 'ack' && gs.phase === 'reveal' && gs.ids.includes(a.from)) {
      gs.acks[a.from] = 1;
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => gs.acks[id])) gs.phase = 'play';
    } else if (a.type === 'resolve' && gs.phase === 'play' && ctx.isHost(a.from)) gs.phase = 'claim';
    else if (a.type === 'claim' && gs.phase === 'claim' && gs.ids.includes(a.from) && !(a.from in gs.claims)) {
      gs.claims[a.from] = a.done === true;
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.claims)) {
        const win = gs.ids.filter((id) => gs.claims[id]), lose = gs.ids.filter((id) => id in gs.claims && !gs.claims[id]);
        lose.forEach((id) => ctx.drink(id, 1));
        gs.res = { win, lose };
        gs.phase = 'result';
      }
    }
  },
  pub(gs, ctx, v) {
    const tasks = gs.phase === 'result' ? gs.tasks : v && gs.tasks[v] ? { [v]: gs.tasks[v] } : {};
    return { ...gs, tasks, claims: gs.phase === 'result' ? gs.claims : Object.fromEntries(Object.keys(gs.claims).map((k) => [k, 1])) };
  },
  view(gs, ui) {
    const me = ui.me;
    const mine = gs.tasks[me];
    const card = mine ? `<div class="bigcard" style="--c:#475569"><small>Deine geheime Aufgabe</small><p>${esc(mine)}</p></div>` : '';
    if (gs.phase === 'reveal') return `<div class="card-stage"><h3>${esc(ui.name(me))}, deine Aufgabe:</h3>${card}${gs.acks[me] ? '<p class="muted">✔ Gemerkt – warte auf die anderen …</p>' : '<button class="btn big" data-act="ack">Gemerkt!</button>'}</div>`;
    if (gs.phase === 'play') return `<div class="card-stage"><div class="vinyl spin">🕵️</div><h3>Auftrag läuft …</h3><p class="muted">Erledigt eure Aufgaben unauffällig. Mit einem Handy: bei Bedarf das Handy herumgeben.</p>${ui.isHost ? '<button class="btn big" data-act="resolve">Runde beenden &amp; Auflösung</button>' : '<p class="muted">Der Host beendet die Runde.</p>'}</div>`;
    if (gs.phase === 'claim') {
      if (!gs.ids.includes(me)) return '<p class="muted">Du schaust nur zu.</p>';
      if (me in gs.claims) return '<div class="card-stage"><p class="muted">✔ Gemeldet – warte auf die anderen …</p></div>';
      return `<div class="card-stage"><h3>${esc(ui.name(me))}, ehrlich:</h3>${card}<div class="row2"><button class="btn big" data-act="claim" data-p='{"done":true}'>✅ Geschafft</button><button class="btn big alt" data-act="claim" data-p='{"done":false}'>❌ Nicht geschafft</button></div></div>`;
    }
    const r = gs.res;
    const name = (id) => esc(ui.name(id));
    return `<div class="center-col"><h2>🕵️ Auflösung</h2><ul class="rank">${gs.ids.map((id) => `<li class="${gs.claims[id] ? 'good' : 'bad'}"><span>${name(id)}<small class="sub2"> ${esc(gs.tasks[id] || '')}</small></span><span>${gs.claims[id] ? '✅' : '❌'}</span></li>`).join('')}</ul>
      <p class="resmsg">${r.win.length ? `Verteilen (${ui.u(2)}): ${r.win.map(name).join(', ')}` : 'Keiner hat es geschafft.'}<br>${r.lose.length ? `Trinken (${ui.u(1)}): ${r.lose.map(name).join(', ')}` : ''}</p></div>`;
  },
};
