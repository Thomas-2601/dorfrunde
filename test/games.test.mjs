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
  assert.equal(room.canStart('ampel').ok, false);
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
  assert.equal(gs.phase, 'night'); // Mindestdauer noch nicht um
  fire(); // nightmin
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
  fire();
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
