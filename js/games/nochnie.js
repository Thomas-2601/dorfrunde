// Ich hab noch nie: Wer es schon getan hat, markiert sich und trinkt.
import { esc, shuffle } from '../util.js';
import { NOCH_NIE } from './content.js';

function draw(gs) {
  gs.mark = {};
  if (gs.i >= gs.deck.length) { gs.phase = 'end'; return; }
  gs.text = gs.deck[gs.i++];
  gs.n++;
}

export default {
  id: 'nochnie',
  name: 'Ich hab noch nie',
  emoji: '🙈',
  color: '#a855f7',
  tagline: 'Der Klassiker – mit Dorf-Edition und Schluck-Statistik.',
  phones: 'optional',
  min: 2,
  max: 16,
  rules: [
    'Eine Aussage erscheint: „Ich hab noch nie …“.',
    'Wer es schon getan hat, tippt auf seinen Namen und trinkt.',
    'Ohne Handy kann der Host die Namen für alle antippen.',
    'Mit „Nächste Karte“ geht es weiter. Die Schärfe stellst du in der Lobby ein.',
  ],
  init(ctx) {
    const deck = shuffle(NOCH_NIE.filter(([l]) => l <= ctx.settings.level).map(([, t]) => t));
    const gs = { ids: [...ctx.ids], deck, i: 0, n: 0, phase: 'play', text: '', mark: {} };
    draw(gs);
    return gs;
  },
  act(gs, a, ctx) {
    if (gs.phase !== 'play') return;
    if (a.type === 'mark') {
      const t = a.pid || a.from;
      if (!gs.ids.includes(t) || (t !== a.from && !ctx.isHost(a.from))) return;
      if (gs.mark[t]) delete gs.mark[t]; else gs.mark[t] = 1;
    } else if (a.type === 'next' && ctx.isHost(a.from)) {
      for (const id of Object.keys(gs.mark)) ctx.drink(id, 1);
      draw(gs);
    }
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>Stapel leer 🎉</h2><p class="muted">Ihr habt alle Karten durch.</p></div>`;
    const chips = gs.ids.map((id) => {
      const on = gs.mark[id];
      const can = id === ui.me || ui.isHost;
      return `<button class="chip ${on ? 'on' : ''}" ${can ? `data-act="mark" data-p='${JSON.stringify({ pid: id })}'` : 'disabled'}>${on ? '🍻 ' : ''}${esc(ui.name(id))}</button>`;
    }).join('');
    return `<div class="card-stage"><div class="bigcard" style="--c:#a855f7"><small>Ich hab noch nie …</small><p>${esc(gs.text)}</p></div>
      <p class="muted">Schon getan? Tipp auf deinen Namen und trink ${ui.u(1)}.</p><div class="chips">${chips}</div>
      ${ui.isHost ? '<button class="btn big" data-act="next">Nächste Karte</button>' : '<p class="muted">Der Host blättert weiter.</p>'}</div>`;
  },
};
