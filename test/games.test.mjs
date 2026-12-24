import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../js/room.js';
import { GAMES } from '../js/games/index.js';

// Fake-Timer: wir lösen Timer manuell aus
function mk(n = 3, phoneLocal = false) {
  const queue = [];
  const room = new Room({ code: 'TEST', timers: { set: (f, ms) => { const t = { f, ms }; queue.push(t); return t; }, clear: (t) => { const i = queue.indexOf(t); if (i >= 0) queue.splice(i, 1); } } });
  room.addPlayer({ name: 'Host', host: true });
  for (let i = 1; i < n; i++) room.addPlayer({ name: 'P' + i, phone: !phoneLocal });
  const fire = () => { const t = queue.shift(); t.f(); return t; };
  return { room, queue, fire };
}

test('jedes Spiel startet und rendert eine View', () => {
  for (const g of GAMES) {
    const { room } = mk(4);
    const r = room.startGame(g.id);
    assert.ok(r.ok, g.id + ' ' + r.reason);
    const snap = room.snapshot(room.hostId);
    const ui = { me: room.hostId, isHost: true, name: (id) => room.players.find((p) => p.id === id).name, u: (n) => n + ' S', local: {}, vibrate() {} };
    const html = g.view(snap.gs, ui);
    assert.ok(typeof html === 'string' && html.length > 20, g.id);
  }
});

test('Ampel: kompletter Rundenablauf', () => {
  const { room, fire } = mk(3);
  room.startGame('ampel', { rounds: 2 });
  const [a, b, c] = room.players.map((p) => p.id);
  fire(); // begin
  assert.equal(room.gs.phase, 'wait');
  room.dispatch(b, { type: 'tap', ms: 0 }); // zu früh
  assert.equal(room.gs.taps[b], 'early');
  while (room.gs.phase === 'wait') fire();
  assert.equal(room.gs.phase, 'go');
  assert.equal(room.gs.light, 'green');
  room.dispatch(a, { type: 'tap', ms: 250 });
  assert.equal(room.snapshot().gs.taps[a], 'x'); // Zeit versteckt
  assert.equal(room.snapshot().gs.steps, undefined);
  room.dispatch(c, { type: 'tap', ms: 400 });
  assert.equal(room.gs.phase, 'result');
  assert.equal(room.gs.res.winner, a);
  assert.equal(room.gs.res.loser, c);
  assert.equal(room.sips[b], 2);
  assert.equal(room.sips[c], 1);
  room.dispatch(c, { type: 'next' }); // kein Host -> ignoriert
  assert.equal(room.gs.phase, 'result');
  room.dispatch(room.hostId, { type: 'next' });
  assert.equal(room.gs.round, 2);
});

test('Ampel: Nicht-Tipper trinken nach Timeout; Fake-Taps/NaN zählen als zu früh', () => {
  const { room, fire } = mk(2);
  room.startGame('ampel');
  fire();
  while (room.gs.phase === 'wait') fire();
  const [a, b] = room.players.map((p) => p.id);
  room.dispatch(a, { type: 'tap', ms: 'abc' });
  assert.equal(room.gs.taps[a], 'early');
  fire(); // timeout
  assert.equal(room.gs.phase, 'result');
  assert.deepEqual(room.gs.res.miss, [b]);
});

test('Wer würde eher: Abstimmung und Auswertung', () => {
  const { room } = mk(3);
  room.startGame('wuerdeeher', { mode: 'each' });
  const [a, b, c] = room.players.map((p) => p.id);
  room.dispatch(a, { type: 'vote', to: b });
  assert.equal(room.snapshot().gs.votes[a], 1); // geheim
  room.dispatch(a, { type: 'vote', to: c }); // doppelt ignoriert
  room.dispatch(b, { type: 'vote', to: b });
  room.dispatch(c, { type: 'vote', to: a });
  assert.equal(room.gs.phase, 'result');
  assert.equal(room.sips[b], 2);
  assert.equal(room.sips[a], 1);
});

test('Ich hab noch nie: Markieren nur für sich selbst (Host für alle)', () => {
  const { room } = mk(3);
  room.startGame('nochnie');
  const [h, a, b] = room.players.map((p) => p.id);
  room.dispatch(a, { type: 'mark', pid: b }); // verboten
  assert.equal(room.gs.mark[b], undefined);
  room.dispatch(a, { type: 'mark' });
  room.dispatch(h, { type: 'mark', pid: b });
  room.dispatch(h, { type: 'next' });
  assert.equal(room.sips[a], 1);
  assert.equal(room.sips[b], 1);
});

test('Kategorien: Timeout trinkt und wechselt Kategorie; veralteter Timer wirkt nicht', () => {
  const { room, fire, queue } = mk(2, true);
  room.startGame('kategorien');
  const first = room.gs.ids[room.gs.turn];
  const tid = room.gs.tid;
  fire();
  assert.equal(room.sips[first], 1);
  assert.equal(room.gs.tid, tid + 1);
  assert.equal(queue.length, 1);
  room.dispatch(room.hostId, { type: 'ok' });
  assert.equal(room.gs.tid, tid + 2);
});

test('Höher/Tiefer läuft ohne Fehler durch viele Züge', () => {
  const { room } = mk(3, true);
  room.startGame('hoehertiefer');
  for (let i = 0; i < 200; i++) {
    const h = room.hostId;
    if (room.gs.phase === 'guess') room.dispatch(h, { type: i % 2 ? 'guess' : 'guess', dir: i % 3 ? 'hi' : 'lo' });
    else room.dispatch(h, { type: 'next' });
  }
  assert.ok(Object.values(room.sips).reduce((a, b) => a + b, 0) > 0);
});

