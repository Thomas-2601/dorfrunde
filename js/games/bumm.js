// Bumm: Reihum zählen – bei der Zahl (Vielfache oder enthält sie) heißt es BUMM! Die App ist Schiedsrichter.
import { esc } from '../util.js';

const isBumm = (n, k) => n % k === 0 || String(n).includes(String(k));
const ms = (n) => Math.max(1800, 4200 - Math.floor(n / 6) * 250);

function arm(gs, ctx) { gs.tt++; gs.t = ms(gs.n); ctx.after(gs.t, 'late', { t: gs.tt }); }
function fail(gs, ctx, why) {
  const cur = gs.ids[gs.cur];
  const n = gs.n > 25 ? 2 : 1;
  ctx.drink(cur, n);
  gs.fails++;
  gs.res = { who: cur, n: gs.n, why, drink: n, bumm: isBumm(gs.n, gs.k) };
  gs.phase = gs.fails >= gs.maxFails ? 'end' : 'fail';
  gs.tt++;
}

export default {
  id: 'bumm',
  name: 'Bumm!',
  emoji: '💥',
  color: '#dc2626',
  tagline: 'Reihum zählen – bei der Bumm-Zahl heißt es BUMM! Wer patzt, trinkt.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Es wird reihum hochgezählt: 1, 2, 3 …',
    'Ist die Zahl ein Vielfaches der Bumm-Zahl (z. B. 7, 14, 21) oder enthält sie (17, 27 …), sagt man „BUMM“ statt der Zahl.',
    'Wer dran ist, tippt „Zahl“ oder „BUMM“ – schnell! Die Zeit pro Zug wird kürzer.',
    'Fehler oder Zögern = trinken (ab Zahl 25 doppelt). Dann geht es wieder bei 1 los.',
  ],
  settings: [
    { key: 'rule', label: 'Bumm-Zahl', def: 7, options: [{ v: 3, l: '3' }, { v: 5, l: '5' }, { v: 7, l: '7' }] },
    { key: 'rounds', label: 'Fehler bis Ende', def: 4, options: [{ v: 3, l: '3' }, { v: 4, l: '4' }, { v: 6, l: '6' }, { v: 10, l: '10' }] },
  ],
  init(ctx) {
    return { ids: [...ctx.ids], cur: 0, n: 1, k: Number(ctx.opts.rule) || 7, fails: 0, maxFails: Number(ctx.opts.rounds) || 4, tt: 0, t: 0, phase: 'intro', res: null };
  },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.cur];
    if (a.type === 'timer') { if (a.t === gs.tt && gs.phase === 'play') fail(gs, ctx, 'zu langsam'); return; }
    if (a.type === 'start' && gs.phase === 'intro' && ctx.isHost(a.from)) { gs.phase = 'play'; arm(gs, ctx); return; }
    if (a.type === 'say' && gs.phase === 'play' && (a.from === cur || ctx.isHost(a.from))) {
      if ((a.v === 'bumm') === isBumm(gs.n, gs.k)) { gs.n++; gs.cur = (gs.cur + 1) % gs.ids.length; arm(gs, ctx); }
      else fail(gs, ctx, a.v === 'bumm' ? 'kein Bumm' : 'das war ein Bumm');
    } else if (a.type === 'next' && gs.phase === 'fail' && ctx.isHost(a.from)) {
      gs.n = 1; gs.cur = (gs.cur + 1) % gs.ids.length; gs.phase = 'play'; gs.res = null; arm(gs, ctx);
    }
  },
  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    if (gs.phase === 'intro') return `<div class="card-stage"><div class="bigcard" style="--c:#dc2626"><small>Bumm-Zahl</small><p>${gs.k}</p><span>Vielfache und Zahlen mit ${gs.k} → BUMM</span></div>${ui.isHost ? '<button class="btn big" data-act="start">Los geht’s</button>' : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    if (gs.phase === 'end' || gs.phase === 'fail') {
      const r = gs.res;
      return `<div class="card-stage"><h2>${gs.phase === 'end' ? '💥 Schluss!' : '💥 Fehler!'}</h2><p class="resmsg"><b>${nm(r.who)}</b> bei ${r.n}: ${r.why}. Richtig wäre „${r.bumm ? 'BUMM' : r.n}“. Trinkt ${ui.u(r.drink)}.</p>${gs.phase === 'fail' ? (ui.isHost ? '<button class="btn big" data-act="next">Weiter bei 1</button>' : '<p class="muted">Warte …</p>') : ''}</div>`;
    }
    const cur = gs.ids[gs.cur];
    const may = ui.isHost || ui.me === cur;
    return `<div class="card-stage"><div class="turn-tag">${nm(cur)} · Fehler ${gs.fails}/${gs.maxFails}</div><div class="timebar"><i style="animation-duration:${gs.t}ms" data-k="${gs.tt}"></i></div>
      <div class="bigtime">${gs.n}<small>Bumm bei ${gs.k}</small></div>
      ${may ? '<div class="row2"><button class="btn big" data-act="say" data-p=\'{"v":"zahl"}\'>🔢 Zahl</button><button class="btn big alt" data-act="say" data-p=\'{"v":"bumm"}\'>💥 BUMM</button></div>' : '<p class="muted">Warte …</p>'}</div>`;
  },
};
