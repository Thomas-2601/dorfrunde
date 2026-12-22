// Stirnraten: Handy an die Stirn, die anderen erklären den Begriff (ohne ihn zu nennen).
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

const WORDS = {
  tiere: ['Elefant', 'Pinguin', 'Giraffe', 'Krokodil', 'Känguru', 'Eichhörnchen', 'Flamingo', 'Nilpferd', 'Faultier', 'Delfin', 'Schmetterling', 'Hahn', 'Wildschwein', 'Biber', 'Papagei'],
  dorf: ['Traktor', 'Schützenfest', 'Feuerwehr', 'Maibaum', 'Dorfkneipe', 'Heuballen', 'Mähdrescher', 'Bürgermeister', 'Kirmes', 'Gartenzwerg', 'Kuhstall', 'Stammtisch', 'Osterfeuer', 'Fußballverein', 'Bäckerei'],
  promis: ['Albert Einstein', 'Angela Merkel', 'Michael Jackson', 'Helene Fischer', 'Harry Potter', 'Mickey Maus', 'Elvis Presley', 'Shrek', 'Batman', 'Mario', 'Pippi Langstrumpf', 'Darth Vader', 'Cristiano Ronaldo', 'Marilyn Monroe', 'Super Mario'],
  alltag: ['Zahnbürste', 'Wecker', 'Regenschirm', 'Staubsauger', 'Kühlschrank', 'Sonnenbrille', 'Fernbedienung', 'Dusche', 'Handyladekabel', 'Kaffeemaschine', 'Fahrrad', 'Einkaufswagen', 'Toaster', 'Schlüsselbund', 'Bügeleisen'],
  party: ['Karaoke', 'Polonaise', 'Kater', 'Bierpong', 'Konfetti', 'Luftschlangen', 'Tanzfläche', 'DJ', 'Disco', 'Prost', 'Lagerfeuer', 'Sektkorken', 'Fotobox', 'Mitternachtssnack', 'Zapfhahn'],
};
const CATS = { tiere: 'Tiere', dorf: 'Dorf', promis: 'Promis & Figuren', alltag: 'Alltag', party: 'Party' };

function next(gs) { if (!gs.deck.length) gs.deck = shuffle(Object.keys(WORDS).includes(gs.cat) ? WORDS[gs.cat] : Object.values(WORDS).flat()); gs.word = gs.deck.pop(); }
function endTurn(gs, ctx) {
  gs.turn++;
  gs.phase = gs.turn >= gs.ids.length ? 'end' : 'intro';
  gs.word = null; gs.gotNow = 0;
  if (gs.phase === 'end') {
    const rank = [...gs.ids].sort((a, b) => (gs.scores[b] || 0) - (gs.scores[a] || 0));
    gs.final = { best: rank[0], worst: rank[rank.length - 1], rank };
    if ((gs.scores[gs.final.worst] || 0) < (gs.scores[gs.final.best] || 0)) ctx.drink(gs.final.worst, 2);
  }
}

export default {
  id: 'stirnraten',
  name: 'Stirnraten',
  emoji: '🤳',
  color: '#a855f7',
  tagline: 'Handy an die Stirn – die anderen erklären, du ratest.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Wer dran ist, hält das Handy so an die Stirn, dass er den Bildschirm nicht sieht.',
    'Alle anderen sehen den Begriff und erklären ihn – ohne ihn oder Teile davon zu sagen.',
    'Ein anderer Spieler tippt auf „Richtig“ oder „Weiter“. Die Zeit läuft.',
    'Wer am Ende die wenigsten Begriffe hat, trinkt 2.',
  ],
  settings: [
    { key: 'cat', label: 'Thema', def: 'mix', options: [{ v: 'mix', l: 'Gemischt' }, ...Object.entries(CATS).map(([v, l]) => ({ v, l }))] },
    { key: 'secs', label: 'Zeit', def: 60, options: [{ v: 45, l: '45 s' }, { v: 60, l: '60 s' }, { v: 90, l: '90 s' }] },
  ],
  init(ctx) {
    return { ids: shuffle(ctx.ids), turn: 0, cat: ctx.opts.cat, secs: Number(ctx.opts.secs) || 60, deck: [], word: null, scores: {}, gotNow: 0, phase: 'intro', tt: 0 };
  },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    if (a.type === 'timer') { if (a.t === gs.tt && gs.phase === 'play') gs.phase = 'result'; return; }
    if (a.type === 'start' && gs.phase === 'intro' && ctx.isHost(a.from)) {
      gs.phase = 'play'; gs.tt++; gs.gotNow = 0; next(gs);
      ctx.after(gs.secs * 1000, 'end', { t: gs.tt });
    } else if (gs.phase === 'play' && a.from !== cur && (a.type === 'got' || a.type === 'skip')) {
      if (a.type === 'got') { gs.scores[cur] = (gs.scores[cur] || 0) + 1; gs.gotNow++; }
      next(gs);
    } else if (a.type === 'done' && gs.phase === 'play' && ctx.isHost(a.from)) gs.phase = 'result';
    else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) endTurn(gs, ctx);
  },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const f = gs.final;
      return `<div class="center-col"><h2>🤳 Endstand</h2><ul class="rank">${f.rank.map((id, i) => `<li class="${i === 0 ? 'good' : ''}"><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${gs.scores[id] || 0}</span></li>`).join('')}</ul></div>`;
    }
    const cur = gs.ids[gs.turn];
    const head = `<div class="turn-tag">${esc(ui.name(cur))} ratet · ${gs.turn + 1}/${gs.ids.length}</div>`;
    if (gs.phase === 'intro') return `<div class="card-stage">${head}<p class="muted">${esc(ui.name(cur))} hält das Handy an die Stirn. Die anderen sehen das Wort.</p>${ui.isHost ? '<button class="btn big" data-act="start">Start</button>' : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    if (gs.phase === 'play') {
      const can = ui.isHost || ui.me !== cur;
      return `<div class="card-stage">${head}<div class="timebar"><i style="animation-duration:${gs.secs}s" data-k="${gs.tt}"></i></div>
        <div class="bigcard" style="--c:#a855f7"><small>Erkläre – ohne das Wort zu sagen!</small><p>${esc(gs.word || '')}</p></div>
        ${can ? '<div class="row2"><button class="btn big" data-act="got">✔ Richtig</button><button class="btn big alt" data-act="skip">⏭ Weiter</button></div>' : ''}<p class="muted">Erraten: ${gs.gotNow}</p>${ui.isHost ? '<button class="btn" data-act="done">Runde beenden</button>' : ''}</div>`;
    }
    return `<div class="card-stage">${head}<h2>⏰ Zeit um!</h2><p class="resmsg">${nm(cur)}: <b>${gs.gotNow}</b> richtig</p>${nextBtn(ui, gs.turn + 1 >= gs.ids.length ? 'Endstand' : 'Nächster Rater')}</div>`;
  },
};