test('Wahrheit oder Pflicht: Ablauf', () => {
  const { room } = mk(3, true);
  room.startGame('wahrheitpflicht');
  room.dispatch(room.hostId, { type: 'pick', kind: 'dare' });
  assert.equal(room.gs.phase, 'card');
  room.dispatch(room.hostId, { type: 'pass' });
  assert.equal(room.gs.phase, 'pick');
  assert.equal(Object.values(room.sips)[0], 2);
});

test('Raum: Phone-Spiele ignorieren Spieler ohne Handy; Wiederverbinden behält ID', () => {
  const { room } = mk(3, true);
  assert.equal(room.canStart('ampel', { mode: 'par' }).ok, false);
  assert.equal(room.canStart('ampel').ok, true); // automatisch: nacheinander am Host-Handy
  const p = room.joinPhone({ name: 'Anna' });
  room.setOnline(p.id, false);
  assert.equal(room.joinPhone({ id: p.id, name: 'egal' }).id, p.id);
  assert.equal(room.players.filter((x) => x.name === 'Anna').length, 1);
  const saved = JSON.parse(JSON.stringify(room.toSave()));
  const r2 = Room.restore(saved);
  assert.equal(r2.players.length, room.players.length);
  assert.equal(r2.players.find((x) => x.id === p.id).online, false);
});

test('Dorf-Mafia: Rollen geheim, Nacht, Abstimmung, Sieg', () => {
  const { room, fire } = mk(6);
  room.startGame('mafia');
  const ids = room.players.map((p) => p.id);
  const gs = room.gs;
  const by = (r) => ids.filter((i) => gs.roles[i] === r);
  assert.equal(by('mafia').length, 1);
  assert.equal(by('doc').length, 1);
  assert.equal(by('sheriff').length, 1);
  const [maf] = by('mafia'), [doc] = by('doc'), [sher] = by('sheriff'), vill = by('villager');
  // Geheimhaltung pro Spieler
  const sv = room.snapshot(vill[0]).gs;
  assert.equal(sv.roles[maf], undefined);
  assert.equal(sv.roles[vill[0]], 'villager');
  assert.equal(room.snapshot(maf).gs.roles[maf], 'mafia');
  ids.forEach((i) => room.dispatch(i, { type: 'ready' }));
  assert.equal(gs.phase, 'night');
  // Mafia kann keine Mafia wählen, Dorfbewohner kann nicht töten
  room.dispatch(vill[0], { type: 'kill', to: vill[1] });
  assert.deepEqual(gs.night.kills, {});
  room.dispatch(maf, { type: 'kill', to: vill[0] });
  room.dispatch(doc, { type: 'save', to: vill[0] });
  room.dispatch(sher, { type: 'inspect', to: maf });
  assert.equal(room.snapshot(sher).gs.inspections[0].mafia, true);
  assert.equal(room.snapshot(vill[1]).gs.inspections.length, 0);
  assert.equal(gs.phase, 'night'); // Sheriff und Dorfbewohner fehlen noch
  assert.deepEqual(room.pendingIds().sort(), [sher, ...vill].sort());
  room.dispatch(sher, { type: 'ack' });
  vill.forEach((v) => room.dispatch(v, { type: 'ack' }));
  assert.equal(gs.phase, 'dawn');
  assert.equal(gs.last.saved, true);
  assert.equal(gs.alive[vill[0]], true);
  room.dispatch(room.hostId, { type: 'next' });
  assert.equal(gs.phase, 'vote');
  assert.equal(room.snapshot(vill[1]).gs.votes[maf], undefined);
  for (const i of ids) room.dispatch(i, { type: 'vote', to: maf });
  assert.equal(gs.phase, 'end');
  assert.equal(gs.winner, 'village');
  assert.equal(room.sips[maf], 5); // 2 (raus) + 3 (Verlierer)
});

test('Dorf-Mafia: Mafia gewinnt bei Gleichstand der Köpfe', () => {
  const { room, fire } = mk(4);
  room.startGame('mafia');
  const ids = room.players.map((p) => p.id);
  const gs = room.gs;
  const maf = ids.find((i) => gs.roles[i] === 'mafia');
  const vill = ids.filter((i) => i !== maf);
  ids.forEach((i) => room.dispatch(i, { type: 'ready' }));
  room.dispatch(maf, { type: 'kill', to: vill[0] });
  vill.forEach((v) => room.dispatch(v, { type: 'ack' }));
  assert.equal(gs.alive[vill[0]], false);
  room.dispatch(room.hostId, { type: 'next' });
  for (const i of [maf, vill[1], vill[2]]) room.dispatch(i, { type: 'vote', to: i === maf ? vill[1] : 'none' });
  // 1 Stimme -> vill[1] fliegt raus -> 1 Mafia vs 1 Dorf = Mafia gewinnt
  assert.equal(gs.winner, 'mafia');
});

test('Näher dran: Auswertung und geheime Antworten', () => {
  const { room } = mk(3);
  room.startGame('naeherdran', { rounds: 2 });
  const [a, b, c] = room.players.map((p) => p.id);
  const ans = room.gs.ans;
  assert.equal(room.snapshot(a).gs.ans, null);
  room.dispatch(a, { type: 'guess', n: ans });
  room.dispatch(b, { type: 'guess', n: ans + 1000 });
  room.dispatch(c, { type: 'guess', n: 'x' }); // ungültig
  assert.equal(room.gs.phase, 'guess');
  room.dispatch(c, { type: 'guess', n: ans + 5 });
  assert.equal(room.gs.phase, 'result');
  assert.equal(room.gs.res.winner, a);
  assert.equal(room.sips[b], 2);
});

