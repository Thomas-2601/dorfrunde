// Tabu: Begriff erklären, ohne die verbotenen Wörter zu sagen.
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

const CARDS = [
  ['Traktor', 'Bauer', 'Acker', 'Reifen', 'Landwirt'], ['Maibaum', 'Mai', 'Baum', 'aufstellen', 'Dorf'], ['Feuerwehr', 'Löschen', 'Brand', 'Schlauch', 'rot'],
  ['Bierfass', 'Bier', 'Zapfen', 'Fest', 'Holz'], ['Schützenfest', 'Schützen', 'Verein', 'Umzug', 'Gewehr'], ['Kirmes', 'Karussell', 'Jahrmarkt', 'Zuckerwatte', 'Fahrgeschäft'],
  ['Stammtisch', 'Kneipe', 'Tisch', 'Stammgast', 'Bier'], ['Bürgermeister', 'Stadt', 'Rathaus', 'Wahl', 'Chef'], ['Currywurst', 'Pommes', 'Soße', 'Wurst', 'Imbiss'],
  ['Kater', 'Alkohol', 'Morgen', 'Kopfschmerz', 'Katze'], ['Karaoke', 'Singen', 'Mikrofon', 'Lied', 'Text'], ['Polonaise', 'Tanz', 'Schlange', 'Hände', 'Hochzeit'],
  ['Lagerfeuer', 'Feuer', 'Holz', 'Marshmallow', 'Nacht'], ['Gartenzwerg', 'Garten', 'Rote Mütze', 'Figur', 'Bart'], ['Grillen', 'Fleisch', 'Kohle', 'Wurst', 'Rost'],
  ['Schnaps', 'Kurzer', 'Glas', 'Alkohol', 'trinken'], ['Fußball', 'Tor', 'Ball', 'Mannschaft', 'Schiedsrichter'], ['Zelt', 'Camping', 'Schlafen', 'Plane', 'Heringe'],
  ['Hochzeit', 'Braut', 'Ehe', 'Ring', 'heiraten'], ['Sonnenbrille', 'Sonne', 'Augen', 'Gläser', 'cool'], ['Handy', 'Telefon', 'Smartphone', 'Anruf', 'Display'],
  ['Wecker', 'Aufstehen', 'Klingeln', 'Morgen', 'Uhr'], ['Regenschirm', 'Regen', 'nass', 'Dach', 'aufspannen'], ['Taxi', 'Auto', 'Fahrer', 'fahren', 'gelb'],
  ['Fahrrad', 'Rad', 'Pedale', 'Lenker', 'fahren'], ['Pizza', 'Italien', 'Teig', 'Käse', 'Lieferdienst'], ['Kuh', 'Milch', 'Muh', 'Weide', 'Stall'],
];
function next(gs) { if (!gs.deck.length) gs.deck = shuffle(CARDS); gs.card = gs.deck.pop(); }
function endTurn(gs, ctx) {
  gs.turn++;
  gs.card = null; gs.got = 0; gs.bad = 0;
  gs.phase = gs.turn >= gs.ids.length ? 'end' : 'intro';
  if (gs.phase === 'end') {
    const rank = [...gs.ids].sort((a, b) => (gs.scores[b] || 0) - (gs.scores[a] || 0));
    gs.final = { rank, best: rank[0], worst: rank[rank.length - 1] };
    if ((gs.scores[gs.final.worst] || 0) < (gs.scores[gs.final.best] || 0)) ctx.drink(gs.final.worst, 2);
  }
}

