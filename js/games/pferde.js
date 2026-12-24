// Pferderennen: Jeder wettet auf ein Pferd. Gewinner-Wetter verteilen, die auf das letzte Pferd gesetzt haben, trinken.
import { esc } from '../util.js';
import { nextBtn } from './kit.js';

const HORSES = [['🐴', 'Blitz'], ['🦄', 'Einhorn'], ['🐗', 'Wildsau'], ['🐄', 'Kuh Elfriede'], ['🦆', 'Quak']];
const FINISH = 10;

export default {
  id: 'pferde',
  name: 'Pferderennen',
  emoji: '🏇',
  color: '#b45309',
  tagline: 'Wette auf dein Pferd – Gewinner verteilen, Verlierer trinken.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Jeder wählt sein Pferd (mehrere dürfen dasselbe wählen).',
    'Das Rennen läuft automatisch. Wer aufs Siegerpferd gesetzt hat, verteilt 2 Schlücke.',
    'Wer aufs letzte Pferd gesetzt hat, trinkt 2. Pech!',
  ],
  settings: [{ key: 'rounds', label: 'Rennen', def: 2, options: [{ v: 1, l: '1' }, { v: 2, l: '2' }, { v: 3, l: '3' }] }],
  init(ctx) { return { ids: [...ctx.ids], round: 1, rounds: Number(ctx.opts.rounds) || 2, bets: {}, pos: HORSES.map(() => 0), phase: 'bet', tt: 0 }; },
  act(gs, a, ctx) {
    if (a.type === 'timer') {
      if (a.name !== 'step' || gs.phase !== 'run') return;
      gs.pos = gs.pos.map((p) => p + (Math.random() < 0.5 ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0));
      const top = Math.max(...gs.pos);
      if (top >= FINISH) {
        const best = gs.pos.map((p, i) => [p, i]).filter(([p]) => p === top).map(([, i]) => i);
        const win = best[Math.floor(Math.random() * best.length)];
        const low = Math.min(...gs.pos);
        const lasts = gs.pos.map((p, i) => [p, i]).filter(([p]) => p === low).map(([, i]) => i);
        const winners = gs.ids.filter((id) => gs.bets[id] === win);
        const losers = gs.ids.filter((id) => lasts.includes(gs.bets[id]));
        losers.forEach((id) => ctx.drink(id, 2));
        gs.res = { win, winners, losers };
        gs.phase = 'result';
      } else ctx.after(750, 'step');
      return;
    }
    if (a.type === 'bet' && gs.phase === 'bet' && gs.ids.includes(a.pid) && (a.from === a.pid || ctx.isHost(a.from)) && a.h >= 0 && a.h < HORSES.length) gs.bets[a.pid] = a.h;
    else if (a.type === 'run' && gs.phase === 'bet' && ctx.isHost(a.from) && gs.ids.every((id) => id in gs.bets)) { gs.phase = 'run'; ctx.after(900, 'step'); }
    else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) {
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else { gs.round++; gs.bets = {}; gs.pos = HORSES.map(() => 0); gs.res = null; gs.phase = 'bet'; }
    }
  },
  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    const dot = (id) => `<i class="pdot" style="background:${ui.color ? ui.color(id) : '#888'}"></i>`;
    if (gs.phase === 'end') return `<div class="center-col"><h2>🏇 Das war’s!</h2><p class="muted">Prost auf die Pferde!</p></div>`;
    const track = `<div class="lanes">${HORSES.map(([e, n], i) => {
      const who = gs.ids.filter((id) => gs.bets[id] === i);
      return `<div class="lane"><span class="lname">${e} ${esc(n)}</span><div class="track"><span class="ride" style="left:${Math.min(100, (gs.pos[i] / FINISH) * 100) * 0.88}%">${e}</span><span class="flag">🏁</span></div><small class="bettors">${who.map((id) => dot(id) + nm(id)).join(' ')}</small></div>`;
    }).join('')}</div>`;
    const tag = `<div class="turn-tag">Rennen ${gs.round}/${gs.rounds}</div>`;
    if (gs.phase === 'bet') {
      const mine = ui.isHost ? gs.ids : gs.ids.filter((id) => id === ui.me);
      const sel = mine.map((id) => `<div class="betrow"><span>${dot(id)}${nm(id)}</span><div class="horses">${HORSES.map(([e], i) => `<button class="hbtn ${gs.bets[id] === i ? 'on' : ''}" data-act="bet" data-p='${JSON.stringify({ pid: id, h: i })}'>${e}</button>`).join('')}</div></div>`).join('');
      const all = gs.ids.every((id) => id in gs.bets);
      return `<div class="card-stage">${tag}${track}${sel}${ui.isHost ? `<button class="btn big" ${all ? 'data-act="run"' : 'disabled'}>${all ? '🏇 Rennen starten!' : 'Alle müssen wetten'}</button>` : '<p class="muted">Warte auf den Host …</p>'}</div>`;
    }
    if (gs.phase === 'run') return `<div class="card-stage">${tag}${track}<p class="muted">Und sie rennen …</p></div>`;
    const r = gs.res;
    return `<div class="card-stage">${tag}${track}<h2>🏆 ${HORSES[r.win][0]} ${esc(HORSES[r.win][1])} gewinnt!</h2><p class="resmsg">${r.winners.length ? `${r.winners.map(nm).join(', ')} verteilen je ${ui.u(2)}.` : 'Niemand hatte das Siegerpferd.'}${r.losers.length ? `<br>${r.losers.map(nm).join(', ')} trinken ${ui.u(2)} (letztes Pferd).` : ''}</p>${nextBtn(ui, gs.round >= gs.rounds ? 'Fertig' : 'Nächstes Rennen')}</div>`;
  },
};