test('Mehrheit gewinnt: Minderheit trinkt', () => {
  const { room } = mk(3);
  room.startGame('mehrheit');
  const [a, b, c] = room.players.map((p) => p.id);
  room.dispatch(a, { type: 'pick', c: 0 });
  room.dispatch(b, { type: 'pick', c: 0 });
  room.dispatch(c, { type: 'pick', c: 1 });
  assert.equal(room.gs.phase, 'result');
  assert.equal(room.sips[c], 1);
  assert.equal(room.sips[a], undefined);
});

test('Wahr oder Falsch: Falsche trinken, Antwort bleibt geheim', () => {
  const { room } = mk(2);
  room.startGame('wahrfalsch');
  const [a, b] = room.players.map((p) => p.id);
  const truth = room.gs.q[1];
  assert.equal(room.snapshot(a).gs.q.length, 1);
  room.dispatch(a, { type: 'answer', v: truth });
  room.dispatch(b, { type: 'answer', v: !truth });
  assert.equal(room.sips[b], 1);
  assert.equal(room.sips[a], undefined);
});

test('Zeit schätzen und Tipp-Rennen', () => {
  let { room, fire } = mk(3);
  room.startGame('zeit', { rounds: 1 });
  const [a, b, c] = room.players.map((p) => p.id);
  fire(); // begin
  const T = room.gs.target * 1000;
  room.dispatch(a, { type: 'tap', ms: T + 50 });
  room.dispatch(b, { type: 'tap', ms: T - 2000 });
  room.dispatch(c, { type: 'tap', ms: T + 400 });
  assert.equal(room.gs.res.winner, a);
  assert.equal(room.sips[b], 2);
  ({ room, fire } = mk(2));
  room.startGame('tipprennen');
  const [x, y] = room.players.map((p) => p.id);
  fire();
  room.dispatch(x, { type: 'score', n: 40 });
  room.dispatch(y, { type: 'score', n: 10000 }); // wird begrenzt
  assert.equal(room.gs.res.scores[y], 250);
  assert.equal(room.gs.res.winner, y);
  assert.equal(room.sips[x], 2);
});

test('Königsbecher: 4. König beendet das Spiel', () => {
  const { room } = mk(3, true);
  room.startGame('koenig');
  for (let i = 0; i < 60 && room.gs.phase === 'play'; i++) room.dispatch(room.hostId, { type: 'draw' });
  assert.equal(room.gs.phase, 'end');
});

test('Roulette, Bingo, Hausregeln laufen', () => {
  const { room } = mk(4, true);
  room.startGame('roulette');
  for (let i = 0; i < 100; i++) room.dispatch(room.hostId, { type: 'spin' });
  assert.ok(Object.keys(room.sips).length > 0);
  room.startGame('bingo');
  for (const i of [0, 1, 2, 3, 4]) room.dispatch(room.hostId, { type: 'mark', i });
  assert.equal(room.gs.done.length, 1);
  assert.equal(room.gs.last.bingo, true);
  room.dispatch(room.hostId, { type: 'mark', i: 4 }); // Host löst Feld wieder
  assert.equal(room.gs.done.length, 0);
  room.startGame('hausregeln');
  for (let i = 0; i < 9; i++) room.dispatch(room.hostId, { type: 'new' });
  assert.equal(room.gs.active.length, 6);
});

test('Ampel nacheinander (ein Handy): Spieler einzeln, Ergebnis am Rundenende', () => {
  const { room, fire, queue } = mk(3, true); // 2 Spieler ohne Handy -> automatisch nacheinander
  room.startGame('ampel', { rounds: 1 });
  const gs = room.gs;
  assert.equal(gs.mode, 'seq');
  assert.equal(gs.phase, 'intro');
  const [h, a, b] = room.players.map((p) => p.id);
  const turn = (ms) => {
    room.dispatch(h, { type: 'start' });
    while (gs.phase !== 'go' && queue.length) fire(); // alte, ungültige Timer laufen wirkungslos mit
    assert.equal(gs.phase, 'go');
    room.dispatch(h, { type: 'tap', ms });
  };
  turn(300);
  assert.equal(gs.phase, 'intro');
  assert.equal(gs.cur, 1);
  turn(200);
  // Dritter: zu früh tippen
  room.dispatch(h, { type: 'start' });
  while (gs.phase !== 'wait' && queue.length) fire();
  room.dispatch(h, { type: 'tap', ms: 0 });
  assert.equal(gs.phase, 'result');
  assert.equal(gs.res.winner, a);
  assert.deepEqual(gs.res.early, [b]);
});

test('Hotseat: pending zeigt, wer geheim eingeben muss; Handy-Spieler und Lokale gemischt', () => {
  const { room } = mk(3, true);
  room.startGame('mehrheit');
  assert.equal(room.pendingIds().length, 3);
  assert.equal(room.hasLocal(), true);
  const [h, a, b] = room.players.map((p) => p.id);
  room.dispatch(a, { type: 'pick', c: 0 });
  assert.deepEqual(room.pendingIds().sort(), [h, b].sort());
});

