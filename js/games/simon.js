// Merk-Meister (Simon sagt): Farbfolge merken und nachtippen. Jeder Erfolg macht die Folge länger.
import { esc, rnd } from '../util.js';

const COLORS = ['#ef4444', '#22c55e', '#3b82f6', '#eab308'];

function startShow(gs, ctx) {
  gs.phase = 'show';
  gs.idx = 0;
  gs.on = false;
  gs.pos = 0;
  gs.tt++;
  ctx.after(900, 'flash', { t: gs.tt });
}

export default {
  id: 'simon',
  name: 'Merk-Meister',
  emoji: '🧩',
  color: '#16a34a',
  tagline: 'Farbfolge merken und nachtippen – jeder Erfolg macht sie länger.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Die App zeigt eine Folge von Farben – jede hat ihren eigenen Ton (Ton an lassen!). Wer dran ist, tippt sie in derselben Reihenfolge nach.',
    'Klappt es, wird die Folge um eine Farbe länger und der Nächste ist dran.',
    'Wer sich vertippt, trinkt (je länger die Folge, desto mehr) und es beginnt eine neue, kurze Folge.',
    'Das Spiel endet nach der eingestellten Zahl an Fehlern.',
  ],
  settings: [{ key: 'rounds', label: 'Fehler bis Ende', def: 4, options: [{ v: 2, l: '2' }, { v: 4, l: '4' }, { v: 6, l: '6' }, { v: 10, l: '10' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], turn: Math.floor(Math.random() * ctx.ids.length), seq: [rnd(4)], fails: 0, maxFails: Number(ctx.opts.rounds) || 4, tt: 0, idx: 0, on: false, pos: 0, phase: 'intro', last: null, record: 1, drinks: {} };
    return gs;
  },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    if (a.type === 'timer') {
      if (a.t !== gs.tt || gs.phase !== 'show') return;
      if (!gs.on) { gs.on = true; ctx.after(450, 'flash', { t: gs.tt }); }
      else {
        gs.on = false;
        gs.idx++;
        if (gs.idx >= gs.seq.length) { gs.phase = 'input'; return; }
        ctx.after(250, 'flash', { t: gs.tt });
      }
      return;
    }
    if (a.type === 'start' && gs.phase === 'intro' && (a.from === cur || ctx.isHost(a.from))) return startShow(gs, ctx);
    if (!(a.from === cur || ctx.isHost(a.from))) return;
    if (a.type === 'pad' && gs.phase === 'input') {
      if (!(a.c >= 0 && a.c < 4)) return;
      if (a.c === gs.seq[gs.pos]) {
        gs.pos++;
        if (gs.pos >= gs.seq.length) {
          gs.record = Math.max(gs.record, gs.seq.length);
          gs.last = { ok: true, id: cur, len: gs.seq.length };
          gs.seq.push(rnd(4));
          gs.turn = (gs.turn + 1) % gs.ids.length;
          gs.phase = 'intro';
        }
      } else {
        const n = 1 + Math.floor((gs.seq.length - 1) / 3);
        ctx.drink(cur, n);
        gs.drinks[cur] = (gs.drinks[cur] || 0) + n;
        gs.fails++;
        gs.last = { ok: false, id: cur, len: gs.seq.length, n };
        gs.seq = [rnd(4)];
        gs.turn = (gs.turn + 1) % gs.ids.length;
        gs.phase = gs.fails >= gs.maxFails ? 'end' : 'intro';
      }
    }
  },
  view(gs, ui) {
    const cur = gs.ids[gs.turn];
    const may = ui.isHost || ui.me === cur;
    const l = gs.last;
    const lastTxt = l ? `<p class="muted">${l.ok ? `✔ ${esc(ui.name(l.id))} hat ${l.len} geschafft` : `✘ ${esc(ui.name(l.id))} hat sich vertippt und trinkt ${ui.u(l.n)}`}</p>` : '';
    if (gs.phase === 'end') return `<div class="center-col"><h2>🧩 Ende</h2>${lastTxt}<p class="muted">Rekord: ${gs.record} Farben</p></div>`;
    const info = `<div class="turn-tag">${esc(ui.name(cur))} ist dran · Länge ${gs.seq.length} · Fehler ${gs.fails}/${gs.maxFails}</div>`;
    if (gs.phase === 'intro') return `<div class="card-stage">${info}${lastTxt}<div class="bigcard" style="--c:#16a34a"><p>Folge merken!</p></div>${may ? '<button class="btn big" data-act="start">Folge zeigen</button>' : '<p class="muted">Warte …</p>'}</div>`;
    const lit = gs.phase === 'show' && gs.on ? gs.seq[gs.idx] : -1;
    const pads = COLORS.map((c, i) => `<button class="pad ${lit === i ? 'lit' : ''}" data-tone="${i}" style="--p:${c}" ${gs.phase === 'input' && may ? `data-act="pad" data-p='{"c":${i}}'` : 'disabled'}></button>`).join('');
    return `<div class="card-stage">${info}<div class="pads">${pads}</div><p class="muted">${gs.phase === 'show' ? 'Schau genau hin …' : `Tippe nach: ${gs.pos}/${gs.seq.length}`}</p></div>`;
  },
};
