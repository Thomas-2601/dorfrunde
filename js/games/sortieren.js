// Sortier-Challenge: Die Gruppe ordnet sich gemeinsam (z. B. nach Größe), danach gibt jeder seinen echten Wert geheim ein.
import { esc, shuffle } from '../util.js';
import { keypad, nextBtn } from './kit.js';

const pad = (n) => String(n).padStart(2, '0');
// parse: Eingabezahl -> Vergleichswert (oder null, wenn ungültig)
const CATS = {
  height: { name: 'Körpergröße', ask: 'Deine Körpergröße in cm', lo: 'kleinster', hi: 'größter', fmt: (v) => v + ' cm', parse: (n) => (n >= 100 && n <= 230 ? n : null), emoji: '📏' },
  shoe: { name: 'Schuhgröße', ask: 'Deine Schuhgröße (ganze Zahl, EU)', lo: 'kleinste', hi: 'größte', fmt: (v) => 'Gr. ' + v, parse: (n) => (n >= 20 && n <= 55 ? n : null), emoji: '👟' },
  age: { name: 'Alter', ask: 'Dein Alter in Jahren', lo: 'jüngster', hi: 'ältester', fmt: (v) => v + ' Jahre', parse: (n) => (n >= 1 && n <= 110 ? n : null), emoji: '🎂' },
  bday: { name: 'Geburtstag im Jahr', ask: 'Dein Geburtstag als TTMM (5. März = 0503)', lo: 'frühester', hi: 'spätester', fmt: (v) => `${pad(v % 100)}.${pad(Math.floor(v / 100))}.`, parse: (n) => { const d = Math.floor(n / 100), m = n % 100; return d >= 1 && d <= 31 && m >= 1 && m <= 12 ? m * 100 + d : null; }, emoji: '📅' },
  countries: { name: 'Bereiste Länder', ask: 'Wie viele Länder warst du schon (ca.)?', lo: 'wenigste', hi: 'meiste', fmt: (v) => v + ' Länder', parse: (n) => (n >= 0 && n <= 200 ? n : null), emoji: '🌍' },
};
const KEYS = Object.keys(CATS);

function load(gs) {
  gs.cat = gs.cats[gs.round % gs.cats.length];
  gs.round++;
  gs.order = shuffle(gs.ids);
  gs.vals = {};
  gs.res = null;
  gs.phase = 'order';
}
function resolve(gs, ctx) {
  const ids = gs.ids.filter((id) => id in gs.vals);
  const vals = ids.map((id) => gs.vals[id]);
  const err = {};
  gs.order.forEach((id, idx) => {
    if (!(id in gs.vals)) return;
    const v = gs.vals[id];
    const lo = vals.filter((x) => x < v).length;
    const hi = lo + vals.filter((x) => x === v).length - 1;
    const e = idx < lo ? lo - idx : idx > hi ? idx - hi : 0;
    err[id] = e;
    if (e) { ctx.drink(id, Math.min(e, 4)); gs.total[id] = (gs.total[id] || 0) + e; }
  });
  const truth = [...ids].sort((a, b) => gs.vals[a] - gs.vals[b]);
  gs.res = { err, truth, perfect: Object.values(err).every((e) => e === 0) };
  gs.phase = 'reveal';
}