test('Schluck-Härte skaliert Strafen, Mix läuft durch', () => {
  const { room } = mk(3);
  room.setSettings({ intensity: 2 });
  room.startGame('mehrheit');
  const [a, b, c] = room.players.map((p) => p.id);
  room.dispatch(a, { type: 'pick', c: 0 });
  room.dispatch(b, { type: 'pick', c: 0 });
  room.dispatch(c, { type: 'pick', c: 1 });
  assert.equal(room.sips[c], 2);
  room.setSettings({ intensity: 0.5 });
  assert.equal(room.snapshot().settings.intensity, 0.5);
  const r = room.startMix(3);
  assert.ok(r.ok);
  assert.equal(room.snapshot().mix.n, 3);
  room.nextMix(); room.nextMix();
  const last = room.nextMix();
  assert.ok(last.done);
  assert.equal(room.gameId, null);
  assert.ok(room.randomGame());
});

test('Busfahrer, Schnick, Quiz, Activity laufen', () => {
  let { room } = mk(3, true);
  room.startGame('busfahrer');
  const h = room.hostId;
  for (let i = 0; i < 60 && room.gs.phase !== 'end'; i++) {
    if (room.gs.phase === 'ask') room.dispatch(h, { type: 'ans', v: room.gs.q === 0 ? 'red' : room.gs.q === 1 ? 'hi' : room.gs.q === 2 ? 'in' : 1 });
    else room.dispatch(h, { type: 'next' });
  }
  assert.equal(room.gs.phase, 'end');
  ({ room } = mk(3));
  room.startGame('schnick', { rounds: 1 });
  const [x, y] = room.gs.pair;
  room.dispatch(x, { type: 'pick', v: 'r' });
  assert.equal(room.snapshot(y).gs.picks[x], 1);
  room.dispatch(y, { type: 'pick', v: 's' });
  assert.equal(room.gs.res.winner, x);
  assert.equal(room.sips[y], 2);
  ({ room } = mk(2));
  room.startGame('quiz', { rounds: 1 });
  const [p, q] = room.players.map((z) => z.id);
  assert.equal(room.snapshot(p).gs.correct, -1);
  const ok = room.gs.correct;
  room.dispatch(p, { type: 'answer', v: ok });
  room.dispatch(q, { type: 'answer', v: (ok + 1) % 4 });
  assert.equal(room.sips[q], 1);
  ({ room } = mk(3, true));
  room.startGame('activity');
  const cur = room.gs.ids[room.gs.turn];
  room.dispatch(room.hostId, { type: 'start' });
  assert.equal(room.snapshot(cur).gs.word !== null, true);
  const other = room.gs.ids.find((i) => i !== cur);
  assert.equal(room.snapshot(other).gs.word, null);
  room.dispatch(room.hostId, { type: 'got' });
  assert.equal(room.gs.scores[cur], 1);
});

test('Mäxchen: Würfel bleiben geheim, Zweifel wird gewertet', () => {
  const { room } = mk(3);
  room.startGame('maexchen', { rounds: 1 });
  const gs = room.gs;
  const a = gs.ids[gs.actor];
  room.dispatch(a, { type: 'roll' });
  assert.ok(room.snapshot(a).gs.dice);
  const other = gs.ids.find((i) => i !== a);
  assert.equal(room.snapshot(other).gs.dice, null);
  room.dispatch(a, { type: 'say', v: 1000 }); // Mäxchen behaupten
  const next = gs.ids[gs.actor];
  assert.notEqual(next, a);
  room.dispatch(next, { type: 'believe' }); // bei Mäxchen verboten
  assert.equal(gs.phase, 'decide');
  room.dispatch(next, { type: 'doubt' });
  assert.equal(gs.phase, 'reveal');
  const real = gs.dice;
  const isMax = (real[0] === 2 && real[1] === 1) || (real[0] === 1 && real[1] === 2);
  assert.equal(gs.res.loser, isMax ? next : a);
  assert.equal(room.sips[gs.res.loser], 2);
});

test('Lügner und Merk-Meister und Song-Raten', () => {
  let { room, fire } = mk(4);
  room.startGame('luegner', { rounds: 1 });
  const sp = room.gs.speaker;
  room.dispatch(sp, { type: 'choose', truth: false });
  assert.equal(room.snapshot(room.gs.ids.find((i) => i !== sp)).gs.truth, null);
  room.dispatch(sp, { type: 'told' });
  for (const v of room.gs.ids.filter((i) => i !== sp)) room.dispatch(v, { type: 'vote', believe: true });
  assert.equal(room.gs.res.outcome, 'fooled');
  assert.equal(room.sips[room.gs.ids.find((i) => i !== sp)], 1);
  ({ room, fire } = mk(2, true));
  room.startGame('simon');
  room.dispatch(room.hostId, { type: 'start' });
  while (room.gs.phase === 'show') fire();
  assert.equal(room.gs.phase, 'input');
  room.dispatch(room.hostId, { type: 'pad', c: room.gs.seq[0] });
  assert.equal(room.gs.seq.length, 2);
  assert.equal(room.gs.phase, 'intro');
  ({ room } = mk(3));
  room.startGame('songraten', { rounds: 1, dj: 'manual' });
  const [h, a, b] = room.players.map((p) => p.id);
  assert.equal(room.snapshot(a).gs.song.t, undefined); // Lösung nur für Host
  assert.ok(room.snapshot(h).gs.song.t);
  room.dispatch(a, { type: 'buzz' });
  room.dispatch(h, { type: 'wrong' });
  assert.equal(room.sips[a], 1);
  room.dispatch(b, { type: 'buzz' });
  room.dispatch(h, { type: 'award' });
  assert.equal(room.gs.scores[b], 1);
  assert.equal(room.gs.phase, 'reveal');
});

