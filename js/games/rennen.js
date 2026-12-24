// Traktor-Rennen: Alle hämmern gleichzeitig auf ihren Knopf. Auf einem Handy geht das mit mehreren Fingern!
import { esc } from '../util.js';
import { nextBtn } from './kit.js';

const GOAL = 40;
const RIDES = ['🚜', '🏍️', '🐎', '🛵', '🚲', '🐢', '🛴', '🦆'];

export default {
  id: 'rennen',
  name: 'Traktor-Rennen',
  emoji: '🚜',
  color: '#16a34a',
  tagline: 'Alle gleichzeitig tippen – wer zuerst im Ziel ist, gewinnt!',
  phones: 'optional',
  min: 2,
  max: 8,
  rules: [
    'Nach dem Countdown tippt jeder so schnell wie möglich auf seinen Knopf (40 Tipper bis ins Ziel).',
    'Mit einem Handy: Jeder Spieler hat seinen eigenen Knopf in seiner Farbe – alle gleichzeitig mit je einem Finger.',
    'Der Sieger verteilt 3, der Letzte trinkt 2.',
  ],
  settings: [{ key: 'rounds', label: 'Rennen', def: 2, options: [{ v: 1, l: '1' }, { v: 2, l: '2' }, { v: 3, l: '3' }] }],
  init(ctx) {
    const ids = [...ctx.ids];
    return { ids, ride: Object.fromEntries(ids.map((id, i) => [id, RIDES[i % RIDES.length]])), pos: {}, round: 0, rounds: Number(ctx.opts.rounds) || 2, phase: 'intro', wins: {} };
  },
  act(gs, a, ctx) {
    if (a.type === 'timer') { if (a.name === 'go' && gs.phase === 'count') { gs.phase = 'race'; } return; }
    if (a.type === 'start' && (gs.phase === 'intro' || gs.phase === 'result') && ctx.isHost(a.from)) {
      if (gs.phase === 'result' && gs.round >= gs.rounds) { gs.phase = 'end'; return; }
      gs.round++; gs.pos = Object.fromEntries(gs.ids.map((id) => [id, 0])); gs.order = []; gs.phase = 'count'; ctx.after(3200, 'go');
    } else if (a.type === 'tap' && gs.phase === 'race' && gs.ids.includes(a.pid) && (a.from === a.pid || ctx.isHost(a.from)) && gs.pos[a.pid] < GOAL) {
      gs.pos[a.pid]++;
      if (gs.pos[a.pid] >= GOAL) {
        gs.order.push(a.pid);
        if (gs.order.length >= gs.ids.length - 1) {
          const last = gs.ids.find((id) => !gs.order.includes(id));
          if (last) gs.order.push(last);
          gs.wins[gs.order[0]] = (gs.wins[gs.order[0]] || 0) + 1;
          ctx.drink(gs.order[gs.order.length - 1], 2);
          gs.phase = 'result';
        }
      }
    }
  },
  view(gs, ui) {
    const col = (id) => (ui.color ? ui.color(id) : '#888');
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.wins[b] || 0) - (gs.wins[a] || 0));
      return `<div class="center-col"><h2>🏁 Gesamtsieger</h2><ul class="rank">${rank.map((id, i) => `<li><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${gs.wins[id] || 0} Siege</span></li>`).join('')}</ul></div>`;
    }
    if (gs.phase === 'intro') return `<div class="card-stage"><div class="turn-tag">Rennen ${gs.round + 1}/${gs.rounds}</div><div class="lanes">${gs.ids.map((id) => `<div class="lane"><span class="lname" style="color:${col(id)}">${esc(ui.name(id))}</span><div class="track"><span class="ride" style="left:0">${gs.ride[id]}</span></div></div>`).join('')}</div>${ui.isHost ? '<button class="btn big" data-act="start">🏁 Start!</button>' : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    const lanes = `<div class="lanes">${gs.ids.map((id) => `<div class="lane"><span class="lname" style="color:${col(id)}">${esc(ui.name(id))}</span><div class="track"><span class="ride" style="left:${Math.min(100, (gs.pos[id] / GOAL) * 100) * 0.88}%">${gs.ride[id]}</span><span class="flag">🏁</span></div></div>`).join('')}</div>`;
    if (gs.phase === 'count') return `<div class="card-stage"><div class="turn-tag">Rennen ${gs.round}/${gs.rounds}</div>${lanes}<div class="countdown"><span>3</span><span>2</span><span>1</span><span>LOS!</span></div></div>`;
    if (gs.phase === 'race') {
      // Host-Handy steuert alle Spieler ohne eigenes Handy (und sich selbst); Handy-Spieler tippen auf ihrem eigenen Gerät
      const one = ui.isHost ? gs.ids.filter((id) => id === ui.me || !ui.phoneOf?.(id)) : gs.ids.filter((id) => id === ui.me);
      return `<div class="card-stage">${lanes}<div class="tapbtns n${one.length}">${one.map((id) => `<button class="tapbtn" style="--p:${col(id)}" ${gs.pos[id] >= GOAL ? 'disabled' : `data-act="tap" data-p='${JSON.stringify({ pid: id })}' data-fast`}>${gs.pos[id] >= GOAL ? '🏁' : esc(ui.name(id)) + '<br>TIPP!'}</button>`).join('')}</div></div>`;
    }
    const w = gs.order[0], l = gs.order[gs.order.length - 1];
    return `<div class="card-stage">${lanes}<ul class="rank">${gs.order.map((id, i) => `<li class="${i === 0 ? 'good' : id === l ? 'bad' : ''}"><span>${i + 1}. ${esc(ui.name(id))}</span></li>`).join('')}</ul><p class="resmsg">${nm(w)} verteilt ${ui.u(3)} · ${nm(l)} trinkt ${ui.u(2)}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Endstand' : 'Nächstes Rennen', 'start')}</div>`;
  },
};
