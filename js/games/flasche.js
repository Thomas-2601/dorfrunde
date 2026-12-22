// Flaschendrehen: Die Flasche entscheidet, wen es trifft – und womit.
import { esc, shuffle } from '../util.js';
import { WAHRHEIT, PFLICHT } from './content.js';

const deckOf = (list, lvl) => shuffle(list.filter(([l]) => l <= lvl).map(([, t]) => t));
const KINDS = ['truth', 'truth', 'dare', 'dare', 'drink', 'give', 'drink2'];

export default {
  id: 'flasche',
  name: 'Flaschendrehen',
  emoji: '🍾',
  color: '#15803d',
  tagline: 'Die Flasche zeigt auf jemanden: Wahrheit, Pflicht oder Schluck.',
  phones: 'none',
  min: 3,
  max: 16,
  rules: [
    'Reihum dreht jemand die Flasche. Auf wen sie zeigt, ist dran.',
    'Je nach Zufall: Wahrheit-Frage, Pflicht-Aufgabe, trinken oder verteilen.',
    'Wer bei Wahrheit/Pflicht passt, trinkt 2.',
    'Die Schärfe der Fragen stellst du in der Lobby ein.',
  ],
  settings: [{ key: 'rounds', label: 'Drehungen', def: 10, options: [{ v: 6, l: '6' }, { v: 10, l: '10' }, { v: 16, l: '16' }, { v: 25, l: '25' }] }],
  init(ctx) {
    const lvl = ctx.settings.level;
    return { ids: [...ctx.ids], turn: Math.floor(Math.random() * ctx.ids.length), round: 0, rounds: Number(ctx.opts.rounds) || 10, phase: 'ready', angle: 0, target: null, kind: null, text: '', lvl, dt: deckOf(WAHRHEIT, lvl), dd: deckOf(PFLICHT, lvl), tt: 0 };
  },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    if (a.type === 'timer') {
      if (a.t !== gs.tt || gs.phase !== 'spin') return;
      const t = gs.target;
      if (gs.kind === 'drink') ctx.drink(t, 2);
      else if (gs.kind === 'drink2') ctx.drink(t, 1);
      gs.phase = 'land';
      return;
    }
    if (a.type === 'spin' && gs.phase === 'ready' && (a.from === cur || ctx.isHost(a.from))) {
      const others = gs.ids.filter((id) => id !== cur && ctx.online(id));
      gs.target = others[Math.floor(Math.random() * others.length)];
      const step = 360 / gs.ids.length;
      gs.angle = 360 * (4 + Math.floor(Math.random() * 3)) + gs.ids.indexOf(gs.target) * step + (Math.random() - 0.5) * step * 0.5;
      gs.kind = KINDS[Math.floor(Math.random() * KINDS.length)];
      if (gs.kind === 'truth') { if (!gs.dt.length) gs.dt = deckOf(WAHRHEIT, gs.lvl); gs.text = gs.dt.pop(); }
      else if (gs.kind === 'dare') { if (!gs.dd.length) gs.dd = deckOf(PFLICHT, gs.lvl); gs.text = gs.dd.pop(); }
      gs.round++;
      gs.phase = 'spin';
      gs.tt++;
      ctx.after(3600, 'land', { t: gs.tt });
    } else if (a.type === 'pass' && gs.phase === 'land' && (a.from === gs.target || ctx.isHost(a.from))) {
      ctx.drink(gs.target, 2);
      gs.kind = 'passed';
    } else if (a.type === 'next' && gs.phase === 'land' && (ctx.isHost(a.from) || a.from === cur || a.from === gs.target)) {
      if (gs.round >= gs.rounds) { gs.phase = 'end'; return; }
      gs.turn = (gs.turn + 1) % gs.ids.length;
      gs.phase = 'ready';
      gs.target = null;
    }
  },
  pub(gs) { return { ...gs, dt: [], dd: [] }; },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') return `<div class="center-col"><h2>🍾 Ende</h2><p class="muted">Die Flasche ruht.</p></div>`;
    const cur = gs.ids[gs.turn];
    const n = gs.ids.length, step = 360 / n;
    const ring = gs.ids.map((id, i) => `<span class="rp ${id === gs.target && gs.phase === 'land' ? 'hit' : ''}" style="transform:rotate(${i * step}deg) translateY(-118px) rotate(${-i * step}deg)">${esc(ui.name(id))}</span>`).join('');
    const bottle = `<div class="bottle-wrap"><div class="ring">${ring}</div><div class="bottle ${gs.phase === 'spin' || gs.phase === 'land' ? 'spinning' : ''}" style="--a:${gs.angle}deg">🍾</div></div>`;
    const head = `<div class="turn-tag">Drehung ${gs.round + (gs.phase === 'ready' ? 1 : 0)}/${gs.rounds} · ${esc(ui.name(cur))} dreht</div>`;
    const may = ui.isHost || ui.me === cur;
    if (gs.phase === 'ready') return `<div class="card-stage">${head}${bottle}${may ? '<button class="btn big" data-act="spin">Flasche drehen!</button>' : '<p class="muted">Warte …</p>'}</div>`;
    if (gs.phase === 'spin') return `<div class="card-stage">${head}${bottle}<p class="muted">Die Flasche dreht sich …</p></div>`;
    const t = gs.target;
    const task = { truth: ['🗣️ Wahrheit', esc(gs.text)], dare: ['🎬 Pflicht', esc(gs.text)], drink: ['🍺 Trinken', `${nm(t)} trinkt ${ui.u(2)}!`], drink2: ['🍺 Kleiner Schluck', `${nm(t)} trinkt ${ui.u(1)}.`], give: ['🎁 Verteilen', `${nm(t)} verteilt ${ui.u(3)}!`], passed: ['😬 Gepasst', `${nm(t)} trinkt ${ui.u(2)}.`] }[gs.kind];
    const passBtn = (gs.kind === 'truth' || gs.kind === 'dare') ? '<button class="btn alt" data-act="pass">Passen (trinkt 2)</button>' : '';
    return `<div class="card-stage">${head}${bottle}<div class="bigcard" style="--c:#15803d"><small>${task[0]} · ${esc(ui.name(t))}</small><p>${task[1]}</p></div>${passBtn}<button class="btn big" data-act="next">${gs.round >= gs.rounds ? 'Ende' : 'Weiter'}</button></div>`;
  },
};