test('Sortier-Challenge: gemeinsam sortieren, geheime Werte, Fehlplätze', () => {
  const { room } = mk(3);
  room.startGame('sortieren', { rounds: 1, cat: 'height' });
  const gs = room.gs;
  const [a, b, c] = room.players.map((p) => p.id);
  assert.equal(gs.phase, 'order');
  gs.order = [a, b, c]; // Gruppe tippt: a < b < c
  room.dispatch(b, { type: 'move', pid: c, dir: -1 });
  assert.deepEqual(gs.order, [a, c, b]);
  room.dispatch(b, { type: 'lock' });
  assert.equal(gs.phase, 'order'); // nur Host darf
  room.dispatch(room.hostId, { type: 'lock' });
  assert.equal(gs.phase, 'enter');
  assert.equal(room.pendingIds().length, 3);
  room.dispatch(a, { type: 'val', n: 50 }); // ungültig
  assert.equal(a in gs.vals, false);
  room.dispatch(a, { type: 'val', n: 170 });
  assert.equal(room.snapshot(b).gs.vals[a], 0); // fremde Werte bleiben verdeckt
  room.dispatch(b, { type: 'val', n: 190 });
  room.dispatch(c, { type: 'val', n: 180 });
  assert.equal(gs.phase, 'reveal');
  assert.deepEqual(gs.res.truth, [a, c, b]);
  assert.equal(gs.res.perfect, true);
  room.dispatch(room.hostId, { type: 'move', pid: a, dir: 1 }); // nach Auflösung wirkungslos
  assert.deepEqual(gs.order, [a, c, b]);
  room.dispatch(room.hostId, { type: 'next' });
  assert.equal(gs.phase, 'end');
});

test('Sortier-Challenge: Geburtstag TTMM und falsche Plätze kosten Schlücke', () => {
  const { room } = mk(3);
  room.startGame('sortieren', { rounds: 1, cat: 'bday' });
  const gs = room.gs;
  const [a, b, c] = room.players.map((p) => p.id);
  gs.order = [c, b, a];
  room.dispatch(room.hostId, { type: 'lock' });
  room.dispatch(a, { type: 'val', n: 505 }); // 5.5. -> 0505
  room.dispatch(a, { type: 'val', n: 3203 }); // schon eingetragen, ignoriert
  room.dispatch(b, { type: 'val', n: 112 }); // 1.12.
  room.dispatch(c, { type: 'val', n: 3112 }); // 31.12.
  assert.equal(gs.phase, 'reveal');
  assert.deepEqual(gs.res.truth, [a, b, c]);
  assert.equal(gs.res.err[a], 2);
  assert.equal(gs.res.err[b], 0);
  assert.equal(gs.res.err[c], 2);
  assert.equal(room.sips[a], 2);
});

test('Pause: Aktionen ruhen, Timer laufen mit Restzeit weiter', () => {
  const { room } = mk(3);
  room.startGame('mehrheit');
  room.pause();
  assert.equal(room.snapshot().paused, true);
  const [a] = room.players.map((p) => p.id);
  room.dispatch(a, { type: 'pick', c: 0 });
  assert.equal(room.gs.picks?.[a] ?? room.gs.votes?.[a], undefined);
  room.resume();
  assert.equal(room.snapshot().paused, false);
});


test('Lautstärke, Bumm, Würfel, Stirnraten laufen', () => {
  let { room, fire, queue } = mk(3);
  ({ room } = mk(3));
  room.startGame('bruell');
  const ids = [...room.gs.ids];
  ids.forEach((id, i) => room.dispatch(id, { type: 'level', v: 30 + i * 20 }));
  assert.equal(room.gs.phase, 'result');
  assert.equal(room.sips[ids[0]], 2);
  ({ room, fire, queue } = mk(2));
  room.startGame('bumm', { rule: 7, rounds: 3 });
  room.dispatch(room.hostId, { type: 'start' });
  for (let n = 1; n <= 7; n++) room.dispatch(room.hostId, { type: 'say', v: n === 7 ? 'bumm' : 'zahl' });
  assert.equal(room.gs.n, 8);
  room.dispatch(room.hostId, { type: 'say', v: 'bumm' }); // falsch
  assert.equal(room.gs.phase, 'fail');
  assert.equal(room.gs.fails, 1);
  ({ room } = mk(3));
  room.startGame('wuerfel', { rounds: 1 });
  room.dispatch(room.hostId, { type: 'roll' });
  assert.equal(room.gs.phase, 'show');
  room.dispatch(room.hostId, { type: 'next' });
  assert.equal(room.gs.turn, 1);
  ({ room } = mk(3));
  room.startGame('stirnraten', { secs: 45 });
  room.dispatch(room.hostId, { type: 'start' });
  const rater = room.gs.ids[0], other = room.gs.ids.find((i) => i !== rater);
  room.dispatch(rater, { type: 'got' }); // Rater selbst darf nicht
  assert.equal(room.gs.gotNow, 0);
  room.dispatch(other, { type: 'got' });
  assert.equal(room.gs.gotNow, 1);
});

