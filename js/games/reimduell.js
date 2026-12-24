// Reim-Duell: Reihum ein Wort reimen – wer stockt, hängt oder wiederholt, trinkt.
import { esc, shuffle } from '../util.js';

const WORDS = ['Haus', 'Bier', 'Wein', 'Tanz', 'Nacht', 'Dorf', 'Kuh', 'Hut', 'Mond', 'Bett', 'Hand', 'Land', 'Fest', 'Wurst', 'Tor', 'Stern', 'Zug', 'Boot', 'Schnaps', 'Hahn', 'Wald', 'Gold', 'Rock', 'Sieb', 'Kuss', 'Tisch', 'Bank', 'Reis', 'Fass', 'Hose'];
const SECS = 6;

function start(gs, ctx) {
  gs.round++;
  gs.word = gs.words.pop();
  gs.turn = Math.floor(Math.random() * gs.ids.length);
  gs.count = 0; gs.tt++; gs.res = null; gs.phase = 'play';
  ctx.after(SECS * 1000, 'late', { t: gs.tt });
}
function lose(gs, ctx, id) { ctx.drink(id, 2); gs.res = { loser: id, count: gs.count }; gs.phase = 'result'; }

export default {
  id: 'reimduell',
  name: 'Reim-Duell',
  emoji: '🎤',
  color: '#f43f5e',
  tagline: 'Reihum reimen – wer hängt, trinkt. 6 Sekunden pro Wort!',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Die App nennt ein Wort, z. B. „Haus“. Reihum sagt jeder ein Wort, das sich darauf reimt (Maus, raus, Klaus …).',
    'Du hast 6 Sekunden. Wer zu lange braucht oder ein Wort wiederholt, trinkt 2.',
    'Der Host tippt nach jedem Wort auf „Gültig“ – und bei Quatsch oder Wiederholung auf „Fehler“.',
  ],
  settings: [{ key: 'rounds', label: 'Runden', def: 3, options: [{ v: 2, l: '2' }, { v: 3, l: '3' }, { v: 5, l: '5' }] }],
  init(ctx) {
    const gs = { ids: shuffle(ctx.ids), words: shuffle(WORDS), round: 0, rounds: Number(ctx.opts.rounds) || 3, tt: 0, losses: {} };
    start(gs, ctx);
    return gs;
  },
  act(gs, a, ctx) {
    if (a.type === 'timer') { if (a.t === gs.tt && gs.phase === 'play') { gs.losses[gs.ids[gs.turn]] = (gs.losses[gs.ids[gs.turn]] || 0) + 1; lose(gs, ctx, gs.ids[gs.turn]); } return; }
    if (!ctx.isHost(a.from)) return;
    if (a.type === 'ok' && gs.phase === 'play') { gs.count++; gs.turn = (gs.turn + 1) % gs.ids.length; gs.tt++; ctx.after(SECS * 1000, 'late', { t: gs.tt }); }
    else if (a.type === 'fail' && gs.phase === 'play') { gs.losses[gs.ids[gs.turn]] = (gs.losses[gs.ids[gs.turn]] || 0) + 1; gs.tt++; lose(gs, ctx, gs.ids[gs.turn]); }
    else if (a.type === 'next' && gs.phase === 'result') { if (gs.round >= gs.rounds) gs.phase = 'end'; else start(gs, ctx); }
  },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.losses[a] || 0) - (gs.losses[b] || 0));
      return `<div class="center-col"><h2>🎤 Endstand</h2><p class="muted">Die besten Reimer zuerst:</p><ul class="rank">${rank.map((id, i) => `<li><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${gs.losses[id] || 0}× gepatzt</span></li>`).join('')}</ul></div>`;
    }
    const tag = `<div class="turn-tag">Runde ${gs.round}/${gs.rounds}</div>`;
    if (gs.phase === 'result') return `<div class="card-stage">${tag}<div class="bigcard" style="--c:#f43f5e"><small>Auf „${esc(gs.word)}“ …</small><p>${nm(gs.res.loser)} hat gepatzt!</p></div><p class="resmsg">${gs.res.count} Reime geschafft · ${nm(gs.res.loser)} trinkt ${ui.u(2)}.</p>${ui.isHost ? `<button class="btn big" data-act="next">${gs.round >= gs.rounds ? 'Endstand' : 'Nächste Runde'}</button>` : '<p class="muted">Warte …</p>'}</div>`;
    const cur = gs.ids[gs.turn];
    return `<div class="card-stage">${tag}<div class="timebar"><i style="animation-duration:${SECS}s" data-k="${gs.tt}"></i></div><div class="bigcard" style="--c:#f43f5e"><small>Reime auf</small><p>${esc(gs.word)}</p></div><h2>👉 ${nm(cur)}</h2><p class="muted">${gs.count} Reime bisher</p>${ui.isHost ? '<div class="row2"><button class="btn big" data-act="ok">✔ Gültig</button><button class="btn big alt" data-act="fail">✘ Fehler</button></div>' : ''}</div>`;
  },
};
