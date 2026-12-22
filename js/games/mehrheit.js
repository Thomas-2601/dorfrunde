// Mehrheit gewinnt: Entweder-oder, die Minderheit trinkt.
import { esc, shuffle } from '../util.js';
import { nextBtn, rows } from './kit.js';

const QS = [
  ['Bier', 'Wein'], ['Dorffest', 'Großstadt-Club'], ['Schnitzel', 'Currywurst'], ['Traktor fahren', 'Pferd reiten'],
  ['Morgenmuffel', 'Frühaufsteher'], ['Hund', 'Katze'], ['Nie wieder Bier', 'Nie wieder Wein/Schnaps'], ['Sommer', 'Winter'],
  ['Immer pünktlich', 'Immer 10 Minuten zu spät'], ['Kater ohne Spaß', 'Spaß ohne Erinnerung'], ['Schützenfest', 'Oktoberfest'],
  ['Karaoke singen', 'Tanzwettbewerb'], ['Nie wieder Handy', 'Nie wieder Auto'], ['Pizza', 'Döner'], ['Land', 'Stadt'],
  ['Immer ehrlich', 'Gute Lügen'], ['Berühmt sein', 'Reich sein'], ['Heimweg laufen', 'Auf der Bank schlafen'],
  ['Ex auf der Party', 'Chef auf der Party'], ['Grillen', 'Essen gehen'], ['Strand', 'Berge'], ['Fußball', 'Handball'],
  ['Spontan feiern', 'Wochen vorher planen'], ['Schnaps', 'Longdrink'], ['Nur noch süß', 'Nur noch salzig'],
  ['Alles wissen', 'Alles können'], ['Immer Gästezimmer', 'Immer Zelt'], ['Laut mitsingen', 'Heimlich mitsummen'],
];

function load(gs) {
  gs.round++;
  gs.q = gs.deck[(gs.round - 1) % gs.deck.length];
  gs.votes = {};
  gs.res = null;
  gs.phase = 'vote';
}
function resolve(gs, ctx) {
  const c = [0, 0];
  for (const v of Object.values(gs.votes)) c[v]++;
  const min = c[0] < c[1] ? 0 : c[1] < c[0] ? 1 : null;
  const drinkers = min === null ? [] : Object.entries(gs.votes).filter(([, v]) => v === min).map(([id]) => id);
  drinkers.forEach((id) => ctx.drink(id, 1));
  gs.res = { c, min, votes: { ...gs.votes }, drinkers };
  gs.phase = 'result';
}

export default {
  id: 'mehrheit',
  name: 'Mehrheit gewinnt',
  emoji: '⚖️',
  color: '#8b5cf6',
  tagline: 'A oder B? Die Minderheit trinkt.',
  phones: 'optional',
  hotseat: true,
  min: 3,
  max: 16,
  rules: [
    'Eine Entweder-oder-Frage erscheint.',
    'Alle wählen heimlich A oder B.',
    'Wer in der Minderheit ist, trinkt 1. Bei Gleichstand trinkt niemand.',
    'Diskutiert nach der Auflösung, wer sich warum so entschieden hat!',
  ],
  settings: [{ key: 'rounds', label: 'Runden', def: 8, options: [{ v: 5, l: '5' }, { v: 8, l: '8' }, { v: 12, l: '12' }, { v: 20, l: '20' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], deck: shuffle(QS), rounds: Number(ctx.opts.rounds) || 8, round: 0 };
    load(gs);
    return gs;
  },
  act(gs, a, ctx) {
    if (a.type === 'pick' && gs.phase === 'vote') {
      if (!gs.ids.includes(a.from) || a.from in gs.votes || (a.c !== 0 && a.c !== 1)) return;
      gs.votes[a.from] = a.c;
      if (gs.ids.filter((id) => ctx.online(id)).every((id) => id in gs.votes)) resolve(gs, ctx);
    } else if (a.type === 'reveal' && ctx.isHost(a.from) && gs.phase === 'vote' && Object.keys(gs.votes).length) resolve(gs, ctx);
    else if (a.type === 'next' && ctx.isHost(a.from) && gs.phase === 'result') {
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else load(gs);
    }
  },
  pending: (gs) => (gs.phase === 'vote' ? gs.ids.filter((id) => !(id in gs.votes)) : []),
  pub(gs) {
    const base = { ...gs, deck: [] };
    return gs.phase === 'vote' ? { ...base, votes: Object.fromEntries(Object.keys(gs.votes).map((k) => [k, 1])) } : base;
  },
  view(gs, ui) {
    if (gs.phase === 'end') return `<div class="center-col"><h2>🏁 Ende</h2><p class="muted">Danke fürs Mitmachen!</p></div>`;
    const [a, b] = gs.q;
    const n = Object.keys(gs.votes).length;
    if (gs.phase === 'result') {
      const r = gs.res;
      const names = (c) => Object.entries(r.votes).filter(([, v]) => v === c).map(([id]) => esc(ui.name(id))).join(', ') || '–';
      return `<div class="card-stage"><div class="row2"><div class="bigcard" style="--c:#8b5cf6"><small>A · ${r.c[0]}</small><p>${esc(a)}</p><span>${names(0)}</span></div><div class="bigcard" style="--c:#ec4899"><small>B · ${r.c[1]}</small><p>${esc(b)}</p><span>${names(1)}</span></div></div>
        <p class="resmsg">${r.min === null ? 'Gleichstand – niemand trinkt.' : `<b class="bad-t">Minderheit trinkt ${ui.u(1)}:</b> ${r.drinkers.map((i) => esc(ui.name(i))).join(', ')}`}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Fertig' : 'Nächste Frage')}</div>`;
    }
    const inGame = gs.ids.includes(ui.me);
    const body = !inGame ? '<p class="muted">Du schaust nur zu.</p>' : ui.me in gs.votes ? '<p class="muted">✔ Gewählt – warte auf die anderen …</p>'
      : `<div class="row2"><button class="btn big" style="background:#8b5cf6;color:#fff" data-act="pick" data-p='{"c":0}'>A<br><small>${esc(a)}</small></button><button class="btn big" style="background:#ec4899;color:#fff" data-act="pick" data-p='{"c":1}'>B<br><small>${esc(b)}</small></button></div>`;
    return `<div class="card-stage"><div class="turn-tag">Frage ${gs.round}/${gs.rounds}</div><h2>Was ist dir lieber?</h2>${body}<p class="muted">${n}/${gs.ids.length} haben gewählt</p>${ui.isHost && n ? '<button class="btn" data-act="reveal">Jetzt auflösen</button>' : ''}</div>`;
  },
};