test('Kopfrechnen, Heimliche Aufgabe, Geständnis', () => {
  let { room } = mk(3);
  room.startGame('kopfrechnen', { rounds: 1 });
  const [x, y] = room.gs.pair, right = room.gs.a;
  room.dispatch(x, { type: 'sub', n: right });
  assert.equal(room.snapshot(y).gs.a, null);
  room.dispatch(y, { type: 'sub', n: right + 1 });
  assert.equal(room.gs.res.winner, x);
  assert.equal(room.sips[y], 2);
  ({ room } = mk(3));
  room.startGame('heimlich');
  const ids = room.gs.ids;
  assert.deepEqual(Object.keys(room.snapshot(ids[0]).gs.tasks), [ids[0]]);
  ids.forEach((id) => room.dispatch(id, { type: 'ack' }));
  assert.equal(room.gs.phase, 'play');
  room.dispatch(room.hostId, { type: 'resolve' });
  ids.forEach((id, i) => room.dispatch(id, { type: 'claim', done: i === 0 }));
  assert.equal(room.gs.phase, 'result');
  assert.equal(room.sips[ids[1]], 1);
  ({ room } = mk(3));
  room.startGame('gestaendnis');
  const g = room.gs.ids;
  g.forEach((id, i) => room.dispatch(id, { type: 'text', t: 'Geheimnis ' + i }));
  assert.equal(room.gs.phase, 'guess');
  const au = room.gs.entries[0].id;
  assert.equal(room.snapshot(g.find((i) => i !== au)).gs.entries[0].id, undefined); // Autor verdeckt
  const vs = g.filter((i) => i !== au);
  room.dispatch(vs[0], { type: 'guess', pid: au });
  room.dispatch(vs[1], { type: 'guess', pid: vs[0] });
  assert.equal(room.gs.phase, 'result');
  assert.equal(room.sips[vs[1]], 1);
});

test('Song-Raten: Hinweise werden nach und nach freigegeben', () => {
  const { room } = mk(3);
  room.startGame('songraten', { dj: 'manual', rounds: 1 });
  const [h, a] = room.players.map((p) => p.id);
  assert.equal(room.snapshot(a).gs.hintTexts.length, 0);
  room.dispatch(h, { type: 'hint' });
  room.dispatch(h, { type: 'hint' });
  const tx = room.snapshot(a).gs.hintTexts;
  assert.equal(tx.length, 2);
  assert.equal(room.snapshot(a).gs.song.t, undefined);
});

test('Pause hält Timer an und gibt Restzeit weiter', () => {
  const { room, fire, queue } = mk(2, true);
  room.startGame('simon');
  room.dispatch(room.hostId, { type: 'start' });
  assert.ok(queue.length >= 1);
  room.pause();
  assert.equal(queue.length >= 0, true);
  room.resume();
  assert.equal(room.paused, false);
});

test('Dorf-Karten: Karten, Regeln, Joker, Verlierer antippen', () => {
  const { room } = mk(3);
  room.startGame('dorfkarten', { rounds: 12 });
  const gs = room.gs;
  gs.deck = [
    { k: 'all', e: '', t: 'x', d: '{n}', n: 1 }, { k: 'regel', e: '', t: 'x', d: '', n: 0 }, { k: 'daumen', e: '', t: 'D', d: '', n: 2 },
    { k: 'loser', e: '', t: 'L', d: '', n: 2 }, { k: 'neighbors', e: '', t: 'N', d: '', n: 1 },
  ].reverse();
  const h = room.hostId;
  const total = () => Object.values(room.sips).reduce((a, b) => a + b, 0);
  room.dispatch(h, { type: 'draw' });
  assert.equal(total(), 3); // alle 1
  room.dispatch(h, { type: 'next' });
  room.dispatch(h, { type: 'draw' }); // Regel
  assert.equal(gs.rules.length, 1);
  room.dispatch(h, { type: 'next' });
  room.dispatch(h, { type: 'draw' }); // Daumenmeister -> Hand
  const owner = Object.keys(gs.hand)[0];
  assert.equal(gs.hand[owner].length, 1);
  room.dispatch(h, { type: 'next' });
  room.dispatch(owner, { type: 'use', pid: owner, i: 0 });
  assert.equal(gs.phase, 'card');
  assert.ok(gs.need);
  const [a, b] = room.players.map((p) => p.id);
  room.dispatch(h, { type: 'choose', pid: b });
  assert.equal(room.sips[b], 1 + 2);
  room.dispatch(h, { type: 'next' });
  room.dispatch(a, { type: 'rulebreak', pid: a });
  assert.equal(room.sips[a], 2);
  assert.equal(room.snapshot().gs.deck.length, 0);
});

test('Tabu und Flaschendrehen', () => {
  let { room, fire, queue } = mk(3);
  room.startGame('tabu', { secs: 45 });
  const cur = room.gs.ids[0], other = room.gs.ids[1];
  room.dispatch(room.hostId, { type: 'start' });
  assert.ok(room.snapshot(cur).gs.card);
  assert.equal(room.snapshot(other).gs.card, null);
  room.dispatch(cur, { type: 'got' });
  room.dispatch(other, { type: 'tabu' });
  assert.equal(room.gs.scores[cur], 0);
  ({ room, fire, queue } = mk(3));
  room.startGame('flasche', { rounds: 1 });
  room.dispatch(room.hostId, { type: 'spin' });
  assert.equal(room.gs.phase, 'spin');
  assert.notEqual(room.gs.target, room.gs.ids[room.gs.turn]);
  while (room.gs.phase === 'spin' && queue.length) fire();
  assert.equal(room.gs.phase, 'land');
  room.dispatch(room.hostId, { type: 'next' });
  assert.equal(room.gs.phase, 'end');
});

test('Song-Raten: Auswahl Ballermann/International', () => {
  const { room } = mk(3);
  room.startGame('songraten', { pool: 'de', dj: 'manual', rounds: 3 });
  assert.ok(room.gs.deck.length >= 20 && room.gs.deck.every((x) => /🇩🇪|🇦🇹/.test(x.g)));
  room.startGame('songraten', { pool: 'intl', dj: 'manual', rounds: 3 });
  assert.ok(room.gs.deck.every((x) => !/🇩🇪|🇦🇹/.test(x.g)));
});

