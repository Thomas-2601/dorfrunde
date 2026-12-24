// Paranoia: Eine geheime Frage – du zeigst heimlich auf jemanden, der trinkt. Manchmal kommt die Frage ans Licht …
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

const QS = [
  'Wer würde am ehesten bei einem Date einschlafen?', 'Wer hat die schlechteste Singstimme und singt trotzdem am lautesten?', 'Wer würde sofort alle Geheimnisse verraten, wenn man ihn kitzelt?',
  'Wer wäre der schlechteste Bankräuber?', 'Wer würde am ehesten heimlich bei Mama anrufen, wenn er Heimweh hat?', 'Wer hat das größte Chaos im Zimmer?', 'Wer würde einen Hund als Trauzeugen nehmen?',
  'Wer ist am ehesten morgen früh der Erste, der Kater-Selfies postet?', 'Wer hat gestern Nacht am längsten auf sein Handy gestarrt?', 'Wer würde bei einer Reality-Show am meisten weinen?',
  'Wer hat die peinlichste Handy-Hülle?', 'Wer würde am ehesten einen Liebesbrief an einen Promi schreiben?', 'Wer hat am meisten Kuhstall-Duft an den Schuhen?', 'Wer würde in einer Zombie-Apokalypse als Erster aufgeben?',
  'Wer hat am ehesten schon mal beim Dorffest auf dem Tisch getanzt?', 'Wer würde am meisten Geld für ein Bier auf dem Fest ausgeben?', 'Wer ist am wenigsten pünktlich, aber behauptet das Gegenteil?',
  'Wer würde bei einem Streit zuerst nachgeben?', 'Wer hat das lauteste Lachen?', 'Wer hat die meisten ungeöffneten Mails?', 'Wer würde heimlich nach Mitternacht noch Pizza bestellen?',
];

function nextQ(gs) { gs.q = gs.deck.pop(); gs.target = null; gs.shown = false; gs.phase = 'ask'; }

export default {
  id: 'paranoia',
  name: 'Paranoia',
  emoji: '🕵️‍♀️',
  color: '#334155',
  tagline: 'Geheime Frage, heimlicher Zeigefinger – wer wurde gewählt?',
  phones: 'optional',
  hotseat: true,
  min: 3,
  max: 12,
  rules: [
    'Wer dran ist, bekommt eine geheime Frage (nur er sieht sie!) und wählt heimlich eine Person aus der Runde.',
    'Die gewählte Person trinkt 1 – und weiß nicht, warum. Alle rätseln, was gefragt wurde.',
    'Per Münzwurf kommt die Frage manchmal ans Licht – dann lacht die ganze Runde.',
  ],
  settings: [{ key: 'rounds', label: 'Fragen', def: 6, options: [{ v: 4, l: '4' }, { v: 6, l: '6' }, { v: 10, l: '10' }] }],
  init(ctx) {
    const gs = { ids: shuffle(ctx.ids), deck: shuffle(QS), turn: 0, rounds: Number(ctx.opts.rounds) || 6, n: 1, hits: {} };
    nextQ(gs);
    return gs;
  },
  pending(gs) { return gs.phase === 'ask' ? [gs.ids[gs.turn % gs.ids.length]] : []; },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn % gs.ids.length];
    if (a.type === 'choose' && gs.phase === 'ask' && a.from === cur && a.pid !== cur && gs.ids.includes(a.pid)) {
      gs.target = a.pid; gs.shown = Math.random() < 0.5; gs.phase = 'result';
      ctx.drink(a.pid, 1); gs.hits[a.pid] = (gs.hits[a.pid] || 0) + 1;
    } else if (a.type === 'next' && gs.phase === 'result' && ctx.isHost(a.from)) {
      gs.turn++; gs.n++;
      if (gs.n > gs.rounds) gs.phase = 'end'; else nextQ(gs);
    }
  },
  pub(gs, ctx, v) {
    const cur = gs.ids[gs.turn % gs.ids.length];
    const showQ = gs.phase === 'result' ? gs.shown : v === cur && gs.phase === 'ask';
    return { ...gs, deck: [], q: showQ ? gs.q : null };
  },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.hits[b] || 0) - (gs.hits[a] || 0));
      return `<div class="center-col"><h2>🕵️‍♀️ Aufgedeckt</h2><p class="muted">Am häufigsten gewählt:</p><ul class="rank">${rank.slice(0, 5).map((id, i) => `<li><span>${i === 0 ? '👑 ' : ''}${esc(ui.name(id))}</span><span>${gs.hits[id] || 0}×</span></li>`).join('')}</ul></div>`;
    }
    const cur = gs.ids[gs.turn % gs.ids.length];
    const tag = `<div class="turn-tag">${gs.n}/${gs.rounds}</div>`;
    if (gs.phase === 'ask') {
      if (ui.me !== cur) return `<div class="card-stage">${tag}<p class="muted">${nm(cur)} liest eine geheime Frage und wählt heimlich jemanden …</p></div>`;
      return `<div class="card-stage">${tag}<div class="bigcard" style="--c:#334155"><small>Nur für dich – Frage:</small><p>${esc(gs.q)}</p></div><p class="muted">Wähle heimlich eine Person:</p><div class="chips">${gs.ids.filter((id) => id !== cur).map((id) => `<button class="chip" style="border-color:${ui.color ? ui.color(id) : 'transparent'}" data-act="choose" data-p='${JSON.stringify({ pid: id })}'>${esc(ui.name(id))}</button>`).join('')}</div></div>`;
    }
    return `<div class="card-stage">${tag}<h2>👉 ${nm(gs.target)} trinkt ${ui.u(1)}!</h2>${gs.shown ? `<div class="bigcard" style="--c:#334155"><small>Die Frage war:</small><p>${esc(gs.q)}</p></div>` : '<p class="muted">🤐 Die Frage bleibt geheim – rätselt!</p>'}${nextBtn(ui, gs.n >= gs.rounds ? 'Auflösung' : 'Nächste Frage')}</div>`;
  },
};
