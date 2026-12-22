// Trink-Würfel: Reihum würfeln – jede Augensumme hat eine Regel.
import { esc } from '../util.js';
import { DICE, nextBtn } from './kit.js';

const RULES = {
  2: { t: 'Schlangenaugen! Alle trinken 1.', fx: 'all', n: 1 },
  3: { t: 'Du trinkst 2.', fx: 'self', n: 2 },
  4: { t: 'Du verteilst 3 Schlücke.', fx: 'give', n: 3 },
  5: { t: 'Du suchst dir einen Trinkpartner – ihr trinkt beide 1.', fx: 'self', n: 1 },
  6: { t: 'Reim-Runde: Du nennst ein Wort, reihum wird gereimt. Wer scheitert, trinkt 2.', fx: 'task' },
  7: { t: 'Deine beiden Nachbarn trinken 1.', fx: 'neighbors', n: 1 },
  8: { t: 'Kategorie-Runde: Du nennst eine Kategorie, reihum Begriffe. Wer scheitert, trinkt 2.', fx: 'task' },
  9: { t: 'Dein rechter Nachbar trinkt 2.', fx: 'right', n: 2 },
  10: { t: 'Du bestimmst eine Regel, die bis zum Ende gilt (z. B. nur mit links trinken).', fx: 'task' },
  11: { t: 'Alle außer dir trinken 1.', fx: 'others', n: 1 },
  12: { t: 'Doppel-Sechs! Du verteilst 5 Schlücke.', fx: 'give', n: 5 },
};

export default {
  id: 'wuerfel',
  name: 'Trink-Würfel',
  emoji: '🎲',
  color: '#65a30d',
  tagline: 'Würfeln und die Augensumme entscheidet, wer trinkt.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: ['Reihum würfelt jeder mit zwei Würfeln.', 'Die Augensumme bestimmt die Regel (steht nach dem Wurf auf dem Bildschirm).', 'Nachbarn sind die Spieler links und rechts in der Reihenfolge der Liste.', 'Nach der eingestellten Zahl an Runden ist Schluss.'],
  settings: [{ key: 'rounds', label: 'Runden', def: 2, options: [{ v: 1, l: '1' }, { v: 2, l: '2' }, { v: 3, l: '3' }, { v: 5, l: '5' }] }],
  init(ctx) { return { ids: [...ctx.ids], turn: 0, total: ctx.ids.length * (Number(ctx.opts.rounds) || 2), last: null, phase: 'roll' }; },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn % gs.ids.length];
    if (a.type === 'roll' && gs.phase === 'roll' && (a.from === cur || ctx.isHost(a.from))) {
      const x = 1 + Math.floor(Math.random() * 6), y = 1 + Math.floor(Math.random() * 6), sum = x + y, r = RULES[sum];
      const L = gs.ids.length, i = gs.turn % L, left = gs.ids[(i - 1 + L) % L], right = gs.ids[(i + 1) % L];
      if (r.fx === 'all') gs.ids.forEach((id) => ctx.drink(id, r.n));
      else if (r.fx === 'self') ctx.drink(cur, r.n);
      else if (r.fx === 'neighbors') { ctx.drink(left, r.n); if (right !== left) ctx.drink(right, r.n); }
      else if (r.fx === 'right') ctx.drink(right, r.n);
      else if (r.fx === 'others') gs.ids.filter((id) => id !== cur).forEach((id) => ctx.drink(id, r.n));
      gs.last = { x, y, sum, who: cur, left, right };
      gs.phase = 'show';
    } else if (a.type === 'next' && gs.phase === 'show' && (a.from === cur || ctx.isHost(a.from))) {
      gs.turn++;
      gs.phase = gs.turn >= gs.total ? 'end' : 'roll';
    }
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>🎲 Das war’s!</h2><p class="muted">Alle Würfe sind durch.</p></div>`;
    const cur = gs.ids[gs.turn % gs.ids.length];
    const may = ui.isHost || ui.me === cur;
    const head = `<div class="turn-tag">${esc(ui.name(cur))} · Wurf ${gs.turn + 1}/${gs.total}</div>`;
    if (gs.phase === 'roll') return `<div class="card-stage">${head}<div class="dice">🎲 🎲</div>${may ? '<button class="btn big" data-act="roll">Würfeln!</button>' : '<p class="muted">Warte …</p>'}${gs.last ? `<p class="muted">Zuletzt: ${gs.last.sum}</p>` : ''}</div>`;
    const l = gs.last, r = RULES[l.sum];
    return `<div class="card-stage">${head}<div class="dice">${DICE[l.x - 1]} ${DICE[l.y - 1]}</div><div class="bigcard" style="--c:#65a30d"><small>Summe ${l.sum}</small><p>${esc(r.t.replace(/(\d) Schlücke?/, (m, n) => ui.u(Number(n))))}</p>${r.fx === 'neighbors' ? `<span>${esc(ui.name(l.left))} &amp; ${esc(ui.name(l.right))}</span>` : r.fx === 'right' ? `<span>${esc(ui.name(l.right))}</span>` : ''}</div>${may ? '<button class="btn big" data-act="next">Weiter</button>' : '<p class="muted">Warte …</p>'}</div>`;
  },
};