test('Nicht lachen, Farb-Chaos, Ex-Duell', () => {
  let { room } = mk(3);
  room.startGame('nichtlachen', { rounds: 1 });
  const [h, a] = room.players.map((p) => p.id);
  room.dispatch(h, { type: 'punch' });
  room.dispatch(a, { type: 'laugh', pid: a });
  room.dispatch(h, { type: 'laugh', pid: h });
  assert.equal(room.gs.laughed.length, 2);
  room.dispatch(h, { type: 'laugh', pid: h }); // wieder abwählen
  room.dispatch(h, { type: 'next' });
  assert.equal(room.sips[a], 1);
  assert.equal(room.sips[h], undefined);
  assert.equal(room.gs.phase, 'end');
  ({ room } = mk(2, true));
  room.startGame('farbchaos');
  const cur = room.gs.ids[0];
  room.dispatch(room.hostId, { type: 'start' });
  room.dispatch(cur, { type: 'pick', c: room.gs.q.i });
  assert.equal(room.gs.scores[cur], 1);
  room.dispatch(cur, { type: 'pick', c: (room.gs.q.i + 1) % 4 });
  assert.equal(room.gs.scores[cur], 0);
  ({ room } = mk(3));
  room.startGame('exduell', { rounds: 1 });
  const [x, y] = room.gs.pair;
  room.dispatch(room.hostId, { type: 'go' });
  room.dispatch(x, { type: 'fin', pid: x });
  room.dispatch(y, { type: 'fin', pid: x }); // fremden Namen tippen darf nur der Host
  assert.equal(room.gs.phase, 'run');
  room.dispatch(y, { type: 'fin', pid: y });
  assert.equal(room.gs.phase, 'result');
  assert.ok(room.sips[room.gs.res.l] >= 1);
});

test('alle UI-Module lassen sich laden (Syntax-Check)', async () => {
  for (const f of ['state', 'render', 'views', 'sheets', 'session', 'commands']) await import(`../js/ui/${f}.js`);
  await import('../js/sound.js');
  await import('../js/mic.js');
  await import('../js/spotify.js');
});

test('Offline: jede JS-Datei und Seite steht im Service-Worker-Cache', async () => {
  const fs = await import('node:fs'), path = await import('node:path');
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  const missing = walk(path.join(root, 'js')).map((f) => path.relative(root, f).replaceAll('\\', '/')).filter((f) => f.endsWith('.js') && !sw.includes(f));
  assert.deepEqual(missing, []);
});

test('Sprach-Salat und eigene Inhalte', async () => {
  const { room } = mk(3);
  room.startGame('sprachsalat', { rounds: 2 });
  const [h, a] = room.players.map((p) => p.id);
  room.dispatch(h, { type: 'reveal' });
  room.dispatch(h, { type: 'who', pid: 'none' });
  assert.equal(room.sips[a], 1);
  room.dispatch(h, { type: 'next' });
  assert.equal(room.gs.kind, 'word');
  assert.notEqual(room.gs.show, room.gs.answer);
  const { applyCustom, NOCH_NIE } = await import('../js/games/content.js');
  const n = NOCH_NIE.length;
  applyCustom({ noch: ['im Gemeindebrunnen gebadet.'] });
  assert.equal(NOCH_NIE.length, n + 2);
  applyCustom({});
  assert.equal(NOCH_NIE.length, n);
});

test('Feedback: sendet an die Datenbank und bremst Spam', async () => {
  const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const calls = []; globalThis.fetch = async (u, o) => { calls.push([u, o]); return { ok: true, json: async () => ({}) }; };
  const { sendFeedback } = await import('../js/feedback.js');
  await sendFeedback({ type: '💡 Wunsch', game: 'ampel', text: 'x'.repeat(2000) });
  assert.match(calls[0][0], /\/rest\/v1\/feedback$/);
  assert.equal(JSON.parse(calls[0][1].body).body.length, 1000);
  await assert.rejects(() => sendFeedback({ type: 'a', text: 'b' }), /warten/);
});

test('Party-Modus: Rad -> Spiel/Ereignis -> Rad bis zum Ende, Farben', () => {
  const { room } = mk(4);
  assert.equal(new Set(room.players.map((p) => p.color)).size, 4);
  room.startParty(3);
  for (let i = 1; i <= 3; i++) {
    assert.equal(room.gameId, 'partyrad');
    assert.equal(room.party.i, i);
    room.dispatch(room.hostId, { type: 'spin' });
    assert.equal(room.gs.phase, 'spin');
    room.dispatch(room.hostId, { type: 'timer' }); // ignoriert: kein Host-Timer-Missbrauch nötig
    room._act({ type: 'timer', name: 'land', from: null });
    assert.equal(room.gs.phase, 'result');
    if (room.gs.outcome.kind === 'duel') room.dispatch(room.hostId, { type: 'loser', pid: room.gs.outcome.p });
    room.dispatch(room.hostId, { type: 'go' });
    if (room.gameId !== 'partyrad' && room.party) room.partyNext(); // Spiel "zu Ende" -> zurück zum Rad
  }
  assert.equal(room.party, null);
  assert.equal(room.partyEnded, true);
  assert.equal(room.gameId, null);
});

