// Ampel-Reaktion: Rot/Gelb = Finger weg, Grün = so schnell wie möglich tippen.
// Modus "parallel": jeder auf seinem Handy gleichzeitig. Modus "nacheinander": ein Handy, jeder ist einzeln dran.
import { esc } from '../util.js';

const MIN_REACT = 90; // schneller kann kein Mensch -> gilt als Fehlstart
const curId = (gs) => gs.ids[gs.cur];

function plan() {
  const r = (a, b) => a + Math.floor(Math.random() * (b - a));
  const steps = [{ light: 'red', ms: r(2000, 6500) }];
  if (Math.random() < 0.35) steps.push({ light: 'yellow', ms: r(600, 1500) }, { light: 'red', ms: r(1200, 3500) });
  steps.push({ light: 'yellow', ms: r(800, 2200) });
  return steps;
}
function startRound(gs, ctx) {
  gs.round++;
  gs.taps = {};
  gs.res = null;
  gs.cur = 0;
  gs.last = null;
  gs.light = 'red';
  if (gs.mode === 'seq') gs.phase = 'intro';
  else {
    gs.phase = 'ready';
    gs.steps = plan();
    gs.si = 0;
    ctx.after(2200, 'begin');
  }
}
function beginSeq(gs, ctx) {
  gs.phase = 'ready';
  gs.light = 'red';
  gs.steps = plan();
  gs.si = 0;
  gs.tt++;
  ctx.after(1500, 'begin', { t: gs.tt });
}
function finishTurn(gs, ctx) {
  const id = curId(gs);
  gs.last = { id, v: gs.taps[id] ?? 'miss' };
  gs.cur++;
  gs.light = 'red';
  if (gs.cur >= gs.ids.length) resolve(gs, ctx);
  else gs.phase = 'intro';
}
function resolve(gs, ctx) {
  gs.phase = 'result';
  const t = gs.taps;
  const ok = gs.ids.filter((id) => typeof t[id] === 'number').sort((a, b) => t[a] - t[b]);
  const early = gs.ids.filter((id) => t[id] === 'early');
  const miss = gs.ids.filter((id) => !(id in t));
  const drinks = {};
  for (const id of [...early, ...miss]) drinks[id] = 2;
  const loser = ok.length >= 2 ? ok[ok.length - 1] : null;
  if (loser) drinks[loser] = (drinks[loser] || 0) + 1;
  gs.res = { ok, early, miss, winner: ok[0] || null, loser, drinks, times: Object.fromEntries(ok.map((id) => [id, t[id]])) };
  for (const [id, n] of Object.entries(drinks)) {
    ctx.drink(id, n);
    gs.total[id] = (gs.total[id] || 0) + n;
  }
  if (ok[0]) gs.wins[ok[0]] = (gs.wins[ok[0]] || 0) + 1;
}

