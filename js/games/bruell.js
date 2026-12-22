// Lautstärke-Duell: Wer schreit/klatscht/jubelt am lautesten? Das Mikrofon misst.
import { esc, shuffle } from '../util.js';

export default {
  id: 'bruell',
  name: 'Lautstärke-Duell',
  emoji: '📣',
  color: '#f97316',
  tagline: 'Wer ist am lautesten? Das Mikrofon misst 3 Sekunden.',
  phones: 'optional',
  hotseat: true,
  min: 2,
  max: 16,
  rules: [
    'Reihum ist jeder 3 Sekunden mit Brüllen, Jubeln oder Klatschen dran.',
    'Das Mikrofon misst den lautesten Moment (Handy nicht direkt vor den Mund halten – eine Armlänge reicht).',
    'Der Lauteste verteilt 2, der Leiseste trinkt 2.',
    'Ohne Mikrofon-Erlaubnis kann man überspringen.',
  ],
  init(ctx) { return { ids: shuffle(ctx.ids), turn: 0, vals: {}, phase: 'play', res: null }; },
  pending(gs) { return gs.phase === 'play' ? [gs.ids[gs.turn]] : []; },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    if ((a.type === 'level' || a.type === 'skip') && gs.phase === 'play' && (a.from === cur || (a.type === 'skip' && ctx.isHost(a.from)))) {
      if (a.type === 'level') gs.vals[cur] = Math.max(0, Math.min(100, Math.round(Number(a.v) || 0)));
      gs.turn++;
      if (gs.turn >= gs.ids.length) {
        const got = Object.keys(gs.vals).sort((x, y) => gs.vals[y] - gs.vals[x]);
        if (got.length >= 2) { gs.res = { top: got[0], low: got[got.length - 1] }; ctx.drink(got[got.length - 1], 2); }
        else gs.res = { top: null, low: null };
        gs.phase = 'result';
      }
    }
  },
  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    if (gs.phase === 'result') {
      const rank = Object.keys(gs.vals).sort((x, y) => gs.vals[y] - gs.vals[x]);
      const r = gs.res;
      return `<div class="center-col"><h2>📣 Ergebnis</h2><ul class="rank">${rank.map((id, i) => `<li class="${id === r.top ? 'good' : id === r.low ? 'bad' : ''}"><span>${i + 1}. ${nm(id)}</span><span>${gs.vals[id]} dB-Punkte</span></li>`).join('')}</ul>${r.top ? `<p class="resmsg">${nm(r.top)} verteilt ${ui.u(2)} · ${nm(r.low)} trinkt ${ui.u(2)}</p>` : '<p class="muted">Zu wenige Messungen.</p>'}</div>`;
    }
    const cur = gs.ids[gs.turn];
    const head = `<div class="turn-tag">${nm(cur)} ist dran · ${gs.turn + 1}/${gs.ids.length}</div>`;
    if (ui.me !== cur) return `<div class="card-stage">${head}<div class="vinyl spin">📣</div><p class="muted">Gleich wird gemessen …</p>${ui.isHost ? '<button class="btn" data-act="skip">Überspringen</button>' : ''}</div>`;
    return `<div class="card-stage">${head}<div class="meter"><i id="loud-bar"></i></div><div id="clap-out" class="clapout">Tippe auf „Los“ und mach Lärm! 3 Sekunden.</div>
      <button class="btn big" data-do="loudRec">🎤 Los!</button><button class="btn alt" data-act="skip">Überspringen</button></div>`;
  },
};
