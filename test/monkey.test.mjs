// Affen-Test: Jedes Spiel wird mit zufälligen Spielern, Klicks und Timern durchgespielt.
// Prüft: keine Exceptions, keine "undefined"/"NaN"/"[object" in den Ansichten, kein Hängenbleiben.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../js/room.js';
import { GAMES } from '../js/games/index.js';

function prng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function build(n, mode) {
  const queue = [];
  const room = new Room({ code: 'MONK', timers: { set: (f, ms) => { const t = { f, ms }; queue.push(t); return t; }, clear: (t) => { const i = queue.indexOf(t); if (i >= 0) queue.splice(i, 1); } } });
  room.addPlayer({ name: 'Host', host: true });
  for (let i = 1; i < n; i++) room.addPlayer({ name: 'P' + i, phone: mode === 'phones' ? true : mode === 'mixed' ? i % 2 === 1 : false });
  return { room, queue };
}
const uiFor = (room, viewer, local) => {
  const snap = room.snapshot(viewer);
  return {
    me: viewer, isHost: viewer === room.hostId, hostId: room.hostId, ids: snap.gp, settings: snap.settings, opts: snap.opts, sips: snap.sips,
    name: (id) => snap.players.find((p) => p.id === id)?.name ?? '?', u: (n) => `${n} Schluck`, n: (n) => n, local, vibrate() {}, send() {}, later() {},
    spReady: false, spStatus: '',
  };
};
const BAD = /undefined|NaN|\[object|null</;

function actionsIn(html) {
  const out = [];
  const re = /<button\b[^>]*>/g;
  let m;
  while ((m = re.exec(html))) {
    const tag = m[0];
    if (/\sdisabled\b/.test(tag)) continue;
    const act = tag.match(/data-act="(\w+)"/);
    if (!act) continue;
    let p = {};
    const pm = tag.match(/data-p='([^']*)'/);
    if (pm) { try { p = JSON.parse(pm[1].replace(/&quot;/g, '"')); } catch { continue; } }
    out.push({ type: act[1], p, num: /data-num/.test(tag), txt: /data-txt="(\w+)"/.test(tag), fast: /data-fast/.test(tag) });
  }
  return out;
}

const CONFIGS = [[2, 'local'], [3, 'phones'], [4, 'mixed'], [6, 'local'], [5, 'phones']];

for (const g of GAMES) {
  test(`Affentest: ${g.name}`, () => {
    const errs = [];
    const origErr = console.error;
    console.error = (...a) => errs.push(a.map(String).join(' '));
    const seeds = [1, 2, 3];
    const stuck = [];
    try {
      for (const [n, mode] of CONFIGS) {
        for (const seed of seeds) {
          const rnd = prng(seed * 977 + n);
          const realRandom = Math.random;
          Math.random = rnd;
          const { room, queue } = build(n, mode);
          try {
            const r = room.startGame(g.id);
            if (!r.ok) continue; // z. B. zu wenige Spieler
            const locals = Object.fromEntries(room.players.map((p) => [p.id, {}]));
            let idle = 0;
            const NUMS = ['170', '42', '0505', '25', '7', '1200', '36'];
            for (let step = 0; step < 400 && room.gameId; step++) {
              const pool = [];
              for (const id of Object.keys(locals)) locals[id].num = NUMS[Math.floor(rnd() * NUMS.length)]; // simuliert getippte Ziffern
              for (const p of room.players) {
                const ui = uiFor(room, p.id, locals[p.id]);
                const snap = room.snapshot(p.id);
                let html;
                try { html = g.view(snap.gs, ui); } catch (e) { errs.push(`view-crash ${g.id} ${e.stack}`); continue; }
                if (BAD.test(html.replace(/data-[a-z-]+='[^']*'/g, ''))) errs.push(`bad-html ${g.id} n=${n} ${mode} step=${step} ${html.match(new RegExp('.{0,40}(' + BAD.source + ').{0,40}'))?.[0]}`);
                for (const a of actionsIn(html)) pool.push({ pid: p.id, a });
              }
              const before = JSON.stringify(room.gs);
              if (pool.length && (rnd() < 0.85 || !queue.length)) {
                const { pid, a } = pool[Math.floor(rnd() * pool.length)];
                const act = { type: a.type, ...a.p };
                if (a.num) act.n = Number(locals[pid].num);
                if (a.txt) act.t = 'Hallo Welt';
                if (a.fast) act.ms = Math.floor(rnd() * 700);
                room.dispatch(pid, act);
              } else if (queue.length) { const t = queue.shift(); t.f(); }
              else { idle++; if (idle > 12) { stuck.push(`${n}/${mode}/seed${seed} phase=${room.gs?.phase}`); break; } }
              if (JSON.stringify(room.gs) !== before) idle = 0;
            }
          } finally { Math.random = realRandom; }
        }
      }
    } finally { console.error = origErr; }
    assert.deepEqual(errs.slice(0, 5), [], 'Fehler in ' + g.id);
    const real = stuck.filter((s) => !/phase=(end|result)\b/.test(s));
    assert.deepEqual(real.slice(0, 5), [], 'Hängt fest: ' + g.id);
  });
}
