// Klatsch-Rhythmus: Rhythmus anhören, dann nachklatschen. Das Mikrofon (oder Tippen) prüft den Takt.
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

/** Vergleicht erwartete Abstände mit tatsächlichen Klatsch-Zeitpunkten (ms). */
export function judge(gaps, onsets) {
  if (onsets.length !== gaps.length) return false;
  for (let i = 1; i < gaps.length; i++) {
    const d = onsets[i] - onsets[i - 1];
    if (Math.abs(d - gaps[i]) > Math.max(170, gaps[i] * 0.4)) return false;
  }
  return true;
}
const GAPS = [300, 300, 600, 900];
const makePattern = (round) => {
  const len = 3 + round;
  return [0, ...Array.from({ length: len - 1 }, (_, i) => GAPS[(Math.floor(Math.random() * GAPS.length) + i) % GAPS.length])];
};

function load(gs) {
  gs.round++;
  gs.pattern = makePattern(gs.round);
  gs.turn = 0;
  gs.phase = 'play';
  gs.res = null;
}

export default {
  id: 'klatsch',
  name: 'Klatsch-Rhythmus',
  emoji: '👏',
  color: '#f43f5e',
  tagline: 'Rhythmus anhören und nachklatschen – das Mikrofon hört mit.',
  phones: 'optional',
  hotseat: true,
  min: 2,
  max: 16,
  rules: [
    'Die App spielt einen Klatsch-Rhythmus vor (Töne und Punkte).',
    'Wer dran ist, klatscht ihn nach. Das Mikrofon erkennt die Klatscher – ohne Mikrofon tippt man den Takt auf den Bildschirm.',
    'Stimmt der Takt nicht, trinkt man 2. Jede Runde wird der Rhythmus länger.',
    'Es wird nichts aufgenommen oder gesendet – das Mikrofon wird nur kurz live ausgewertet.',
  ],
  settings: [{ key: 'rounds', label: 'Runden', def: 3, options: [{ v: 2, l: '2' }, { v: 3, l: '3' }, { v: 5, l: '5' }] }],
  init(ctx) {
    const gs = { ids: shuffle(ctx.ids), round: 0, rounds: Number(ctx.opts.rounds) || 3, total: {} };
    load(gs);
    return gs;
  },
  pending(gs) { return gs.phase === 'play' ? [gs.ids[gs.turn]] : []; },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    if (a.type === 'attempt' && gs.phase === 'play' && a.from === cur) {
      const ok = a.ok === true;
      if (!ok) { ctx.drink(cur, 2); gs.total[cur] = (gs.total[cur] || 0) + 1; }
      gs.res = { ok, n: Number(a.n) || 0 };
      gs.phase = 'result';
    } else if (a.type === 'skip' && gs.phase === 'play' && (a.from === cur || ctx.isHost(a.from))) {
      gs.res = { ok: false, skipped: true };
      gs.phase = 'result';
    } else if (a.type === 'next' && gs.phase === 'result' && (a.from === cur || ctx.isHost(a.from))) {
      gs.turn++;
      if (gs.turn >= gs.ids.length) { if (gs.round >= gs.rounds) gs.phase = 'end'; else load(gs); }
      else { gs.phase = 'play'; gs.res = null; }
    }
  },
  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.total[a] || 0) - (gs.total[b] || 0));
      return `<div class="center-col"><h2>👏 Endstand</h2><ul class="rank">${rank.map((id, i) => `<li class="${i === 0 ? 'good' : ''}"><span>${i === 0 ? '🏆 ' : ''}${nm(id)}</span><span>${gs.total[id] || 0} Fehler</span></li>`).join('')}</ul></div>`;
    }
    const cur = gs.ids[gs.turn];
    const arg = esc(JSON.stringify(gs.pattern));
    const dots = `<div class="clapdots" id="clap-dots">${gs.pattern.map(() => '<span></span>').join('')}</div>`;
    const head = `<div class="turn-tag">${nm(cur)} · Runde ${gs.round}/${gs.rounds} · ${gs.pattern.length} Klatscher</div>`;
    if (gs.phase === 'result') {
      const r = gs.res;
      return `<div class="card-stage">${head}${dots}<p class="resmsg">${r.skipped ? 'Übersprungen.' : r.ok ? '<b class="good-t">Im Takt! 👏</b>' : `<b class="bad-t">Daneben!</b> ${nm(cur)} trinkt ${ui.u(2)}.`}</p><button class="btn" data-do="clapDemo" data-arg="${arg}">🔊 Nochmal anhören</button>${ui.isHost || ui.me === cur ? '<button class="btn big" data-act="next">Weiter</button>' : '<p class="muted">Warte …</p>'}</div>`;
    }
    if (ui.me !== cur) return `<div class="card-stage">${head}${dots}<p class="muted">${nm(cur)} klatscht gleich nach …</p>${ui.isHost ? '<button class="btn" data-act="skip">Überspringen</button>' : ''}</div>`;
    return `<div class="card-stage">${head}${dots}<p class="muted">1. Anhören · 2. Mikrofon an und nachklatschen</p>
      <button class="btn" data-do="clapDemo" data-arg="${arg}">🔊 Rhythmus vorspielen</button>
      <button class="btn big" data-do="clapRec" data-arg="${arg}">🎤 Jetzt klatschen!</button>
      <button class="btn alt" data-do="clapTap" data-arg="${arg}">👆 Stattdessen tippen</button>
      <div id="clap-out" class="clapout muted">Bereit.</div></div>`;
  },
};