export default {
  id: 'ampel',
  name: 'Ampel-Reaktion',
  emoji: '🚦',
  color: '#ff4d57',
  tagline: 'Rot = Finger weg. Grün = tippen! Der Langsamste trinkt.',
  phones: 'required',
  seq: true,
  min: 2,
  max: 16,
  rules: [
    'Der Bildschirm ist eine Ampel. Bei Rot und Gelb darfst du NICHT tippen.',
    'Zu früh getippt = trinken (2). Sobald es Grün wird: so schnell wie möglich tippen!',
    'Der Langsamste trinkt 1, wer gar nicht tippt trinkt 2. Der Schnellste verteilt 2.',
    'Vorsicht: Manchmal springt die Ampel von Gelb zurück auf Rot!',
    'Parallel: Jeder spielt gleichzeitig auf dem eigenen Handy. Nacheinander: ein Handy wird herumgereicht und jeder ist einzeln dran.',
  ],
  settings: [
    { key: 'mode', label: 'Modus', def: 'auto', options: [{ v: 'auto', l: 'Automatisch' }, { v: 'par', l: 'Alle parallel' }, { v: 'seq', l: 'Nacheinander' }] },
    { key: 'rounds', label: 'Runden', def: 6, options: [{ v: 3, l: '3' }, { v: 6, l: '6' }, { v: 10, l: '10' }, { v: 15, l: '15' }] },
  ],

  init(ctx) {
    const seq = ctx.opts.mode === 'seq' || (ctx.opts.mode === 'auto' && ctx.players.some((p) => !p.phone));
    const gs = { ids: [...ctx.ids], mode: seq ? 'seq' : 'par', rounds: Number(ctx.opts.rounds) || 6, round: 0, total: {}, wins: {}, taps: {}, tt: 0, cur: 0 };
    startRound(gs, ctx);
    return gs;
  },

  act(gs, a, ctx) {
    const seq = gs.mode === 'seq';
    if (a.type === 'timer') {
      if (seq && a.t !== gs.tt) return;
      if (a.name === 'begin' && gs.phase === 'ready') {
        gs.phase = 'wait';
        gs.light = gs.steps[0].light;
        ctx.after(gs.steps[0].ms, 'step', { t: gs.tt });
      } else if (a.name === 'step' && gs.phase === 'wait') {
        gs.si++;
        if (gs.si >= gs.steps.length) {
          gs.phase = 'go';
          gs.light = 'green';
          ctx.after(4500, 'timeout', { t: gs.tt });
        } else {
          gs.light = gs.steps[gs.si].light;
          ctx.after(gs.steps[gs.si].ms, 'step', { t: gs.tt });
        }
      } else if (a.name === 'timeout' && gs.phase === 'go') {
        if (seq) finishTurn(gs, ctx);
        else resolve(gs, ctx);
      }
      return;
    }
    if (a.type === 'start' && seq && gs.phase === 'intro') return beginSeq(gs, ctx);
    if (a.type === 'tap') {
      const who = seq ? curId(gs) : a.from;
      if (!gs.ids.includes(who) || who in gs.taps) return;
      if (gs.phase === 'wait') gs.taps[who] = 'early';
      else if (gs.phase === 'go') {
        const ms = Math.round(Number(a.ms));
        gs.taps[who] = ms >= MIN_REACT ? Math.min(ms, 9999) : 'early';
      } else return;
      if (seq) finishTurn(gs, ctx);
      else if (gs.phase === 'go' && gs.ids.every((id) => id in gs.taps)) resolve(gs, ctx);
      return;
    }
    if (a.type === 'next' && ctx.isHost(a.from)) {
      if (gs.phase === 'result') {
        if (gs.round >= gs.rounds) gs.phase = 'end';
        else startRound(gs, ctx);
      } else if (gs.phase === 'end') {
        gs.round = 0;
        gs.total = {};
        gs.wins = {};
        startRound(gs, ctx);
      }
    }
  },

  // Zeitplan verstecken (sonst könnte man Grün vorhersehen) und Tipps erst im Ergebnis zeigen
  pub(gs) {
    const { steps, si, ...rest } = gs;
    if (gs.phase === 'result' || gs.phase === 'end') return rest;
    rest.taps = Object.fromEntries(Object.entries(gs.taps).map(([k, v]) => [k, v === 'early' ? 'early' : 'x']));
    return rest;
  },

  view(gs, ui) {
    const seq = gs.mode === 'seq';
    const inGame = gs.ids.includes(ui.me);
    const nm = (id) => esc(ui.name(id));
    const N = (n) => ui.n(n);
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.wins[b] || 0) - (gs.wins[a] || 0) || (gs.total[a] || 0) - (gs.total[b] || 0));
      return `<div class="center-col"><h2>🏁 Endstand</h2><ol class="rank">${rank
        .map((id, i) => `<li><span>${i === 0 ? '🏆' : i + 1 + '.'} ${nm(id)}</span><span class="muted">${gs.wins[id] || 0} Siege · ${ui.u(gs.total[id] || 0)}</span></li>`)
        .join('')}</ol>${ui.isHost ? `<button class="btn big" data-act="next">Nochmal spielen</button>` : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    }
    if (gs.phase === 'result') {
      const r = gs.res;
      const row = (cls, icon, id, txt, d) => `<li class="${cls}"><span>${icon} ${nm(id)}</span><span>${txt}${d ? ` <b class="drink">+${N(d)}</b>` : ''}</span></li>`;
      const rows = [
        ...r.ok.map((id, i) => row(id === r.loser ? 'bad' : i === 0 ? 'good' : '', i === 0 ? '🥇' : id === r.loser ? '🐌' : '⏱️', id, `${r.times[id]} ms`, r.drinks[id])),
        ...r.early.map((id) => row('bad', '🚫', id, 'zu früh!', r.drinks[id])),
        ...r.miss.map((id) => row('bad', '💤', id, 'nicht getippt', r.drinks[id])),
      ].join('');
      return `<div class="center-col"><h2>Runde ${gs.round}/${gs.rounds}</h2><ul class="rank">${rows}</ul>
        <p class="muted">${r.winner ? `${nm(r.winner)} verteilt ${ui.u(2)}.` : 'Keiner war schnell genug.'} Die <b class="drink">+Zahlen</b> sind Strafen.</p>
        ${ui.isHost ? `<button class="btn big" data-act="next">${gs.round >= gs.rounds ? 'Endstand' : 'Nächste Runde'}</button>` : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    }
    if (gs.phase === 'intro') {
      const l = gs.last;
      const lt = l ? `<p class="muted">Zuletzt: ${nm(l.id)} – ${l.v === 'early' ? 'zu früh 😬' : l.v === 'miss' ? 'nicht getippt' : l.v + ' ms'}</p>` : '';
      return `<div class="center-col"><div class="round-tag">Runde ${gs.round}/${gs.rounds}</div><h2>📱 Handy an<br>${nm(gs.ids[gs.cur])}</h2>${lt}
        ${ui.isHost ? '<button class="btn big" data-act="start">Los – Finger bereit!</button>' : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    }
    // Ampel
    const L = gs.light;
    const lamp = (c) => `<i class="lamp ${c}${L === c ? ' on' : ''}"></i>`;
    const who = seq ? gs.ids[gs.cur] : ui.me;
    const mine = gs.taps[who];
    const tapped = mine !== undefined;
    const may = seq ? ui.isHost : inGame;
    let msg;
    if (!may) msg = seq ? `${nm(who)} ist dran …` : 'Du schaust nur zu (kein Handy-Spieler).';
    else if (gs.phase === 'ready') msg = 'Mach dich bereit …';
    else if (mine === 'early') msg = 'Zu früh! 😬';
    else if (tapped) msg = seq ? '✔' : 'Getippt – warte auf die anderen …';
    else if (L === 'green') msg = 'JETZT TIPPEN!';
    else if (L === 'yellow') msg = 'Achtung …';
    else msg = 'Nicht tippen!';
    if (gs.phase === 'go') {
      const key = `${gs.round}-${gs.cur}`;
      if (ui.local.goRound !== key) {
        ui.local.goRound = key;
        ui.local.t0 = performance.now(); // Bezugszeit für die Reaktionsmessung
        ui.vibrate(60);
      }
    } else ui.local.t0 = 0;
    const done = Object.keys(gs.taps).length;
    const zone = may && !tapped && gs.phase !== 'ready';
    return `<div class="ampel-wrap">
      <div class="round-tag">Runde ${gs.round}/${gs.rounds}${seq ? ` · ${esc(ui.name(gs.ids[gs.cur]))}` : gs.phase === 'go' || gs.phase === 'wait' ? ` · ${done}/${gs.ids.length} getippt` : ''}</div>
      <button class="tapzone ${L}" ${zone ? 'data-act="tap" data-fast' : 'disabled'}>
        <div class="ampel">${lamp('red')}${lamp('yellow')}${lamp('green')}</div>
        <div class="ampel-msg">${msg}</div>
      </button></div>`;
  },
};
