// Mäxchen: Würfeln, bluffen, zweifeln. Die Würfel bleiben geheim (Handy-Weitergabe bei einem Handy).
import { esc } from '../util.js';
import { DICE, nextBtn } from './kit.js';

const OPTIONS = [31, 32, 41, 42, 43, 51, 52, 53, 54, 61, 62, 63, 64, 65, 111, 122, 133, 144, 155, 166, 1000];
const rank = (a, b) => (a === 2 && b === 1) || (a === 1 && b === 2) ? 1000 : a === b ? 100 + a * 11 : Math.max(a, b) * 10 + Math.min(a, b);
const label = (v) => (v === 1000 ? 'Mäxchen (21)' : v >= 100 ? `Pasch ${(v - 100) / 11}er` : `${Math.floor(v / 10)}${v % 10}`);
const d6 = () => 1 + Math.floor(Math.random() * 6);
const actorId = (gs) => gs.ids[gs.actor];

export default {
  id: 'maexchen',
  name: 'Mäxchen',
  emoji: '🎲',
  color: '#b91c1c',
  tagline: 'Würfel, Bluff und Zweifel – der Stammtisch-Klassiker.',
  phones: 'optional',
  hotseat: true,
  mixable: true,
  min: 2,
  max: 12,
  rules: [
    'Du würfelst verdeckt mit zwei Würfeln und sagst dem Nächsten einen Wert an – du darfst lügen!',
    'Dein Wert muss höher sein als der vorherige. Reihenfolge: 31, 32, 41 … 65, dann Pasch 11 … 66, ganz oben „Mäxchen“ (21).',
    'Der Nächste glaubt dir (und würfelt selbst) oder zweifelt an.',
    'Zweifel: Waren die Würfel mindestens so hoch wie angesagt, trinkt der Zweifler. Sonst der Lügner. Bei Mäxchen doppelt.',
    'Mit einem Handy wird es bei jedem Schritt weitergegeben – die App sagt, an wen.',
  ],
  settings: [{ key: 'rounds', label: 'Runden', def: 6, options: [{ v: 4, l: '4' }, { v: 6, l: '6' }, { v: 10, l: '10' }] }],
  init(ctx) {
    return { ids: [...ctx.ids], actor: Math.floor(Math.random() * ctx.ids.length), phase: 'roll', dice: null, rollBy: null, claim: 0, claimBy: null, round: 1, rounds: Number(ctx.opts.rounds) || 6, res: null, total: {} };
  },
  pending(gs) { return ['roll', 'announce', 'decide'].includes(gs.phase) ? [actorId(gs)] : []; },
  act(gs, a, ctx) {
    const cur = actorId(gs);
    if (a.type === 'next' && ctx.isHost(a.from) && gs.phase === 'reveal') {
      if (gs.round >= gs.rounds) { gs.phase = 'end'; return; }
      gs.round++;
      gs.actor = gs.ids.indexOf(gs.res.loser);
      Object.assign(gs, { claim: 0, claimBy: null, dice: null, rollBy: null, phase: 'roll', res: null });
      return;
    }
    if (a.from !== cur) return;
    if (a.type === 'roll' && gs.phase === 'roll') {
      gs.dice = [d6(), d6()];
      gs.rollBy = cur;
      gs.phase = 'announce';
    } else if (a.type === 'say' && gs.phase === 'announce') {
      if (!OPTIONS.includes(a.v) || a.v <= gs.claim) return;
      gs.claim = a.v;
      gs.claimBy = cur;
      gs.actor = (gs.actor + 1) % gs.ids.length;
      gs.phase = 'decide';
    } else if (a.type === 'believe' && gs.phase === 'decide' && gs.claim < 1000) gs.phase = 'roll';
    else if (a.type === 'doubt' && gs.phase === 'decide') {
      const truth = rank(gs.dice[0], gs.dice[1]);
      const honest = truth >= gs.claim;
      const loser = honest ? cur : gs.claimBy;
      const n = gs.claim === 1000 ? 2 : 1;
      ctx.drink(loser, n);
      gs.total[loser] = (gs.total[loser] || 0) + n;
      gs.res = { loser, honest, truth, n, doubter: cur, claimBy: gs.claimBy, dice: [...gs.dice], claim: gs.claim };
      gs.phase = 'reveal';
    }
  },
  pub(gs, ctx, v) {
    if (gs.phase === 'reveal' || gs.phase === 'end') return gs;
    const mine = v && gs.rollBy === v && gs.dice;
    return { ...gs, dice: mine ? gs.dice : null };
  },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    const dice = (d) => `<div class="dice">${DICE[d[0] - 1]} ${DICE[d[1] - 1]}</div>`;
    if (gs.phase === 'end') {
      const rank2 = [...gs.ids].sort((a, b) => (gs.total[b] || 0) - (gs.total[a] || 0));
      return `<div class="center-col"><h2>🎲 Endstand</h2><ul class="rank">${rank2.map((id) => `<li><span>${esc(ui.name(id))}</span><span>${ui.u(gs.total[id] || 0)}</span></li>`).join('')}</ul></div>`;
    }
    const tag = `<div class="turn-tag">Runde ${gs.round}/${gs.rounds}</div>`;
    if (gs.phase === 'reveal') {
      const r = gs.res;
      return `<div class="card-stage">${tag}${dice(r.dice)}<p class="resmsg">${nm(r.claimBy)} hatte <b>${label(r.claim)}</b> angesagt – gewürfelt: <b>${label(r.truth)}</b>.<br>${r.honest ? `${nm(r.doubter)} hat zu Unrecht gezweifelt` : `${nm(r.claimBy)} hat geblufft`} und trinkt ${ui.u(r.n)}!</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Endstand' : 'Nächste Runde')}</div>`;
    }
    const cur = actorId(gs);
    const mine = ui.me === cur;
    const claimTxt = gs.claim ? `<p class="resmsg">${nm(gs.claimBy)} sagt: <b>${label(gs.claim)}</b></p>` : '';
    if (!mine) return `<div class="card-stage">${tag}${claimTxt}<h3>${nm(cur)} ist dran …</h3><p class="muted">${gs.phase === 'decide' ? 'Glauben oder zweifeln?' : gs.phase === 'announce' ? 'Er/sie schaut auf die Würfel.' : 'Würfeln …'}</p></div>`;
    if (gs.phase === 'roll') return `<div class="card-stage">${tag}${claimTxt}<h3>Du bist dran</h3><button class="btn big" data-act="roll">🎲 Verdeckt würfeln</button></div>`;
    if (gs.phase === 'announce') {
      const opts = OPTIONS.filter((v) => v > gs.claim);
      return `<div class="card-stage">${tag}${claimTxt}<p class="muted">Deine Würfel (nur du siehst sie):</p>${gs.dice ? dice(gs.dice) : ''}<h3>Was sagst du an?</h3><div class="chips">${opts.map((v) => `<button class="chip" data-act="say" data-p='{"v":${v}}'>${label(v)}</button>`).join('')}</div></div>`;
    }
    return `<div class="card-stage">${tag}${claimTxt}<h3>Glaubst du das?</h3><div class="row2">${gs.claim < 1000 ? '<button class="btn big" data-act="believe">🤝 Glauben &amp; würfeln</button>' : ''}<button class="btn big alt" data-act="doubt">🤨 Zweifeln!</button></div></div>`;
  },
};
