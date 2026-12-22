// Prost-Roulette: Zufall entscheidet, wer wie viel trinkt.
import { esc, rnd } from '../util.js';
import { waitHost } from './kit.js';

const OUT = [
  { k: 'one', w: 5 }, { k: 'two', w: 4 }, { k: 'three', w: 2 }, { k: 'all', w: 3 }, { k: 'give', w: 4 }, { k: 'nbrs', w: 3 },
  { k: 'allbut', w: 2 }, { k: 'partner', w: 2 }, { k: 'safe', w: 2 }, { k: 'pair', w: 2 },
];
const total = OUT.reduce((s, o) => s + o.w, 0);
function roll() {
  let r = rnd(total);
  for (const o of OUT) { if ((r -= o.w) < 0) return o.k; }
  return 'one';
}

export default {
  id: 'roulette',
  name: 'Prost-Roulette',
  emoji: '🎰',
  color: '#ec4899',
  tagline: 'Drück den Knopf. Das Schicksal verteilt die Schlücke.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Jemand drückt auf „Drehen“.',
    'Die App entscheidet, wer trinkt, wer verteilt – oder ob alle ran müssen.',
    'Funktioniert mit einem Handy für die ganze Runde.',
  ],
  init(ctx) { return { ids: [...ctx.ids], res: null, n: 0 }; },
  act(gs, a, ctx) {
    if (a.type !== 'spin' || !gs.ids.includes(a.from)) return;
    const ids = gs.ids.filter((id) => ctx.online(id));
    const i = rnd(ids.length);
    const who = ids[i];
    const k = roll();
    const res = { k, who, n: ++gs.n, extra: [] };
    const drink = (id, n) => ctx.drink(id, n);
    if (k === 'one') drink(who, 1);
    else if (k === 'two') drink(who, 2);
    else if (k === 'three') drink(who, 3);
    else if (k === 'all') ids.forEach((id) => drink(id, 1));
    else if (k === 'nbrs') { res.extra = [ids[(i + 1) % ids.length], ids[(i + ids.length - 1) % ids.length]].filter((x) => x !== who); res.extra.forEach((id) => drink(id, 1)); }
    else if (k === 'allbut') ids.filter((id) => id !== who).forEach((id) => drink(id, 1));
    else if (k === 'pair') { const rest = ids.filter((id) => id !== who); if (rest.length) { res.extra = [rest[rnd(rest.length)]]; drink(who, 1); drink(res.extra[0], 1); } }
    gs.res = res;
  },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    let txt = 'Drück auf „Drehen“!';
    const r = gs.res;
    if (r) {
      const e = r.extra.map(nm).join(' und ');
      txt = {
        one: `${nm(r.who)} trinkt ${ui.u(1)}.`, two: `${nm(r.who)} trinkt ${ui.u(2)}.`, three: `💥 ${nm(r.who)} trinkt ${ui.u(3)}!`,
        all: `🍻 Alle trinken ${ui.u(1)}!`, give: `${nm(r.who)} verteilt ${ui.u(3)}.`, nbrs: `${nm(r.who)} bestimmt: die Nachbarn ${e || '–'} trinken ${ui.u(1)}.`,
        allbut: `Alle außer ${nm(r.who)} trinken ${ui.u(1)}.`, partner: `${nm(r.who)} sucht sich einen Trinkpartner – ihr trinkt ab jetzt zusammen.`,
        safe: `😇 ${nm(r.who)} ist verschont und darf jemanden zum Trinken bestimmen.`, pair: `${nm(r.who)} und ${e} trinken zusammen ${ui.u(1)}.`,
      }[r.k];
    }
    return `<div class="card-stage"><div class="slot" data-n="${r ? r.n : 0}">🎰</div><div class="bigcard" style="--c:#ec4899"><p>${txt}</p></div>${ui.me && gs.ids.includes(ui.me) ? '<button class="btn big" data-act="spin">Drehen!</button>' : waitHost}</div>`;
  },
};
