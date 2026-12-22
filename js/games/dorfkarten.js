// Dorf-Karten: Ein Kartenstapel voller Aufgaben. Regelkarten bleiben im Spiel, Joker behält man auf der Hand.
import { esc, shuffle } from '../util.js';

const RULES = [
  'Nur noch mit der linken Hand trinken.', 'Vor jedem Schluck laut „Prost“ sagen.', 'Niemand sagt mehr „ja“ oder „nein“.', 'Statt Namen werden nur noch Spitznamen benutzt.',
  'Beim Anstoßen muss man sich in die Augen sehen.', 'Alle sprechen mit Dorf-Dialekt (oder tun so).', 'Zum Trinken steht man auf.', 'Keiner zeigt mehr mit dem Zeigefinger.',
  'Jeder Satz muss mit „Also“ anfangen.', 'Wer lacht, muss die Hand heben und „Ich lach!“ rufen.',
];
const WHO = [
  'Wer hätte die schlechteste Ausrede, wenn die Polizei klingelt?', 'Wer würde als Erster im Dorf zur Wahl des Bürgermeisters antreten?', 'Wer hat die lauteste Lache?',
  'Wer verschläft am wahrscheinlichsten den eigenen Geburtstag?', 'Wer kann am schlechtesten ein Geheimnis für sich behalten?', 'Wer würde am ehesten ein Kuhfladen-Weitwurf-Turnier gewinnen?',
];
// k = Art, n = Menge (Schlücke), e = Emoji, t = Titel, d = Text ({n} wird durch die Menge ersetzt)
const C = (k, e, t, d, n = 0) => ({ k, e, t, d, n });
const BASE = [
  C('all', '🍻', 'Prost-Runde', 'Alle trinken {n}.', 1), C('all', '🍻', 'Prost-Runde', 'Alle trinken {n}.', 1), C('all', '🥂', 'Große Runde', 'Alle trinken {n}.', 2),
  C('self', '😬', 'Pech gehabt', 'Du trinkst {n}.', 2), C('self', '🍺', 'Auf dein Wohl', 'Du trinkst {n}.', 1),
  C('give', '🎁', 'Großzügig', 'Du verteilst {n}.', 3), C('give', '🎁', 'Großzügig', 'Du verteilst {n}.', 2), C('give', '🎯', 'Treffer', 'Du verteilst {n}.', 4),
  C('pick', '👉', 'Du bestimmst', 'Zeige auf jemanden: Er oder sie trinkt {n}.', 2), C('pick', '👉', 'Du bestimmst', 'Zeige auf jemanden: Er oder sie trinkt {n}.', 2),
  C('neighbors', '🏘️', 'Gute Nachbarn', 'Deine beiden Nachbarn trinken {n}.', 1),
  C('mate', '🤝', 'Trinkpartner', 'Such dir einen Trinkpartner – ihr trinkt beide {n}.', 1),
  C('loser', '📚', 'Thema-Runde', 'Nenne ein Thema (z. B. Automarken, Biersorten). Reihum ein Begriff – wer zuerst patzt oder wiederholt, trinkt {n}. Dann den Verlierer antippen.', 2),
  C('loser', '🧳', 'Koffer packen', '„Ich packe meinen Koffer und nehme mit …“ – du fängst an. Wer sich verhaspelt, trinkt {n}. Dann den Verlierer antippen.', 2),
  C('loser', '🎵', 'Reim-Runde', 'Du nennst ein Wort, reihum wird gereimt. Wer scheitert, trinkt {n}. Dann den Verlierer antippen.', 2),
  C('loser', '✊', 'Duell', 'Wähle einen Gegner: Schnick-Schnack-Schnuck! Der Verlierer trinkt {n}. Dann den Verlierer antippen.', 2),
  C('loser', '🪑', 'Aufstehen!', 'Auf „Los“ stehen alle auf – wer zuletzt steht, trinkt {n}. Dann den Verlierer antippen.', 2),
  C('loser', '👆', 'Nase-Fingerspiel', 'Alle legen den Finger an die Nase, du gibst das Zeichen. Der Letzte trinkt {n}. Dann den Verlierer antippen.', 2),
  C('daumen', '👍', 'Daumenmeister', 'Behalte diese Karte. Einmal kannst du sie einlösen: Alle legen unauffällig den Daumen auf den Tisch, der Letzte trinkt {n}.', 2),
  C('joker', '🃏', 'Weitergeben-Joker', 'Behalte diese Karte. Einmal kannst du sie einlösen: Bestimme jemanden, der {n} trinkt.', 2),
  C('regel', '📜', 'Neue Regel', '', 0), C('regel', '📜', 'Neue Regel', '', 0), C('regel', '📜', 'Neue Regel', '', 0),
  C('clear', '🧹', 'Regeln aufgehoben', 'Alle aktiven Regeln sind sofort vorbei.', 0),
  ...WHO.map((q) => C('who', '☝️', 'Wer von uns …', q + ' Alle zeigen gleichzeitig. Wer die meisten Finger bekommt, trinkt {n}. Dann ihn antippen.', 2)),
];

