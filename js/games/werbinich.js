// Wer bin ich?: Jeder bekommt eine Figur, die alle ANDEREN auf ihrem Handy sehen – nur du nicht. Ja/Nein-Fragen stellen!
import { esc, shuffle } from '../util.js';

const FIGS = ['Angela Merkel', 'Homer Simpson', 'Der Weihnachtsmann', 'Harry Potter', 'Shrek', 'Mickey Maus', 'Albert Einstein', 'Batman', 'Pippi Langstrumpf', 'Elvis Presley', 'Darth Vader', 'Spongebob', 'Super Mario', 'Dracula', 'Cristiano Ronaldo', 'Helene Fischer', 'Biene Maja', 'Der Osterhase', 'Michael Jackson', 'Cinderella', 'Obelix', 'Pumuckl', 'Käpt’n Blaubär', 'Bob der Baumeister', 'Pikachu', 'Rapunzel', 'Der Grinch', 'Rumpelstilzchen', 'Hulk', 'Lady Gaga', 'Schneewittchen', 'Der Bürgermeister', 'Ein Mähdrescher', 'Eine Dorfkuh', 'Ein Zapfhahn', 'Das Maskottchen der Feuerwehr', 'Eine Currywurst', 'Der Schützenkönig', 'Ein Gartenzwerg', 'Der Dorfpolizist'];
const TURNS = 4; // Fragerunden je Spieler

function nextTurn(gs) {
  const open = gs.ids.filter((id) => !gs.solved.includes(id));
  if (!open.length || gs.t >= gs.ids.length * TURNS) return;
  let i = gs.cur;
  do { i = (i + 1) % gs.ids.length; } while (gs.solved.includes(gs.ids[i]));
  gs.cur = i; gs.t++;
}

export default {
  id: 'werbinich',
  name: 'Wer bin ich?',
  emoji: '🙋',
  color: '#0ea5e9',
  tagline: 'Alle sehen deine Figur – nur du nicht. Rate per Ja/Nein-Fragen!',
  phones: 'required',
  min: 3,
  max: 10,
  rules: [
    'Jeder sieht auf seinem Handy die Figuren der anderen – seine eigene nicht („???“).',
    'Der Reihe nach stellst du eine Ja/Nein-Frage laut in die Runde. Bei „Ja“ darfst du weiterfragen, bei „Nein“ ist der Nächste dran (ein anderer Spieler tippt das an).',
    'Du darfst jederzeit raten: Stimmt es, tippt ein anderer „Erraten!“. Falsch geraten = 1 Schluck und der Nächste ist dran.',
    'Wer als Erster errät, verteilt 2. Wer am Ende noch nicht weiß, wer er ist, trinkt 2.',
  ],
  init(ctx) {
    const f = shuffle(FIGS);
    const ids = shuffle(ctx.ids);
    return { ids, figs: Object.fromEntries(ids.map((id, i) => [id, f[i]])), solved: [], cur: 0, t: 1, phase: 'play' };
  },
  act(gs, a, ctx) {
    if (gs.phase !== 'play') return;
    const cur = gs.ids[gs.cur];
    const other = a.from !== cur; // Bestätigungen kommen von den anderen
    if (a.type === 'yes' && other) { /* darf weiterfragen: nichts ändern */ gs.yes = (gs.yes || 0) + 1; }
    else if (a.type === 'no' && other) { gs.yes = 0; nextTurn(gs); }
    else if (a.type === 'right' && other) {
      gs.solved.push(cur); gs.yes = 0;
      if (gs.solved.length === 1) gs.first = cur;
      nextTurn(gs);
    } else if (a.type === 'wrong' && other) { ctx.drink(cur, 1); gs.yes = 0; nextTurn(gs); }
    else if (a.type === 'finish' && ctx.isHost(a.from)) gs.t = 9999;
    if (gs.solved.length >= gs.ids.length || gs.t > gs.ids.length * TURNS || gs.t >= 9999) {
      const unsolved = gs.ids.filter((id) => !gs.solved.includes(id));
      unsolved.forEach((id) => ctx.drink(id, 2));
      gs.res = { first: gs.first || null, unsolved };
      gs.phase = 'end';
    }
  },
  pub(gs, ctx, v) {
    if (gs.phase === 'end') return gs;
    return { ...gs, figs: Object.fromEntries(Object.entries(gs.figs).map(([id, f]) => [id, id === v ? '???' : f])) };
  },
  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    const dot = (id) => `<i class="pdot" style="background:${ui.color ? ui.color(id) : '#888'}"></i>`;
    const list = `<ul class="rank">${gs.ids.map((id) => `<li class="${gs.solved.includes(id) ? 'good' : ''}"><span>${dot(id)}${nm(id)}${gs.solved.includes(id) ? ' ✔' : ''}</span><span class="figname">${esc(gs.figs[id])}</span></li>`).join('')}</ul>`;
    if (gs.phase === 'end') {
      const r = gs.res;
      return `<div class="card-stage"><h2>🙋 Aufgelöst!</h2>${list}<p class="resmsg">${r.first ? `<b>${nm(r.first)}</b> war am schnellsten und verteilt ${ui.u(2)}. ` : ''}${r.unsolved.length ? `${r.unsolved.map(nm).join(', ')} trinken ${ui.u(2)}.` : 'Alle haben es geschafft!'}</p></div>`;
    }
    const cur = gs.ids[gs.cur];
    const mine = ui.me === cur;
    const ctl = mine
      ? `<p class="muted">Du bist dran: Stelle eine Ja/Nein-Frage oder rate!</p>`
      : `<div class="row2"><button class="btn" data-act="yes">👍 Ja</button><button class="btn alt" data-act="no">👎 Nein</button></div><div class="row2"><button class="btn big" data-act="right">🎯 Erraten!</button><button class="btn alt" data-act="wrong">❌ Falsch geraten</button></div>`;
    return `<div class="card-stage"><div class="turn-tag">${nm(cur)} fragt · Frage ${Math.min(gs.t, gs.ids.length * TURNS)}/${gs.ids.length * TURNS}</div>${list}${ctl}${ui.isHost ? '<button class="btn" data-act="finish">Spiel beenden</button>' : ''}</div>`;
  },
};