export default {
  id: 'sortieren',
  name: 'Sortier-Challenge',
  emoji: '📏',
  color: '#0ea5e9',
  tagline: 'Gemeinsam nach Größe, Alter oder Schuhgröße sortieren – dann kommt die Wahrheit.',
  phones: 'optional',
  hotseat: true,
  min: 3,
  max: 16,
  rules: [
    'Es erscheint ein Thema, z. B. Körpergröße. Die Gruppe ordnet sich gemeinsam – vom Kleinsten zum Größten.',
    'Alle dürfen die Reihenfolge mit ▲ ▼ verschieben und diskutieren. Der Host tippt auf „Fertig“.',
    'Danach gibt jeder geheim seinen echten Wert ein. Bei einem Handy wird es weitergereicht.',
    'Jeder trinkt so viele Schlücke, wie er Plätze von seinem richtigen Platz entfernt steht (max. 4).',
    'Stehen alle richtig, verteilt die ganze Gruppe 3 Schlücke an andere Dorfbewohner!',
  ],
  settings: [
    { key: 'rounds', label: 'Runden', def: 2, options: [{ v: 1, l: '1' }, { v: 2, l: '2' }, { v: 3, l: '3' }, { v: 5, l: '5' }] },
    { key: 'cat', label: 'Thema', def: 'mix', options: [{ v: 'mix', l: 'Gemischt' }, { v: 'height', l: 'Größe' }, { v: 'shoe', l: 'Schuh' }, { v: 'age', l: 'Alter' }, { v: 'bday', l: 'Geburtstag' }] },
  ],
  init(ctx) {
    const cats = KEYS.includes(ctx.opts.cat) ? [ctx.opts.cat] : shuffle(KEYS);
    const gs = { ids: [...ctx.ids], cats, round: 0, rounds: Number(ctx.opts.rounds) || 2, total: {} };
    load(gs);
    return gs;
  },
  pending(gs) { return gs.phase === 'enter' ? gs.ids.filter((id) => !(id in gs.vals)) : []; },
  act(gs, a, ctx) {
    const host = ctx.isHost(a.from);
    if (a.type === 'move' && gs.phase === 'order') {
      if (!(gs.ids.includes(a.from) || host)) return;
      const i = gs.order.indexOf(a.pid), j = i + (a.dir === -1 ? -1 : 1);
      if (i < 0 || j < 0 || j >= gs.order.length) return;
      [gs.order[i], gs.order[j]] = [gs.order[j], gs.order[i]];
    } else if (a.type === 'lock' && gs.phase === 'order' && host) gs.phase = 'enter';
    else if (a.type === 'val' && gs.phase === 'enter') {
      if (!gs.ids.includes(a.from) || a.from in gs.vals) return;
      const v = CATS[gs.cat].parse(Math.round(Number(a.n)));
      if (v === null) return;
      gs.vals[a.from] = v;
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.vals)) resolve(gs, ctx);
    } else if (a.type === 'reveal' && gs.phase === 'enter' && host && Object.keys(gs.vals).length >= 2) resolve(gs, ctx);
    else if (a.type === 'next' && gs.phase === 'reveal' && host) {
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else load(gs);
    }
  },
  pub(gs, ctx, v) {
    if (gs.phase !== 'enter') return gs;
    return { ...gs, vals: Object.fromEntries(Object.entries(gs.vals).filter(([k]) => k === v).concat(Object.keys(gs.vals).filter((k) => k !== v).map((k) => [k, 0]))) };
  },
  view(gs, ui) {
    const C = CATS[gs.cat];
    const nm = (id) => esc(ui.name(id));
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.total[a] || 0) - (gs.total[b] || 0));
      return `<div class="center-col"><h2>📏 Endstand</h2><p class="muted">Wenigste Fehlplätze gewinnen.</p><ul class="rank">${rank.map((id, i) => `<li class="${i === 0 ? 'good' : ''}"><span>${i === 0 ? '🏆 ' : ''}${nm(id)}</span><span>${gs.total[id] || 0} Fehlplätze</span></li>`).join('')}</ul></div>`;
    }
    const tag = `<div class="turn-tag">${C.emoji} ${C.name} · Runde ${gs.round}/${gs.rounds}</div>`;
    if (gs.phase === 'order') {
      const last = gs.order.length - 1;
      const list = gs.order.map((id, i) => `<li class="sortrow"><span class="pos">${i + 1}</span><b>${nm(id)}</b><span class="mv"><button class="ibtn" data-act="move" data-p='${JSON.stringify({ pid: id, dir: -1 })}' ${i === 0 ? 'disabled' : ''} aria-label="nach oben">▲</button><button class="ibtn" data-act="move" data-p='${JSON.stringify({ pid: id, dir: 1 })}' ${i === last ? 'disabled' : ''} aria-label="nach unten">▼</button></span></li>`).join('');
      return `<div class="card-stage">${tag}<p class="muted">Ordnet euch gemeinsam: oben der <b>${C.lo}</b>, unten der <b>${C.hi}</b>.</p><ol class="sortlist">${list}</ol>${ui.isHost ? '<button class="btn big" data-act="lock">Fertig – Werte eingeben</button>' : '<p class="muted">Der Host tippt auf „Fertig“, wenn ihr euch einig seid.</p>'}</div>`;
    }
    if (gs.phase === 'enter') {
      if (ui.local.sq !== gs.round) { ui.local.sq = gs.round; ui.local.num = ''; }
      const me = ui.me, inGame = gs.ids.includes(me);
      const n = Object.keys(gs.vals).length;
      let body;
      if (!inGame) body = '<p class="muted">Du schaust nur zu.</p>';
      else if (me in gs.vals) body = '<p class="muted">✔ Eingetragen – warte auf die anderen …</p>';
      else {
        const raw = Math.round(Number(ui.local.num || NaN));
        let kp = keypad(ui, 'val', 'Eintragen');
        if (!Number.isFinite(raw) || C.parse(raw) === null) kp = kp.replace('class="key ok" data-act="val" data-num', 'class="key ok" disabled');
        body = `<h3>${nm(me)}: ${esc(C.ask)}</h3><p class="muted">Ehrlich bleiben – nur du siehst deine Eingabe.</p>${kp}`;
      }
      return `<div class="card-stage">${tag}${body}<p class="muted">${n}/${gs.ids.length} fertig</p>${ui.isHost && n >= 2 ? '<button class="btn" data-act="reveal">Jetzt auflösen</button>' : ''}</div>`;
    }
    const r = gs.res;
    const rows = r.truth.map((id, i) => {
      const e = r.err[id];
      return `<li class="${e ? 'bad' : 'good'}"><span>${i + 1}. ${nm(id)}<small class="sub2"> ${C.fmt(gs.vals[id])}</small></span><span>${e ? `stand ${e} Platz${e === 1 ? '' : 'e'} falsch · ${ui.u(Math.min(e, 4))}` : '✔ richtig'}</span></li>`;
    }).join('');
    return `<div class="card-stage">${tag}<h3>So war es wirklich:</h3><ul class="rank">${rows}</ul><p class="resmsg">${r.perfect ? '🎉 Alles richtig! Die ganze Gruppe verteilt ' + ui.u(3) + '.' : 'Wer falsch stand, trinkt.'}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Endstand' : 'Nächstes Thema')}</div>`;
  },
};
