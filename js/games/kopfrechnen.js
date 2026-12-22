// Kopfrechnen-Duell: Zwei rechnen gegeneinander, der Verlierer trinkt.
import { esc, shuffle } from '../util.js';
import { keypad, nextBtn } from './kit.js';

const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
function question(level) {
  const t = r(0, 2);
  if (t === 0) { const a = r(3 + level, 9 + level * 2), b = r(3, 9 + level); return { q: `${a} × ${b}`, a: a * b }; }
  if (t === 1) { const a = r(20 * level, 60 * level + 40), b = r(10, 50 * level + 30), c = r(5, 40); return { q: `${a} + ${b} − ${c}`, a: a + b - c }; }
  const a = r(3, 9), b = r(3, 9), c = r(5, 30 + level * 10); return { q: `${a} × ${b} + ${c}`, a: a * b + c };
}
function load(gs, ctx) {
  gs.round++;
  const pool = gs.queue.length >= 2 ? gs.queue : shuffle(gs.ids);
  gs.queue = pool.slice(2);
  gs.pair = pool.slice(0, 2);
  Object.assign(gs, question(Math.ceil(gs.round / 3)), { subs: {}, res: null, phase: 'solve', fair: gs.pair.every((id) => ctx.players.find((p) => p.id === id)?.phone) });
}
function resolve(gs, ctx) {
  const [x, y] = gs.pair, sx = gs.subs[x], sy = gs.subs[y];
  const okx = sx && sx.n === gs.a, oky = sy && sy.n === gs.a;
  let res;
  if (okx && oky) {
    if (gs.fair && sx.t !== sy.t) { const w = sx.t < sy.t ? x : y, l = w === x ? y : x; ctx.drink(l, 2); gs.wins[w] = (gs.wins[w] || 0) + 1; res = { winner: w, loser: l }; }
    else res = { draw: true };
  } else if (okx || oky) { const w = okx ? x : y, l = okx ? y : x; ctx.drink(l, 2); gs.wins[w] = (gs.wins[w] || 0) + 1; res = { winner: w, loser: l }; }
  else { ctx.drink(x, 1); ctx.drink(y, 1); res = { none: true }; }
  gs.res = res;
  gs.phase = 'result';
}

export default {
  id: 'kopfrechnen',
  name: 'Kopfrechnen-Duell',
  emoji: '🧮',
  color: '#14b8a6',
  tagline: 'Zwei rechnen um die Wette – der Verlierer trinkt.',
  phones: 'optional',
  hotseat: true,
  min: 2,
  max: 16,
  rules: [
    'Zwei Spieler werden ausgelost und bekommen dieselbe Rechenaufgabe.',
    'Beide tippen ihr Ergebnis geheim ein (bei einem Handy nacheinander).',
    'Nur einer hat richtig gerechnet? Der andere trinkt 2. Beide richtig mit eigenen Handys? Wer schneller war, gewinnt.',
    'Beide falsch: beide trinken 1.',
  ],
  settings: [{ key: 'rounds', label: 'Duelle', def: 5, options: [{ v: 3, l: '3' }, { v: 5, l: '5' }, { v: 8, l: '8' }, { v: 12, l: '12' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], queue: shuffle(ctx.ids), round: 0, rounds: Number(ctx.opts.rounds) || 5, wins: {} };
    load(gs, ctx);
    return gs;
  },
  pending(gs) { return gs.phase === 'solve' ? gs.pair.filter((id) => !(id in gs.subs)) : []; },
  act(gs, a, ctx) {
    if (a.type === 'sub' && gs.phase === 'solve') {
      if (!gs.pair.includes(a.from) || a.from in gs.subs) return;
      gs.subs[a.from] = { n: Math.round(Number(a.n)), t: ctx.now() };
      if (gs.pair.every((id) => id in gs.subs)) resolve(gs, ctx);
    } else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) {
      if (gs.round >= gs.rounds) gs.phase = 'end'; else load(gs, ctx);
    }
  },
  pub(gs) { return gs.phase === 'solve' ? { ...gs, a: null, subs: Object.fromEntries(Object.keys(gs.subs).map((k) => [k, 1])) } : gs; },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.wins[b] || 0) - (gs.wins[a] || 0));
      return `<div class="center-col"><h2>🧮 Endstand</h2><ul class="rank">${rank.map((id, i) => `<li><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${gs.wins[id] || 0} Siege</span></li>`).join('')}</ul></div>`;
    }
    const [x, y] = gs.pair;
    const head = `<div class="turn-tag">Duell ${gs.round}/${gs.rounds}</div><h2>${nm(x)} ⚔️ ${nm(y)}</h2><div class="bigcard" style="--c:#14b8a6"><p>${esc(gs.q)} = ?</p></div>`;
    if (gs.phase === 'result') {
      const r = gs.res;
      const msg = r.winner ? `${nm(r.winner)} gewinnt – ${nm(r.loser)} trinkt ${ui.u(2)}.` : r.draw ? 'Beide richtig – Unentschieden.' : `Beide falsch – beide trinken ${ui.u(1)}.`;
      return `<div class="card-stage">${head}<p class="resmsg">Lösung: <b>${gs.a}</b><br>${msg}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Endstand' : 'Nächstes Duell')}</div>`;
    }
    if (!gs.pair.includes(ui.me)) return `<div class="card-stage">${head}<p class="muted">Die beiden rechnen …</p></div>`;
    if (ui.me in gs.subs) return `<div class="card-stage">${head}<p class="muted">✔ Eingetragen – warte auf den Gegner …</p></div>`;
    if (ui.local.kq !== gs.round) { ui.local.kq = gs.round; ui.local.num = ''; }
    return `<div class="card-stage">${head}<h3>${nm(ui.me)}, rechne!</h3>${keypad(ui, 'sub', 'Lösen').replace('data-act="sub" data-num', 'data-act="sub" data-num')}</div>`;
  },
};