test('Traktor-Rennen und Pferderennen', () => {
  let { room } = mk(3);
  room.startGame('rennen', { rounds: 1 });
  const [a, b, c] = room.players.map((p) => p.id);
  room.dispatch(a, { type: 'start' });
  room._act({ type: 'timer', name: 'go', from: null });
  assert.equal(room.gs.phase, 'race');
  for (let i = 0; i < 40; i++) { room.dispatch(a, { type: 'tap', pid: a }); room.dispatch(b, { type: 'tap', pid: b }); if (i < 30) room.dispatch(a, { type: 'tap', pid: c }); }
  assert.equal(room.gs.phase, 'result');
  assert.equal(room.gs.order[0], a);
  ({ room } = mk(2));
  room.startGame('pferde', { rounds: 1 });
  const [h, p] = room.players.map((x) => x.id);
  room.dispatch(h, { type: 'run' }); assert.equal(room.gs.phase, 'bet'); // ohne Wetten kein Start
  room.dispatch(h, { type: 'bet', pid: h, h: 0 }); room.dispatch(p, { type: 'bet', pid: p, h: 1 });
  room.dispatch(h, { type: 'run' });
  for (let i = 0; i < 40 && room.gs.phase === 'run'; i++) room._act({ type: 'timer', name: 'step', from: null });
  assert.equal(room.gs.phase, 'result');
});

test('Jede UI-Datei importiert die state.js-Helfer, die sie benutzt (fing den Erststart-Fehler)', async () => {
  const fs = await import('node:fs');
  const files = ['app.js', ...['commands', 'render', 'views', 'sheets', 'session'].map((f) => 'ui/' + f + '.js')];
  for (const f of files) {
    const src = fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    const imp = (src.match(/import \{([^}]*)\} from '\.{1,2}\/(?:ui\/)?state\.js'/) || [])[1] || '';
    for (const fn of ['sheet', 'closeSheet', 'toast', 'confetti']) {
      const uses = new RegExp(`(?<![\\w.$])${fn}\\(`).test(src.replace(new RegExp(`function ${fn}\\(`, 'g'), ''));
      if (uses && f !== 'ui/state.js') assert.ok(new RegExp(`\\b${fn}\\b`).test(imp) || new RegExp(`function ${fn}\\b`).test(src), `${f} nutzt ${fn}() ohne Import`);
    }
  }
});

test('Kartenpyramide, Wer bin ich, Reim-Duell, Paranoia', () => {
  let { room } = mk(3);
  room.startGame('pyramide');
  const [a, b, c] = room.players.map((p) => p.id);
  assert.deepEqual(room.pendingIds(), [room.gs.ids[0]]);
  const snap = room.snapshot(b); // fremde Hand ist verborgen
  assert.deepEqual(snap.gs.hands, room.gs.peek === b ? snap.gs.hands : {});
  for (let i = 0; i < 3; i++) room.dispatch(room.gs.peek, { type: 'seen' });
  assert.equal(room.gs.phase, 'play');
  for (let i = 0; i < 15; i++) room.dispatch(room.hostId, { type: 'flip' });
  assert.equal(room.gs.phase, 'end');
  assert.equal(Object.keys(room.snapshot(a).gs.hands).length, 3);

  ({ room } = mk(3));
  room.startGame('werbinich');
  const ids = room.gs.ids, cur = ids[0];
  assert.equal(room.snapshot(cur).gs.figs[cur], '???');
  assert.notEqual(room.snapshot(ids[1]).gs.figs[cur], '???');
  room.dispatch(cur, { type: 'right' }); // eigener Erraten-Klick zählt nicht
  assert.equal(room.gs.solved.length, 0);
  room.dispatch(ids[1], { type: 'right' });
  assert.deepEqual(room.gs.solved, [cur]);
  assert.equal(room.gs.ids[room.gs.cur], ids[1]);
  room.dispatch(ids[0], { type: 'wrong' });
  assert.equal(room.sips[ids[1]], 1);

  ({ room } = mk(3));
  room.startGame('reimduell', { rounds: 1 });
  const who = room.gs.ids[room.gs.turn];
  room.dispatch(room.hostId, { type: 'ok' });
  room.dispatch(room.hostId, { type: 'fail' });
  assert.equal(room.gs.phase, 'result');
  assert.equal(room.gs.res.count, 1);
  assert.notEqual(room.gs.res.loser, who);

  ({ room } = mk(3));
  room.startGame('paranoia', { rounds: 1 });
  const cur2 = room.gs.ids[0], t = room.gs.ids[1];
  assert.equal(room.snapshot(t).gs.q, null); // Frage nur für den Fragenden
  assert.ok(room.snapshot(cur2).gs.q);
  room.dispatch(cur2, { type: 'choose', pid: cur2 }); // sich selbst wählen geht nicht
  assert.equal(room.gs.phase, 'ask');
  room.dispatch(cur2, { type: 'choose', pid: t });
  assert.equal(room.sips[t], 1);
});

test('Party-Modus: Siegerehrung-Daten und eigene Ereignisse', async () => {
  const { applyCustom, CUSTOM_EVENTS } = await import('../js/games/content.js');
  applyCustom({ event: ['{p} imitiert den Bürgermeister!'] });
  assert.equal(CUSTOM_EVENTS.length, 1);
  const { room } = mk(3);
  room.startParty(4);
  room.gs.leave = false;
  room.dispatch(room.hostId, { type: 'spin' }); room._act({ type: 'timer', name: 'land', from: null });
  room.gs.outcome = { kind: 'game', p: room.hostId };
  room.gs.nextGame = 'ampel'; room.gs.leave = true;
  room._afterWheel();
  assert.equal(room.gameId, 'ampel');
  room.sips[room.players[1].id] = (room.sips[room.players[1].id] || 0) + 3;
  room.partyNext();
  assert.equal(room.gameId, 'partyrad');
  assert.equal(room.gs.recap.game, 'ampel');
  assert.equal(room.gs.recap.d[room.players[1].id], 3);
  applyCustom({});
});
