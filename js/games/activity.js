// Activity: Begriffe erklären, zeichnen oder pantomimisch darstellen. Nur der Erklärer sieht den Begriff.
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

const WORDS = [
  'Traktor', 'Schützenfest', 'Feuerwehrauto', 'Maibaum', 'Dorfkneipe', 'Heuballen', 'Bierfass', 'Kuhstall', 'Mähdrescher', 'Fußballplatz',
  'Bürgermeister', 'Kirmes', 'Pommes', 'Currywurst', 'Grillzange', 'Kater', 'Schnaps', 'Karaoke', 'Taxi', 'Zelt',
  'Hund', 'Elefant', 'Pinguin', 'Giraffe', 'Hahn', 'Schwein', 'Fliege', 'Känguru', 'Schlange', 'Krokodil',
  'Zahnarzt', 'Polizist', 'Friseur', 'Bäcker', 'Landwirt', 'Pilot', 'Schornsteinfeger', 'Metzger', 'Schäfer', 'Koch',
  'Zähneputzen', 'Schnarchen', 'Joggen', 'Tanzen', 'Angeln', 'Rasenmähen', 'Gitarre spielen', 'Auto waschen', 'Kuchen backen', 'Schlittschuhlaufen',
  'Regenschirm', 'Handy', 'Wecker', 'Sonnenbrille', 'Fernseher', 'Fahrrad', 'Staubsauger', 'Lagerfeuer', 'Seifenblase', 'Luftballon',
  'Eiffelturm', 'Oktoberfest', 'Weihnachtsmann', 'Vampir', 'Zauberer', 'Cowboy', 'Roboter', 'Superheld', 'Geist', 'Pirat',
];
const MODES = [['🎭', 'Pantomime'], ['✏️', 'Malen (auf Papier)'], ['🗣️', 'Umschreiben (ohne das Wort!)']];

function nextTurn(gs, ctx) {
  gs.turn++;
  gs.mode = MODES[gs.turn % MODES.length];
  gs.phase = gs.turn >= gs.ids.length ? 'end' : 'intro';
  gs.word = null;
  gs.gotNow = 0;
  if (gs.phase === 'end') finish(gs, ctx);
}
function finish(gs, ctx) {
  const rank = [...gs.ids].sort((a, b) => (gs.scores[b] || 0) - (gs.scores[a] || 0));
  const worst = rank[rank.length - 1];
  gs.final = { rank, worst, best: rank[0] };
  if (rank.length >= 2 && (gs.scores[worst] || 0) < (gs.scores[rank[0]] || 0)) ctx.drink(worst, 2);
}
function newWord(gs) {
  if (!gs.deck.length) gs.deck = shuffle(WORDS);
  gs.word = gs.deck.pop();
}

export default {
  id: 'activity',
  name: 'Activity',
  emoji: '🎭',
  color: '#db2777',
  tagline: 'Pantomime, Malen, Umschreiben – so viele Begriffe wie möglich in der Zeit.',
  phones: 'optional',
  hotseat: true,
  min: 2,
  max: 16,
  rules: [
    'Reihum erklärt jeder Begriffe: mal Pantomime, mal Malen, mal Umschreiben.',
    'Nur der Erklärer sieht den Begriff (Handy weitergeben!). Die anderen raten laut.',
    'Erraten? „Erraten“ drücken. Zu schwer? „Überspringen“.',
    'Wer am Ende die wenigsten Begriffe hat, trinkt 2 – der Beste verteilt 2.',
  ],
  settings: [{ key: 'secs', label: 'Zeit pro Runde', def: 60, options: [{ v: 45, l: '45 s' }, { v: 60, l: '60 s' }, { v: 90, l: '90 s' }] }],
  init(ctx) {
    const ids = shuffle(ctx.ids);
    return { ids, turn: 0, mode: MODES[0], secs: Number(ctx.opts.secs) || 60, deck: shuffle(WORDS), word: null, scores: {}, gotNow: 0, phase: 'intro', tt: 0 };
  },
  pending(gs) { return gs.phase === 'play' ? [gs.ids[gs.turn]] : []; },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    if (a.type === 'timer') {
      if (a.t === gs.tt && gs.phase === 'play') gs.phase = 'result';
      return;
    }
    if (!(a.from === cur || ctx.isHost(a.from))) return;
    if (a.type === 'start' && gs.phase === 'intro') {
      gs.phase = 'play';
      gs.tt++;
      gs.gotNow = 0;
      newWord(gs);
      ctx.after(gs.secs * 1000, 'end', { t: gs.tt });
    } else if (a.type === 'got' && gs.phase === 'play') {
      gs.scores[cur] = (gs.scores[cur] || 0) + 1;
      gs.gotNow++;
      newWord(gs);
    } else if (a.type === 'skip' && gs.phase === 'play') newWord(gs);
    else if (a.type === 'done' && gs.phase === 'play') gs.phase = 'result';
    else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) nextTurn(gs, ctx);
  },
  pub(gs, ctx, v) {
    const cur = gs.ids[gs.turn];
    return { ...gs, deck: [], word: gs.phase === 'play' && v === cur ? gs.word : null };
  },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const f = gs.final;
      return `<div class="center-col"><h2>🎭 Endstand</h2><ul class="rank">${f.rank.map((id, i) => `<li class="${i === 0 ? 'good' : id === f.worst && gs.scores[id] < gs.scores[f.best] ? 'bad' : ''}"><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${gs.scores[id] || 0} Begriffe</span></li>`).join('')}</ul>
        <p class="muted">${nm(f.best)} verteilt ${ui.u(2)}, ${nm(f.worst)} trinkt ${ui.u(2)}.</p></div>`;
    }
    const cur = gs.ids[gs.turn];
    const may = ui.me === cur || ui.isHost;
    const head = `<div class="turn-tag">${esc(ui.name(cur))} erklärt · ${gs.turn + 1}/${gs.ids.length}</div><h3>${gs.mode[0]} ${gs.mode[1]}</h3>`;
    if (gs.phase === 'intro') return `<div class="card-stage">${head}<p class="muted">${gs.secs} Sekunden. Nur ${esc(ui.name(cur))} darf den Begriff sehen.</p>${may ? '<button class="btn big" data-act="start">Start – Handy abschirmen!</button>' : '<p class="muted">Warte …</p>'}</div>`;
    if (gs.phase === 'play') {
      const mine = ui.me === cur;
      const body = mine ? `<div class="bigcard" style="--c:#db2777"><small>Dein Begriff</small><p>${esc(gs.word || '')}</p></div><div class="row2"><button class="btn big" data-act="got">✔ Erraten</button><button class="btn big alt" data-act="skip">⏭ Weiter</button></div><button class="btn" data-act="done">Runde beenden</button>`
        : `<div class="bigcard" style="--c:#db2777"><p>Rate mit!</p><span>${esc(ui.name(cur))} erklärt gerade …</span></div>${ui.isHost ? '<button class="btn" data-act="done">Runde beenden</button>' : ''}`;
      return `<div class="card-stage">${head}<div class="timebar"><i style="animation-duration:${gs.secs}s" data-k="${gs.tt}"></i></div>${body}<p class="muted">Erraten: ${gs.gotNow}</p></div>`;
    }
    return `<div class="card-stage">${head}<h2>⏰ Zeit um!</h2><p class="resmsg">${nm(cur)} hat <b>${gs.gotNow}</b> Begriff${gs.gotNow === 1 ? '' : 'e'} geschafft.</p>${nextBtn(ui, gs.turn + 1 >= gs.ids.length ? 'Endstand' : 'Nächster Erklärer')}</div>`;
  },
};
