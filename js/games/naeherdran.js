// Näher dran: Schätzfragen. Wer am weitesten daneben liegt, trinkt.
import { esc, shuffle } from '../util.js';
import { keypad, nextBtn, rows } from './kit.js';

const QS = [
  ['Wie hoch ist die Zugspitze (in Metern)?', 2962, 'm'],
  ['Wie lang ist der Rhein insgesamt (in km)?', 1233, 'km'],
  ['In welchem Jahr fiel die Berliner Mauer?', 1989, ''],
  ['Wie viele Tasten hat ein Standard-Klavier?', 88, ''],
  ['Wie viele Knochen hat ein erwachsener Mensch?', 206, ''],
  ['Wie hoch sind die Türme des Kölner Doms (in Metern, gerundet)?', 157, 'm'],
  ['In welchem Jahr war die erste bemannte Mondlandung?', 1969, ''],
  ['Wie hoch ist der Mount Everest (in Metern, gerundet)?', 8849, 'm'],
  ['Wie viele Länder hat die EU?', 27, ''],
  ['In welchem Jahr gewann Deutschland das „Wunder von Bern“?', 1954, ''],
  ['Wie viele Zähne hat ein erwachsener Mensch (mit Weisheitszähnen)?', 32, ''],
  ['In welchem Jahr wurde das bayerische Reinheitsgebot erlassen?', 1516, ''],
  ['Wie viele Sterne hat die US-Flagge?', 50, ''],
  ['In welchem Jahr wurde der Euro als Bargeld eingeführt?', 2002, ''],
  ['In welchem Jahr gab es das erste Oktoberfest?', 1810, ''],
  ['In welchem Jahr ist die Titanic gesunken?', 1912, ''],
  ['Wie viele Weltmeistertitel hat die deutsche Männer-Nationalmannschaft?', 4, ''],
  ['Wie hoch ist das Burj Khalifa (in Metern)?', 828, 'm'],
  ['Wie viele Minuten dauert ein Fußballspiel regulär (ohne Nachspielzeit)?', 90, ''],
  ['In welchem Jahr fand die Wiedervereinigung statt?', 1990, ''],
];

function load(gs) {
  gs.round++;
  const [q, ans, unit] = gs.deck[(gs.round - 1) % gs.deck.length];
  Object.assign(gs, { q, ans, unit, guesses: {}, res: null, phase: 'guess' });
}
function resolve(gs, ctx) {
  const g = gs.guesses;
  const ok = gs.ids.filter((id) => id in g).sort((a, b) => Math.abs(g[a] - gs.ans) - Math.abs(g[b] - gs.ans));
  const miss = gs.ids.filter((id) => !(id in g));
  const loser = ok.length >= 2 ? ok[ok.length - 1] : null;
  const drinks = {};
  if (loser) drinks[loser] = 2;
  for (const id of miss) drinks[id] = 2;
  for (const [id, n] of Object.entries(drinks)) ctx.drink(id, n);
  gs.res = { ok, miss, winner: ok[0] || null, drinks, guesses: { ...g } };
  gs.phase = 'result';
}

export default {
  id: 'naeherdran',
  name: 'Näher dran',
  emoji: '🎯',
  color: '#0ea5e9',
  tagline: 'Alle schätzen eine Zahl – wer am weitesten daneben liegt, trinkt.',
  phones: 'optional',
  hotseat: true,
  min: 2,
  max: 16,
  rules: [
    'Eine Schätzfrage erscheint, die Antwort ist eine Zahl.',
    'Jeder tippt seine Schätzung heimlich auf dem Handy ein.',
    'Wer am weitesten danebenliegt, trinkt 2. Wer nichts abgibt, auch.',
    'Wer am nächsten dran ist, darf 2 Schlücke verteilen.',
  ],
  settings: [{ key: 'rounds', label: 'Fragen', def: 6, options: [{ v: 4, l: '4' }, { v: 6, l: '6' }, { v: 10, l: '10' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], deck: shuffle(QS), rounds: Number(ctx.opts.rounds) || 6, round: 0 };
    load(gs);
    return gs;
  },
  act(gs, a, ctx) {
    if (a.type === 'guess' && gs.phase === 'guess') {
      const n = Math.round(Number(a.n));
      if (!gs.ids.includes(a.from) || a.from in gs.guesses || !Number.isFinite(n) || n < 0 || n > 1e9) return;
      gs.guesses[a.from] = n;
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.guesses)) resolve(gs, ctx);
    } else if (a.type === 'reveal' && ctx.isHost(a.from) && gs.phase === 'guess' && Object.keys(gs.guesses).length) resolve(gs, ctx);
    else if (a.type === 'next' && ctx.isHost(a.from) && gs.phase === 'result') {
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else load(gs);
    }
  },
  pending: (gs) => (gs.phase === 'guess' ? gs.ids.filter((id) => !(id in gs.guesses)) : []),
  pub(gs) {
    if (gs.phase !== 'guess') return { ...gs, deck: [] };
    return { ...gs, deck: [], ans: null, guesses: Object.fromEntries(Object.keys(gs.guesses).map((k) => [k, 1])) };
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>🏁 Das war’s!</h2><p class="muted">Alle Fragen sind durch.</p></div>`;
    if (ui.local.q !== gs.round) { ui.local.q = gs.round; ui.local.num = ''; }
    const head = `<div class="bigcard" style="--c:#0ea5e9"><small>Frage ${gs.round}/${gs.rounds}</small><p>${esc(gs.q)}</p></div>`;
    if (gs.phase === 'result') {
      const r = gs.res;
      const fmt = (n) => `${n}${gs.unit ? ' ' + gs.unit : ''}`;
      const list = [...r.ok.map((id, i) => `<li class="${i === 0 ? 'good' : r.drinks[id] ? 'bad' : ''}"><span>${i === 0 ? '🎯 ' : ''}${esc(ui.name(id))}</span><span>${fmt(r.guesses[id])}${r.drinks[id] ? ` <b class="drink">+${ui.n(r.drinks[id])}</b>` : ''}</span></li>`),
        ...r.miss.map((id) => `<li class="bad"><span>💤 ${esc(ui.name(id))}</span><span>nichts <b class="drink">+${ui.n(2)}</b></span></li>`)];
      return `<div class="card-stage">${head}<h3>Richtig: ${fmt(gs.ans)}</h3>${rows(list)}<p class="muted">${r.winner ? `${esc(ui.name(r.winner))} verteilt ${ui.u(2)}.` : ''}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Fertig' : 'Nächste Frage')}</div>`;
    }
    const n = Object.keys(gs.guesses).length;
    const inGame = gs.ids.includes(ui.me);
    const body = !inGame ? '<p class="muted">Du schaust nur zu.</p>' : ui.me in gs.guesses ? '<p class="muted">✔ Geschätzt – warte auf die anderen …</p>' : keypad(ui, 'guess', 'Tipp abgeben');
    return `<div class="card-stage">${head}${body}<p class="muted">${n}/${gs.ids.length} haben getippt</p>${ui.isHost && n ? '<button class="btn" data-act="reveal">Jetzt auflösen</button>' : ''}</div>`;
  },
};