function nextOnline(gs, ctx) { for (let k = 0; k < gs.ids.length; k++) { gs.turn = (gs.turn + 1) % gs.ids.length; if (ctx.online(gs.ids[gs.turn])) break; } }
const fill = (c, ui) => c.d.replace('{n}', ui.u(c.n));

export default {
  id: 'dorfkarten',
  name: 'Dorf-Karten',
  emoji: '🎴',
  color: '#111827',
  tagline: 'Kartenstapel voller Aufgaben: Themen, Regeln, Duelle, Joker.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Reihum zieht jeder eine Karte vom Stapel und führt sie aus.',
    'Direkte Strafen (Prost-Runde, Du trinkst …) zählt die App automatisch.',
    'Bei Mini-Spielen (Thema-Runde, Koffer packen, Duell …) spielt ihr es aus und tippt den Verlierer an – er trinkt.',
    'Regelkarten bleiben in der Liste „Aktive Regeln“. Wer dagegen verstößt, wird mit „⚠️ Regelverstoß“ gemeldet und trinkt 1.',
    'Joker (Daumenmeister, Weitergeben) behältst du auf der Hand und löst sie später ein.',
  ],
  settings: [{ key: 'rounds', label: 'Karten', def: 20, options: [{ v: 12, l: '12' }, { v: 20, l: '20' }, { v: 30, l: '30' }, { v: 45, l: '45' }] }],
  init(ctx) {
    const n = Number(ctx.opts.rounds) || 20;
    let deck = shuffle(BASE);
    while (deck.length < n) deck = deck.concat(shuffle(BASE));
    return { ids: [...ctx.ids], turn: Math.floor(Math.random() * ctx.ids.length), deck: deck.slice(0, n), total: n, card: null, need: null, rules: [], hand: {}, phase: 'draw', keep: false, note: '' };
  },
  act(gs, a, ctx) {
    const cur = gs.ids[gs.turn];
    const may = a.from === cur || ctx.isHost(a.from);
    if (a.type === 'rulebreak' && gs.ids.includes(a.pid) && gs.ids.includes(a.from) && gs.rules.length && gs.phase !== 'end') {
      ctx.drink(a.pid, 1);
      gs.note = `⚠️ ${ctx.name(a.pid)} hat gegen eine Regel verstoßen und trinkt.`;
      return;
    }
    if (!may && a.type !== 'use') return;
    if (a.type === 'draw' && gs.phase === 'draw') {
      if (!gs.deck.length) { gs.phase = 'end'; return; }
      const c = { ...gs.deck.pop() };
      const L = gs.ids.length, i = gs.turn, left = gs.ids[(i - 1 + L) % L], right = gs.ids[(i + 1) % L];
      gs.note = '';
      gs.need = null;
      switch (c.k) {
        case 'all': gs.ids.forEach((id) => ctx.drink(id, c.n)); break;
        case 'self': ctx.drink(cur, c.n); break;
        case 'neighbors': ctx.drink(left, c.n); if (right !== left) ctx.drink(right, c.n); break;
        case 'pick': gs.need = { n: c.n, mode: 'pick' }; break;
        case 'mate': gs.need = { n: c.n, mode: 'mate' }; break;
        case 'loser': case 'who': gs.need = { n: c.n, mode: 'loser' }; break;
        case 'daumen': case 'joker': (gs.hand[cur] ||= []).push(c); break;
        case 'regel': { const free = RULES.filter((r) => !gs.rules.some((x) => x.t === r)); c.d = free.length ? free[Math.floor(Math.random() * free.length)] : RULES[0]; if (free.length) gs.rules.push({ t: c.d }); break; }
        case 'clear': gs.rules = []; break;
      }
      gs.card = c;
      gs.keep = false;
      gs.phase = 'card';
    } else if (a.type === 'choose' && gs.phase === 'card' && gs.need && gs.ids.includes(a.pid)) {
      ctx.drink(a.pid, gs.need.n);
      if (gs.need.mode === 'mate' && a.pid !== cur) ctx.drink(cur, gs.need.n);
      gs.note = `🍺 ${ctx.name(a.pid)} trinkt${gs.need.mode === 'mate' ? ' (mit ' + ctx.name(cur) + ')' : ''}.`;
      gs.need = null;
    } else if (a.type === 'use' && gs.phase === 'draw') {
      const owner = a.pid;
      const hand = gs.hand[owner] || [];
      if (!(a.from === owner || ctx.isHost(a.from)) || !hand[a.i]) return;
      const c = hand.splice(a.i, 1)[0];
      gs.card = { ...c, t: c.t + ' (eingelöst)' };
      gs.need = { n: c.n, mode: c.k === 'daumen' ? 'loser' : 'pick' };
      gs.keep = true;
      gs.phase = 'card';
    } else if (a.type === 'next' && gs.phase === 'card' && !gs.need) {
      if (!gs.keep) nextOnline(gs, ctx);
      gs.keep = false;
      gs.card = null;
      gs.note = '';
      gs.phase = gs.deck.length ? 'draw' : 'end';
    }
  },
  pub(gs) { return { ...gs, deck: gs.deck.slice(0, 0), left: gs.deck.length }; },
  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    if (gs.phase === 'end') return `<div class="center-col"><h2>🎴 Stapel leer!</h2><p class="muted">Das war die letzte Karte. Prost!</p></div>`;
    const cur = gs.ids[gs.turn];
    const may = ui.isHost || ui.me === cur;
    const head = `<div class="turn-tag">${nm(cur)} · noch ${gs.left} Karten</div>`;
    const rules = gs.rules.length ? `<div class="rulebox"><b>📜 Aktive Regeln</b><ul>${gs.rules.map((r) => `<li>${esc(r.t)}</li>`).join('')}</ul>
      <button class="mini" data-do="tgl" data-arg="rb">⚠️ Regelverstoß melden</button>${ui.local.rb ? `<div class="chips">${gs.ids.map((id) => `<button class="chip" data-act="rulebreak" data-p='${JSON.stringify({ pid: id })}'>${nm(id)}</button>`).join('')}</div>` : ''}</div>` : '';
    const jokers = gs.ids.flatMap((id) => (gs.hand[id] || []).map((c, i) => ({ id, c, i })));
    const hand = jokers.length ? `<div class="rulebox"><b>🃏 Joker auf der Hand</b>${jokers.map(({ id, c, i }) => `<div class="jk"><span>${c.e} ${nm(id)}: ${esc(c.t)}</span>${gs.phase === 'draw' && (ui.isHost || ui.me === id) ? `<button class="mini" data-act="use" data-p='${JSON.stringify({ pid: id, i })}'>Einlösen</button>` : ''}</div>`).join('')}</div>` : '';
    let main;
    if (gs.phase === 'draw') main = `<div class="deck-btn-wrap"><div class="deck">🎴</div>${may ? '<button class="btn big" data-act="draw">Karte ziehen</button>' : `<p class="muted">${nm(cur)} zieht gleich …</p>`}</div>`;
    else {
      const c = gs.card;
      const choose = gs.need ? (may ? `<h3>${gs.need.mode === 'pick' || gs.need.mode === 'mate' ? 'Wer trinkt?' : 'Wer hat verloren?'}</h3><div class="chips">${gs.ids.filter((id) => (gs.need.mode === 'pick' || gs.need.mode === 'mate' ? id !== cur : true)).map((id) => `<button class="chip" data-act="choose" data-p='${JSON.stringify({ pid: id })}'>${nm(id)}</button>`).join('')}</div>` : '<p class="muted">Warte auf die Auswahl …</p>') : '';
      main = `<div class="bigcard" style="--c:#374151"><small>${c.e} ${esc(c.t)}</small><p>${esc(c.k === 'regel' ? 'Ab sofort gilt: ' + c.d : fill(c, ui))}</p></div>${choose}${gs.note ? `<p class="resmsg">${esc(gs.note)}</p>` : ''}${!gs.need ? (may ? '<button class="btn big" data-act="next">Weiter</button>' : '<p class="muted">Warte …</p>') : ''}`;
    }
    return `<div class="card-stage">${head}${main}${rules}${hand}${gs.phase === 'draw' && gs.note ? `<p class="muted">${esc(gs.note)}</p>` : ''}</div>`;
  },
};
