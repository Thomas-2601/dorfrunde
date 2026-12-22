// Ex-Duell: Zwei trinken gleichzeitig aus – die App stoppt die Zeit. Der Langsamere trinkt noch einen Schluck extra.
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

function load(gs) {
  gs.round++;
  const pool = gs.queue.length >= 2 ? gs.queue : shuffle(gs.ids);
  gs.queue = pool.slice(2);
  gs.pair = pool.slice(0, 2);
  gs.t0 = 0; gs.fin = {}; gs.res = null;
  gs.phase = 'ready';
}

export default {
  id: 'exduell',
  name: 'Ex-Duell',
  emoji: '⏱️',
  color: '#ea580c',
  tagline: 'Zwei ex-en um die Wette – die App stoppt die Zeit.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Zwei Spieler werden ausgelost und bekommen ein Glas (Wasser geht auch!).',
    'Der Host drückt „Los“. Wer sein Glas leer hat, tippt sofort auf seinen Namen.',
    'Der Langsamere muss zur Strafe noch 1 Schluck extra trinken.',
    'Nur trinken, solange es für dich in Ordnung ist – Wasser, Saft oder ein Schluck zählen genauso.',
  ],
  settings: [{ key: 'rounds', label: 'Duelle', def: 3, options: [{ v: 2, l: '2' }, { v: 3, l: '3' }, { v: 5, l: '5' }, { v: 8, l: '8' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], queue: shuffle(ctx.ids), round: 0, rounds: Number(ctx.opts.rounds) || 3, wins: {} };
    load(gs);
    return gs;
  },
  act(gs, a, ctx) {
    if (a.type === 'go' && gs.phase === 'ready' && ctx.isHost(a.from)) { gs.t0 = ctx.now(); gs.phase = 'run'; }
    else if (a.type === 'fin' && gs.phase === 'run' && gs.pair.includes(a.pid) && (a.from === a.pid || ctx.isHost(a.from)) && !(a.pid in gs.fin)) {
      gs.fin[a.pid] = Math.max(0, ctx.now() - gs.t0);
      if (gs.pair.every((id) => id in gs.fin)) {
        const [x, y] = gs.pair, w = gs.fin[x] <= gs.fin[y] ? x : y, l = w === x ? y : x;
        ctx.drink(l, 1);
        gs.wins[w] = (gs.wins[w] || 0) + 1;
        gs.res = { w, l };
        gs.phase = 'result';
      }
    } else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) {
      if (gs.round >= gs.rounds) gs.phase = 'end'; else load(gs);
    }
  },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.wins[b] || 0) - (gs.wins[a] || 0));
      return `<div class="center-col"><h2>⏱️ Endstand</h2><ul class="rank">${rank.map((id, i) => `<li><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${gs.wins[id] || 0} Siege</span></li>`).join('')}</ul></div>`;
    }
    const [x, y] = gs.pair;
    const head = `<div class="turn-tag">Duell ${gs.round}/${gs.rounds}</div><h2>${nm(x)} ⚔️ ${nm(y)}</h2>`;
    if (gs.phase === 'ready') return `<div class="card-stage">${head}<p class="muted">Gläser bereit? Auf „Los“ geht’s los.</p>${ui.isHost ? '<button class="btn big" data-act="go">3 … 2 … 1 … LOS!</button>' : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    if (gs.phase === 'run') {
      const btn = (id) => `<button class="btn big ${gs.fin[id] !== undefined ? 'alt' : ''}" ${gs.fin[id] !== undefined || !(ui.isHost || ui.me === id) ? 'disabled' : `data-act="fin" data-p='${JSON.stringify({ pid: id })}'`}>${gs.fin[id] !== undefined ? '✔ ' : ''}${esc(ui.name(id))}: FERTIG!</button>`;
      return `<div class="card-stage">${head}<div class="bigtime">⏱️<small>Trinken! Wer fertig ist, tippt auf den Namen.</small></div>${btn(x)}${btn(y)}</div>`;
    }
    const r = gs.res, sec = (id) => (gs.fin[id] / 1000).toFixed(2).replace('.', ',');
    return `<div class="card-stage">${head}<ul class="rank"><li class="good"><span>🏆 ${esc(ui.name(r.w))}</span><span>${sec(r.w)} s</span></li><li class="bad"><span>${esc(ui.name(r.l))}</span><span>${sec(r.l)} s</span></li></ul><p class="resmsg">${nm(r.l)} trinkt zur Strafe ${ui.u(1)} extra.</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Endstand' : 'Nächstes Duell')}</div>`;
  },
};
