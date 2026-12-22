// Wer hat es getan? Jeder schreibt anonym ein Geständnis, die anderen raten den Autor.
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

const PROMPTS = [
  'Schreibe etwas Peinliches, das dir auf einer Feier passiert ist.', 'Schreibe eine kleine Sünde, die du noch nie zugegeben hast.', 'Schreibe etwas, das du heimlich gut kannst oder magst.',
  'Schreibe etwas, das du im Dorf schon mal getan hast, was keiner wissen darf.', 'Schreibe etwas Verrücktes, das du als Kind getan hast.', 'Schreibe etwas, das du über jemanden hier denkst (nett!).',
];

function toGuess(gs) {
  gs.entries = shuffle(gs.ids).map((id) => ({ id, t: gs.texts[id] || '(nichts geschrieben)' }));
  gs.idx = 0;
  gs.guesses = {};
  gs.phase = 'guess';
}
const author = (gs) => gs.entries[gs.idx].id;
const voters = (gs) => gs.ids.filter((id) => id !== author(gs));

export default {
  id: 'gestaendnis',
  name: 'Wer hat es getan?',
  emoji: '🕶️',
  color: '#0d9488',
  tagline: 'Anonyme Geständnisse – wer hat es geschrieben?',
  phones: 'optional',
  hotseat: true,
  min: 3,
  max: 12,
  rules: [
    'Alle schreiben anonym einen Satz zum angezeigten Thema (wahr oder fast wahr).',
    'Danach wird ein Geständnis nach dem anderen vorgelesen. Alle anderen raten, wer es war.',
    'Falsch geraten = 1 trinken. Hat niemand den Autor erkannt, verteilt er 2. Haben alle richtig geraten, trinkt er 2.',
    'Mit einem Handy wird zum Schreiben und Raten weitergereicht.',
  ],
  init(ctx) { return { ids: [...ctx.ids], prompt: PROMPTS[Math.floor(Math.random() * PROMPTS.length)], texts: {}, phase: 'write', entries: [], idx: 0, guesses: {}, res: null }; },
  pending(gs) {
    if (gs.phase === 'write') return gs.ids.filter((id) => !(id in gs.texts));
    if (gs.phase === 'guess') return voters(gs).filter((id) => !(id in gs.guesses));
    return [];
  },
  act(gs, a, ctx) {
    if (a.type === 'text' && gs.phase === 'write') {
      const t = String(a.t || '').trim().slice(0, 90);
      if (t.length < 3 || !gs.ids.includes(a.from) || a.from in gs.texts) return;
      gs.texts[a.from] = t;
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.texts)) toGuess(gs);
    } else if (a.type === 'guess' && gs.phase === 'guess') {
      if (!voters(gs).includes(a.from) || a.from in gs.guesses || !gs.ids.includes(a.pid) || a.pid === a.from) return;
      gs.guesses[a.from] = a.pid;
      if (voters(gs).filter((id) => ctx.online(id)).every((id) => id in gs.guesses)) {
        const au = author(gs), right = voters(gs).filter((id) => gs.guesses[id] === au), wrong = voters(gs).filter((id) => id in gs.guesses && gs.guesses[id] !== au);
        wrong.forEach((id) => ctx.drink(id, 1));
        const all = right.length && !wrong.length, none = !right.length;
        if (all) ctx.drink(au, 2);
        gs.res = { au, right, wrong, mode: all ? 'all' : none ? 'none' : 'some' };
        gs.phase = 'result';
      }
    } else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) {
      if (gs.idx + 1 >= gs.entries.length) gs.phase = 'end';
      else { gs.idx++; gs.guesses = {}; gs.res = null; gs.phase = 'guess'; }
    }
  },
  pub(gs, ctx, v) {
    const open = (i) => i < gs.idx || (i === gs.idx && (gs.phase === 'result' || gs.phase === 'end')) || gs.phase === 'end';
    const entries = gs.entries.map((e, i) => (open(i) ? e : { t: e.t }));
    const mine = gs.phase === 'guess' && gs.entries[gs.idx]?.id === v;
    return { ...gs, entries, texts: Object.fromEntries(Object.keys(gs.texts).map((k) => [k, k === v ? gs.texts[k] : 1])), guesses: gs.phase === 'result' ? gs.guesses : Object.fromEntries(Object.keys(gs.guesses).map((k) => [k, 1])), mine };
  },
  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    const me = ui.me;
    if (gs.phase === 'end') return `<div class="center-col"><h2>🕶️ Fertig!</h2><p class="muted">Alle Geständnisse sind aufgedeckt.</p></div>`;
    if (gs.phase === 'write') {
      const inGame = gs.ids.includes(me);
      const n = Object.keys(gs.texts).length;
      const body = !inGame ? '<p class="muted">Du schaust nur zu.</p>' : me in gs.texts ? '<p class="muted">✔ Geschrieben – warte auf die anderen …</p>'
        : `<h3>${nm(me)}</h3><textarea id="f-txt" class="txt" data-local="txt" maxlength="90" rows="3" placeholder="Dein Geständnis …">${esc(ui.local.txt || '')}</textarea><button class="btn big" data-act="text" data-txt="txt">Abschicken</button>`;
      return `<div class="card-stage"><div class="bigcard" style="--c:#0d9488"><small>Thema</small><p>${esc(gs.prompt)}</p></div>${body}<p class="muted">${n}/${gs.ids.length} geschrieben</p></div>`;
    }
    const e = gs.entries[gs.idx];
    const head = `<div class="bigcard" style="--c:#0d9488"><small>Geständnis ${gs.idx + 1}/${gs.entries.length}</small><p>„${esc(e.t)}“</p></div>`;
    if (gs.phase === 'result') {
      const r = gs.res;
      const msg = { all: `Alle haben richtig geraten! ${nm(r.au)} trinkt ${ui.u(2)}.`, none: `Niemand hat es erkannt – ${nm(r.au)} verteilt ${ui.u(2)}!`, some: `${nm(r.au)} war es.` }[r.mode];
      return `<div class="card-stage">${head}<p class="resmsg">🕶️ <b>${nm(r.au)}</b> hat es geschrieben.<br>${msg}</p>${r.wrong.length ? `<p class="muted">Falsch (${ui.u(1)}): ${r.wrong.map(nm).join(', ')}</p>` : ''}${nextBtn(ui, gs.idx + 1 >= gs.entries.length ? 'Fertig' : 'Nächstes Geständnis')}</div>`;
    }
    if (gs.mine) return `<div class="card-stage">${head}<p class="muted">Das ist deins! Bleib cool 😇 – die anderen raten gerade.</p></div>`;
    if (!gs.ids.includes(me)) return `<div class="card-stage">${head}<p class="muted">Die anderen raten …</p></div>`;
    if (me in gs.guesses) return `<div class="card-stage">${head}<p class="muted">✔ Getippt – warte auf die anderen …</p></div>`;
    return `<div class="card-stage">${head}<h3>${nm(me)}: Wer war es?</h3><div class="chips">${gs.ids.filter((id) => id !== me).map((id) => `<button class="chip" data-act="guess" data-p='${JSON.stringify({ pid: id })}'>${nm(id)}</button>`).join('')}</div></div>`;
  },
};
