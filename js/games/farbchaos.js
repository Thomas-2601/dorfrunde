// Farb-Chaos: Das Wort sagt eine Farbe, die Schrift hat eine andere – tippe die SCHRIFTFARBE. Kurz und fies.
import { esc, shuffle } from '../util.js';

const COLORS = [['rot', '#ef4444'], ['blau', '#3b82f6'], ['grün', '#22c55e'], ['gelb', '#eab308']];
const secs = 10;
const q = () => { const w = Math.floor(Math.random() * 4); let i = Math.floor(Math.random() * 4); if (i === w) i = (i + 1 + Math.floor(Math.random() * 3)) % 4; return { w, i }; };

export default {
  id: 'farbchaos',
  name: 'Farb-Chaos',
  emoji: '🌈',
  color: '#06b6d4',
  tagline: '10 Sekunden: Tippe die Farbe der Schrift, nicht das Wort!',
  phones: 'optional',
  hotseat: true,
  min: 2,
  max: 16,
  rules: [
    'Jeder hat 10 Sekunden. Es erscheint ein Farbwort in anderer Farbe, z. B. das Wort „ROT“ in Blau.',
    'Tippe den Knopf der SCHRIFTFARBE (hier: blau).',
    'Richtig = +1, falsch = −1. Wer am Ende die wenigsten Punkte hat, trinkt 2 – der Beste verteilt 2.',
  ],
  init(ctx) { return { ids: shuffle(ctx.ids), turn: 0, scores: {}, q: q(), phase: 'intro', tt: 0, hits: 0 }; },
  pending(gs) { return gs.phase === 'play' ? [gs.ids[gs.turn]] : []; },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    if (a.type === 'timer') { if (a.t === gs.tt && gs.phase === 'play') { gs.phase = 'result'; } return; }
    if (a.type === 'start' && gs.phase === 'intro' && (a.from === cur || ctx.isHost(a.from))) { gs.phase = 'play'; gs.tt++; gs.hits = 0; gs.scores[cur] = 0; gs.q = q(); ctx.after(secs * 1000, 'end', { t: gs.tt }); return; }
    if (a.type === 'pick' && gs.phase === 'play' && a.from === cur) {
      if (a.c === gs.q.i) { gs.scores[cur]++; gs.hits++; } else gs.scores[cur] = Math.max(-5, gs.scores[cur] - 1);
      gs.q = q();
    } else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) {
      gs.turn++;
      if (gs.turn >= gs.ids.length) {
        const rank = [...gs.ids].sort((x, y) => gs.scores[y] - gs.scores[x]);
        gs.final = { rank, best: rank[0], worst: rank[rank.length - 1] };
        if (gs.scores[gs.final.worst] < gs.scores[gs.final.best]) ctx.drink(gs.final.worst, 2);
        gs.phase = 'end';
      } else { gs.phase = 'intro'; gs.q = q(); }
    }
  },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const f = gs.final;
      return `<div class="center-col"><h2>🌈 Endstand</h2><ul class="rank">${f.rank.map((id, i) => `<li class="${i === 0 ? 'good' : ''}"><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${gs.scores[id]} Punkte</span></li>`).join('')}</ul><p class="muted">${nm(f.worst)} trinkt ${ui.u(2)} · ${nm(f.best)} verteilt ${ui.u(2)}</p></div>`;
    }
    const cur = gs.ids[gs.turn];
    const head = `<div class="turn-tag">${esc(ui.name(cur))} · ${gs.turn + 1}/${gs.ids.length}</div>`;
    if (gs.phase === 'intro') return `<div class="card-stage">${head}<p class="muted">10 Sekunden. Tippe die <b>Farbe der Schrift</b>!</p>${ui.isHost || ui.me === cur ? '<button class="btn big" data-act="start">Los!</button>' : '<p class="muted">Warte …</p>'}</div>`;
    if (gs.phase === 'result') return `<div class="card-stage">${head}<h2>⏰ Zeit!</h2><p class="resmsg">${nm(cur)}: <b>${gs.scores[cur]}</b> Punkte</p>${ui.isHost ? `<button class="btn big" data-act="next">${gs.turn + 1 >= gs.ids.length ? 'Endstand' : 'Nächster'}</button>` : '<p class="muted">Warte …</p>'}</div>`;
    const mine = ui.me === cur;
    return `<div class="card-stage">${head}<div class="timebar"><i style="animation-duration:${secs}s" data-k="${gs.tt}"></i></div><div class="chaos" style="color:${COLORS[gs.q.i][1]}">${COLORS[gs.q.w][0].toUpperCase()}</div><p class="muted">Punkte: ${gs.scores[cur] ?? 0}</p>
      <div class="row2">${COLORS.map(([n, c], i) => `<button class="btn big chaosbtn" ${mine ? `data-act="pick" data-p='{"c":${i}}'` : 'disabled'}>${n}</button>`).join('')}</div></div>`;
  },
};