export default {
  id: 'tabu',
  name: 'Tabu',
  emoji: '🚫',
  color: '#e11d48',
  tagline: 'Begriff erklären, ohne die verbotenen Wörter zu sagen.',
  phones: 'optional',
  hotseat: true,
  min: 3,
  max: 16,
  rules: [
    'Wer dran ist, sieht einen Begriff und vier bis fünf verbotene Wörter.',
    'Er erklärt den Begriff, ohne ihn oder die verbotenen Wörter (auch nicht Teile davon) zu sagen.',
    'Die anderen raten. Sagt der Erklärer ein verbotenes Wort, rufen alle „Tabu!“ – das kostet einen Punkt.',
    'Wer am Ende die wenigsten Punkte hat, trinkt 2.',
    'Mit einem Handy: Handy für den Erklärer abschirmen, die anderen drücken oder rufen „Tabu!“.',
  ],
  settings: [{ key: 'secs', label: 'Zeit', def: 60, options: [{ v: 45, l: '45 s' }, { v: 60, l: '60 s' }, { v: 90, l: '90 s' }] }],
  init(ctx) {
    return { ids: shuffle(ctx.ids), turn: 0, secs: Number(ctx.opts.secs) || 60, deck: shuffle(CARDS), card: null, scores: {}, got: 0, bad: 0, phase: 'intro', tt: 0 };
  },
  pending(gs) { return gs.phase === 'play' ? [gs.ids[gs.turn]] : []; },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    if (a.type === 'timer') { if (a.t === gs.tt && gs.phase === 'play') gs.phase = 'result'; return; }
    if (a.type === 'start' && gs.phase === 'intro' && (a.from === cur || ctx.isHost(a.from))) { gs.phase = 'play'; gs.tt++; gs.got = 0; gs.bad = 0; next(gs); ctx.after(gs.secs * 1000, 'end', { t: gs.tt }); return; }
    if (gs.phase !== 'play') {
      if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) endTurn(gs, ctx);
      return;
    }
    if (a.type === 'got' && a.from === cur) { gs.scores[cur] = (gs.scores[cur] || 0) + 1; gs.got++; next(gs); }
    else if (a.type === 'skip' && a.from === cur) next(gs);
    else if (a.type === 'tabu') { gs.scores[cur] = (gs.scores[cur] || 0) - 1; gs.bad++; next(gs); }
    else if (a.type === 'done' && ctx.isHost(a.from)) gs.phase = 'result';
  },
  pub(gs, ctx, v) { return { ...gs, deck: [], card: gs.phase === 'play' && v === gs.ids[gs.turn] ? gs.card : null }; },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const f = gs.final;
      return `<div class="center-col"><h2>🚫 Endstand</h2><ul class="rank">${f.rank.map((id, i) => `<li class="${i === 0 ? 'good' : ''}"><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${gs.scores[id] || 0} Punkte</span></li>`).join('')}</ul></div>`;
    }
    const cur = gs.ids[gs.turn];
    const head = `<div class="turn-tag">${esc(ui.name(cur))} erklärt · ${gs.turn + 1}/${gs.ids.length}</div>`;
    if (gs.phase === 'intro') return `<div class="card-stage">${head}<p class="muted">Nur ${esc(ui.name(cur))} darf auf den Bildschirm sehen. Die anderen rufen „Tabu!“, wenn ein verbotenes Wort fällt.</p>${ui.isHost || ui.me === cur ? '<button class="btn big" data-act="start">Start – Bildschirm abschirmen!</button>' : '<p class="muted">Warte …</p>'}</div>`;
    if (gs.phase === 'result') return `<div class="card-stage">${head}<h2>⏰ Zeit um!</h2><p class="resmsg">${nm(cur)}: ${gs.got} erraten, ${gs.bad}× Tabu.</p>${nextBtn(ui, gs.turn + 1 >= gs.ids.length ? 'Endstand' : 'Nächster Erklärer')}</div>`;
    const bar = `<div class="timebar"><i style="animation-duration:${gs.secs}s" data-k="${gs.tt}"></i></div>`;
    if (ui.me === cur) {
      const c = gs.card || ['', '', '', '', ''];
      return `<div class="card-stage">${head}${bar}<div class="tabucard"><div class="tw">${esc(c[0])}</div><ul>${c.slice(1).map((w) => `<li>🚫 ${esc(w)}</li>`).join('')}</ul></div>
        <div class="row2"><button class="btn big" data-act="got">✔ Erraten</button><button class="btn big alt" data-act="skip">⏭ Weiter</button></div>
        <button class="btn" data-act="tabu">🚫 Tabu gerufen (−1 Punkt)</button></div>`;
    }
    return `<div class="card-stage">${head}${bar}<div class="bigcard" style="--c:#e11d48"><p>Rate mit!</p><span>${esc(ui.name(cur))} erklärt …</span></div>
      <button class="btn big alt" data-act="tabu">🚫 TABU! (Verbotenes Wort gesagt)</button>${ui.isHost ? '<button class="btn" data-act="done">Runde beenden</button>' : ''}<p class="muted">Erraten: ${gs.got} · Tabu: ${gs.bad}</p></div>`;
  },
};
